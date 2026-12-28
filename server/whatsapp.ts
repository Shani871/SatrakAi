import crypto from "crypto";
import { matchHelplines } from "../shared/helplines.ts";
import type { InputMode, TriageResult } from "../shared/types.ts";
import { normalizeMimeType, runTriage } from "./triage.ts";

const GRAPH_API_VERSION = "v25.0";
const GRAPH_BASE_URL = `https://graph.facebook.com/${GRAPH_API_VERSION}`;
const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
const MAX_PROCESSED_IDS = 500;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 10;

const ALLOWED_MEDIA_HOST_SUFFIXES = [
  ".fbsbx.com",
  ".fbcdn.net",
  ".facebook.com",
  ".whatsapp.net",
];

const processedMessageIds = new Set<string>();
const senderTimestamps = new Map<string, number[]>();

const diagnostics = {
  receivedCount: 0,
  signatureRejectedCount: 0,
  sentCount: 0,
  lastWebhookAt: null as string | null,
  lastMessageType: null as string | null,
  lastOutcome: "waiting" as string,
  lastError: null as string | null,
};

export function recordSignatureRejection() {
  diagnostics.signatureRejectedCount += 1;
  diagnostics.lastWebhookAt = new Date().toISOString();
  diagnostics.lastOutcome = "signature_rejected";
  diagnostics.lastError = "X-Hub-Signature-256 did not match WHATSAPP_APP_SECRET";
}

export function getWhatsAppConfigStatus() {
  return {
    phoneNumberIdSet: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()),
    accessTokenSet: Boolean(process.env.WHATSAPP_ACCESS_TOKEN?.trim()),
    appSecretSet: Boolean(process.env.WHATSAPP_APP_SECRET?.trim()),
    verifyTokenSet: Boolean(process.env.WHATSAPP_VERIFY_TOKEN?.trim()),
    diagnostics: { ...diagnostics },
  };
}

export function isWhatsAppConfigured(): boolean {
  const s = getWhatsAppConfigStatus();
  return s.phoneNumberIdSet && s.accessTokenSet && s.appSecretSet && s.verifyTokenSet;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyWebhookToken(provided: string): boolean {
  const expected = process.env.WHATSAPP_VERIFY_TOKEN?.trim() || "";
  if (!expected || !provided) return false;
  return safeEqual(provided, expected);
}

export function verifyMetaSignature(rawBody: Buffer | undefined, signatureHeader: string | undefined): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim() || "";
  if (!appSecret || !rawBody || !signatureHeader) return false;
  if (!signatureHeader.startsWith("sha256=")) return false;

  const expectedHex = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody)
    .digest("hex");
  return safeEqual(signatureHeader, `sha256=${expectedHex}`);
}

function isAllowedMediaUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_MEDIA_HOST_SUFFIXES.some(
      (suffix) => host === suffix.slice(1) || host.endsWith(suffix)
    );
  } catch {
    return false;
  }
}

function checkRateLimit(sender: string): boolean {
  const now = Date.now();
  const list = (senderTimestamps.get(sender) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (list.length >= RATE_LIMIT_MAX_REQUESTS) {
    senderTimestamps.set(sender, list);
    return false;
  }
  list.push(now);
  senderTimestamps.set(sender, list);
  return true;
}

function markProcessed(messageId: string): boolean {
  if (!messageId) return false;
  if (processedMessageIds.has(messageId)) return true;
  if (processedMessageIds.size >= MAX_PROCESSED_IDS) {
    const oldest = processedMessageIds.values().next().value;
    if (oldest !== undefined) processedMessageIds.delete(oldest);
  }
  processedMessageIds.add(messageId);
  return false;
}

async function sendWhatsAppText(to: string, bodyText: string): Promise<void> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  if (!phoneNumberId || !accessToken) {
    throw new Error("WhatsApp API credentials are not configured.");
  }

  const endpoint = `${GRAPH_BASE_URL}/${encodeURIComponent(phoneNumberId)}/messages`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: {
        preview_url: false,
        body: bodyText.slice(0, 4000),
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Meta send message failed (${response.status}): ${errText.slice(0, 200)}`);
  }
}

async function downloadWhatsAppMedia(mediaId: string, expectedType: InputMode): Promise<{
  base64: string;
  mimeType: string;
}> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  if (!accessToken) throw new Error("Missing WHATSAPP_ACCESS_TOKEN.");

  const metaRes = await fetch(`${GRAPH_BASE_URL}/${encodeURIComponent(mediaId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!metaRes.ok) {
    throw new Error(`Could not fetch media metadata (${metaRes.status}).`);
  }
  const metaJson = (await metaRes.json()) as { url?: string; mime_type?: string };
  if (!metaJson.url || !isAllowedMediaUrl(metaJson.url)) {
    throw new Error("Media download URL was missing or not from an allowed Meta host.");
  }

  const normalizedMime = normalizeMimeType(metaJson.mime_type, expectedType);
  if (!normalizedMime) {
    throw new Error(`Unsupported WhatsApp ${expectedType} format.`);
  }

  const binRes = await fetch(metaJson.url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!binRes.ok) {
    throw new Error(`Could not download WhatsApp media (${binRes.status}).`);
  }

  const arrayBuffer = await binRes.arrayBuffer();
  if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_MEDIA_BYTES) {
    throw new Error("WhatsApp media file is empty or exceeds 10 MB.");
  }

  return {
    base64: Buffer.from(arrayBuffer).toString("base64"),
    mimeType: normalizedMime,
  };
}

function formatVerdictMessage(result: TriageResult, hintText: string): string {
  const badge =
    result.verdict === "RED"
      ? "🔴 *LIKELY SCAM (RED)*"
      : result.verdict === "AMBER"
        ? "🟡 *VERIFY FIRST (AMBER)*"
        : "🟢 *LOOKS GENUINE (GREEN)*";

  const confidencePct = Math.round(result.confidence * 100);
  const lines: string[] = [
    badge,
    `*${result.headline}*`,
    `${result.scam_type} · ${confidencePct}% confidence${result.escalated ? " · Double-checked" : ""}`,
  ];

  if (result.reasons.length > 0) {
    lines.push("", "*Why:*");
    for (const reason of result.reasons) {
      lines.push(`• ${reason}`);
    }
  }

  if (result.do_now.length > 0) {
    lines.push("", "*Do this right now:*");
    result.do_now.forEach((step, idx) => {
      lines.push(`${idx + 1}. ${step}`);
    });
  }

  if (result.verdict === "RED" || result.verdict === "AMBER") {
    const callbacks = matchHelplines(result.matched_entities, hintText).slice(0, 3);
    lines.push("", "*Official numbers to call:*");
    for (const c of callbacks) {
      lines.push(`• ${c.shortName}: ${c.displayNumber}`);
    }
    lines.push("• Online report: https://cybercrime.gov.in");
  }

  if (result.spoken_te) {
    lines.push("", `*తెలుగు:* ${result.spoken_te}`);
  }
  if (result.spoken_hi) {
    lines.push("", `*हिन्दी:* ${result.spoken_hi}`);
  }

  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl.startsWith("https://")) {
    lines.push("", `Full check & voice readout: ${appUrl}`);
  }

  return lines.join("\n");
}

