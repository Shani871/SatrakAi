// server.ts
import dotenv from "dotenv";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";

// server/triage.ts
import { GoogleGenAI } from "@google/genai";
var TIER1_MODEL = "gemini-4-hydrogen";
var ESCALATION_THRESHOLD = 0.75;
var ALLOWED_AUDIO_MIMES = /* @__PURE__ */ new Set([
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
  "audio/flac"
]);
var ALLOWED_IMAGE_MIMES = /* @__PURE__ */ new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif"
]);
var MAX_MEDIA_BYTES = 10 * 1024 * 1024;
var SYSTEM_INSTRUCTION = `You are SatarkAI, a calm, protective scam-triage expert built for Indian families and older adults (60+) who may be under stress from a suspicious call, WhatsApp message, screenshot, link, or UPI ID.

Your job is to evaluate PRESSURE PATTERNS and SOCIAL ENGINEERING \u2014 NOT simple keyword matching.
Code-mixing between Telugu, Hindi, and English in the same sentence is completely normal in India and is NEVER by itself a fraud signal.

How to assess audio calls:
- Listen directly to the caller's tone, urgency, intimidation, isolation demands ("do not tell your family", "stay on video"), authority impersonation (CBI, police, ED, court, customs, TRAI, RBI), scripted delivery, call-center room tone, or requests to transfer money to a "verification" / "safe" account.
- Recognize genuine calls: calm pacing, no threats, no secrecy demands, no OTP/PIN/money transfer demands, and directing you to visit your branch or official toll-free number.

How to assess screenshots & text/links/UPI IDs:
- Look for shortened/lookalike URLs (e.g., bit.ly, tinyurl, misspelled bank names, .xyz/.top domains pretending to be Indian banks or courier services).
- Look for UPI collect-request tricks claiming you must enter a UPI PIN to RECEIVE money or a refund (entering a PIN always SENDS money).
- Look for fake KYC/SIM-block/electricity-cut/parcel-seizure threats with artificial 1-to-2-hour deadlines.
- Look for genuine bank alerts (read-only balance/transaction alerts that share NO phishing links and ask for NO OTP/PIN/transfers) \u2014 mark those GREEN so you do not scare users with false alarms!

Verdict calibration (critical \u2014 avoid marking everything RED):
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
- Populate "complaint_summary" with a concise, factual 2\u20133 sentence narrative suitable for pasting into cybercrime.gov.in (do not invent phone numbers or account numbers that were not provided).
- Calibrate "confidence" honestly between 0 and 1. Use values below 0.75 whenever audio is noisy, context is missing, or the message could plausibly be legitimate.`;
var TRIAGE_SCHEMA = {
  type: "object",
  properties: {
    verdict: {
      type: "string",
      enum: ["RED", "AMBER", "GREEN"],
      description: "RED for likely scam, AMBER for uncertain/verify first, GREEN for likely genuine."
    },
    scam_type: {
      type: "string",
      description: "Short category label such as 'Digital Arrest', 'Fake KYC', 'Courier / Customs Seizure', 'UPI Refund / Phishing', 'Bank / OTP Impersonation', 'Job / Investment Trap', 'Likely Genuine', or 'Unclear / Insufficient Info'."
    },
    confidence: {
      type: "number",
      description: "Honest confidence score between 0 and 1."
    },
    headline: {
      type: "string",
      description: "Short, reassuring plain-language verdict headline (6-12 words)."
    },
    reasons: {
      type: "array",
      items: { type: "string" },
      description: "Up to 3 short specific reasons explaining the verdict."
    },
    do_now: {
      type: "array",
      items: { type: "string" },
      description: "3 to 4 concrete plain-language actions for the next 60 seconds."
    },
    spoken_te: {
      type: "string",
      description: "Exactly two short natural spoken Telugu sentences (Telugu script)."
    },
    spoken_hi: {
      type: "string",
      description: "Exactly two short natural spoken Hindi sentences (Devanagari script)."
    },
    matched_entities: {
      type: "array",
      items: { type: "string" },
      description: "Names of Indian banks, UPI apps, couriers, or agencies mentioned."
    },
    complaint_summary: {
      type: "string",
      description: "Concise factual 2-3 sentence summary suitable for cybercrime.gov.in complaint draft."
    }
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
    "complaint_summary"
  ]
};
function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    const err = new Error("GEMINI_API_KEY is not configured on the server.");
    err.status = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  });
}
function normalizeMimeType(rawMime, inputType) {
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
function validateBase64Media(base64Raw) {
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
function sanitizeStringArray(value, maxItems) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === "string" && item.trim().length > 0).map((item) => item.trim()).slice(0, maxItems);
}
function normalizeModelOutput(parsed, inputMode, escalated) {
  const verdictRaw = typeof parsed.verdict === "string" ? parsed.verdict.toUpperCase() : "AMBER";
  const verdict = verdictRaw === "RED" || verdictRaw === "GREEN" ? verdictRaw : "AMBER";
  const confidenceRaw = typeof parsed.confidence === "number" && Number.isFinite(parsed.confidence) ? parsed.confidence : 0.5;
  const confidence = Math.max(0, Math.min(1, Number(confidenceRaw.toFixed(2))));
  return {
    verdict,
    scam_type: typeof parsed.scam_type === "string" && parsed.scam_type.trim() ? parsed.scam_type.trim() : verdict === "GREEN" ? "Likely Genuine" : "Unclear / Insufficient Info",
    confidence,
    headline: typeof parsed.headline === "string" && parsed.headline.trim() ? parsed.headline.trim() : verdict === "RED" ? "Stop and do not send money or share any OTP." : verdict === "GREEN" ? "This looks safe, but stay careful." : "Unclear \u2014 hang up and verify using an official number.",
    reasons: sanitizeStringArray(parsed.reasons, 3),
    do_now: sanitizeStringArray(parsed.do_now, 4),
    spoken_te: typeof parsed.spoken_te === "string" ? parsed.spoken_te.trim() : "",
    spoken_hi: typeof parsed.spoken_hi === "string" ? parsed.spoken_hi.trim() : "",
    matched_entities: sanitizeStringArray(parsed.matched_entities, 6),
    complaint_summary: typeof parsed.complaint_summary === "string" ? parsed.complaint_summary.trim() : "",
    escalated,
    model_used: escalated ? `${TIER1_MODEL} (deep check)` : TIER1_MODEL,
    input_mode: inputMode,
    checked_at: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function buildInputBlocks(params) {
  const langLabel = params.lang === "te" ? "Telugu" : params.lang === "hi" ? "Hindi" : "English";
  const instructionText = params.isEscalation ? `Perform a careful second-pass verification because the initial screening had lower confidence (${params.priorVerdict?.confidence ?? "low"}). Re-examine every cue for pressure tactics, subtle phishing, or false-positive risk on genuine bank/personal messages. User preferred display language: ${langLabel}. Keep "headline", "reasons", and "do_now" in clear plain ${langLabel === "English" ? "English" : `English (with natural ${langLabel} clarity where helpful)`}, and always provide both "spoken_te" (Telugu) and "spoken_hi" (Hindi).` : `Analyze this ${params.inputType} submission for Indian scam and pressure patterns. User preferred display language: ${langLabel}. Write "headline", "reasons", and "do_now" in plain ${langLabel === "English" ? "English" : `${langLabel} (using simple everyday words)`}, and ALWAYS populate both "spoken_te" (2 short Telugu sentences) and "spoken_hi" (2 short Hindi sentences).`;
  const blocks = [];
  if (params.inputType === "audio" && params.mediaBase64) {
    blocks.push({
      type: "audio",
      mime_type: params.mediaMimeType,
      data: params.mediaBase64
    });
  } else if (params.inputType === "image" && params.mediaBase64) {
    blocks.push({
      type: "image",
      mime_type: params.mediaMimeType,
      data: params.mediaBase64
    });
  }
  const combinedText = params.text ? `${instructionText}

Submitted note/content:
${params.text}` : instructionText;
  blocks.push({ type: "text", text: combinedText });
  return blocks;
}
async function callModel(ai, blocks, thinkingLevel) {
  const interaction = await ai.interactions.create({
    model: TIER1_MODEL,
    system_instruction: SYSTEM_INSTRUCTION,
    input: blocks,
    generation_config: {
      thinking_level: thinkingLevel
    },
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: TRIAGE_SCHEMA
    },
    store: false
  });
  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error("The model returned an empty response.");
  }
  try {
    return JSON.parse(rawText);
  } catch {
    const match = rawText.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]);
    }
    throw new Error("Could not parse structured verdict from model response.");
  }
}
async function runTriage(params) {
  const ai = getClient();
  const initialBlocks = buildInputBlocks({
    ...params,
    isEscalation: false
  });
  const firstPass = await callModel(ai, initialBlocks, "medium");
  const firstConfidence = typeof firstPass.confidence === "number" && Number.isFinite(firstPass.confidence) ? firstPass.confidence : 0.5;
  if (firstConfidence < ESCALATION_THRESHOLD) {
    try {
      const deepBlocks = buildInputBlocks({
        ...params,
        isEscalation: true,
        priorVerdict: firstPass
      });
      const secondPass = await callModel(ai, deepBlocks, "high");
      return normalizeModelOutput(secondPass, params.inputType, true);
    } catch {
      return normalizeModelOutput(firstPass, params.inputType, false);
    }
  }
  return normalizeModelOutput(firstPass, params.inputType, false);
}

