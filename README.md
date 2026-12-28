<p align="center">
  <img src="src/assets/images/satarkai_logo_light_1798450624041.jpg" alt="SatarkAI Logo" width="180" />
</p>

<h1 align="center">SatarkAI</h1>

<p align="center">
  <strong>Calm, voice-guided scam verification for Indian families and older adults.</strong><br />
  Check suspicious calls, screenshots, SMS messages, links, and UPI IDs across the Web, Telegram, and WhatsApp.
</p>

<p align="center">
  <a href="https://satarkai.ai.studio">Live App</a> ·
  <a href="https://t.me/Satarksbot">Telegram Bot (@Satarksbot)</a> ·
  <a href="#api-endpoints">API Reference</a> ·
  <a href="#local-development">Local Setup</a>
</p>

---

## Why SatarkAI?

When someone receives a threatening **"Digital Arrest"** video call, a fake **KYC suspension** SMS, or a **UPI refund** trap, panic makes it hard to think clearly. SatarkAI evaluates **pressure patterns and social engineering** rather than fragile keyword lists, returns a clear **RED / AMBER / GREEN** verdict in plain language, speaks the advice aloud in **Telugu or Hindi**, and puts verified Indian helplines (`1930`, banks, UPI apps, RBI, NPCI, Chakshu) one tap away.

Code-mixing between Telugu, Hindi, and English is handled naturally and is never treated as a fraud signal.

---

## Key Features

### Web App (Civic Trust UI)
- **3-Tab Scam Checker**:
  - **Message & UPI**: Paste suspicious SMS messages, WhatsApp forwards, URLs, or UPI IDs—or test built-in examples (`Digital Arrest`, `Fake KYC`, `UPI Scam`, `Genuine Alert`).
  - **Screenshot**: Upload chat screenshots, QR codes, or payment requests (`PNG`, `JPG`, `WebP`, `GIF` up to `10 MB`) with an optional note.
  - **Record**: Live 30-second `MediaRecorder` call recorder with waveform meter, audio file upload, and **3 playable sample call clips** (`Digital Arrest call`, `UPI refund trap`, `Genuine bank reminder`).
- **Analysis Result View**:
  - High-contrast **RED** (High Risk — Likely Scam), **AMBER** (Suspicious — Verify First), or **GREEN** (Verified Safe — Looks Genuine) banner with a **5-segment confidence gauge**.
  - Plain-language reasons explaining *why* it was flagged and a numbered **What To Do Next** checklist.
  - **Spoken Verdict Audio**: Natural Telugu (`te-IN`) and Hindi (`hi-IN`) audio powered by Gemini TTS (with browser speech fallback), plus English readout via device speech.
  - **Family Alert Drawer**: Save a trusted family contact on-device for one-tap phone call or pre-filled WhatsApp alert, view matched official bank numbers, and copy an editable `cybercrime.gov.in` complaint draft.
- **Report a Scam Incident View**: Urgent `1930` banner plus a 5-step incident form saved locally in `localStorage` that generates a reference ID (`STK-REP-xxxx`) and a ready-to-copy summary for `cybercrime.gov.in`.
- **Trusted Helpline Directory**: Searchable directory of **20 verified official Indian helplines** (`1930`, `112`, `14567`, `14448`, `1915`, 11 major banks, PhonePe, Google Pay, Paytm, NPCI `1800 120 1740`) plus the **Chakshu** (`sancharsaathi.gov.in`) portal.
- **Recent Checks**: Stored locally in the browser (`localStorage`)—no raw call audio or screenshots are stored on the server.

### Telegram Bot (`@Satarksbot`)
- Forward any **text, link, photo/screenshot, voice note, audio file, or document** to receive an instant **RED / AMBER / GREEN** verdict with official callback numbers.
- **Interactive Voice Language Picker**: Choose spoken audio replies in **Telugu**, **Hindi**, **English**, or **Text Only** right from inline buttons.
- **Instant Replay Buttons** under every verdict (`🔊 తెలుగు`, `🔊 हिन्दी`, `🔊 English`, `🌐 Change Voice Language`).
- Supports `/start`, `/help`, `/lang`, `/te`, `/hi`, `/en`, and `/mute`.

### WhatsApp Business Cloud API Integration
- Webhook endpoints ready for **Meta WhatsApp Cloud API (`v25.0`)** with HMAC-SHA256 signature verification (`X-Hub-Signature-256`), Meta media-host allowlisting, duplicate-message filtering, and per-sender rate limiting.

---

## Architecture & Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, `lucide-react`
- **Backend**: Node.js, Express 4 (`server.ts`, bundled with `esbuild` to `server.js` for production)
- **AI Triage**: `@google/genai` Interactions API using **`gemini-4-hydrogen`** with locked JSON schema output and `store: false`. Automatically runs a **second high-reasoning pass** (`thinking_level: "high"`) when initial confidence is below `0.75`.
- **Speech Synthesis (TTS)**: Dedicated `v1beta` `@google/genai` client using **`gemini-3.8-flash-lite-tts`** to return `audio/wav` natural voice alerts in Telugu (`te-IN`), Hindi (`hi-IN`), and Indian English (`en-IN`), plus the 3 demo call clips.
- **Typography & Design**: Warm Civic Trust palette (`#FBF9F6`, `#F5F3F0`, `#004343`, `#9F2011`, `#BFC8C8`) with **Plus Jakarta Sans**, **Lato**, **Red Hat Mono** (`tabular-nums`), **Noto Sans Telugu**, and **Noto Sans Devanagari**.

