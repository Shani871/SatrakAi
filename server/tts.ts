import { GoogleGenAI } from "@google/genai";

// Dedicated v1beta client for Gemini 3.8 TTS models (required for speech_config & speech_metadata).
export const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const TTS_MODEL = "gemini-3.8-flash-lite-tts";
const MAX_TTS_TEXT_LENGTH = 600;
const MAX_TTS_CACHE_ITEMS = 40;

const ttsCache = new Map<string, Buffer>();
const demoAudioCache = new Map<string, Buffer>();

export interface DemoClipDefinition {
  id: string;
  label: string;
  category: string;
  description: string;
  language: string;
  voice: string;
  style: string;
  script: string;
}

export const DEMO_AUDIO_CLIPS: DemoClipDefinition[] = [
  {
    id: "digital-arrest",
    label: "Digital Arrest call",
    category: "Likely scam sample",
    description: "Fake crime branch caller demanding secrecy and an urgent transfer.",
    language: "en-IN",
    voice: "Fenrir",
    style: "Urgent, stern, pressuring authority figure speaking briskly like a phone scammer",
    script:
      "Listen carefully, this is Inspector Verma from Mumbai Crime Branch. A FedEx parcel sent using your Aadhaar number has illegal items inside. Do not disconnect this call and do not inform your family members, otherwise we will freeze all your bank accounts today. Transfer two lakh rupees to our verification account right now to clear your name.",
  },
  {
    id: "upi-refund",
    label: "UPI refund trap",
    category: "Likely scam sample",
    description: "Stranger pushing a collect request and asking for your UPI PIN.",
    language: "en-IN",
    voice: "Puck",
    style: "Fast-talking, overly friendly yet pushy caller rushing someone on the phone",
    script:
      "Hello sir, I accidentally sent fourteen thousand rupees to your PhonePe number just now. My mother is in the hospital, please help me quickly. I have sent a refund link request on your phone. Just open it and enter your four digit UPI PIN so the money comes back to me right away.",
  },
  {
    id: "genuine-sbi",
    label: "Genuine bank reminder",
    category: "Safe control sample",
    description: "Calm informational call that asks for no OTP, PIN, or transfer.",
    language: "en-IN",
    voice: "Kore",
    style: "Calm, polite, unhurried, reassuring bank service executive",
    script:
      "Good morning, this is a courtesy call from your State Bank home branch. Your renewed debit card has arrived and is ready for collection during normal working hours. Please bring your passbook or ID proof when convenient. We will never ask for your OTP, PIN, or any money transfer over the phone. For any questions, call our official toll-free number 1800 1234.",
  },
];

const DEMO_CLIP_MAP = new Map<string, DemoClipDefinition>(
  DEMO_AUDIO_CLIPS.map((clip) => [clip.id, clip])
);

function assertApiKey() {
  if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
    const err = new Error("GEMINI_API_KEY is not configured on the server.");
    (err as Error & { status?: number }).status = 500;
    throw err;
  }
}

export async function synthesizeVerdictSpeech(params: {
  text: string;
  lang: "te" | "hi" | "en";
}): Promise<Buffer> {
  assertApiKey();

  const cleaned = params.text.trim().slice(0, MAX_TTS_TEXT_LENGTH);
  if (!cleaned) {
    const err = new Error("Text is required for speech playback.");
    (err as Error & { status?: number }).status = 400;
    throw err;
  }

  const cacheKey = `${params.lang}:${cleaned}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) return cached;

  const voiceConfig =
    params.lang === "te"
      ? {
          locale: "te-IN",
          voice: "Kore",
          style: "Calm, warm, reassuring helper speaking slowly and clearly in Telugu for an older adult",
        }
      : params.lang === "hi"
        ? {
            locale: "hi-IN",
            voice: "Zephyr",
            style: "Calm, warm, reassuring helper speaking slowly and clearly in Hindi for an older adult",
          }
        : {
            locale: "en-IN",
            voice: "Kore",
            style: "Calm, warm, reassuring helper speaking slowly and clearly in Indian English for an older adult",
          };

  const { locale, voice, style } = voiceConfig;

  const interaction = await audioAi.interactions.create({
    model: TTS_MODEL,
    input: [
      {
        type: "text",
        text: cleaned,
        annotations: [
          {
            type: "speech_metadata",
            style,
          },
        ],
      },
    ],
    response_format: { type: "audio" },
    generation_config: {
      speech_config: [
        {
          language: locale,
          voice,
        },
      ],
    },
    store: false,
  });

  const base64Data = interaction.output_audio?.data;
  if (!base64Data) {
    throw new Error("No audio data was returned by the speech service.");
  }

  const wavBuffer = Buffer.from(base64Data, "base64");
  if (ttsCache.size >= MAX_TTS_CACHE_ITEMS) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey !== undefined) ttsCache.delete(oldestKey);
  }
  ttsCache.set(cacheKey, wavBuffer);
  return wavBuffer;
}

export async function getDemoAudioBuffer(clipId: string): Promise<{ buffer: Buffer; clip: DemoClipDefinition } | null> {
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
            style: clip.style,
          },
        ],
      },
    ],
    response_format: { type: "audio" },
    generation_config: {
      speech_config: [
        {
          language: clip.language,
          voice: clip.voice,
        },
      ],
    },
    store: false,
  });

  const base64Data = interaction.output_audio?.data;
  if (!base64Data) {
    throw new Error("Could not generate demo call audio.");
  }

  const wavBuffer = Buffer.from(base64Data, "base64");
  demoAudioCache.set(clip.id, wavBuffer);
  return { buffer: wavBuffer, clip };
}
