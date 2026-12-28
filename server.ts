import dotenv from "dotenv";
dotenv.config();

import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import type { InputMode, PreferredLang, TriageRequestBody } from "./shared/types.ts";
import {
  normalizeMimeType,
  runTriage,
  validateBase64Media,
} from "./server/triage.ts";
import {
  DEMO_AUDIO_CLIPS,
  getDemoAudioBuffer,
  synthesizeVerdictSpeech,
} from "./server/tts.ts";
import {
  getWhatsAppConfigStatus,
  processWhatsAppWebhookPayload,
  recordSignatureRejection,
  verifyMetaSignature,
  verifyWebhookToken,
} from "./server/whatsapp.ts";
import {
  getPublicTelegramBotUsername,
  getTelegramConfigStatus,
  processTelegramUpdate,
  recordTelegramRejection,
  verifyTelegramSecret,
} from "./server/telegram.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";
const VALID_INPUT_MODES = new Set<InputMode>(["audio", "image", "text"]);
const VALID_LANGS = new Set<PreferredLang>(["en", "te", "hi"]);
const MAX_TEXT_LENGTH = 6000;

function extractUserError(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; code?: string | number; message?: string };
  const rawMessage = typeof anyErr?.message === "string" ? anyErr.message : "";
  const lower = rawMessage.toLowerCase();

  if (anyErr?.status === 403 || lower.includes("permission_denied") || lower.includes("api_key_invalid")) {
    return {
      status: 403,
      message: "API key access was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (anyErr?.status === 429 || lower.includes("resource_exhausted") || lower.includes("quota")) {
    return {
      status: 429,
      message: "The check limit was reached temporarily. Please wait a moment and try again, or call 1930 for urgent help.",
    };
  }
  if (lower.includes("not configured")) {
    return {
      status: 500,
      message: "GEMINI_API_KEY is not configured yet. Please add it in Settings > Secrets.",
    };
  }
  return {
    status: typeof anyErr?.status === "number" && anyErr.status >= 400 && anyErr.status < 600 ? anyErr.status : 502,
    message: "We could not complete this check right now. If this feels urgent, hang up and call 1930.",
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
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  app.get("/api/public-config", async (_req, res) => {
    const telegramBotUsername = await getPublicTelegramBotUsername();
    res.json({ telegramBotUsername });
  });

  app.post("/api/triage", async (req, res) => {
    try {
      const body = (req.body || {}) as Partial<TriageRequestBody>;
      const inputType = typeof body.inputType === "string" ? (body.inputType as InputMode) : undefined;
      if (!inputType || !VALID_INPUT_MODES.has(inputType)) {
        res.status(400).json({ error: "Please choose audio, screenshot, or text input." });
        return;
      }

      const lang: PreferredLang =
        typeof body.lang === "string" && VALID_LANGS.has(body.lang as PreferredLang)
          ? (body.lang as PreferredLang)
          : "en";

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
            error:
              inputType === "audio"
                ? "Please record a call or choose an audio file."
                : "Please upload a screenshot to check.",
          });
          return;
        }
        mediaMimeType = normalizeMimeType(
          typeof body.mediaMimeType === "string" ? body.mediaMimeType : "",
          inputType
        );
        if (!mediaMimeType) {
          res.status(400).json({
            error:
              inputType === "audio"
                ? "Unsupported audio format. Please upload WebM, MP3, WAV, OGG, or M4A."
                : "Unsupported image format. Please upload PNG, JPG, WebP, or GIF.",
          });
          return;
        }
        const validated = validateBase64Media(body.mediaBase64);
        if (!validated.valid) {
          res.status(400).json({
            error: "The uploaded file is invalid or exceeds the 10 MB limit.",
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
        lang,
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
        description,
      })),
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
      const body = (req.body || {}) as { text?: unknown; lang?: unknown };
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
    const ready =
      status.phoneNumberIdSet &&
      status.accessTokenSet &&
      status.appSecretSet &&
      status.verifyTokenSet;
    res.json({ ready, ...status });
  });

  app.get("/api/whatsapp/webhook", (req, res) => {
    const mode = typeof req.query["hub.mode"] === "string" ? req.query["hub.mode"] : "";
    const token =
      typeof req.query["hub.verify_token"] === "string" ? req.query["hub.verify_token"] : "";
    const challenge =
      typeof req.query["hub.challenge"] === "string" ? req.query["hub.challenge"] : "";

    if (mode === "subscribe" && verifyWebhookToken(token)) {
      res.status(200).type("text/plain").send(challenge);
      return;
    }
    res.status(403).send("Verification failed");
  });

  app.post("/api/whatsapp/webhook", async (req, res) => {
    const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody;
    const signature = req.get("X-Hub-Signature-256");

    if (!verifyMetaSignature(rawBody, signature)) {
      recordSignatureRejection();
      res.status(401).json({ error: "Invalid webhook signature." });
      return;
    }

    // Wait for triage & reply before responding so Cloud Run keeps CPU active until sent
    if (req.body && req.body.object === "whatsapp_business_account") {
      try {
        await processWhatsAppWebhookPayload(req.body);
      } catch (err) {
        console.error(
          "[SatarkAI WA processing error]",
          err instanceof Error ? err.message : err
        );
      }
    }

    res.sendStatus(200);
  });

  app.get("/api/telegram/status", (_req, res) => {
    const status = getTelegramConfigStatus();
    const ready = status.botTokenSet && status.webhookSecretSet;
    res.json({ ready, ...status });
  });

  app.post("/api/telegram/webhook", async (req, res) => {
    const secretHeader = req.get("X-Telegram-Bot-Api-Secret-Token");
    if (!verifyTelegramSecret(secretHeader)) {
      recordTelegramRejection();
      res.status(401).json({ error: "Invalid Telegram webhook secret." });
      return;
    }

    // Await processing before returning 200 so Cloud Run keeps CPU active until reply is sent
    if (req.body && typeof req.body === "object") {
      try {
        await processTelegramUpdate(req.body);
      } catch (err) {
        console.error(
          "[SatarkAI TG processing error]",
          err instanceof Error ? err.message : err
        );
      }
    }

    res.sendStatus(200);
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
      appType: "spa",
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
