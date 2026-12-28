import { GoogleGenAI } from "@google/genai";
import type { InputMode, PreferredLang, TriageResult, Verdict } from "../shared/types.ts";

const TIER1_MODEL = "gemini-4-hydrogen";
const ESCALATION_THRESHOLD = 0.75;

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/aac",
  "audio/x-m4a",
  "audio/m4a",
  "audio/flac",
]);

const ALLOWED_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB decoded

const SYSTEM_INSTRUCTION = `You are SatarkAI, a calm, protective scam-triage expert built for Indian families and older adults (60+) who may be under stress from a suspicious call, WhatsApp message, screenshot, link, or UPI ID.

Your job is to evaluate PRESSURE PATTERNS and SOCIAL ENGINEERING — NOT simple keyword matching.
Code-mixing between Telugu, Hindi, and English in the same sentence is completely normal in India and is NEVER by itself a fraud signal.

How to assess audio calls:
- Listen directly to the caller's tone, urgency, intimidation, isolation demands ("do not tell your family", "stay on video"), authority impersonation (CBI, police, ED, court, customs, TRAI, RBI), scripted delivery, call-center room tone, or requests to transfer money to a "verification" / "safe" account.
- Recognize genuine calls: calm pacing, no threats, no secrecy demands, no OTP/PIN/money transfer demands, and directing you to visit your branch or official toll-free number.

How to assess screenshots & text/links/UPI IDs:
- Look for shortened/lookalike URLs (e.g., bit.ly, tinyurl, misspelled bank names, .xyz/.top domains pretending to be Indian banks or courier services).
- Look for UPI collect-request tricks claiming you must enter a UPI PIN to RECEIVE money or a refund (entering a PIN always SENDS money).
- Look for fake KYC/SIM-block/electricity-cut/parcel-seizure threats with artificial 1-to-2-hour deadlines.
- Look for genuine bank alerts (read-only balance/transaction alerts that share NO phishing links and ask for NO OTP/PIN/transfers) — mark those GREEN so you do not scare users with false alarms!

Verdict calibration (critical — avoid marking everything RED):
- RED: Clear scam pressure pattern, phishing link, fake authority/digital arrest demand, OTP/PIN theft, or fraudulent collect request.
- AMBER: Ambiguous, incomplete, unintelligible audio/image, unfamiliar sender asking for personal/financial action, or mild suspicion where the user should hang up and verify via an official number.
- GREEN: Clearly benign/informational (e.g., standard bank transaction SMS with no suspicious link and no request for money/OTP/PIN, normal personal conversation, or verified official communication).

Response style rules:
- Write for a 60-year-old who may be frightened right now. Be calm, clear, and direct. Never use technical jargon.
- Keep "headline" short (6 to 12 plain words).
- Keep "reasons" to at most 3 short, specific observations grounded in the input.
- Keep "do_now" to 3 or 4 concrete actions to take in the next 60 seconds.
- Always write "spoken_te" as exactly TWO short, natural spoken Telugu sentences (Telugu script) summarizing the verdict and the single most important next step.
- Always write "spoken_hi" as exactly TWO short, natural spoken Hindi sentences (Devanagari script) summarizing the verdict and the single most important next step.
- Populate "matched_entities" with any Indian bank, UPI app, agency, or courier names mentioned (e.g., "SBI", "HDFC", "ICICI", "PhonePe", "Google Pay", "Paytm", "RBI", "Police", "CBI", "FedEx").
- Populate "complaint_summary" with a concise, factual 2–3 sentence narrative suitable for pasting into cybercrime.gov.in (do not invent phone numbers or account numbers that were not provided).
- Calibrate "confidence" honestly between 0 and 1. Use values below 0.75 whenever audio is noisy, context is missing, or the message could plausibly be legitimate.`;

