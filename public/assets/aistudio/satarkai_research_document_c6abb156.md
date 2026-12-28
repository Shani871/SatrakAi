# SatarkAI — Research Document

## 1. Problem Statement
Indian citizens—especially older adults—face escalating pressure-based fraud via phone calls, WhatsApp video calls, SMS, and UPI links. Common attack vectors include:
* **Digital Arrest:** Fake police, CBI, ED, court, customs, or TRAI officials demanding isolation (“do not tell your family”), staying on video, and transferring funds to a “verification” or “RBI” account.
* **Fake KYC & Courier/Parcel Seizure:** Urgent SMS or calls threatening account freezes or seized parcels.
* **UPI Refund & Phishing Links:** Malicious links or fraudulent UPI IDs/collect requests disguised as refunds or verification.

Existing spam filters rely heavily on **keywords or caller-ID lists**, which fail against live social engineering, spoofed numbers, and code-mixed Indian speech (Telugu, Hindi, and English in the same sentence).

## 2. Product Hypothesis & Design Principles
* **Single-screen, elder-first triage:** Built for a 60-year-old under stress—minimum 20px body text, 24px verdict text, 56px+ buttons, zero login/onboarding, and clear feedback states (`recording → uploading → thinking → done`).
* **Pressure-pattern detection over keyword matching:** For audio, the model evaluates the **call itself** (tone, urgency, isolation, authority impersonation, scripted delivery, call-centre room tone) rather than a plain text transcript. Code-mixing (Telugu/Hindi/English) is explicitly treated as normal, not a fraud signal.
* **Actionable next steps, not just classification:** A RED verdict provides plain-language 60-second instructions, a **spoken verdict** in Telugu or Hindi, a **draft complaint** for the National Cyber Crime Reporting Portal (`cybercrime.gov.in`)—never auto-submitted—and **hardcoded official callback numbers** (e.g., 1930 cyber-crime helpline, major banks, local police).

## 3. Technical & Model Research
* **Native multimodal input:** Gemini 4 accepts text, image, audio, video, and PDF natively. Call recordings (`.webm` from browsers or uploaded clips up to 30 seconds) are uploaded via the Files API and passed directly as audio URIs—no intermediate speech-to-text step is required.
* **Two-tier model routing (Cost vs. Reasoning):**
  * **Tier 1 (`gemini-4-hydrogen`):** Fast everyday model with a free tier. Handles all incoming submissions first (target median response ~2 seconds).
  * **Tier 2 (`gemini-4-carbon`, `xhigh`):** Paid-tier deeper reasoning model. Invoked **only** when Hydrogen returns `confidence < 0.75`.
* **Structured JSON Output:** Locking the Gemini response schema guarantees predictable parsing across the frontend, voice synthesis, and complaint-drafting modules.
* **Audio Output Constraint (Key Finding):** Gemini 4 models accept audio *in* and return text *out*—they do **not** generate audio. Spoken verdicts in Telugu (`te-IN`) and Hindi (`hi-IN`) therefore require a separate TTS layer:
  * *MVP:* Browser `SpeechSynthesisUtterance` (zero cost, offline-capable, robotic voice—must be tested on the demo laptop).
  * *Upgrade:* Google Cloud Text-to-Speech API (higher-quality voices, returns MP3 bytes).

## 4. Dataset Landscape & The Indian Audio Gap
Public text/URL datasets are abundant, but **Indian Telugu/Hindi scam call audio is a major gap** that must be curated manually for evaluation.

| Dataset / Source | Content | Access / Notes |
| :--- | :--- | :--- |
| **SMS Phishing Dataset** (Mishra & Soni, Mendeley) | 5,971 labelled messages (638 smishing, 489 spam, 4,844 ham) with URL flags | Free download |
| **Balanced Spam and Smishing Dataset** (Mendeley) | 10,191 messages (3,397 each: ham, spam, smishing) | Free; LLM-generated (treat as synthetic) |
| **SMS Spam Collection** (UCI) | 5,574 English SMS (ham/spam) | Free (199 KB) |
| **SmishTank corpus** | 1,090+ community-submitted smishing messages | Free via paper |
| **Study on scam calls** (GitLab) | Real telephone scam audio + transcripts | Free clone (non-Indian) |
| **Scam-Call-Detection** (GitHub) | `dataset.zip` of scam and normal call audio | Free clone (non-Indian) |
| **PhishTank archive** | Live, community-verified phishing URLs | Free (account required) |
| **URL-Phish** (Mendeley) | 16,600 phishing URLs (Nov 2024 – Sep 2025) | Free download |

### Closing the Audio Gap (Evaluation Corpus Plan)
* **Target:** 10–15 real samples — ~10 scams across *digital arrest, fake KYC, parcel-customs, and UPI-refund*, plus **3 genuine calls** (critical negative controls to prevent over-triggering RED).
* **Sources:** Public awareness recordings on X/YouTube (e.g., digital-arrest recordings posted for awareness like the October 2024 Vijay Patel clip), police/bank awareness channels (Hyderabad & Telangana cyber-crime units, RBI’s *Kehta Hai* campaign), scam-baiting channels, and family recordings for genuine bank/caller baselines.
* **Preprocessing:** Verify by listening, normalise to 16 kHz mono where applicable, store in `samples/` alongside `labels.csv`.
* **Privacy & Ethics:** Testing only—**never commit downloaded recordings to a public repo**, and never play a real victim’s voice on stage without consent.