// server/tts.ts
import { GoogleGenAI as GoogleGenAI2 } from "@google/genai";
var audioAi = new GoogleGenAI2({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build"
    }
  }
});
var TTS_MODEL = "gemini-3.8-flash-lite-tts";
var MAX_TTS_TEXT_LENGTH = 600;
var MAX_TTS_CACHE_ITEMS = 40;
var ttsCache = /* @__PURE__ */ new Map();
var demoAudioCache = /* @__PURE__ */ new Map();
var DEMO_AUDIO_CLIPS = [
  {
    id: "digital-arrest",
    label: "Digital Arrest call",
    category: "Likely scam sample",
    description: "Fake crime branch caller demanding secrecy and an urgent transfer.",
    language: "en-IN",
    voice: "Fenrir",
    style: "Urgent, stern, pressuring authority figure speaking briskly like a phone scammer",
    script: "Listen carefully, this is Inspector Verma from Mumbai Crime Branch. A FedEx parcel sent using your Aadhaar number has illegal items inside. Do not disconnect this call and do not inform your family members, otherwise we will freeze all your bank accounts today. Transfer two lakh rupees to our verification account right now to clear your name."
  },
  {
    id: "upi-refund",
    label: "UPI refund trap",
    category: "Likely scam sample",
    description: "Stranger pushing a collect request and asking for your UPI PIN.",
    language: "en-IN",
    voice: "Puck",
    style: "Fast-talking, overly friendly yet pushy caller rushing someone on the phone",
    script: "Hello sir, I accidentally sent fourteen thousand rupees to your PhonePe number just now. My mother is in the hospital, please help me quickly. I have sent a refund link request on your phone. Just open it and enter your four digit UPI PIN so the money comes back to me right away."
  },
  {
    id: "genuine-sbi",
    label: "Genuine bank reminder",
    category: "Safe control sample",
    description: "Calm informational call that asks for no OTP, PIN, or transfer.",
    language: "en-IN",
    voice: "Kore",
    style: "Calm, polite, unhurried, reassuring bank service executive",
    script: "Good morning, this is a courtesy call from your State Bank home branch. Your renewed debit card has arrived and is ready for collection during normal working hours. Please bring your passbook or ID proof when convenient. We will never ask for your OTP, PIN, or any money transfer over the phone. For any questions, call our official toll-free number 1800 1234."
  }
];
var DEMO_CLIP_MAP = new Map(
  DEMO_AUDIO_CLIPS.map((clip) => [clip.id, clip])
);
function assertApiKey() {
  if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
    const err = new Error("GEMINI_API_KEY is not configured on the server.");
    err.status = 500;
    throw err;
  }
}
async function synthesizeVerdictSpeech(params) {
  assertApiKey();
  const cleaned = params.text.trim().slice(0, MAX_TTS_TEXT_LENGTH);
  if (!cleaned) {
    const err = new Error("Text is required for speech playback.");
    err.status = 400;
    throw err;
  }
  const cacheKey = `${params.lang}:${cleaned}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) return cached;
  const locale = params.lang === "te" ? "te-IN" : "hi-IN";
  const voice = params.lang === "te" ? "Kore" : "Zephyr";
  const style = params.lang === "te" ? "Calm, warm, reassuring helper speaking slowly and clearly in Telugu for an older adult" : "Calm, warm, reassuring helper speaking slowly and clearly in Hindi for an older adult";
  const interaction = await audioAi.interactions.create({
    model: TTS_MODEL,
    input: [
      {
        type: "text",
        text: cleaned,
        annotations: [
          {
            type: "speech_metadata",
            style
          }
        ]
      }
    ],
    response_format: { type: "audio" },
    generation_config: {
      speech_config: [
        {
          language: locale,
          voice
        }
      ]
    },
    store: false
  });
  const base64Data = interaction.output_audio?.data;
  if (!base64Data) {
    throw new Error("No audio data was returned by the speech service.");
  }
  const wavBuffer = Buffer.from(base64Data, "base64");
  if (ttsCache.size >= MAX_TTS_CACHE_ITEMS) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey !== void 0) ttsCache.delete(oldestKey);
  }
  ttsCache.set(cacheKey, wavBuffer);
  return wavBuffer;
}
async function getDemoAudioBuffer(clipId) {
  const clip = DEMO_CLIP_MAP.get(clipId);
  if (!clip) return null;
  assertApiKey();
  const cached = demoAudioCache.get(clip.id);
  if (cached) return { buffer: cached, clip };
  const interaction = await audioAi.interactions.create({
    model: TTS_MODEL,
    input: [
      {
        type: "text",
        text: clip.script,
        annotations: [
          {
            type: "speech_metadata",
            style: clip.style
          }
        ]
      }
    ],
    response_format: { type: "audio" },
    generation_config: {
      speech_config: [
        {
          language: clip.language,
          voice: clip.voice
        }
      ]
    },
    store: false
  });
  const base64Data = interaction.output_audio?.data;
  if (!base64Data) {
    throw new Error("Could not generate demo call audio.");
  }
  const wavBuffer = Buffer.from(base64Data, "base64");
  demoAudioCache.set(clip.id, wavBuffer);
  return { buffer: wavBuffer, clip };
}

// server/whatsapp.ts
import crypto from "crypto";

// shared/helplines.ts
var OFFICIAL_HELPLINES = [
  {
    id: "cyber-1930",
    name: "National Cyber Crime Helpline",
    shortName: "Cyber Crime (1930)",
    number: "1930",
    displayNumber: "1930",
    category: "emergency",
    note: "Call immediately (24\xD77) to freeze stolen funds in financial fraud.",
    keywords: ["cyber", "police", "cbi", "ed", "digital arrest", "customs", "trai", "fraud", "scam", "arrest", "court"],
    website: "https://cybercrime.gov.in"
  },
  {
    id: "emergency-112",
    name: "Emergency Response Support System",
    shortName: "Police / Emergency (112)",
    number: "112",
    displayNumber: "112",
    category: "emergency",
    note: "Single national emergency number for immediate police or safety help.",
    keywords: ["police", "emergency", "threat", "extortion", "safety"]
  },
  {
    id: "elderline-14567",
    name: "Elderline \u2014 Senior Citizen Helpline",
    shortName: "Elderline (14567)",
    number: "14567",
    displayNumber: "14567",
    category: "government",
    note: "Free national helpline for guidance and emotional support for elders.",
    keywords: ["elder", "senior", "pension", "guidance", "help"]
  },
  {
    id: "rbi-14448",
    name: "Reserve Bank of India (RBI) Ombudsman",
    shortName: "RBI Ombudsman",
    number: "14448",
    displayNumber: "14448",
    category: "government",
    note: "Toll-free RBI grievance number. RBI never calls asking for money.",
    keywords: ["rbi", "reserve bank", "ombudsman", "verification account", "central bank"],
    website: "https://cms.rbi.org.in"
  },
  {
    id: "sbi",
    name: "State Bank of India (SBI)",
    shortName: "SBI",
    number: "18001234",
    displayNumber: "1800 1234",
    category: "bank",
    note: "Official 24\xD77 toll-free banking and unauthorized transaction helpline.",
    keywords: ["sbi", "state bank", "yono", "onlinesbi"],
    website: "https://www.onlinesbi.sbi"
  },
  {
    id: "hdfc",
    name: "HDFC Bank",
    shortName: "HDFC Bank",
    number: "18002026161",
    displayNumber: "1800 202 6161",
    category: "bank",
    note: "Official HDFC Bank customer care and card/account blocking.",
    keywords: ["hdfc", "netbanking hdfc"],
    website: "https://www.hdfcbank.com"
  },
  {
    id: "icici",
    name: "ICICI Bank",
    shortName: "ICICI Bank",
    number: "18001080",
    displayNumber: "1800 1080",
    category: "bank",
    note: "Official ICICI Bank toll-free helpline and fraud reporting.",
    keywords: ["icici", "imobile"],
    website: "https://www.icicibank.com"
  },
  {
    id: "axis",
    name: "Axis Bank",
    shortName: "Axis Bank",
    number: "18004195959",
    displayNumber: "1800 419 5959",
    category: "bank",
    note: "Official Axis Bank toll-free customer service and fraud desk.",
    keywords: ["axis"],
    website: "https://www.axisbank.com"
  },
  {
    id: "pnb",
    name: "Punjab National Bank (PNB)",
    shortName: "PNB",
    number: "18001800",
    displayNumber: "1800 1800",
    category: "bank",
    note: "Official 24\xD77 PNB toll-free helpline for KYC and fraud checks.",
    keywords: ["pnb", "punjab national"],
    website: "https://www.pnbindia.in"
  },
  {
    id: "bob",
    name: "Bank of Baroda",
    shortName: "Bank of Baroda",
    number: "18005700",
    displayNumber: "1800 5700",
    category: "bank",
    note: "Official toll-free support for Bank of Baroda account holders.",
    keywords: ["baroda", "bob", "bob world"],
    website: "https://www.bankofbaroda.in"
  },
  {
    id: "canara",
    name: "Canara Bank",
    shortName: "Canara Bank",
    number: "18001030",
    displayNumber: "1800 1030",
    category: "bank",
    note: "Official Canara Bank 24\xD77 helpline and debit card blocking.",
    keywords: ["canara"],
    website: "https://canarabank.com"
  },
  {
    id: "kotak",
    name: "Kotak Mahindra Bank",
    shortName: "Kotak Bank",
    number: "18602662666",
    displayNumber: "1860 266 2666",
    category: "bank",
    note: "Official Kotak Mahindra Bank phone banking and fraud desk.",
    keywords: ["kotak", "811"],
    website: "https://www.kotak.com"
  },
  {
    id: "union",
    name: "Union Bank of India",
    shortName: "Union Bank",
    number: "1800222244",
    displayNumber: "1800 222 244",
    category: "bank",
    note: "Official toll-free customer care for Union Bank of India.",
    keywords: ["union bank", "vyom"],
    website: "https://www.unionbankofindia.co.in"
  },
  {
    id: "indian-bank",
    name: "Indian Bank",
    shortName: "Indian Bank",
    number: "180042500000",
    displayNumber: "1800 425 00000",
    category: "bank",
    note: "Official toll-free helpline for Indian Bank and Allahabad Bank accounts.",
    keywords: ["indian bank", "allahabad bank"],
    website: "https://www.indianbank.in"
  },
  {
    id: "boi",
    name: "Bank of India",
    shortName: "Bank of India",
    number: "18001031906",
    displayNumber: "1800 103 1906",
    category: "bank",
    note: "Official Bank of India toll-free customer care and cyber fraud desk.",
    keywords: ["bank of india", "boi"],
    website: "https://bankofindia.co.in"
  },
  {
    id: "phonepe",
    name: "PhonePe Support",
    shortName: "PhonePe",
    number: "08068727374",
    displayNumber: "080 6872 7374",
    category: "upi",
    note: "Official PhonePe customer support for unauthorized UPI payments.",
    keywords: ["phonepe", "phone pe", "ybl", "ibl", "axl"],
    website: "https://support.phonepe.com"
  },
  {
    id: "gpay",
    name: "Google Pay India Support",
    shortName: "Google Pay",
    number: "18004190157",
    displayNumber: "1800 419 0157",
    category: "upi",
    note: "Official toll-free Google Pay India helpline. Never enter PIN to receive money.",
    keywords: ["google pay", "gpay", "okaxis", "okhdfcbank", "okicici", "oksbi"],
    website: "https://support.google.com/pay/india"
  },
  {
    id: "paytm",
    name: "Paytm Support",
    shortName: "Paytm",
    number: "01204456456",
    displayNumber: "0120 4456 456",
    category: "upi",
    note: "Official Paytm 24\xD77 helpline for wallet, UPI, and fraud alerts.",
    keywords: ["paytm", "ptaxis", "ptyes", "ptsbi"],
    website: "https://paytm.com/care"
  },
  {
    id: "npci",
    name: "NPCI / UPI Helpline",
    shortName: "NPCI / UPI",
    number: "18001201740",
    displayNumber: "1800 120 1740",
    category: "upi",
    note: "Official National Payments Corporation of India toll-free UPI support.",
    keywords: ["npci", "upi", "bhim", "collect request", "refund", "qr"],
    website: "https://www.npci.org.in"
  },
  {
    id: "consumer-1915",
    name: "National Consumer Helpline",
    shortName: "Consumer Helpline (1915)",
    number: "1915",
    displayNumber: "1915",
    category: "government",
    note: "Government portal for courier, shopping, billing, and refund disputes.",
    keywords: ["courier", "parcel", "fedex", "dhl", "delivery", "shopping", "refund", "consumer"],
    website: "https://consumerhelpline.gov.in"
  }
];
function matchHelplines(entities, textHint) {
  const haystack = `${entities.join(" ")} ${textHint}`.toLowerCase();
  const alwaysInclude = OFFICIAL_HELPLINES.find((h) => h.id === "cyber-1930");
  const matched = [alwaysInclude];
  for (const entry of OFFICIAL_HELPLINES) {
    if (entry.id === "cyber-1930") continue;
    const hit = entry.keywords.some((kw) => haystack.includes(kw));
    if (hit) {
      matched.push(entry);
    }
    if (matched.length >= 4) break;
  }
  return matched;
}

// server/whatsapp.ts
var GRAPH_API_VERSION = "v25.0";
var GRAPH_BASE_URL = `https://graph.facebook.com/${GRAPH_API_VERSION}`;
var MAX_MEDIA_BYTES2 = 10 * 1024 * 1024;
var MAX_PROCESSED_IDS = 500;
var RATE_LIMIT_WINDOW_MS = 6e4;
var RATE_LIMIT_MAX_REQUESTS = 10;
var ALLOWED_MEDIA_HOST_SUFFIXES = [
  ".fbsbx.com",
  ".fbcdn.net",
  ".facebook.com",
  ".whatsapp.net"
];
var processedMessageIds = /* @__PURE__ */ new Set();
var senderTimestamps = /* @__PURE__ */ new Map();
function getWhatsAppConfigStatus() {
  return {
    phoneNumberIdSet: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()),
    accessTokenSet: Boolean(process.env.WHATSAPP_ACCESS_TOKEN?.trim()),
    appSecretSet: Boolean(process.env.WHATSAPP_APP_SECRET?.trim()),
    verifyTokenSet: Boolean(process.env.WHATSAPP_VERIFY_TOKEN?.trim())
  };
}
function safeEqual(a, b) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
function verifyWebhookToken(provided) {
  const expected = process.env.WHATSAPP_VERIFY_TOKEN?.trim() || "";
  if (!expected || !provided) return false;
  return safeEqual(provided, expected);
}
function verifyMetaSignature(rawBody, signatureHeader) {
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim() || "";
  if (!appSecret || !rawBody || !signatureHeader) return false;
  if (!signatureHeader.startsWith("sha256=")) return false;
  const expectedHex = crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");
  return safeEqual(signatureHeader, `sha256=${expectedHex}`);
}
function isAllowedMediaUrl(rawUrl) {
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
function checkRateLimit(sender) {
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
function markProcessed(messageId) {
  if (!messageId) return false;
  if (processedMessageIds.has(messageId)) return true;
  if (processedMessageIds.size >= MAX_PROCESSED_IDS) {
    const oldest = processedMessageIds.values().next().value;
    if (oldest !== void 0) processedMessageIds.delete(oldest);
  }
  processedMessageIds.add(messageId);
  return false;
}
async function sendWhatsAppText(to, bodyText) {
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
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: {
        preview_url: false,
        body: bodyText.slice(0, 4e3)
      }
    })
  });
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Meta send message failed (${response.status}): ${errText.slice(0, 200)}`);
  }
}
async function downloadWhatsAppMedia(mediaId, expectedType) {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  if (!accessToken) throw new Error("Missing WHATSAPP_ACCESS_TOKEN.");
  const metaRes = await fetch(`${GRAPH_BASE_URL}/${encodeURIComponent(mediaId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!metaRes.ok) {
    throw new Error(`Could not fetch media metadata (${metaRes.status}).`);
  }
  const metaJson = await metaRes.json();
  if (!metaJson.url || !isAllowedMediaUrl(metaJson.url)) {
    throw new Error("Media download URL was missing or not from an allowed Meta host.");
  }
  const normalizedMime = normalizeMimeType(metaJson.mime_type, expectedType);
  if (!normalizedMime) {
    throw new Error(`Unsupported WhatsApp ${expectedType} format.`);
  }
  const binRes = await fetch(metaJson.url, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!binRes.ok) {
    throw new Error(`Could not download WhatsApp media (${binRes.status}).`);
  }
  const arrayBuffer = await binRes.arrayBuffer();
  if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_MEDIA_BYTES2) {
    throw new Error("WhatsApp media file is empty or exceeds 10 MB.");
  }
  return {
    base64: Buffer.from(arrayBuffer).toString("base64"),
    mimeType: normalizedMime
  };
}
function formatVerdictMessage(result, hintText) {
  const badge = result.verdict === "RED" ? "\u{1F534} *LIKELY SCAM (RED)*" : result.verdict === "AMBER" ? "\u{1F7E1} *VERIFY FIRST (AMBER)*" : "\u{1F7E2} *LOOKS GENUINE (GREEN)*";
  const confidencePct = Math.round(result.confidence * 100);
  const lines = [
    badge,
    `*${result.headline}*`,
    `${result.scam_type} \xB7 ${confidencePct}% confidence${result.escalated ? " \xB7 Double-checked" : ""}`
  ];
  if (result.reasons.length > 0) {
    lines.push("", "*Why:*");
    for (const reason of result.reasons) {
      lines.push(`\u2022 ${reason}`);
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
      lines.push(`\u2022 ${c.shortName}: ${c.displayNumber}`);
    }
    lines.push("\u2022 Online report: https://cybercrime.gov.in");
  }
  if (result.spoken_te) {
    lines.push("", `*\u0C24\u0C46\u0C32\u0C41\u0C17\u0C41:* ${result.spoken_te}`);
  }
  if (result.spoken_hi) {
    lines.push("", `*\u0939\u093F\u0928\u094D\u0926\u0940:* ${result.spoken_hi}`);
  }
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl.startsWith("https://")) {
    lines.push("", `Full check & voice readout: ${appUrl}`);
  }
  return lines.join("\n");
}
async function processWhatsAppWebhookPayload(payload) {
  const messages = [];
  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      if (Array.isArray(change.value?.messages)) {
        messages.push(...change.value.messages);
      }
    }
  }
  for (const msg of messages) {
    const msgId = typeof msg.id === "string" ? msg.id : "";
    const from = typeof msg.from === "string" ? msg.from.replace(/[^\d]/g, "") : "";
    if (!from || !msgId) continue;
    if (markProcessed(msgId)) continue;
    if (!checkRateLimit(from)) {
      await sendWhatsAppText(
        from,
        "You have sent several checks in the last minute. Please wait a moment and try again. For urgent fraud, call 1930."
      ).catch((e) => console.error("[SatarkAI WA rate-limit reply]", e instanceof Error ? e.message : e));
      continue;
    }
    try {
      let inputType = null;
      let text = "";
      let mediaBase64 = "";
      let mediaMimeType = "";
      if (msg.type === "text" && msg.text?.body?.trim()) {
        inputType = "text";
        text = msg.text.body.trim().slice(0, 6e3);
      } else if (msg.type === "image" && msg.image?.id) {
        inputType = "image";
        text = msg.image.caption?.trim().slice(0, 1e3) || "";
        const downloaded = await downloadWhatsAppMedia(msg.image.id, "image");
        mediaBase64 = downloaded.base64;
        mediaMimeType = downloaded.mimeType;
      } else if (msg.type === "audio" && msg.audio?.id || msg.type === "voice" && msg.voice?.id) {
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
        lang: "en"
      });
      const reply = formatVerdictMessage(result, text);
      await sendWhatsAppText(from, reply);
    } catch (err) {
      console.error("[SatarkAI WA message error]", err instanceof Error ? err.message : err);
      await sendWhatsAppText(
        from,
        "\u{1F7E1} We could not finish checking that item right now. Do not click links, share any OTP, or transfer money. For urgent fraud help, call *1930*."
      ).catch(() => {
      });
    }
  }
}

