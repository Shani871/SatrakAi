import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  ExternalLink,
  Link2Off,
  Loader2,
  Phone,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Square,
  Volume2,
} from "lucide-react";
import type { PreferredLang, TriageResult, Verdict } from "../../shared/types.ts";
import { matchHelplines } from "../../shared/helplines.ts";
import { FamilyAlertDrawer } from "./FamilyAlertDrawer.tsx";

interface AnalysisResultViewProps {
  result: TriageResult;
  lang: PreferredLang;
  lastSnippet: string;
  onBack: () => void;
  onCheckAnother: () => void;
  onOpenReport: () => void;
}

const VERDICT_THEME: Record<
  Verdict,
  {
    pillBg: string;
    pillText: string;
    pillLabel: string;
    bannerBg: string;
    bannerBorder: string;
    headlineColor: string;
    summaryColor: string;
    gaugeActive: string;
    gaugeInactive: string;
    gaugeText: string;
    badgeBorder: string;
    icon: typeof AlertTriangle;
  }
> = {
  RED: {
    pillBg: "bg-civic-tertiary",
    pillText: "text-white",
    pillLabel: "High Risk — Likely Scam",
    bannerBg: "bg-civic-error-container",
    bannerBorder: "border-[#d89993]",
    headlineColor: "text-civic-tertiary",
    summaryColor: "text-[#63150e]",
    gaugeActive: "bg-civic-tertiary",
    gaugeInactive: "bg-civic-tertiary/20",
    gaugeText: "text-civic-tertiary",
    badgeBorder: "border-civic-tertiary/30",
    icon: AlertTriangle,
  },
  AMBER: {
    pillBg: "bg-warning",
    pillText: "text-white",
    pillLabel: "Suspicious — Verify First",
    bannerBg: "bg-warning-container",
    bannerBorder: "border-[#d9b36c]",
    headlineColor: "text-on-warning-container",
    summaryColor: "text-[#5c2c0b]",
    gaugeActive: "bg-warning",
    gaugeInactive: "bg-warning/20",
    gaugeText: "text-warning",
    badgeBorder: "border-warning/30",
    icon: AlertCircle,
  },
  GREEN: {
    pillBg: "bg-success",
    pillText: "text-white",
    pillLabel: "Verified Safe — Looks Genuine",
    bannerBg: "bg-success-container",
    bannerBorder: "border-[#86c79c]",
    headlineColor: "text-on-success-container",
    summaryColor: "text-[#144326]",
    gaugeActive: "bg-success",
    gaugeInactive: "bg-success/20",
    gaugeText: "text-success",
    badgeBorder: "border-success/30",
    icon: ShieldCheck,
  },
};

const REASON_ICONS = [Link2Off, Clock, ShieldAlert, AlertTriangle];

function formatRefId(checkedAt: string): string {
  const digits = checkedAt.replace(/\D/g, "");
  return `STK-${digits.slice(-4) || "8492"}`;
}