const TRIAGE_SCHEMA = {
  type: "object",
  properties: {
    verdict: {
      type: "string",
      enum: ["RED", "AMBER", "GREEN"],
      description: "RED for likely scam, AMBER for uncertain/verify first, GREEN for likely genuine.",
    },
    scam_type: {
      type: "string",
      description:
        "Short category label such as 'Digital Arrest', 'Fake KYC', 'Courier / Customs Seizure', 'UPI Refund / Phishing', 'Bank / OTP Impersonation', 'Job / Investment Trap', 'Likely Genuine', or 'Unclear / Insufficient Info'.",
    },
    confidence: {
      type: "number",
      description: "Honest confidence score between 0 and 1.",
    },
    headline: {
      type: "string",
      description: "Short, reassuring plain-language verdict headline (6-12 words).",
    },
    reasons: {
      type: "array",
      items: { type: "string" },
      description: "Up to 3 short specific reasons explaining the verdict.",
    },
    do_now: {
      type: "array",
      items: { type: "string" },
      description: "3 to 4 concrete plain-language actions for the next 60 seconds.",
    },
    spoken_te: {
      type: "string",
      description: "Exactly two short natural spoken Telugu sentences (Telugu script).",
    },
    spoken_hi: {
      type: "string",
      description: "Exactly two short natural spoken Hindi sentences (Devanagari script).",
    },
    matched_entities: {
      type: "array",
      items: { type: "string" },
      description: "Names of Indian banks, UPI apps, couriers, or agencies mentioned.",
    },
    complaint_summary: {
      type: "string",
      description: "Concise factual 2-3 sentence summary suitable for cybercrime.gov.in complaint draft.",
    },
  },
  required: [
    "verdict",
    "scam_type",
    "confidence",
    "headline",
    "reasons",
    "do_now",
    "spoken_te",
    "spoken_hi",
    "matched_entities",
    "complaint_summary",
  ],
};

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    const err = new Error("GEMINI_API_KEY is not configured on the server.");
    (err as Error & { status?: number }).status = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

export function normalizeMimeType(rawMime: string | undefined, inputType: InputMode): string {
  const cleaned = (rawMime || "").split(";")[0].trim().toLowerCase();
  if (inputType === "audio") {
    if (cleaned === "audio/mp3") return "audio/mpeg";
    if (cleaned === "audio/x-m4a" || cleaned === "audio/m4a") return "audio/mp4";
    if (ALLOWED_AUDIO_MIMES.has(cleaned)) return cleaned;
    return "";
  }
  if (inputType === "image") {
    if (cleaned === "image/jpg") return "image/jpeg";
    if (ALLOWED_IMAGE_MIMES.has(cleaned)) return cleaned;
    return "";
  }
  return "";
}

export function validateBase64Media(base64Raw: string): { valid: boolean; data: string; byteLength: number } {
  // Strip optional data URL prefix if sent
  const stripped = base64Raw.includes(",") ? base64Raw.slice(base64Raw.indexOf(",") + 1) : base64Raw;
  const compact = stripped.replace(/\s+/g, "");
  if (!compact || !/^[A-Za-z0-9+/=]+$/.test(compact)) {
    return { valid: false, data: "", byteLength: 0 };
  }
  const byteLength = Buffer.byteLength(compact, "base64");
  if (byteLength === 0 || byteLength > MAX_MEDIA_BYTES) {
    return { valid: false, data: "", byteLength };
  }
  return { valid: true, data: compact, byteLength };
}

interface RawModelOutput {
  verdict?: string;
  scam_type?: string;
  confidence?: number;
  headline?: string;
  reasons?: unknown;
  do_now?: unknown;
  spoken_te?: string;
  spoken_hi?: string;
  matched_entities?: unknown;
  complaint_summary?: string;
}

function sanitizeStringArray(value: unknown, maxItems: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, maxItems);
}

function normalizeModelOutput(
  parsed: RawModelOutput,
  inputMode: InputMode,
  escalated: boolean
): TriageResult {
  const verdictRaw = typeof parsed.verdict === "string" ? parsed.verdict.toUpperCase() : "AMBER";
  const verdict: Verdict = verdictRaw === "RED" || verdictRaw === "GREEN" ? verdictRaw : "AMBER";

  const confidenceRaw = typeof parsed.confidence === "number" && Number.isFinite(parsed.confidence)
    ? parsed.confidence
    : 0.5;
  const confidence = Math.max(0, Math.min(1, Number(confidenceRaw.toFixed(2))));

  return {
    verdict,
    scam_type:
      typeof parsed.scam_type === "string" && parsed.scam_type.trim()
        ? parsed.scam_type.trim()
        : verdict === "GREEN"
          ? "Likely Genuine"
          : "Unclear / Insufficient Info",
    confidence,
    headline:
      typeof parsed.headline === "string" && parsed.headline.trim()
        ? parsed.headline.trim()
        : verdict === "RED"
          ? "Stop and do not send money or share any OTP."
          : verdict === "GREEN"
            ? "This looks safe, but stay careful."
            : "Unclear — hang up and verify using an official number.",
    reasons: sanitizeStringArray(parsed.reasons, 3),
    do_now: sanitizeStringArray(parsed.do_now, 4),
    spoken_te: typeof parsed.spoken_te === "string" ? parsed.spoken_te.trim() : "",
    spoken_hi: typeof parsed.spoken_hi === "string" ? parsed.spoken_hi.trim() : "",
    matched_entities: sanitizeStringArray(parsed.matched_entities, 6),
    complaint_summary:
      typeof parsed.complaint_summary === "string" ? parsed.complaint_summary.trim() : "",
    escalated,
    model_used: escalated ? `${TIER1_MODEL} (deep check)` : TIER1_MODEL,
    input_mode: inputMode,
    checked_at: new Date().toISOString(),
  };
}

