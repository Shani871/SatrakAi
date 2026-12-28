import { useEffect, useState } from "react";
import { ArrowRight, HelpCircle, Phone, Send } from "lucide-react";
import type {
  HistoryEntry,
  InputMode,
  PreferredLang,
  TriageResult,
} from "../shared/types.ts";
import { Header, type AppView } from "./components/Header.tsx";
import { Footer } from "./components/Footer.tsx";
import { TriageForm, type SubmitPayload } from "./components/TriageForm.tsx";
import { AnalysisResultView } from "./components/AnalysisResultView.tsx";
import { ReportIncidentView } from "./components/ReportIncidentView.tsx";
import { ScamPatterns } from "./components/ScamPatterns.tsx";
import { HelplineDirectory } from "./components/HelplineDirectory.tsx";
import { RecentHistory } from "./components/RecentHistory.tsx";

const HISTORY_KEY = "satarkai_recent_checks_v1";
const MAX_HISTORY = 12;

type TriagePhase = "idle" | "recording" | "uploading" | "thinking" | "done" | "error";

function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [view, setView] = useState<AppView>("home");
  const [mode, setMode] = useState<InputMode>("text");
  const [lang, setLang] = useState<PreferredLang>("en");
  const [textValue, setTextValue] = useState("");
  const [phase, setPhase] = useState<TriagePhase>("idle");
  const [result, setResult] = useState<TriageResult | null>(null);
  const [lastSnippet, setLastSnippet] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [validationError, setValidationError] = useState("");
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [telegramBotUsername, setTelegramBotUsername] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [history]);

  useEffect(() => {
    let active = true;
    fetch("/api/public-config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (
          active &&
          typeof data?.telegramBotUsername === "string" &&
          /^[a-zA-Z0-9_]{3,64}$/.test(data.telegramBotUsername)
        ) {
          setTelegramBotUsername(data.telegramBotUsername);
        }
      })
      .catch(() => {
        // Fallback scrolls to the 3-step Telegram guide section
      });
    return () => {
      active = false;
    };
  }, []);

  const telegramUrl = telegramBotUsername ? `https://t.me/${telegramBotUsername}` : null;
  const isBusy = phase === "uploading" || phase === "thinking";
  const busyLabel =
    phase === "uploading"
      ? "Uploading securely..."
      : phase === "thinking"
        ? "Checking for scam patterns..."
        : "";

  function scrollToSection(sectionId: string) {
    window.setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 40);
  }

  function handleNavigateHome(sectionId?: string) {
    setView("home");
    if (sectionId && sectionId !== "check") {
      scrollToSection(sectionId);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function handleSubmit(payload: SubmitPayload) {
    setValidationError("");
    setErrorMessage("");
    setLastSnippet(payload.snippet);
    setPhase("uploading");

    try {
      const thinkingTimer = window.setTimeout(() => {
        setPhase((prev) => (prev === "uploading" ? "thinking" : prev));
      }, 350);

      const response = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputType: payload.inputType,
          text: payload.text,
          mediaBase64: payload.mediaBase64,
          mediaMimeType: payload.mediaMimeType,
          lang,
        }),
      });

      window.clearTimeout(thinkingTimer);

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setPhase("error");
        setErrorMessage(
          typeof data?.error === "string"
            ? data.error
            : "We could not complete this check right now. If urgent, hang up and call 1930."
        );
        return;
      }

      const triageResult = data as TriageResult;
      setResult(triageResult);
      setPhase("done");
      setView("result");
      window.scrollTo({ top: 0, behavior: "smooth" });

      const entry: HistoryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        snippet: payload.snippet,
        inputMode: payload.inputType,
        result: triageResult,
      };
      setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY));
    } catch {
      setPhase("error");
      setErrorMessage(
        "Network connection interrupted. Please check your internet and try again, or call 1930 for urgent help."
      );
    }
  }

  function handleSelectExample(sampleText: string) {
    setMode("text");
    setTextValue(sampleText);
    setValidationError("");
    setErrorMessage("");
    setView("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleOpenHistory(entry: HistoryEntry) {
    setResult(entry.result);
    setLastSnippet(entry.snippet);
    setPhase("done");
    setErrorMessage("");
    setView("result");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleCheckAnother() {
    setPhase("idle");
    setErrorMessage("");
    setValidationError("");
    setView("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleOpenTelegramGuide() {
    if (view !== "home") {
      setView("home");
      scrollToSection("telegram-guide");
    } else {
      const el = document.getElementById("telegram-guide");
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <div id="top" className="flex min-h-screen flex-col bg-civic-bg text-civic-ink">
      <Header
        activeView={view}
        lang={lang}
        onLangChange={setLang}
        onNavigateHome={handleNavigateHome}
      />

      <main className="flex-1">
        {view === "home" && (
          <>
            {/* Hero Checker Band */}
            <section id="check" className="scroll-mt-16 py-10 sm:py-14">
              <div className="mx-auto max-w-5xl px-4 sm:px-6">
                <div className="mx-auto max-w-xl text-center">
                  <h1 className="font-display text-3xl font-bold tracking-tight text-civic-ink sm:text-[42px] sm:leading-[48px]">
                    Is this a scam?
                  </h1>
                  <p className="mt-2.5 text-base leading-relaxed text-civic-ink-muted">
                    Check suspicious messages, screenshots, or calls before you act.
                  </p>
                </div>

                {(validationError || errorMessage) && (
                  <div
                    role="alert"
                    className="mx-auto mt-6 max-w-2xl rounded-lg border border-[#d89993] bg-civic-error-container px-4 py-3 text-sm font-medium text-civic-tertiary"
                  >
                    {validationError || errorMessage}
                  </div>
                )}

                <div className="mt-7">
                  <TriageForm
                    mode={mode}
                    onModeChange={setMode}
                    lang={lang}
                    textValue={textValue}
                    onTextChange={setTextValue}
                    isBusy={isBusy}
                    busyLabel={busyLabel}
                    onRecordingChange={(recording) => {
                      if (recording) {
                        setPhase("recording");
                        setErrorMessage("");
                      } else {
                        setPhase((prev) => (prev === "recording" ? "idle" : prev));
                      }
                    }}
                    onSubmit={handleSubmit}
                    onValidationError={setValidationError}
                  />
                </div>

                {/* Telegram CTA Bar */}
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  {telegramUrl ? (
                    <a
                      href={telegramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-civic-primary bg-civic-secondary-container px-5 text-sm font-bold text-civic-primary whitespace-nowrap shrink-0 transition-colors hover:bg-[#bddbdb]"
                    >
                      <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Check on Telegram</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenTelegramGuide}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-civic-primary bg-civic-secondary-container px-5 text-sm font-bold text-civic-primary whitespace-nowrap shrink-0 transition-colors hover:bg-[#bddbdb]"
                    >
                      <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Check on Telegram</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleOpenTelegramGuide}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-civic-border bg-civic-surface-lowest px-5 text-sm font-bold text-civic-ink whitespace-nowrap shrink-0 transition-colors hover:border-civic-primary hover:text-civic-primary"
                  >
                    <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>3-Step Telegram Guide</span>
                  </button>
                </div>

                {/* Quiet emergency strip */}
                <div className="mt-5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-sm text-civic-ink-muted">
                  <span>Already sent money?</span>
                  <a
                    href="tel:1930"
                    className="inline-flex items-center gap-1 font-bold text-civic-tertiary hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="font-mono tabular-nums">Call 1930</span>
                  </a>
                  <span aria-hidden="true" className="text-civic-border">
                    |
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setView("report");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="inline-flex items-center gap-1 font-bold text-civic-primary hover:underline"
                  >
                    <span>Report</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </section>

            {/* 3-Step Telegram Guide Section */}
            <section
              id="telegram-guide"
              className="scroll-mt-16 border-t border-civic-border bg-civic-surface-lowest py-12 sm:py-16"
            >
              <div className="mx-auto max-w-5xl px-4 sm:px-6">
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-civic-ink sm:text-[26px]">
                      Use SatarkAI on Telegram
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-civic-ink-muted sm:text-base">
                      Simple voice-guided scam checks inside Telegram for parents and elders.
                    </p>
                  </div>

                  {telegramUrl ? (
                    <a
                      href={telegramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-civic-primary px-5 text-sm font-bold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-civic-primary-hover"
                    >
                      <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Open in Telegram</span>
                    </a>
                  ) : (
                    <span className="inline-flex min-h-[44px] items-center rounded-lg border border-civic-border bg-civic-surface-low px-4 text-xs font-bold text-civic-ink-muted whitespace-nowrap shrink-0">
                      Open your SatarkAI bot in Telegram
                    </span>
                  )}
                </div>

                <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
                  {[
                    {
                      step: "1",
                      title: "Open & Press Start",
                      text: "Open SatarkAI in Telegram and tap the Start button at the bottom of the chat.",
                    },
                    {
                      step: "2",
                      title: "Pick Voice Language",
                      text: "Choose Telugu, Hindi, English, or Text Only using the large on-screen buttons.",
                    },
                    {
                      step: "3",
                      title: "Forward & Hear Verdict",
                      text: "Forward any link, SMS, screenshot, or voice note to get a RED, AMBER, or GREEN verdict with spoken audio and 1930 / bank numbers.",
                    },
                  ].map((item) => (
                    <div
                      key={item.step}
                      className="rounded-xl border border-civic-border bg-civic-surface-low p-5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-civic-primary font-display text-xs font-bold text-white">
                          {item.step}
                        </span>
                        <h3 className="font-display text-base font-bold text-civic-ink">
                          {item.title}
                        </h3>
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-civic-ink-muted">
                        {item.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <ScamPatterns onSelectExample={handleSelectExample} />
            <HelplineDirectory />
            <RecentHistory
              entries={history}
              onOpenEntry={handleOpenHistory}
              onClearHistory={() => setHistory([])}
            />
          </>
        )}

        {view === "result" && result && (
          <AnalysisResultView
            result={result}
            lang={lang}
            lastSnippet={lastSnippet}
            onBack={handleCheckAnother}
            onCheckAnother={handleCheckAnother}
            onOpenReport={() => {
              setView("report");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {view === "report" && (
          <ReportIncidentView
            onBack={() => {
              setView("home");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            initialDescription={lastSnippet}
          />
        )}
      </main>

      <Footer
        telegramUrl={telegramUrl}
        onOpenTelegramFallback={handleOpenTelegramGuide}
        onOpenReport={() => {
          setView("report");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    </div>
  );
}
