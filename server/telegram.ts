import crypto from "crypto";
import { matchHelplines } from "../shared/helplines.ts";
import type { InputMode, PreferredLang, TriageResult } from "../shared/types.ts";
import { normalizeMimeType, runTriage } from "./triage.ts";
import { synthesizeVerdictSpeech } from "./tts.ts";

export type TelegramVoiceLang = "te" | "hi" | "en" | "off";

const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
const MAX_PROCESSED_UPDATES = 500;
const MAX_CACHED_RESULTS = 200;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 10;

const processedUpdateIds = new Set<number>();
const chatTimestamps = new Map<number, number[]>();
const chatLanguages = new Map<number, PreferredLang>();
const chatVoiceLanguages = new Map<number, TelegramVoiceLang>();
const lastChatResult = new Map<number, TriageResult>();

const diagnostics = {
  receivedCount: 0,
  rejectedCount: 0,
  sentCount: 0,
  voiceSentCount: 0,
  lastUpdateAt: null as string | null,
  lastMessageType: null as string | null,
  lastOutcome: "waiting" as string,
  lastError: null as string | null,
};

let cachedBotUsername: string | null = null;

export async function getPublicTelegramBotUsername(): Promise<string | null> {
  if (cachedBotUsername) return cachedBotUsername;
  const envName = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "");
  if (envName) {
    cachedBotUsername = envName;
    return cachedBotUsername;
  }
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    if (!res.ok) return null;
    const json = (await res.json()) as { ok?: boolean; result?: { username?: string } };
    if (json.ok && json.result?.username) {
      cachedBotUsername = json.result.username;
      return cachedBotUsername;
    }
    return null;
  } catch {
    return null;
  }
}

export function getTelegramConfigStatus() {
  return {
    botTokenSet: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
    webhookSecretSet: Boolean(process.env.TELEGRAM_WEBHOOK_SECRET?.trim()),
    diagnostics: { ...diagnostics },
  };
}

export function recordTelegramRejection() {
  diagnostics.rejectedCount += 1;
  diagnostics.lastUpdateAt = new Date().toISOString();
  diagnostics.lastOutcome = "secret_rejected";
  diagnostics.lastError = "X-Telegram-Bot-Api-Secret-Token did not match TELEGRAM_WEBHOOK_SECRET";
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyTelegramSecret(providedHeader: string | undefined): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || "";
  if (!expected || !providedHeader) return false;
  return safeEqual(providedHeader.trim(), expected);
}

function checkRateLimit(chatId: number): boolean {
  const now = Date.now();
  const list = (chatTimestamps.get(chatId) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (list.length >= RATE_LIMIT_MAX_REQUESTS) {
    chatTimestamps.set(chatId, list);
    return false;
  }
  list.push(now);
  chatTimestamps.set(chatId, list);
  return true;
}

function markProcessed(updateId: number): boolean {
  if (processedUpdateIds.has(updateId)) return true;
  if (processedUpdateIds.size >= MAX_PROCESSED_UPDATES) {
    const oldest = processedUpdateIds.values().next().value;
    if (oldest !== undefined) processedUpdateIds.delete(oldest);
  }
  processedUpdateIds.add(updateId);
  return false;
}

function storeLastResult(chatId: number, result: TriageResult) {
  if (lastChatResult.size >= MAX_CACHED_RESULTS && !lastChatResult.has(chatId)) {
    const oldest = lastChatResult.keys().next().value;
    if (oldest !== undefined) lastChatResult.delete(oldest);
  }
  lastChatResult.set(chatId, result);
}

function getBotToken(): string {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() || "";
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN is not configured.");
  }
  return token;
}

function sanitizeErrorText(raw: string): string {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  let cleaned = raw;
  if (token) cleaned = cleaned.split(token).join("[redacted]");
  return cleaned.replace(/bot\d+:[A-Za-z0-9_-]+/g, "bot[redacted]").slice(0, 180);
}