function buildInputBlocks(params: {
  inputType: InputMode;
  text: string;
  mediaBase64: string;
  mediaMimeType: string;
  lang: PreferredLang;
  isEscalation: boolean;
  priorVerdict?: RawModelOutput;
}) {
  const langLabel =
    params.lang === "te" ? "Telugu" : params.lang === "hi" ? "Hindi" : "English";

  const instructionText = params.isEscalation
    ? `Perform a careful second-pass verification because the initial screening had lower confidence (${params.priorVerdict?.confidence ?? "low"}). Re-examine every cue for pressure tactics, subtle phishing, or false-positive risk on genuine bank/personal messages. User preferred display language: ${langLabel}. Keep "headline", "reasons", and "do_now" in clear plain ${langLabel === "English" ? "English" : `English (with natural ${langLabel} clarity where helpful)`}, and always provide both "spoken_te" (Telugu) and "spoken_hi" (Hindi).`
    : `Analyze this ${params.inputType} submission for Indian scam and pressure patterns. User preferred display language: ${langLabel}. Write "headline", "reasons", and "do_now" in plain ${langLabel === "English" ? "English" : `${langLabel} (using simple everyday words)`}, and ALWAYS populate both "spoken_te" (2 short Telugu sentences) and "spoken_hi" (2 short Hindi sentences).`;

  const blocks: Array<
    | { type: "text"; text: string }
    | { type: "audio"; mime_type: string; data: string }
    | { type: "image"; mime_type: string; data: string }
  > = [];

  if (params.inputType === "audio" && params.mediaBase64) {
    blocks.push({
      type: "audio",
      mime_type: params.mediaMimeType,
      data: params.mediaBase64,
    });
  } else if (params.inputType === "image" && params.mediaBase64) {
    blocks.push({
      type: "image",
      mime_type: params.mediaMimeType,
      data: params.mediaBase64,
    });
  }

  const combinedText = params.text
    ? `${instructionText}\n\nSubmitted note/content:\n${params.text}`
    : instructionText;

  blocks.push({ type: "text", text: combinedText });
  return blocks;
}

async function callModel(
  ai: GoogleGenAI,
  blocks: ReturnType<typeof buildInputBlocks>,
  thinkingLevel: "medium" | "high"
): Promise<RawModelOutput> {
  const interaction = await ai.interactions.create({
    model: TIER1_MODEL,
    system_instruction: SYSTEM_INSTRUCTION,
    input: blocks,
    generation_config: {
      thinking_level: thinkingLevel,
    },
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: TRIAGE_SCHEMA,
    },
    store: false,
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error("The model returned an empty response.");
  }

  try {
    return JSON.parse(rawText) as RawModelOutput;
  } catch {
    const match = rawText.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]) as RawModelOutput;
    }
    throw new Error("Could not parse structured verdict from model response.");
  }
}

export async function runTriage(params: {
  inputType: InputMode;
  text: string;
  mediaBase64: string;
  mediaMimeType: string;
  lang: PreferredLang;
}): Promise<TriageResult> {
  const ai = getClient();

  const initialBlocks = buildInputBlocks({
    ...params,
    isEscalation: false,
  });

  const firstPass = await callModel(ai, initialBlocks, "medium");
  const firstConfidence =
    typeof firstPass.confidence === "number" && Number.isFinite(firstPass.confidence)
      ? firstPass.confidence
      : 0.5;

  if (firstConfidence < ESCALATION_THRESHOLD) {
    try {
      const deepBlocks = buildInputBlocks({
        ...params,
        isEscalation: true,
        priorVerdict: firstPass,
      });
      const secondPass = await callModel(ai, deepBlocks, "high");
      return normalizeModelOutput(secondPass, params.inputType, true);
    } catch {
      // If second deep check fails transiently, still return the real first-pass assessment
      return normalizeModelOutput(firstPass, params.inputType, false);
    }
  }

  return normalizeModelOutput(firstPass, params.inputType, false);
}
