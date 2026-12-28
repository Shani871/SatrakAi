# SatarkAI — Complete Project Documentation

**Version:** 1.0  
**Live URL:** `https://satarkai.ai.studio`  
**Telegram Bot:** `@Satarksbot` (`https://t.me/Satarksbot`)  
**Stack:** React 19 + TypeScript + Vite 8 + Tailwind CSS 4 + Express 4 + Gemini Interactions API (`@google/genai`)

---

## 1. Executive Summary

**SatarkAI** is a calm, voice-guided scam verification utility built for Indian citizens, families, and older adults (60+). When a user receives a stressful **"Digital Arrest"** video call, a fake **KYC suspension** SMS, or a **UPI collect-request** trap, SatarkAI evaluates **pressure patterns and social engineering** across audio, screenshots, and text/links/UPI IDs, returning:

- A high-contrast **RED / AMBER / GREEN** verdict with calibrated confidence
- Plain-language reasons *why* the input was flagged (or why it looks safe)
- Numbered **60-second next steps**
- Natural spoken audio alerts in **Telugu** and **Hindi** (plus Indian English on Telegram and browser speech fallback on web)
- One-tap **1930** emergency calling, **20 verified official Indian helplines** plus **Chakshu** (`sancharsaathi.gov.in`), a **Family Alert Drawer** for WhatsApp alerts, and a **ready-to-copy `cybercrime.gov.in` complaint summary**

> **Core Guardrail:** SatarkAI provides assistive screening only. It **never** submits complaints automatically, **never** asks users for API keys, and **never** stores raw call audio or screenshots on the server.

---

## 2. Design System — "SatarkAI Civic Trust"

The interface is intentionally flat, warm, and uncluttered so panicked users can scan the verdict immediately without visual noise.

### Color Palette (`src/index.css`)
| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Background | `--color-civic-bg` | `#FBF9F6` | Warm civic paper page canvas |
| Low Surface | `--color-civic-surface-low` | `#F5F3F0` | Alternating bands, action sidebar, form tabs |
| Lowest Surface | `--color-civic-surface-lowest` | `#FFFFFF` | Primary checker card, helpline tiles, history list |
| Primary Trust | `--color-civic-primary` | `#004343` | Primary buttons, active tab, links, focus ring |
| Primary Hover | `--color-civic-primary-hover` | `#0F5C5C` | Primary button hover state |
| Soft Teal | `--color-civic-secondary-container` | `#CBE5E4` | Telegram CTA, active chips, helpline badges |
| Urgent Vermilion | `--color-civic-tertiary` / `-container` | `#7C0600` / `#9F2011` | `1930` call pill, RED scam banner & warnings |
| Error Container | `--color-civic-error-container` | `#FFDAD6` | RED verdict banner background |
| Warning | `--color-warning` / `-container` | `#92400E` / `#FEF3C7` | AMBER verdict banner & badges |
| Success | `--color-success` / `-container` | `#166534` / `#DCFCE7` | GREEN verdict banner & confirmation card |
| Border | `--color-civic-border` | `#BFC8C8` | Flat `1px` crisp borders (zero drop shadows) |

### Typography (`index.html` & `src/index.css`)
- **Headlines:** `Plus Jakarta Sans` (600, 700)
- **Body & UI Controls:** `Lato` (400, 700)
- **Numbers, Phone Lines, UPI IDs, URLs, Timestamps:** `Red Hat Mono` (500, 600) with `tabular-nums`
- **Indic Script Fallback:** `Noto Sans Telugu`, `Noto Sans Devanagari`

### Accessibility & Motion
- Visible `2px` `#004343` `:focus-visible` outlines
- Touch-friendly primary controls (`48px–54px` height on main CTAs)
- Full `prefers-reduced-motion: reduce` override in `src/index.css`
- `aria-live="polite"` on the verdict banner, `role="alert"` on validation/error messages, `role="tablist"`/`role="tab"` on mode & filter switches, and Escape-key dismissal on menus and the Family Alert Drawer

---