async function telegramPostJson(method: string, payload: Record<string, unknown>): Promise<void> {
  const token = getBotToken();
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Telegram ${method} failed (${res.status}): ${sanitizeErrorText(text)}`);
  }
}

async function sendTelegramAudio(chatId: number, wavBuffer: Buffer, caption: string): Promise<void> {
  const token = getBotToken();
  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append("caption", caption.slice(0, 900));
  form.append("title", "SatarkAI Verdict");
  form.append("performer", "SatarkAI");
  form.append("audio", new Blob([new Uint8Array(wavBuffer)], { type: "audio/wav" }), "satarkai-verdict.wav");

  const res = await fetch(`https://api.telegram.org/bot${token}/sendAudio`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Telegram sendAudio failed (${res.status}): ${sanitizeErrorText(text)}`);
  }
}

function guessImageMime(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

function guessAudioMime(filePath: string, declared?: string): string {
  const normalized = normalizeMimeType(declared, "audio");
  if (normalized) return normalized;
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".oga") || lower.endsWith(".ogg") || lower.endsWith(".opus")) return "audio/ogg";
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".wav")) return "audio/wav";
  if (lower.endsWith(".m4a") || lower.endsWith(".mp4")) return "audio/mp4";
  return "audio/ogg";
}

async function downloadTelegramFile(
  fileId: string,
  expectedType: "image" | "audio",
  declaredMime?: string
): Promise<{ base64: string; mimeType: string }> {
  const token = getBotToken();
  const metaRes = await fetch(
    `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`
  );
  if (!metaRes.ok) {
    throw new Error(`Telegram getFile failed (${metaRes.status}).`);
  }
  const metaJson = (await metaRes.json()) as {
    ok?: boolean;
    result?: { file_path?: string; file_size?: number };
  };
  const filePath = metaJson.result?.file_path || "";
  if (!metaJson.ok || !filePath || filePath.includes("..") || filePath.startsWith("/")) {
    throw new Error("Telegram returned an invalid file path.");
  }
  if (typeof metaJson.result?.file_size === "number" && metaJson.result.file_size > MAX_MEDIA_BYTES) {
    throw new Error("File is larger than the 10 MB limit.");
  }

  const binRes = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`);
  if (!binRes.ok) {
    throw new Error(`Could not download Telegram file (${binRes.status}).`);
  }
  const buf = await binRes.arrayBuffer();
  if (buf.byteLength === 0 || buf.byteLength > MAX_MEDIA_BYTES) {
    throw new Error("Downloaded file is empty or exceeds 10 MB.");
  }

  const mimeType =
    expectedType === "image"
      ? guessImageMime(filePath)
      : guessAudioMime(filePath, declaredMime);

  return {
    base64: Buffer.from(buf).toString("base64"),
    mimeType,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildVoicePreferenceKeyboard(current: TelegramVoiceLang) {
  const mark = (id: TelegramVoiceLang, label: string) =>
    current === id ? `✓ ${label}` : label;
  return {
    inline_keyboard: [
      [
        { text: mark("te", "తెలుగు (Telugu)"), callback_data: "setlang:te" },
        { text: mark("hi", "हिन्दी (Hindi)"), callback_data: "setlang:hi" },
      ],
      [
        { text: mark("en", "English Voice"), callback_data: "setlang:en" },
        { text: mark("off", "Text Only"), callback_data: "setlang:off" },
      ],
    ],
  };
}

function buildVerdictVoiceKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: "🔊 తెలుగు", callback_data: "play:te" },
        { text: "🔊 हिन्दी", callback_data: "play:hi" },
        { text: "🔊 English", callback_data: "play:en" },
      ],
      [{ text: "🌐 Change Voice Language", callback_data: "open:lang" }],
    ],
  };
}

function getVoiceLangLabel(lang: TelegramVoiceLang): string {
  if (lang === "te") return "Telugu (తెలుగు)";
  if (lang === "hi") return "Hindi (हिन्दी)";
  if (lang === "en") return "English";
  return "Text only (voice off)";
}

function getSpokenTextForLang(result: TriageResult, lang: "te" | "hi" | "en"): string {
  if (lang === "te") return result.spoken_te;
  if (lang === "hi") return result.spoken_hi;
  const firstAction = result.do_now[0] ? ` ${result.do_now[0]}` : "";
  return `${result.headline}.${firstAction}`.replace(/\.\./g, ".").trim();
}

function getAudioCaption(lang: "te" | "hi" | "en"): string {
  if (lang === "te") return "🔊 తెలుగు ఆడియో సమాధానం (Telugu spoken verdict)";
  if (lang === "hi") return "🔊 हिंदी ऑडियो जवाब (Hindi spoken verdict)";
  return "🔊 English spoken verdict";
}

async function sendSpokenVerdict(chatId: number, result: TriageResult, lang: "te" | "hi" | "en") {
  const spokenText = getSpokenTextForLang(result, lang);
  if (!spokenText) return;
  await telegramPostJson("sendChatAction", { chat_id: chatId, action: "upload_voice" }).catch(() => {});
  const wav = await synthesizeVerdictSpeech({ text: spokenText, lang });
  await sendTelegramAudio(chatId, wav, getAudioCaption(lang));
  diagnostics.voiceSentCount += 1;
}

async function sendLanguagePicker(chatId: number) {
  const current = chatVoiceLanguages.get(chatId) || "te";
  await telegramPostJson("sendMessage", {
    chat_id: chatId,
    parse_mode: "HTML",
    reply_markup: buildVoicePreferenceKeyboard(current),
    text: [
      "<b>Choose your voice language</b>",
      `Current setting: <b>${escapeHtml(getVoiceLangLabel(current))}</b>`,
      "",
      "Tap a button below so SatarkAI always reads verdicts aloud in the language you understand best.",
    ].join("\n"),
  });
}

function formatTelegramVerdictHtml(result: TriageResult, hintText: string): string {
  const badge =
    result.verdict === "RED"
      ? "🔴 <b>LIKELY SCAM (RED)</b>"
      : result.verdict === "AMBER"
        ? "🟡 <b>VERIFY FIRST (AMBER)</b>"
        : "🟢 <b>LOOKS GENUINE (GREEN)</b>";

  const confidencePct = Math.round(result.confidence * 100);
  const lines: string[] = [
    badge,
    `<b>${escapeHtml(result.headline)}</b>`,
    `${escapeHtml(result.scam_type)} · ${confidencePct}% confidence${result.escalated ? " · Double-checked" : ""}`,
  ];

  if (result.reasons.length > 0) {
    lines.push("", "<b>Why:</b>");
    for (const reason of result.reasons) {
      lines.push(`• ${escapeHtml(reason)}`);
    }
  }

  if (result.do_now.length > 0) {
    lines.push("", "<b>Do this right now:</b>");
    result.do_now.forEach((step, idx) => {
      lines.push(`${idx + 1}. ${escapeHtml(step)}`);
    });
  }

  if (result.verdict === "RED" || result.verdict === "AMBER") {
    const callbacks = matchHelplines(result.matched_entities, hintText).slice(0, 3);
    lines.push("", "<b>Official numbers to call:</b>");
    for (const c of callbacks) {
      lines.push(`• ${escapeHtml(c.shortName)}: <code>${escapeHtml(c.displayNumber)}</code>`);
    }
    lines.push("• Online report: https://cybercrime.gov.in");
  }

  if (result.spoken_te) {
    lines.push("", `<b>తెలుగు:</b> ${escapeHtml(result.spoken_te)}`);
  }
  if (result.spoken_hi) {
    lines.push("", `<b>हिन्दी:</b> ${escapeHtml(result.spoken_hi)}`);
  }

  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl.startsWith("https://")) {
    lines.push("", `Full app: ${escapeHtml(appUrl)}`);
  }

  return lines.join("\n").slice(0, 4000);
}

interface TelegramPhotoSize {
  file_id?: string;
  file_size?: number;
}

interface TelegramMessage {
  message_id?: number;
  chat?: { id?: number };
  text?: string;
  caption?: string;
  photo?: TelegramPhotoSize[];
  voice?: { file_id?: string; mime_type?: string };
  audio?: { file_id?: string; mime_type?: string };
  document?: { file_id?: string; mime_type?: string };
}

interface TelegramCallbackQuery {
  id?: string;
  data?: string;
  message?: {
    message_id?: number;
    chat?: { id?: number };
  };
}

export interface TelegramUpdate {
  update_id?: number;
  message?: TelegramMessage;
  edited_message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

async function handleCallbackQuery(query: TelegramCallbackQuery): Promise<void> {
  const queryId = typeof query.id === "string" ? query.id : "";
  const data = typeof query.data === "string" ? query.data : "";
  const chatId = query.message?.chat?.id;
  const messageId = query.message?.message_id;

  if (!queryId || typeof chatId !== "number") return;
  diagnostics.lastMessageType = "callback";

  if (data === "open:lang") {
    await telegramPostJson("answerCallbackQuery", { callback_query_id: queryId }).catch(() => {});
    await sendLanguagePicker(chatId);
    diagnostics.sentCount += 1;
    diagnostics.lastOutcome = "opened_lang_picker";
    return;
  }

  if (data.startsWith("setlang:")) {
    const choice = data.slice("setlang:".length) as TelegramVoiceLang;
    if (choice !== "te" && choice !== "hi" && choice !== "en" && choice !== "off") {
      await telegramPostJson("answerCallbackQuery", { callback_query_id: queryId }).catch(() => {});
      return;
    }

    chatVoiceLanguages.set(chatId, choice);
    if (choice !== "off") {
      chatLanguages.set(chatId, choice);
    }

    const label = getVoiceLangLabel(choice);
    await telegramPostJson("answerCallbackQuery", {
      callback_query_id: queryId,
      text: `Voice set to ${label}`,
    }).catch(() => {});

    const confirmText =
      choice === "te"
        ? "✓ <b>తెలుగు (Telugu)</b> ఎంచుకోబడింది. ఇకపై ప్రతి సమాధానం తెలుగు ఆడియోతో వస్తుంది."
        : choice === "hi"
          ? "✓ <b>हिन्दी (Hindi)</b> चुनी गई। अब हर जवाब हिंदी ऑडियो के साथ आएगा।"
          : choice === "en"
            ? "✓ <b>English Voice</b> selected. Replies will include a calm English audio verdict."
            : "✓ <b>Text only</b> selected. SatarkAI will send written verdicts only.";

    if (typeof messageId === "number") {
      await telegramPostJson("editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        parse_mode: "HTML",
        text: confirmText,
        reply_markup: buildVoicePreferenceKeyboard(choice),
      }).catch(() => {});
    } else {
      await telegramPostJson("sendMessage", {
        chat_id: chatId,
        parse_mode: "HTML",
        text: confirmText,
      });
    }

    diagnostics.sentCount += 1;
    diagnostics.lastOutcome = `voice_pref_${choice}`;
    diagnostics.lastError = null;
    return;
  }

  if (data.startsWith("play:")) {
    const target = data.slice("play:".length);
    if (target !== "te" && target !== "hi" && target !== "en") {
      await telegramPostJson("answerCallbackQuery", { callback_query_id: queryId }).catch(() => {});
      return;
    }

    if (!checkRateLimit(chatId)) {
      await telegramPostJson("answerCallbackQuery", {
        callback_query_id: queryId,
        text: "Please wait a moment before requesting another voice clip.",
        show_alert: false,
      }).catch(() => {});
      return;
    }

    const cached = lastChatResult.get(chatId);
    if (!cached) {
      await telegramPostJson("answerCallbackQuery", {
        callback_query_id: queryId,
        text: "Forward a message or link first to hear its voice verdict.",
        show_alert: true,
      }).catch(() => {});
      return;
    }

    // Save their latest tap as their preferred voice language too
    chatVoiceLanguages.set(chatId, target);
    chatLanguages.set(chatId, target);

    await telegramPostJson("answerCallbackQuery", {
      callback_query_id: queryId,
      text: `Preparing ${getVoiceLangLabel(target)} voice...`,
    }).catch(() => {});

    try {
      await sendSpokenVerdict(chatId, cached, target);
      diagnostics.lastOutcome = `played_${target}`;
      diagnostics.lastError = null;
    } catch (ttsErr) {
      const cleaned = sanitizeErrorText(ttsErr instanceof Error ? ttsErr.message : String(ttsErr));
      diagnostics.lastError = cleaned;
      console.error("[SatarkAI TG callback voice error]", cleaned);
      await telegramPostJson("sendMessage", {
        chat_id: chatId,
        text: "Could not play the audio verdict right now. Please read the summary above.",
      }).catch(() => {});
    }
    return;
  }

  await telegramPostJson("answerCallbackQuery", { callback_query_id: queryId }).catch(() => {});
}

export async function processTelegramUpdate(update: TelegramUpdate): Promise<void> {
  diagnostics.receivedCount += 1;
  diagnostics.lastUpdateAt = new Date().toISOString();

  if (typeof update.update_id === "number" && markProcessed(update.update_id)) {
    return;
  }

  if (update.callback_query) {
    await handleCallbackQuery(update.callback_query);
    return;
  }

  const msg = update.message || update.edited_message;
  const chatId = msg?.chat?.id;
  if (!msg || typeof chatId !== "number") {
    diagnostics.lastOutcome = "non_message_event";
    return;
  }

  const rawText = (msg.text || "").trim();
  const lowerCmd = rawText.toLowerCase().split(/\s+/)[0] || "";

  // Commands (zero Gemini call needed)
  if (lowerCmd === "/start" || lowerCmd === "/help") {
    diagnostics.lastMessageType = "command";
    const currentVoice = chatVoiceLanguages.get(chatId) || "te";
    await telegramPostJson("sendMessage", {
      chat_id: chatId,
      parse_mode: "HTML",
      reply_markup: buildVoicePreferenceKeyboard(currentVoice),
      text: [
        "<b>Welcome to SatarkAI</b>",
        "Forward or send any suspicious:",
        "• Link, SMS, WhatsApp text, or UPI ID",
        "• Screenshot or payment QR image",
        "• Voice note or call recording",
        "",
        "You’ll get a calm <b>RED / AMBER / GREEN</b> verdict with next steps, verified official callback numbers (<code>1930</code>), and a spoken audio readout.",
        "",
        "<b>Tap your preferred voice language below:</b>",
      ].join("\n"),
    });
    diagnostics.sentCount += 1;
    diagnostics.lastOutcome = "sent_welcome";
    diagnostics.lastError = null;
    return;
  }

  if (lowerCmd === "/lang" || lowerCmd === "/language" || lowerCmd === "/voice") {
    diagnostics.lastMessageType = "command";
    await sendLanguagePicker(chatId);
    diagnostics.sentCount += 1;
    diagnostics.lastOutcome = "opened_lang_picker";
    diagnostics.lastError = null;
    return;
  }

  if (lowerCmd === "/te" || lowerCmd === "/hi" || lowerCmd === "/en" || lowerCmd === "/mute") {
    const selected: TelegramVoiceLang =
      lowerCmd === "/te" ? "te" : lowerCmd === "/hi" ? "hi" : lowerCmd === "/en" ? "en" : "off";
    chatVoiceLanguages.set(chatId, selected);
    if (selected !== "off") chatLanguages.set(chatId, selected);
    await telegramPostJson("sendMessage", {
      chat_id: chatId,
      parse_mode: "HTML",
      reply_markup: buildVoicePreferenceKeyboard(selected),
      text: `✓ Voice preference updated to <b>${escapeHtml(getVoiceLangLabel(selected))}</b>.`,
    });
    diagnostics.sentCount += 1;
    diagnostics.lastOutcome = `voice_pref_${selected}`;
    return;
  }

  if (!checkRateLimit(chatId)) {
    await telegramPostJson("sendMessage", {
      chat_id: chatId,
      text: "You have sent several checks in the last minute. Please wait a moment and try again. For urgent fraud, call 1930.",
    }).catch(() => {});
    return;
  }

  const preferredLang = chatLanguages.get(chatId) || "en";
  const preferredVoice = chatVoiceLanguages.get(chatId) || "te";

  try {
    let inputType: InputMode | null = null;
    let text = "";
    let mediaBase64 = "";
    let mediaMimeType = "";

    if (Array.isArray(msg.photo) && msg.photo.length > 0) {
      inputType = "image";
      diagnostics.lastMessageType = "photo";
      text = (msg.caption || "").trim().slice(0, 1000);
      const largest = msg.photo[msg.photo.length - 1];
      if (!largest?.file_id) throw new Error("Missing photo file_id.");
      const downloaded = await downloadTelegramFile(largest.file_id, "image");
      mediaBase64 = downloaded.base64;
      mediaMimeType = downloaded.mimeType;
    } else if (msg.voice?.file_id) {
      inputType = "audio";
      diagnostics.lastMessageType = "voice";
      text = (msg.caption || "").trim().slice(0, 1000);
      const downloaded = await downloadTelegramFile(msg.voice.file_id, "audio", msg.voice.mime_type);
      mediaBase64 = downloaded.base64;
      mediaMimeType = downloaded.mimeType;
    } else if (msg.audio?.file_id) {
      inputType = "audio";
      diagnostics.lastMessageType = "audio";
      text = (msg.caption || "").trim().slice(0, 1000);
      const downloaded = await downloadTelegramFile(msg.audio.file_id, "audio", msg.audio.mime_type);
      mediaBase64 = downloaded.base64;
      mediaMimeType = downloaded.mimeType;
    } else if (msg.document?.file_id && msg.document.mime_type) {
      const mime = msg.document.mime_type.toLowerCase();
      if (mime.startsWith("image/")) {
        inputType = "image";
        diagnostics.lastMessageType = "image_doc";
        text = (msg.caption || "").trim().slice(0, 1000);
        const downloaded = await downloadTelegramFile(msg.document.file_id, "image", mime);
        mediaBase64 = downloaded.base64;
        mediaMimeType = downloaded.mimeType;
      } else if (mime.startsWith("audio/")) {
        inputType = "audio";
        diagnostics.lastMessageType = "audio_doc";
        text = (msg.caption || "").trim().slice(0, 1000);
        const downloaded = await downloadTelegramFile(msg.document.file_id, "audio", mime);
        mediaBase64 = downloaded.base64;
        mediaMimeType = downloaded.mimeType;
      }
    } else if (rawText) {
      inputType = "text";
      diagnostics.lastMessageType = "text";
      text = rawText.slice(0, 6000);
    }

    if (!inputType) {
      await telegramPostJson("sendMessage", {
        chat_id: chatId,
        text: "Forward a suspicious link, message, screenshot, or voice note and SatarkAI will check if it is a scam. For urgent fraud, call 1930.",
      });
      return;
    }

    await telegramPostJson("sendChatAction", {
      chat_id: chatId,
      action: "typing",
    }).catch(() => {});

    const result = await runTriage({
      inputType,
      text,
      mediaBase64,
      mediaMimeType,
      lang: preferredLang,
    });

    storeLastResult(chatId, result);

    const htmlReply = formatTelegramVerdictHtml(result, text);
    await telegramPostJson("sendMessage", {
      chat_id: chatId,
      text: htmlReply,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      reply_markup: buildVerdictVoiceKeyboard(),
    });

    diagnostics.sentCount += 1;
    diagnostics.lastOutcome = `replied_${result.verdict.toLowerCase()}`;
    diagnostics.lastError = null;

    if (preferredVoice !== "off") {
      try {
        await sendSpokenVerdict(chatId, result, preferredVoice);
      } catch (ttsErr) {
        console.error(
          "[SatarkAI TG voice error]",
          sanitizeErrorText(ttsErr instanceof Error ? ttsErr.message : String(ttsErr))
        );
      }
    }
  } catch (err) {
    const cleaned = sanitizeErrorText(err instanceof Error ? err.message : String(err));
    diagnostics.lastOutcome = "error";
    diagnostics.lastError = cleaned;
    console.error("[SatarkAI TG message error]", cleaned);
    await telegramPostJson("sendMessage", {
      chat_id: chatId,
      text: "🟡 We could not finish checking that item right now. Do not click links, share any OTP, or transfer money. For urgent fraud help, call 1930.",
    }).catch(() => {});
  }
}