interface IncomingWhatsAppMessage {
  id?: string;
  from?: string;
  type?: string;
  text?: { body?: string };
  image?: { id?: string; caption?: string };
  audio?: { id?: string };
  voice?: { id?: string };
}

interface WebhookPayload {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: IncomingWhatsAppMessage[];
      };
    }>;
  }>;
}

export async function processWhatsAppWebhookPayload(payload: WebhookPayload): Promise<void> {
  diagnostics.receivedCount += 1;
  diagnostics.lastWebhookAt = new Date().toISOString();

  const messages: IncomingWhatsAppMessage[] = [];
  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      if (Array.isArray(change.value?.messages)) {
        messages.push(...change.value.messages);
      }
    }
  }

  if (messages.length === 0) {
    diagnostics.lastOutcome = "non_message_event";
    return;
  }

  for (const msg of messages) {
    const msgId = typeof msg.id === "string" ? msg.id : "";
    const from = typeof msg.from === "string" ? msg.from.replace(/[^\d]/g, "") : "";
    if (!from || !msgId) continue;
    if (markProcessed(msgId)) continue;
    diagnostics.lastMessageType = typeof msg.type === "string" ? msg.type : "unknown";

    if (!checkRateLimit(from)) {
      await sendWhatsAppText(
        from,
        "You have sent several checks in the last minute. Please wait a moment and try again. For urgent fraud, call 1930."
      ).catch((e) => console.error("[SatarkAI WA rate-limit reply]", e instanceof Error ? e.message : e));
      continue;
    }

    try {
      let inputType: InputMode | null = null;
      let text = "";
      let mediaBase64 = "";
      let mediaMimeType = "";

      if (msg.type === "text" && msg.text?.body?.trim()) {
        inputType = "text";
        text = msg.text.body.trim().slice(0, 6000);
      } else if (msg.type === "image" && msg.image?.id) {
        inputType = "image";
        text = msg.image.caption?.trim().slice(0, 1000) || "";
        const downloaded = await downloadWhatsAppMedia(msg.image.id, "image");
        mediaBase64 = downloaded.base64;
        mediaMimeType = downloaded.mimeType;
      } else if ((msg.type === "audio" && msg.audio?.id) || (msg.type === "voice" && msg.voice?.id)) {
        inputType = "audio";
        const mediaId = msg.audio?.id || msg.voice?.id || "";
        const downloaded = await downloadWhatsAppMedia(mediaId, "audio");
        mediaBase64 = downloaded.base64;
        mediaMimeType = downloaded.mimeType;
      } else {
        await sendWhatsAppText(
          from,
          "Send or forward a suspicious *link*, *SMS/message*, *screenshot*, or *voice note* and SatarkAI will check if it is a scam.\n\nIf money was just taken or someone is threatening you, hang up and call *1930* right away."
        );
        continue;
      }

      const result = await runTriage({
        inputType,
        text,
        mediaBase64,
        mediaMimeType,
        lang: "en",
      });

      const reply = formatVerdictMessage(result, text);
      await sendWhatsAppText(from, reply);
      diagnostics.sentCount += 1;
      diagnostics.lastOutcome = `replied_${result.verdict.toLowerCase()}`;
      diagnostics.lastError = null;
    } catch (err) {
      const msgText = err instanceof Error ? err.message : String(err);
      diagnostics.lastOutcome = "error";
      // Sanitize error summary before storing (never keep URLs/tokens)
      diagnostics.lastError = msgText.replace(/Bearer\s+\S+/gi, "Bearer [redacted]").slice(0, 180);
      console.error("[SatarkAI WA message error]", diagnostics.lastError);
      await sendWhatsAppText(
        from,
        "🟡 We could not finish checking that item right now. Do not click links, share any OTP, or transfer money. For urgent fraud help, call *1930*."
      ).catch(() => {});
    }
  }
}