## 3. System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                             CLIENT CHANNELS                             │
│                                                                         │
│   ┌──────────────────┐   ┌────────────────────┐   ┌─────────────────┐  │
│   │  React SPA (Web) │   │ Telegram Bot       │   │ WhatsApp Cloud  │  │
│   │  3-Screen UI     │   │ @Satarksbot        │   │ API v25.0       │  │
│   │  localStorage    │   │ Inline Voice Menu  │   │ Webhook Ready   │  │
│   └────────┬─────────┘   └─────────┬──────────┘   └────────┬────────┘  │
└────────────┼───────────────────────┼───────────────────────┼───────────┘
             │ HTTP JSON             │ Webhook POST          │ Webhook GET/POST
             │ /api/triage, /api/tts │ (Secret Header)       │ (HMAC-SHA256)
             ▼                       ▼                       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        EXPRESS SERVER (server.ts)                       │
│                                                                         │
│  ┌────────────────────────────────┐  ┌───────────────────────────────┐  │
│  │ server/triage.ts               │  │ server/tts.ts                 │  │
│  │ • MIME allowlist & 10 MB cap   │  │ • Dedicated v1beta client     │  │
│  │ • gemini-4-hydrogen (medium)   │  │ • gemini-3.8-flash-lite-tts   │  │
│  │ • Escalate < 0.75 → high pass  │  │ • In-memory WAV cache (40)    │  │
│  │ • Locked JSON schema, store:0  │  │ • 3 demo call clips (cached)  │  │
│  └────────────────────────────────┘  └───────────────────────────────┘  │
│                                                                         │
│  ┌────────────────────────────────┐  ┌───────────────────────────────┐  │
│  │ server/telegram.ts             │  │ server/whatsapp.ts            │  │
│  │ • Timing-safe secret check     │  │ • rawBody HMAC-SHA256 check   │  │
│  │ • Dedup (500) + Rate (10/min)  │  │ • Meta host SSRF allowlist    │  │
│  │ • Awaits reply before 200 OK   │  │ • Dedup (500) + Rate (10/min) │  │
│  └────────────────────────────────┘  └───────────────────────────────┘  │
│                                                                         │
│  Shared Data: shared/types.ts · shared/helplines.ts · shared/examples.ts│
└─────────────────────────────────────────────────────────────────────────┘
```

### Runtime Modes
- **Development (`npm run dev`):** Runs `tsx server.ts`, mounting Vite middleware inside Express on port `3000`.
- **Production (`npm run build && npm start`):** Builds the frontend to `dist/` via Vite, bundles `server.ts` to `server.js` via `esbuild` (`--platform=node --format=esm --packages=external`), and serves static assets plus `/api/*` from `node server.js`.

---

## 4. User Flows & Screens

### 4.1 Screen 1 — Home / Scam Checker (`src/App.tsx`, `TriageForm.tsx`)
1. **Sticky Header (`Header.tsx`):** `SatarkAI` brand button, `Check` / `Learn` / `Helplines` navigation with active underline, language dropdown (`English`, `తెలుగు`, `हिन्दी`), and urgent vermilion **`1930`** call pill (`tel:1930`).
2. **Hero Checker Card (`TriageForm.tsx`):** Centered `max-w-2xl` card with 3 tabs:
   - **Message & UPI:** Textarea (up to `6000` chars server-side) + 4 quick-example chips (`Digital Arrest`, `Fake KYC`, `UPI Scam`, `Genuine Alert`).
   - **Screenshot:** File picker with preview, optional context note, change/remove controls (`PNG`/`JPG`/`WebP`/`GIF`, max `10 MB`).
   - **Record:** Live `MediaRecorder` up to `30s` with countdown timer, live Web Audio API frequency bar visualizer, cancel/stop, audio file upload, and **3 playable Gemini TTS sample clips** loaded from `/api/demo-audio/:clipId`.
3. **Telegram CTA Bar:** Dynamically fetches `GET /api/public-config` to link straight to `https://t.me/<telegramBotUsername>` (`@Satarksbot`), or scrolls to the **3-Step Telegram Guide** if unset.
4. **Quiet Emergency Strip:** `"Already sent money? Call 1930 | Report →"`
5. **Use SatarkAI on Telegram (`#telegram-guide`):** 3-step visual onboarding card band (`Open & Press Start`, `Pick Voice Language`, `Forward & Hear Verdict`).
6. **Recognise Common Scams (`ScamPatterns.tsx`, `#learn`):** 3-card band (`Digital Arrest`, `Fake KYC`, `UPI Refund`). Clicking **Test example →** pre-fills the checker and scrolls to top.
7. **Find a Trusted Helpline (`HelplineDirectory.tsx`, `#helplines`):** Live search + category chips (`Key Helplines`, `All (21)`, `Banks`, `UPI & Apps`, `Emergency`, `Government`). Features `1930`, `14448` (RBI Ombudsman), `1800 120 1740` (NPCI / UPI), and **Chakshu** (`sancharsaathi.gov.in`) by default.
8. **Your Recent Checks (`RecentHistory.tsx`, `#history`):** Displays up to 12 saved browser-local checks with verdict icon, monospace snippet, headline, status pill, relative timestamp, and Clear button. Clicking any entry reopens Screen 2 (`AnalysisResultView`).
9. **Footer (`Footer.tsx`):** Brand note, `Check on Telegram` button, and links to `Report Scam`, `cybercrime.gov.in`, and `Sanchar Saathi`.

### 4.2 Screen 2 — Analysis Result View (`AnalysisResultView.tsx`)
- **Top Bar:** `← Back to Scam Checker`, formatted timestamp, and reference ID (`STK-xxxx`).
- **Primary Verdict Banner:** Verdict pill (`High Risk — Likely Scam`, `Suspicious — Verify First`, `Verified Safe — Looks Genuine`), scam type pill, headline, summary (`complaint_summary`), and **5-segment Confidence Gauge** (`tabular-nums` `%`, displaying *"Double-checked with deep review"* when `escalated === true`).
- **Left Column (`lg:col-span-7`):**
  - *Message / Screenshot / Call Audio You Checked* card with source badge and monospace snippet.
  - *Listen to this verdict in your language* controls (`తెలుగు`, `हिन्दी`, `English`) with audio caching and automatic device `speechSynthesis` fallback if `/api/tts` is unavailable or returns non-200.
  - *Copy Warning for Family* button and *Check another message* action.
  - *Why This Was Flagged* (or *Why This Looks Safe*) list with up to 3 specific observations.
- **Right Column (`lg:col-span-5`):**
  - *What To Do Next* numbered action checklist (`1–4` steps).
  - Primary action stack: **`Call 1930 Now`** (`tel:1930`), **`Report on cybercrime.gov.in`**, **`Warn Family & Draft Complaint`** (opens `FamilyAlertDrawer` for RED/AMBER), **`Block Sender on Chakshu`**, and *Log incident details & prepare report →* (opens Screen 3).
  - Official callback numbers automatically matched to entities mentioned in the submission.

### 4.3 Family Alert Drawer (`FamilyAlertDrawer.tsx`)
Slide-over / mobile bottom sheet opened from RED or AMBER results:
1. **Trusted Family Member:** Saves `{ name, phone }` locally in `localStorage` (`satarkai_trusted_contact_v1`) with 10–13 digit validation, enabling one-tap `tel:` call and pre-filled `https://wa.me/...` alert message.
2. **Matched Official Callback Numbers:** Always includes `1930` plus up to 3 bank/UPI/agency matches.
3. **Editable `cybercrime.gov.in` Complaint Draft:** Auto-populated with date/time, channel, category, summary, and key indicators, with one-tap copy and external portal link.

### 4.4 Screen 3 — Report a Scam Incident (`ReportIncidentView.tsx`)
- Urgent `1930` callout banner advising victims who lost money in the last 24 hours to call immediately first.
- 5-step client-side form:
  1. Scam category chips (`Fake KYC`, `Digital Arrest`, `UPI / QR Scam`, `Job / Task Scam`, `Other`)
  2. Money-lost radio toggle (revealing **Amount Lost (INR)** and **12-digit UTR / Transaction Ref** when *Yes*)
  3. Scammer's phone/SMS header and suspicious link or UPI ID
  4. Description textarea + optional evidence file picker (records filename note only, capped at `10 MB`; raw bytes never leave the browser)
  5. Optional phone/email (leave blank for anonymous local log)
- Submitting generates a local reference ID (`STK-REP-xxxx`), stores up to 20 sanitized summaries in `localStorage` (`satarkai_local_reports_v1`), and displays a green confirmation card with a ready-to-copy narrative for `cybercrime.gov.in`.

---

## 5. AI Triage Engine (`server/triage.ts`)

### Model & Escalation Routing
- **Model:** `gemini-4-hydrogen` via `@google/genai` Interactions API (`ai.interactions.create`)
- **Privacy Flag:** `store: false` on every call
- **First Pass:** `thinking_level: "medium"`
- **Automatic Second Pass:** If `firstConfidence < 0.75`, runs a second verification pass with `thinking_level: "high"`, providing the prior confidence and instructing the model to re-examine subtle phishing and false-positive risk. If the second pass fails transiently, the server falls back cleanly to the normalized first-pass result (`escalated: false`).

### Verdict Calibration
- **RED:** Clear scam pressure pattern, phishing link, fake authority/digital arrest demand, OTP/PIN theft, or fraudulent collect request.
- **AMBER:** Ambiguous, incomplete, noisy audio/image, unfamiliar sender asking for financial/personal action, or mild suspicion.
- **GREEN:** Benign informational messages (e.g., standard bank credit alerts without links or OTP/PIN demands).
- **Code-Mixing Rule:** Telugu, Hindi, and English mixed in one sentence is explicitly treated as normal in India and never flagged as fraud by itself.

### Structured Output Schema (`TriageResult`)
```json
{
  "verdict": "RED | AMBER | GREEN",
  "scam_type": "string",
  "confidence": 0.96,
  "headline": "string (6-12 plain words)",
  "reasons": ["string (up to 3 items)"],
  "do_now": ["string (3-4 items)"],
  "spoken_te": "string (2 short natural Telugu sentences)",
  "spoken_hi": "string (2 short natural Hindi sentences)",
  "matched_entities": ["string (up to 6 items)"],
  "complaint_summary": "string (2-3 factual sentences)",
  "escalated": false,
  "model_used": "gemini-4-hydrogen",
  "input_mode": "text | image | audio",
  "checked_at": "ISO-8601 timestamp"
}
```

### Media Validation & MIME Allowlists
Base64 payloads are stripped of optional `data:...;base64,` prefixes, validated against `/^[A-Za-z0-9+/=]+$/`, and capped at **`10 MB`** decoded.
- **Audio allowlist:** `audio/webm`, `audio/mp4`, `audio/mpeg` (`audio/mp3` normalized), `audio/wav`, `audio/x-wav`, `audio/ogg`, `audio/aac`, `audio/x-m4a` / `audio/m4a` (normalized to `audio/mp4`), `audio/flac`.
- **Image allowlist:** `image/png`, `image/jpeg` (`image/jpg` normalized), `image/webp`, `image/gif`.

---

## 6. Speech Synthesis & Demo Audio (`server/tts.ts`)

- **Dedicated Client:** Uses `apiVersion: "v1beta"` (required for `speech_config` and `speech_metadata`).
- **Model:** `gemini-3.8-flash-lite-tts` returning unary `audio/wav`.
- **Text Limit:** `600` characters per request.
- **Voices & Styles:**
  - Telugu (`te` → `te-IN`): `Kore` — calm, warm, slow helper voice for older adults
  - Hindi (`hi` → `hi-IN`): `Zephyr` — calm, warm, slow helper voice for older adults
  - Indian English (`en` → `en-IN`): `Kore` — calm, warm, slow helper voice for older adults *(used by the Telegram bot; see Section 13 regarding `/api/tts` route parity)*
- **In-Memory Caching:** Up to `40` synthesized TTS WAV buffers (`ttsCache`) and permanent per-process cache (`demoAudioCache`) for the 3 sample clips:
  1. `digital-arrest` — *Digital Arrest call* (`Fenrir`, `en-IN`)
  2. `upi-refund` — *UPI refund trap* (`Puck`, `en-IN`)
  3. `genuine-sbi` — *Genuine bank reminder* (`Kore`, `en-IN`)

---

## 7. Messaging Bot Integrations

### 7.1 Telegram Bot (`server/telegram.ts`, `@Satarksbot`)
- **Authentication:** Constant-time comparison (`crypto.timingSafeEqual`) of `X-Telegram-Bot-Api-Secret-Token` against `TELEGRAM_WEBHOOK_SECRET`.
- **Public Bot Discovery:** `getPublicTelegramBotUsername()` reads `TELEGRAM_BOT_USERNAME` or calls Telegram `getMe` once and caches only the public `@username` for `GET /api/public-config`.
- **Cloud Run Reliability:** `POST /api/telegram/webhook` **awaits** full triage + reply before responding `200 OK` so Cloud Run does not throttle CPU before outbound messages/audio complete.
- **Supported Inputs:** Text messages, forwarded links/SMS, photos/screenshots, voice notes, audio files, and image/audio documents (up to `10 MB`; validated against `..` and leading `/` path traversal).
- **Commands & Inline Buttons:**
  - `/start`, `/help` — Welcome guide + inline voice-language picker
  - `/lang` — Opens inline language selector
  - `/te`, `/hi`, `/en`, `/mute` — Quick voice-language commands
  - Callback buttons under every verdict: `🔊 తెలుగు` (`play:te`), `🔊 हिन्दी` (`play:hi`), `🔊 English` (`play:en`), and `🌐 Change Voice Language` (`open:lang`)
- **Guards & Caching:** Processed update ID dedup (`500` items), per-chat rate limit (`10` req/min), per-chat language/voice preference maps, and cached last result per chat (`200` items) for instant audio replay.
- **Error Hygiene:** `sanitizeErrorText()` redacts any bot token pattern (`bot<id>:<token>`) before storing diagnostics or logging.

### 7.2 WhatsApp Business Cloud API (`server/whatsapp.ts`)
- **Graph API Version:** `v25.0`
- **Webhook Verification (`GET /api/whatsapp/webhook`):** Validates `hub.mode=subscribe` and timing-safe match of `hub.verify_token` against `WHATSAPP_VERIFY_TOKEN`, returning `hub.challenge`.
- **Signature Verification (`POST /api/whatsapp/webhook`):** Computes HMAC-SHA256 over the captured `rawBody` buffer using `WHATSAPP_APP_SECRET` and compares against `X-Hub-Signature-256` using `crypto.timingSafeEqual`.
- **SSRF-Safe Media Download:** Allows HTTPS downloads strictly from `.fbsbx.com`, `.fbcdn.net`, `.facebook.com`, and `.whatsapp.net`, capped at `10 MB`.
- **Guards:** Message ID dedup (`500` items), per-sender rate limit (`10` req/min), awaits processing before `200 OK`.
- **Supported Inputs:** Text, image (with optional caption), audio, and voice messages. Replies with formatted verdict, reasons, numbered steps, matched official numbers, `cybercrime.gov.in`, and bilingual Telugu/Hindi text summaries.

---

## 8. API Endpoint Reference

| Method & Path | Auth / Validation | Request Body / Params | Response / Notes |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Public | None | `{ status: "ok", timestamp }` |
| `GET /api/public-config` | Public | None | `{ telegramBotUsername: string \| null }` |
| `POST /api/triage` | JSON (`16mb` limit), MIME + 10 MB cap | `{ inputType, text?, mediaBase64?, mediaMimeType?, lang? }` | `TriageResult` JSON (`400`/`403`/`429`/`500`/`502` on error) |
| `GET /api/demo-clips` | Public | None | `{ clips: DemoClipMeta[] }` |
| `GET /api/demo-audio/:clipId` | Public | `clipId` ∈ `digital-arrest`, `upi-refund`, `genuine-sbi` | `audio/wav` (`Cache-Control: public, max-age=3600`) |
| `POST /api/tts` | `lang` ∈ `te`/`hi`, `text` ≤ 600 chars | `{ text, lang }` | `audio/wav` (`Cache-Control: no-store`) |
| `GET /api/telegram/status` | Public (booleans + counters only) | None | `{ ready, botTokenSet, webhookSecretSet, diagnostics }` |
| `POST /api/telegram/webhook` | `X-Telegram-Bot-Api-Secret-Token` | Telegram `Update` JSON | `200 OK` (or `401` on invalid secret) |
| `GET /api/whatsapp/status` | Public (booleans + counters only) | None | `{ ready, phoneNumberIdSet, accessTokenSet, appSecretSet, verifyTokenSet, diagnostics }` |
| `GET /api/whatsapp/webhook` | `hub.verify_token` | Meta challenge query params | `200` challenge text (or `403`) |
| `POST /api/whatsapp/webhook` | `X-Hub-Signature-256` (HMAC over `rawBody`) | Meta webhook payload JSON | `200 OK` (or `401` on invalid signature) |

---

## 9. Client-Side Storage (`localStorage`)

SatarkAI uses **no server database**. All user-specific state remains locally in the browser:

| Key | Purpose | Max Items | Stored Data |
| :--- | :--- | :--- | :--- |
| `satarkai_recent_checks_v1` | Recent Checks history | `12` | `{ id, snippet, inputMode, result }` (no raw audio/image bytes) |
| `satarkai_trusted_contact_v1` | Family Alert Drawer contact | `1` | `{ name, phone }` |
| `satarkai_local_reports_v1` | Prepared Incident Reports | `20` | `{ refId, category, lostMoney, amountInr, utrNumber, scammerPhone, suspiciousLink, description, attachmentName, contact, createdAt }` |

---

## 10. Verified Official Helpline Directory (`shared/helplines.ts`)

| Category | Organization | Official Number | Portal |
| :--- | :--- | :--- | :--- |
| Emergency | National Cyber Crime Helpline | `1930` | `https://cybercrime.gov.in` |
| Emergency | Emergency Response Support System | `112` | — |
| Government | Elderline (Senior Citizens) | `14567` | — |
| Government | RBI Ombudsman | `14448` | `https://cms.rbi.org.in` |
| Government | National Consumer Helpline | `1915` | `https://consumerhelpline.gov.in` |
| Government | Chakshu (DoT — displayed in UI) | Official Portal | `https://sancharsaathi.gov.in` |
| Bank | State Bank of India (SBI) | `1800 1234` | `https://www.onlinesbi.sbi` |
| Bank | HDFC Bank | `1800 202 6161` | `https://www.hdfcbank.com` |
| Bank | ICICI Bank | `1800 1080` | `https://www.icicibank.com` |
| Bank | Axis Bank | `1800 419 5959` | `https://www.axisbank.com` |
| Bank | Punjab National Bank (PNB) | `1800 1800` | `https://www.pnbindia.in` |
| Bank | Bank of Baroda | `1800 5700` | `https://www.bankofbaroda.in` |
| Bank | Canara Bank | `1800 1030` | `https://canarabank.com` |
| Bank | Kotak Mahindra Bank | `1860 266 2666` | `https://www.kotak.com` |
| Bank | Union Bank of India | `1800 222 244` | `https://www.unionbankofindia.co.in` |
| Bank | Indian Bank | `1800 425 00000` | `https://www.indianbank.in` |
| Bank | Bank of India | `1800 103 1906` | `https://bankofindia.co.in` |
| UPI & Apps | PhonePe Support | `080 6872 7374` | `https://support.phonepe.com` |
| UPI & Apps | Google Pay India Support | `1800 419 0157` | `https://support.google.com/pay/india` |
| UPI & Apps | Paytm Support | `0120 4456 456` | `https://paytm.com/care` |
| UPI & Apps | NPCI / UPI Helpline | `1800 120 1740` | `https://www.npci.org.in` |

`matchHelplines(entities, textHint)` always includes `1930` and appends up to 3 keyword-matched official numbers (4 total).

---

## 11. Security & Privacy Controls

- **Secrets Management:** `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, and all `WHATSAPP_*` variables live strictly in server-side `process.env`. Never exposed to client code or status endpoints (status endpoints expose booleans and counters only).
- **HTTP Hardening:** `x-powered-by` disabled, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`.
- **Safe Rendering:** React auto-escaping throughout (zero `dangerouslySetInnerHTML`); `safeUrl()` restricts dynamic external links to `http:` / `https:`; Telegram HTML messages escape `&`, `<`, and `>`.
- **Input Validation:** Text capped at `6000` chars (`600` chars for TTS); base64 strictly regex-validated; MIME allowlisted; binary media capped at `10 MB`; Express JSON body capped at `16mb` to fit base64 overhead.
- **Webhook Protection:** Constant-time comparisons (`crypto.timingSafeEqual`) for secret tokens and HMAC signatures; SSRF host allowlist for Meta media downloads; path traversal check for Telegram `file_path`; per-sender rate limiting (`10/min`); replay/duplicate suppression (`500` IDs).
- **Zero Model Persistence:** `store: false` passed to Gemini Interactions and TTS calls.

---

## 12. Configuration, Deployment & Operations

### Environment Variables (`.env.example`)
| Variable | Required For | Notes |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Triage & TTS | Server-side Gemini API key |
| `APP_URL` | WhatsApp reply links | Public HTTPS URL (e.g. `https://satarkai.ai.studio`) |
| `TELEGRAM_BOT_TOKEN` | Telegram bot | Token from `@BotFather` |
| `TELEGRAM_WEBHOOK_SECRET` | Telegram webhook | Secret string matching `setWebhook`'s `secret_token` |
| `TELEGRAM_BOT_USERNAME` | Optional override | Public username without `@`; falls back to `getMe` |
| `WHATSAPP_PHONE_NUMBER_ID` | WhatsApp replies | Meta Cloud API Phone Number ID |
| `WHATSAPP_ACCESS_TOKEN` | WhatsApp replies & media | Permanent/System User Graph API token |
| `WHATSAPP_APP_SECRET` | WhatsApp webhook | Meta App Secret for `X-Hub-Signature-256` |
| `WHATSAPP_VERIFY_TOKEN` | WhatsApp verification | Custom verify token configured in Meta Dashboard |

### NPM Scripts (`package.json`)
- `npm run dev` — Local full-stack dev server (`tsx server.ts`) on port `3000`
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm run build` — Frontend build (`vite build`) + server bundle (`esbuild`)
- `npm start` — Production server (`node server.js`)
- `npm run clean` — Deletes `dist/` and `server.js`

### Telegram Webhook Setup
```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://<YOUR_DOMAIN>/api/telegram/webhook",
    "secret_token": "<YOUR_TELEGRAM_WEBHOOK_SECRET>"
  }'
```

### WhatsApp Webhook Setup (Meta App Dashboard)
1. Set **Callback URL** to `https://<YOUR_DOMAIN>/api/whatsapp/webhook` (no trailing dot or slash).
2. Enter the same **Verify Token** stored in `WHATSAPP_VERIFY_TOKEN`.
3. Subscribe to the **`messages`** webhook field and ensure the Meta app is published/live for real users.
4. Verify readiness via `GET https://<YOUR_DOMAIN>/api/whatsapp/status`.

---

## 13. Current Status, Known Limitations & Roadmap

### Current Status
- Web app (Civic Trust 3-screen redesign), Gemini 4 Hydrogen triage, Gemini 3.8 Flash Lite TTS (Telugu/Hindi), 3 demo call clips, 20 official helplines + Chakshu, and Telegram webhook (`@Satarksbot`) are wired and verified.
- WhatsApp Cloud API backend routes and secrets are configured; live Meta delivery is paused until the user finishes Meta app publishing/subscription.

### Known Limitations
1. **`/api/tts` English parity:** `server/tts.ts` already supports `en` (`en-IN`, `Kore`) and Telegram uses it, but `POST /api/tts` in `server.ts` currently validates `lang` as `"te" | "hi"` only. The web UI's `English` button gracefully falls back to the browser's `speechSynthesis` voice.
2. **In-memory bot state:** Telegram voice-language preferences, cached last verdicts, dedup sets, rate limits, and webhook diagnostics live in process memory and reset on server restart/scale-out.
3. **Client-only incident reports:** Screen 3 (*Report a Scam Incident*) saves summaries in `localStorage` only; there is no community crowdsourced scam database yet.
4. **No public-route rate limiting on `/api/triage` / `/api/tts`:** Rate limiting currently protects the Telegram and WhatsApp webhooks; web API endpoints rely on payload caps and upstream quotas.

### Suggested Next Enhancements
- Allow `"en"` in `POST /api/tts` for consistent Gemini Indian-English voice on web
- Persist Telegram user preferences and anonymized scam-trend counters in a hosted database (e.g., Firestore)
- Complete Meta WhatsApp Cloud API live verification and add interactive voice-language buttons matching Telegram
- Add IP-based rate limiting on `/api/triage` and `/api/tts`
- Add optional higher-tier model escalation for borderline high-risk calls
