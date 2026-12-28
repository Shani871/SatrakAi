# SatarkAI — Planning Document

## 1. Scope & Guiding Rule
> **Core Rule:** *A deployed URL at 2:00 PM beats a beautiful app at 5:00 PM.* Judges evaluate verified, live submissions—localhost is not a submission.

* **In Scope (MVP — Required for Deploy):**
  * Single-page vanilla HTML/JS/CSS frontend (`index.html`, no build step/framework).
  * FastAPI backend (`POST /triage`, `GET /health`) running on Cloud Run (`asia-south1`, Mumbai).
  * Single unified Gemini 4 Hydrogen call accepting `audio`, `image`, or `text`.
  * Locked JSON schema output (`verdict`, `scam_type`, `confidence`, `headline`, `reasons`, `do_now`, `spoken_te`, `spoken_hi`).
* **Post-Deploy Enhancements (In Priority Order):**
  1. Model routing escalation (`gemini-4-hydrogen` → `gemini-4-carbon` when `confidence < 0.75`).
  2. Spoken verdict via browser `speechSynthesis` (`te-IN` / `hi-IN`).
  3. Complaint draft generator (`cybercrime.gov.in` narrative + copy button) and hardcoded callback lookup (20 official numbers including `1930`).
  4. Optional upgrade to Google Cloud TTS (only if ahead of schedule at 4:00 PM).
* **Cut Order (If Behind Schedule):** Spoken verdict → Complaint draft → Screenshot input. **Never cut deployment.**

## 2. System Architecture
* **Frontend:** Single `index.html` with inline CSS/JS. Three inputs:
  1. *Record a call* (`navigator.mediaDevices.getUserMedia`, max 30s, visible countdown, uploads on stop).
  2. *Upload a screenshot* (`<input type="file" accept="image/*">`).
  3. *Paste a link or UPI ID* (single text input + submit button).
* **Backend:** FastAPI + `uvicorn` in a Docker container (`$PORT`). Reads `GEMINI_API_KEY` from environment variables only.
* **Data Contract (`schema.json` — Locked at 10:00 AM):**
  * Required: `verdict` (`RED | AMBER | GREEN`), `scam_type`, `confidence` (`number`), `headline`, `reasons` (max 3 items), `do_now` (60-second actions).
  * Optional/Voice: `spoken_te`, `spoken_hi` (two short spoken sentences each).
* **Fallback Guardrail:** All Gemini calls wrapped in `try/except`, returning an `AMBER` “could not assess” card instead of a stack trace.

## 3. Sprint Timeline (One-Day Build)

| Time | Phase | Key Deliverable / Exit Gate |
| :--- | :--- | :--- |
| **Before 9:00** | **Step 0: Prep** | Gemini API key (with billing for Carbon if used), Antigravity installed, `gcloud` CLI authenticated with Cloud Run & Artifact Registry enabled, 10–15 sample corpus + `labels.csv`, empty GitHub repo cloned. |
| **9:00 – 9:45** | **Step 1: Prompt Prototyping** | Tune system prompt in Google AI Studio (`gemini-4-hydrogen`). **Gate:** 12/15 samples correct colour; **0 genuine calls marked RED**. Save to `prompt.md`. |
| **9:45 – 10:00** | **Step 2: Lock Schema** | Finalise `schema.json` in AI Studio JSON mode and re-run all 15 samples. Do not alter after 10:00. |
| **10:00 – 11:30** | **Step 3–4: Scaffold & Backend** | Use Antigravity to build FastAPI backend (`POST /triage`, `GET /health`), single `index.html`, and `Dockerfile`. **Gate:** `curl -F "text=bit.ly/kyc-update-now" -F "lang=en" localhost:8000/triage` returns valid JSON. |
| **11:30 – 13:00** | **Step 5: Frontend Build** | Elder-first UI (≥20px body, ≥24px verdict, ≥56px buttons, visible states, clean result card). |
| **13:45** | **Step 8: Deploy to Cloud Run** | `gcloud run deploy satarkai --source . --region asia-south1 --allow-unauthenticated --set-env-vars GEMINI_API_KEY=...`. Test on phone via mobile data. Add URL to submission & README. |
| **14:00** | **Step 6–7: Routing & Voice** | Add Carbon escalation (`confidence < 0.75`) and browser TTS (`spoken_te` / `spoken_hi`). Re-deploy after each feature. |
| **15:00** | **Step 9: Act Layer** | Add `cybercrime.gov.in` complaint draft (copyable, never auto-submitted) + hardcoded 20-number official callback JSON. Re-deploy. |
| **16:00 – 17:00** | **Step 10: Rehearse & Fallback** | Feature freeze at 16:00. Record 2-minute backup video. Rehearse 90-second live script 3 times out loud. Pre-load tabs, audio file, and mobile device. |

## 4. Risk Register & Mitigations

| Risk / Failure Mode | Root Cause | Mitigation / Fix |
| :--- | :--- | :--- |
| Audio upload returns `400` | Browser records `.webm`, backend sends `audio/mp3` | Read MIME type dynamically from the uploaded blob; never hardcode. |
| Model returns prose, not JSON | Schema missing or misattached | Verify `response_format` with `mime_type: "application/json"` on the API request. |
| Local works, Cloud Run throws `500` | `GEMINI_API_KEY` missing in deployment | Pass `--set-env-vars` on deploy and inspect Cloud Run logs. |
| First demo call takes ~8s (cold start) | Cloud Run scaled to zero | Ping the deployed URL 2 minutes before presenting. |
| All samples come back `RED` | Prompt over-tuned on scams | Re-test with genuine bank calls and relax trigger phrasing until balanced. |
| Wrong bank/helpline number shown | Live web scraping breaks or hallucinates | Hardcode 20 verified official numbers locally; do not scrape during the sprint. |
| Venue Wi-Fi / API quota fails on stage | Live network/service outage | Pre-recorded 2-minute backup video open in a tab + phone on mobile data. |

## 5. 90-Second Demo Script
1. **Problem (15s):** One sentence on the problem with one concrete number.
2. **Audio Playback (3s+):** Play the scam recording so judges hear the pressure in the caller’s voice.
3. **Live Verdict:** Submit the clip, show the colour-coded verdict card, and read the headline aloud.
4. **Spoken Output:** Play the Telugu audio verdict.
5. **Architecture Close (1 sentence):** Hydrogen screened it; Carbon handles the uncertain cases.