// server.ts
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var IS_PROD = process.env.NODE_ENV === "production";
var VALID_INPUT_MODES = /* @__PURE__ */ new Set(["audio", "image", "text"]);
var VALID_LANGS = /* @__PURE__ */ new Set(["en", "te", "hi"]);
var MAX_TEXT_LENGTH = 6e3;
function extractUserError(err) {
  const anyErr = err;
  const rawMessage = typeof anyErr?.message === "string" ? anyErr.message : "";
  const lower = rawMessage.toLowerCase();
  if (anyErr?.status === 403 || lower.includes("permission_denied") || lower.includes("api_key_invalid")) {
    return {
      status: 403,
      message: "API key access was rejected. Please verify GEMINI_API_KEY in Settings > Secrets."
    };
  }
  if (anyErr?.status === 429 || lower.includes("resource_exhausted") || lower.includes("quota")) {
    return {
      status: 429,
      message: "The check limit was reached temporarily. Please wait a moment and try again, or call 1930 for urgent help."
    };
  }
  if (lower.includes("not configured")) {
    return {
      status: 500,
      message: "GEMINI_API_KEY is not configured yet. Please add it in Settings > Secrets."
    };
  }
  return {
    status: typeof anyErr?.status === "number" && anyErr.status >= 400 && anyErr.status < 600 ? anyErr.status : 502,
    message: "We could not complete this check right now. If this feels urgent, hang up and call 1930."
  };
}
async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
  });
  app.use(
    express.json({
      limit: "16mb",
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      }
    })
  );
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app.post("/api/triage", async (req, res) => {
    try {
      const body = req.body || {};
      const inputType = typeof body.inputType === "string" ? body.inputType : void 0;
      if (!inputType || !VALID_INPUT_MODES.has(inputType)) {
        res.status(400).json({ error: "Please choose audio, screenshot, or text input." });
        return;
      }
      const lang = typeof body.lang === "string" && VALID_LANGS.has(body.lang) ? body.lang : "en";
      const text = typeof body.text === "string" ? body.text.trim().slice(0, MAX_TEXT_LENGTH) : "";
      let mediaBase64 = "";
      let mediaMimeType = "";
      if (inputType === "text") {
        if (!text) {
          res.status(400).json({ error: "Please paste a link, message, or UPI ID to check." });
          return;
        }
      } else {
        if (typeof body.mediaBase64 !== "string" || !body.mediaBase64.trim()) {
          res.status(400).json({
            error: inputType === "audio" ? "Please record a call or choose an audio file." : "Please upload a screenshot to check."
          });
          return;
        }
        mediaMimeType = normalizeMimeType(
          typeof body.mediaMimeType === "string" ? body.mediaMimeType : "",
          inputType
        );
        if (!mediaMimeType) {
          res.status(400).json({
            error: inputType === "audio" ? "Unsupported audio format. Please upload WebM, MP3, WAV, OGG, or M4A." : "Unsupported image format. Please upload PNG, JPG, WebP, or GIF."
          });
          return;
        }
        const validated = validateBase64Media(body.mediaBase64);
        if (!validated.valid) {
          res.status(400).json({
            error: "The uploaded file is invalid or exceeds the 10 MB limit."
          });
          return;
        }
        mediaBase64 = validated.data;
      }
      const result = await runTriage({
        inputType,
        text,
        mediaBase64,
        mediaMimeType,
        lang
      });
      res.json(result);
    } catch (err) {
      const { status, message } = extractUserError(err);
      console.error("[SatarkAI /api/triage error]", err instanceof Error ? err.message : err);
      res.status(status).json({ error: message });
    }
  });
  app.get("/api/demo-clips", (_req, res) => {
    res.json({
      clips: DEMO_AUDIO_CLIPS.map(({ id, label, category, description }) => ({
        id,
        label,
        category,
        description
      }))
    });
  });
  app.get("/api/demo-audio/:clipId", async (req, res) => {
    try {
      const clipId = typeof req.params.clipId === "string" ? req.params.clipId.trim() : "";
      const result = await getDemoAudioBuffer(clipId);
      if (!result) {
        res.status(404).json({ error: "Demo audio clip not found." });
        return;
      }
      res.setHeader("Content-Type", "audio/wav");
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.send(result.buffer);
    } catch (err) {
      const { status, message } = extractUserError(err);
      console.error("[SatarkAI /api/demo-audio error]", err instanceof Error ? err.message : err);
      res.status(status).json({ error: message });
    }
  });
  app.post("/api/tts", async (req, res) => {
    try {
      const body = req.body || {};
      const lang = body.lang === "te" || body.lang === "hi" ? body.lang : null;
      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (!lang) {
        res.status(400).json({ error: "Please choose Telugu or Hindi speech playback." });
        return;
      }
      if (!text || text.length > 600) {
        res.status(400).json({ error: "Please provide valid text (up to 600 characters) for audio readout." });
        return;
      }
      const wavBuffer = await synthesizeVerdictSpeech({ text, lang });
      res.setHeader("Content-Type", "audio/wav");
      res.setHeader("Cache-Control", "no-store");
      res.send(wavBuffer);
    } catch (err) {
      const { status, message } = extractUserError(err);
      console.error("[SatarkAI /api/tts error]", err instanceof Error ? err.message : err);
      res.status(status).json({ error: message });
    }
  });
  app.get("/api/whatsapp/status", (_req, res) => {
    const status = getWhatsAppConfigStatus();
    const ready = status.phoneNumberIdSet && status.accessTokenSet && status.appSecretSet && status.verifyTokenSet;
    res.json({ ready, ...status });
  });
  app.get("/api/whatsapp/webhook", (req, res) => {
    const mode = typeof req.query["hub.mode"] === "string" ? req.query["hub.mode"] : "";
    const token = typeof req.query["hub.verify_token"] === "string" ? req.query["hub.verify_token"] : "";
    const challenge = typeof req.query["hub.challenge"] === "string" ? req.query["hub.challenge"] : "";
    if (mode === "subscribe" && verifyWebhookToken(token)) {
      res.status(200).type("text/plain").send(challenge);
      return;
    }
    res.status(403).send("Verification failed");
  });
  app.post("/api/whatsapp/webhook", (req, res) => {
    const rawBody = req.rawBody;
    const signature = req.get("X-Hub-Signature-256");
    if (!verifyMetaSignature(rawBody, signature)) {
      res.status(401).json({ error: "Invalid webhook signature." });
      return;
    }
    res.sendStatus(200);
    if (req.body && req.body.object === "whatsapp_business_account") {
      processWhatsAppWebhookPayload(req.body).catch((err) => {
        console.error(
          "[SatarkAI WA background error]",
          err instanceof Error ? err.message : err
        );
      });
    }
  });
  if (IS_PROD) {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) {
        res.status(404).json({ error: "API route not found." });
        return;
      }
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SatarkAI server listening on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start SatarkAI server:", err);
  process.exit(1);
});