---

## Project Structure

```text
.
├── index.html                  # HTML entry point & Google Fonts
├── server.ts                   # Express server, API routes, Vite middleware
├── server/
│   ├── triage.ts               # Gemini multimodal scam-triage engine & MIME validation
│   ├── tts.ts                  # Gemini TTS speech synthesis & demo audio clips
│   ├── telegram.ts             # Telegram Bot webhook handler & voice-language picker
│   └── whatsapp.ts             # Meta WhatsApp Cloud API v25.0 webhook handler
├── shared/
│   ├── types.ts                # Shared TypeScript interfaces
│   ├── helplines.ts            # 20 verified official Indian helplines + matcher
│   └── examples.ts             # Built-in scam & genuine control examples
└── src/
    ├── App.tsx                 # 3-screen flow: Home, Analysis Result, Report Incident
    ├── index.css               # Tailwind v4 & Civic Trust design tokens
    ├── lib/
    │   ├── i18n.ts             # English / Telugu / Hindi UI strings
    │   └── media.ts            # Audio recorder & safe URL utilities
    └── components/
        ├── Header.tsx
        ├── Footer.tsx
        ├── TriageForm.tsx
        ├── AnalysisResultView.tsx
        ├── ReportIncidentView.tsx
        ├── FamilyAlertDrawer.tsx
        ├── ScamPatterns.tsx
        ├── HelplineDirectory.tsx
        └── RecentHistory.tsx
```

---

## Local Development

### Prerequisites
- Node.js 20+ (or compatible runtime)
- A **Gemini API key**

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and fill in your values (never commit real secrets):

```env
GEMINI_API_KEY="your_gemini_api_key"
APP_URL="http://localhost:3000"

# Optional: Telegram Bot webhook
TELEGRAM_BOT_TOKEN=""
TELEGRAM_WEBHOOK_SECRET=""

# Optional: WhatsApp Business Cloud API (v25.0)
WHATSAPP_PHONE_NUMBER_ID=""
WHATSAPP_ACCESS_TOKEN=""
WHATSAPP_APP_SECRET=""
WHATSAPP_VERIFY_TOKEN=""
```

### 3. Run the dev server
```bash
npm run dev
```
The app and API run together on `http://localhost:3000`.

### 4. Type-check, build, and run production
```bash
npm run lint
npm run build
npm start
```

| Script | Description |
| :--- | :--- |
| `npm run dev` | Runs Express + Vite dev middleware via `tsx server.ts` |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`) |
| `npm run build` | Builds frontend (`dist/`) and bundles server (`server.js`) |
| `npm start` | Starts the compiled production server (`node server.js`) |
| `npm run clean` | Removes `dist/` and `server.js` |

---

## API Endpoints

| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/health` | Health check (`{ status: "ok", timestamp }`) |
| `GET /api/public-config` | Public runtime config (`{ telegramBotUsername }`) |
| `POST /api/triage` | Analyze `text`, `image`, or `audio` (`max 10 MB`) and return structured verdict JSON |
| `GET /api/demo-clips` | List metadata for the 3 sample call recordings |
| `GET /api/demo-audio/:clipId` | Stream cached WAV audio for a demo call clip |
| `POST /api/tts` | Synthesize Telugu (`te`) or Hindi (`hi`) WAV speech for verdict text (max 600 chars) |
| `GET /api/telegram/status` | Non-secret Telegram webhook readiness and counters |
| `POST /api/telegram/webhook` | Telegram Bot webhook (verified via `X-Telegram-Bot-Api-Secret-Token`) |
| `GET /api/whatsapp/status` | Non-secret WhatsApp webhook readiness and counters |
| `GET /api/whatsapp/webhook` | Meta webhook verification challenge |
| `POST /api/whatsapp/webhook` | WhatsApp incoming message webhook (verified via `X-Hub-Signature-256`) |

---

## Connecting Telegram Webhook

Once your server is deployed on a public HTTPS URL (for example `https://satarkai.ai.studio`) with `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` configured:

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://<YOUR_DOMAIN>/api/telegram/webhook",
    "secret_token": "<YOUR_TELEGRAM_WEBHOOK_SECRET>"
  }'
```

---

## Security & Privacy

- API keys and webhook secrets live strictly on the server via environment variables; no secret is ever exposed to the browser or committed to the repository.
- Calls to Gemini use `store: false`.
- Web history, trusted family contact, and prepared incident summaries stay strictly in your browser's `localStorage`.
- Both messaging webhooks verify request authenticity before processing (timing-safe secret header comparison on Telegram; raw-body HMAC-SHA256 verification on WhatsApp), deduplicate updates, and rate-limit per sender (`10` requests/minute).
- Media uploads are allowlisted by MIME type and capped at `10 MB`.
- Sets `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`, disables `X-Powered-By`, and validates external URLs before rendering links.

---

## Disclaimer

SatarkAI provides **assistive scam screening** and **never submits complaints automatically**. Always verify urgent money, legal, or KYC requests using official numbers printed on your bank card/statement or inside the official app. If money has already been stolen, call **1930** immediately and report at [cybercrime.gov.in](https://cybercrime.gov.in).