export function AnalysisResultView({
  result,
  lang,
  lastSnippet,
  onBack,
  onCheckAnother,
  onOpenReport,
}: AnalysisResultViewProps) {
  const [speakingLang, setSpeakingLang] = useState<"te" | "hi" | "en" | null>(null);
  const [loadingLang, setLoadingLang] = useState<"te" | "hi" | "en" | null>(null);
  const [voiceNotice, setVoiceNotice] = useState("");
  const [copiedWarning, setCopiedWarning] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cachedUrlsRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    const cache = cachedUrlsRef.current;
    return () => {
      stopPlayback();
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  useEffect(() => {
    stopPlayback();
    setVoiceNotice("");
    setCopiedWarning(false);
    setDrawerOpen(false);
    cachedUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    cachedUrlsRef.current.clear();
  }, [result]);

  function stopPlayback() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingLang(null);
    setLoadingLang(null);
  }

  function playBrowserFallback(text: string, target: "te" | "hi" | "en") {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setVoiceNotice("Audio playback is not available on this device. Please read the summary below.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const locale = target === "te" ? "te-IN" : target === "hi" ? "hi-IN" : "en-IN";
    utterance.lang = locale;
    utterance.rate = 0.92;
    const voices = window.speechSynthesis.getVoices();
    const matched =
      voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(target));
    if (matched) utterance.voice = matched;
    utterance.onend = () => setSpeakingLang(null);
    utterance.onerror = () => {
      setSpeakingLang(null);
      setVoiceNotice("Could not play audio on this device. Please read the summary below.");
    };
    setSpeakingLang(target);
    window.speechSynthesis.speak(utterance);
  }

  async function playUrl(url: string, target: "te" | "hi" | "en") {
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => {
      setSpeakingLang(null);
      audioRef.current = null;
    };
    audio.onerror = () => {
      setSpeakingLang(null);
      audioRef.current = null;
      setVoiceNotice("Could not play voice audio. Please read the summary below.");
    };
    setSpeakingLang(target);
    await audio.play();
  }

  async function speakVerdict(target: "te" | "hi" | "en") {
    if (speakingLang === target || loadingLang === target) {
      stopPlayback();
      return;
    }

    const englishSummary = [
      result.verdict === "RED"
        ? "Warning. This looks like a scam."
        : result.verdict === "AMBER"
          ? "Please pause and verify this before acting."
          : "This looks genuine, though never share your OTP or PIN.",
      result.headline,
      result.do_now[0] ? `Next step: ${result.do_now[0]}` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const spokenText =
      target === "te"
        ? result.spoken_te
        : target === "hi"
          ? result.spoken_hi
          : englishSummary;

    if (!spokenText) {
      setVoiceNotice("No spoken summary is available for this check.");
      return;
    }

    stopPlayback();
    setVoiceNotice("");

    const cacheKey = `${target}:${spokenText}`;
    const existingUrl = cachedUrlsRef.current.get(cacheKey);
    if (existingUrl) {
      try {
        await playUrl(existingUrl, target);
      } catch {
        playBrowserFallback(spokenText, target);
      }
      return;
    }

    setLoadingLang(target);
    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: spokenText, lang: target }),
      });

      if (!response.ok) {
        setLoadingLang(null);
        setVoiceNotice("Natural voice is temporarily unavailable — using device voice.");
        playBrowserFallback(spokenText, target);
        return;
      }

      const wavBlob = await response.blob();
      const objectUrl = URL.createObjectURL(wavBlob);
      cachedUrlsRef.current.set(cacheKey, objectUrl);
      setLoadingLang(null);
      await playUrl(objectUrl, target);
    } catch {
      setLoadingLang(null);
      setVoiceNotice("Using device voice because the audio service could not be reached.");
      playBrowserFallback(spokenText, target);
    }
  }

  async function handleCopyWarning() {
    const shareText = [
      `SatarkAI Safety Check (${theme.pillLabel}): ${result.scam_type}`,
      result.headline,
      result.reasons[0] ? `Why flagged: ${result.reasons[0]}` : "",
      "Do NOT click links, share OTP/PIN, or transfer money. Call 1930 if money was lost.",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedWarning(true);
      window.setTimeout(() => setCopiedWarning(false), 2400);
    } catch {
      setDrawerOpen(true);
    }
  }

  const theme = VERDICT_THEME[result.verdict];
  const VerdictIcon = theme.icon;
  const confidencePct = Math.max(0, Math.min(100, Math.round(result.confidence * 100)));
  const activeSegments = Math.max(1, Math.min(5, Math.round(confidencePct / 20)));
  const refId = formatRefId(result.checked_at);
  const checkedLabel = new Date(result.checked_at).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const matchedBanks = matchHelplines(result.matched_entities, lastSnippet).filter(
    (h) => h.id !== "cyber-1930"
  );
  const sourceBadge =
    result.input_mode === "audio"
      ? "Call Audio"
      : result.input_mode === "image"
        ? "Screenshot"
        : "SMS / Text";

  const showUrgentActions = result.verdict === "RED" || result.verdict === "AMBER";

  return (
    <section className="py-8 sm:py-10">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Top back bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-civic-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Back to Scam Checker</span>
          </button>

          <p className="text-xs text-civic-ink-muted">
            <span>{checkedLabel}</span>
            <span aria-hidden="true"> · </span>
            <span className="font-mono font-medium tabular-nums">Ref #{refId}</span>
          </p>
        </div>

        {/* Primary Verdict Banner */}
        <div
          aria-live="polite"
          className={`rounded-xl border p-5 sm:p-7 ${theme.bannerBg} ${theme.bannerBorder}`}
        >
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold ${theme.pillBg} ${theme.pillText}`}
                >
                  <VerdictIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{theme.pillLabel}</span>
                </span>
                <span
                  className={`inline-flex items-center rounded-full border bg-civic-surface-lowest/90 px-3 py-1 text-xs font-bold ${theme.badgeBorder} ${theme.headlineColor}`}
                >
                  {result.scam_type}
                </span>
              </div>

              <h1
                className={`mt-4 font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl ${theme.headlineColor}`}
              >
                {result.headline}
              </h1>

              {result.complaint_summary && (
                <p className={`mt-2.5 max-w-2xl text-base leading-relaxed ${theme.summaryColor}`}>
                  {result.complaint_summary}
                </p>
              )}
            </div>

            {/* 5-segment Confidence Gauge */}
            <div
              className={`w-full shrink-0 rounded-xl border bg-civic-surface-lowest/90 p-4 md:w-56 ${theme.badgeBorder}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-civic-ink">
                  {result.verdict === "GREEN" ? "Safety Confidence" : "Scam Confidence"}
                </span>
                <span className={`font-mono text-sm font-semibold tabular-nums ${theme.gaugeText}`}>
                  {confidencePct}%
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-5 gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((seg) => (
                  <div
                    key={seg}
                    className={`h-2 rounded-full ${
                      seg <= activeSegments ? theme.gaugeActive : theme.gaugeInactive
                    }`}
                  />
                ))}
              </div>

              <p className="mt-2.5 text-xs text-civic-ink-muted">
                {result.escalated
                  ? "Double-checked with deep review"
                  : `Matches ${Math.max(1, result.reasons.length)} key signal${
                      result.reasons.length === 1 ? "" : "s"
                    }`}
              </p>
            </div>
          </div>
        </div>

        {/* 2-Column Breakdown */}
        <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Column (7 cols): Message Checked + Voice Readout + Why Flagged */}
          <div className="flex flex-col gap-6 lg:col-span-7">
            {/* Message You Checked */}
            <div className="rounded-xl border border-civic-border bg-civic-surface-lowest p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-civic-ink">
                  {result.input_mode === "audio"
                    ? "Call Audio You Checked"
                    : result.input_mode === "image"
                      ? "Screenshot You Checked"
                      : "Message You Checked"}
                </h2>
                <span className="rounded-md bg-civic-surface-low px-2.5 py-1 text-xs font-bold text-civic-ink-muted">
                  {sourceBadge}
                </span>
              </div>

              <div className="mt-4 rounded-lg border border-civic-border bg-civic-surface-low p-4">
                <p className="break-words font-mono text-sm leading-relaxed text-civic-ink">
                  {lastSnippet || "Submitted content reviewed securely without storing raw media."}
                </p>
              </div>

              {/* Voice Readout Controls */}
              <div className="mt-5 border-t border-civic-border pt-4">
                <p className="text-xs font-bold text-civic-ink-muted">
                  Listen to this verdict in your language
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {(
                    [
                      { id: "te", label: "తెలుగు" },
                      { id: "hi", label: "हिन्दी" },
                      { id: "en", label: "English" },
                    ] as const
                  ).map((item) => {
                    const isLoading = loadingLang === item.id;
                    const isSpeaking = speakingLang === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => speakVerdict(item.id)}
                        className={`inline-flex min-h-[42px] items-center gap-2 rounded-full border px-4 text-xs font-bold transition-colors ${
                          isSpeaking || isLoading
                            ? "border-civic-primary bg-civic-primary text-white"
                            : "border-civic-border bg-civic-surface-lowest text-civic-ink hover:border-civic-primary hover:text-civic-primary"
                        }`}
                      >
                        {isLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                        ) : isSpeaking ? (
                          <Square className="h-3 w-3 fill-current shrink-0" aria-hidden="true" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {isLoading
                            ? "Preparing..."
                            : isSpeaking
                              ? "Stop"
                              : item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {voiceNotice && (
                  <p className="mt-2 text-xs text-civic-ink-muted">{voiceNotice}</p>
                )}

                {lang === "te" && result.spoken_te && (
                  <p className="mt-3 rounded-lg bg-civic-surface-low px-3.5 py-2.5 text-sm leading-relaxed text-civic-ink">
                    {result.spoken_te}
                  </p>
                )}
                {lang === "hi" && result.spoken_hi && (
                  <p className="mt-3 rounded-lg bg-civic-surface-low px-3.5 py-2.5 text-sm leading-relaxed text-civic-ink">
                    {result.spoken_hi}
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-civic-border pt-4">
                <button
                  type="button"
                  onClick={handleCopyWarning}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-civic-primary hover:underline"
                >
                  {copiedWarning ? (
                    <>
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Warning Copied</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Copy Warning for Family</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onCheckAnother}
                  className="text-sm font-medium text-civic-ink hover:text-civic-primary hover:underline"
                >
                  Check another message
                </button>
              </div>
            </div>

            {/* Why This Was Flagged */}
            {result.reasons.length > 0 && (
              <div className="rounded-xl border border-civic-border bg-civic-surface-lowest p-5 sm:p-6">
                <h2 className="font-display text-xl font-bold text-civic-ink">
                  {result.verdict === "GREEN"
                    ? "Why This Looks Safe"
                    : "Why This Was Flagged"}
                </h2>

                <ul className="mt-4 divide-y divide-civic-border">
                  {result.reasons.map((reason, idx) => {
                    const Icon = REASON_ICONS[idx % REASON_ICONS.length];
                    return (
                      <li key={idx} className="flex items-start gap-3.5 py-4 first:pt-1 last:pb-1">
                        <Icon
                          className={`mt-0.5 h-5 w-5 shrink-0 ${
                            result.verdict === "GREEN"
                              ? "text-success"
                              : result.verdict === "AMBER"
                                ? "text-warning"
                                : "text-civic-tertiary"
                          }`}
                          aria-hidden="true"
                        />
                        <p className="text-sm leading-relaxed text-civic-ink sm:text-[15px]">
                          {reason}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* Right Column (5 cols): What To Do Next */}
          <aside className="rounded-xl border border-civic-border bg-civic-surface-low p-5 sm:p-6 lg:col-span-5">
            <h2 className="font-display text-xl font-bold text-civic-ink">
              What To Do Next
            </h2>

            {result.do_now.length > 0 && (
              <ol className="mt-5 space-y-4">
                {result.do_now.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold text-white ${
                        idx === result.do_now.length - 1 && result.verdict === "RED"
                          ? "bg-civic-tertiary"
                          : "bg-civic-primary"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <p className="pt-0.5 text-sm leading-relaxed text-civic-ink">
                      {step}
                    </p>
                  </li>
                ))}
              </ol>
            )}

            <div className="my-5 border-t border-civic-border" />

            <div className="flex flex-col gap-3">
              <a
                href="tel:1930"
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg bg-civic-tertiary-container px-5 font-display text-sm font-bold text-white transition-colors hover:bg-civic-tertiary"
              >
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="font-mono tabular-nums">Call 1930 Now</span>
              </a>

              <a
                href="https://cybercrime.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg bg-civic-primary px-5 font-display text-sm font-bold text-white transition-colors hover:bg-civic-primary-hover"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Report on cybercrime.gov.in</span>
              </a>

              {showUrgentActions && (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-civic-primary bg-civic-secondary-container px-5 text-sm font-bold text-civic-primary transition-colors hover:bg-[#bddbdb]"
                >
                  <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Warn Family &amp; Draft Complaint</span>
                </button>
              )}

              <a
                href="https://sancharsaathi.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-civic-border bg-civic-surface-lowest px-5 text-sm font-bold text-civic-ink transition-colors hover:border-civic-primary hover:text-civic-primary"
              >
                <span>Block Sender on Chakshu</span>
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={onOpenReport}
                className="pt-1 text-center text-xs font-bold text-civic-primary hover:underline"
              >
                Log incident details &amp; prepare report →
              </button>
            </div>

            {matchedBanks.length > 0 && (
              <div className="mt-5 border-t border-civic-border pt-4">
                <p className="text-xs font-bold text-civic-ink-muted">
                  Official numbers mentioned
                </p>
                <div className="mt-2 flex flex-col gap-2">
                  {matchedBanks.map((h) => (
                    <a
                      key={h.id}
                      href={`tel:${h.number}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-civic-border bg-civic-surface-lowest px-3.5 py-2.5 text-sm transition-colors hover:border-civic-primary"
                    >
                      <span className="truncate font-medium text-civic-ink">{h.shortName}</span>
                      <span className="font-mono text-xs font-semibold text-civic-primary tabular-nums whitespace-nowrap shrink-0">
                        {h.displayNumber}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>

      {showUrgentActions && (
        <FamilyAlertDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          result={result}
          lang={lang}
          lastSnippet={lastSnippet}
        />
      )}
    </section>
  );
}
