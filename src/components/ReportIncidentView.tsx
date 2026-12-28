import { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Paperclip,
  Phone,
  Send,
  Trash2,
} from "lucide-react";

interface ReportIncidentViewProps {
  onBack: () => void;
  initialDescription?: string;
}

interface StoredReport {
  refId: string;
  category: string;
  lostMoney: boolean;
  amountInr: string;
  utrNumber: string;
  scammerPhone: string;
  suspiciousLink: string;
  description: string;
  attachmentName: string;
  contact: string;
  createdAt: string;
}

const REPORTS_STORAGE_KEY = "satarkai_local_reports_v1";

const CATEGORIES = [
  "Fake KYC",
  "Digital Arrest",
  "UPI / QR Scam",
  "Job / Task Scam",
  "Other",
];

function generateRefId(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `STK-REP-${num}`;
}

export function ReportIncidentView({
  onBack,
  initialDescription = "",
}: ReportIncidentViewProps) {
  const [category, setCategory] = useState("Fake KYC");
  const [lostMoney, setLostMoney] = useState(false);
  const [amountInr, setAmountInr] = useState("");
  const [utrNumber, setUtrNumber] = useState("");
  const [scammerPhone, setScammerPhone] = useState("");
  const [suspiciousLink, setSuspiciousLink] = useState("");
  const [description, setDescription] = useState(initialDescription);
  const [attachmentName, setAttachmentName] = useState("");
  const [contact, setContact] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState<StoredReport | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("Attachment must be under 10 MB.");
      return;
    }
    setAttachmentName(file.name);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!description.trim() && !scammerPhone.trim() && !suspiciousLink.trim()) {
      setError("Please add a phone number, link/UPI, or short description of what happened.");
      return;
    }

    const report: StoredReport = {
      refId: generateRefId(),
      category,
      lostMoney,
      amountInr: lostMoney ? amountInr.trim() : "",
      utrNumber: lostMoney ? utrNumber.trim() : "",
      scammerPhone: scammerPhone.trim(),
      suspiciousLink: suspiciousLink.trim(),
      description: description.trim(),
      attachmentName,
      contact: contact.trim(),
      createdAt: new Date().toISOString(),
    };

    try {
      const existingRaw = localStorage.getItem(REPORTS_STORAGE_KEY);
      const existing = existingRaw ? (JSON.parse(existingRaw) as StoredReport[]) : [];
      const next = [report, ...(Array.isArray(existing) ? existing : [])].slice(0, 20);
      localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Continue cleanly even if storage quota is full
    }

    setSubmitted(report);
  }

  const narrativeSummary = submitted
    ? [
        `SatarkAI Incident Summary (${submitted.refId})`,
        `Date: ${new Date(submitted.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`,
        `Category: ${submitted.category}`,
        `Money lost: ${submitted.lostMoney ? "Yes" : "No"}`,
        submitted.amountInr ? `Amount (INR): ${submitted.amountInr}` : "",
        submitted.utrNumber ? `UTR / Ref No: ${submitted.utrNumber}` : "",
        submitted.scammerPhone ? `Scammer Phone / Header: ${submitted.scammerPhone}` : "",
        submitted.suspiciousLink ? `Suspicious Link / UPI: ${submitted.suspiciousLink}` : "",
        submitted.description ? `Details: ${submitted.description}` : "",
        submitted.attachmentName ? `Evidence file ready on device: ${submitted.attachmentName}` : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  async function handleCopySummary() {
    if (!narrativeSummary) return;
    try {
      await navigator.clipboard.writeText(narrativeSummary);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2400);
    } catch {
      // User can copy manually from textarea
    }
  }

  return (
    <section className="py-8 sm:py-10">
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-civic-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Back to Scam Checker</span>
        </button>

        <h1 className="font-display text-3xl font-bold tracking-tight text-civic-ink sm:text-[40px] sm:leading-[48px]">
          Report a Scam Incident
        </h1>
        <p className="mt-2 max-w-xl text-base leading-relaxed text-civic-ink-muted">
          Log suspicious numbers, fake links, or UPI IDs on this device and prepare details for official reporting. SatarkAI never submits complaints automatically.
        </p>

        {/* Urgent 1930 Banner */}
        <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-xl border border-[#d89993] bg-civic-error-container p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-civic-tertiary"
              aria-hidden="true"
            />
            <div>
              <p className="font-display text-sm font-bold text-civic-tertiary">
                Already lost money in the last 24 hours?
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#63150e]">
                Call 1930 immediately before filling this form so banks can freeze the transfer.
              </p>
            </div>
          </div>

          <a
            href="tel:1930"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-civic-tertiary-container px-4 text-sm font-bold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-civic-tertiary"
          >
            <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-mono tabular-nums">Call 1930</span>
          </a>
        </div>

        {submitted ? (
          <div className="mt-6 rounded-xl border border-[#86c79c] bg-success-container p-6">
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 h-6 w-6 shrink-0 text-success"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-display text-xl font-bold text-on-success-container">
                  Incident summary prepared locally
                </h2>
                <p className="mt-1 text-sm text-[#144326]">
                  Reference ID:{" "}
                  <strong className="font-mono font-semibold tabular-nums">
                    {submitted.refId}
                  </strong>
                  . Saved only in your browser so you can copy it into cybercrime.gov.in.
                </p>
              </div>
            </div>

            <textarea
              readOnly
              value={narrativeSummary}
              rows={8}
              aria-label="Prepared cybercrime.gov.in summary"
              className="mt-4 w-full rounded-lg border border-[#86c79c] bg-civic-surface-lowest p-3.5 font-mono text-xs leading-relaxed text-civic-ink"
            />

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-civic-primary px-5 text-sm font-bold text-white transition-colors hover:bg-civic-primary-hover"
              >
                {copiedSummary ? (
                  <>
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Copied Summary</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Copy for cybercrime.gov.in</span>
                  </>
                )}
              </button>

              <a
                href="https://cybercrime.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-lg border border-civic-border bg-civic-surface-lowest px-4 text-sm font-bold text-civic-ink hover:border-civic-primary hover:text-civic-primary"
              >
                <span>Open cybercrime.gov.in</span>
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={() => {
                  setSubmitted(null);
                  setDescription("");
                  setScammerPhone("");
                  setSuspiciousLink("");
                  setAmountInr("");
                  setUtrNumber("");
                  setAttachmentName("");
                }}
                className="text-sm font-bold text-civic-primary hover:underline"
              >
                Prepare another
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mt-6 rounded-xl border border-civic-border bg-civic-surface-lowest p-5 sm:p-7"
          >
            {error && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-[#d89993] bg-civic-error-container px-4 py-3 text-sm font-medium text-civic-tertiary"
              >
                {error}
              </div>
            )}

            {/* 1. Category */}
            <fieldset>
              <legend className="font-display text-base font-bold text-civic-ink">
                1. What kind of scam was this?
              </legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`min-h-[38px] rounded-full border px-4 text-xs font-bold transition-colors ${
                        active
                          ? "border-civic-primary bg-civic-secondary-container text-civic-primary"
                          : "border-civic-border bg-civic-surface-low text-civic-ink hover:border-civic-primary"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="my-6 border-t border-civic-border" />

            {/* 2. Did you lose money? */}
            <fieldset>
              <legend className="font-display text-base font-bold text-civic-ink">
                2. Did you lose any money?
              </legend>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label
                  className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-lg border px-4 text-sm font-bold transition-colors ${
                    !lostMoney
                      ? "border-civic-primary bg-civic-secondary-container/70 text-civic-primary"
                      : "border-civic-border bg-civic-surface-low text-civic-ink hover:border-civic-primary"
                  }`}
                >
                  <input
                    type="radio"
                    name="lostMoney"
                    checked={!lostMoney}
                    onChange={() => setLostMoney(false)}
                    className="h-4 w-4 accent-[#004343]"
                  />
                  <span>No, I caught it in time</span>
                </label>

                <label
                  className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-lg border px-4 text-sm font-bold transition-colors ${
                    lostMoney
                      ? "border-civic-primary bg-civic-secondary-container/70 text-civic-primary"
                      : "border-civic-border bg-civic-surface-low text-civic-ink hover:border-civic-primary"
                  }`}
                >
                  <input
                    type="radio"
                    name="lostMoney"
                    checked={lostMoney}
                    onChange={() => setLostMoney(true)}
                    className="h-4 w-4 accent-[#004343]"
                  />
                  <span>Yes, money was deducted</span>
                </label>
              </div>

              {lostMoney && (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="rep-amount"
                      className="mb-1.5 block text-xs font-bold text-civic-ink"
                    >
                      Amount Lost (INR)
                    </label>
                    <input
                      id="rep-amount"
                      type="text"
                      inputMode="numeric"
                      value={amountInr}
                      onChange={(e) => setAmountInr(e.target.value)}
                      placeholder="e.g. 14500"
                      className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-surface-lowest px-3.5 font-mono text-sm text-civic-ink tabular-nums placeholder:text-civic-outline"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="rep-utr"
                      className="mb-1.5 block text-xs font-bold text-civic-ink"
                    >
                      12-digit UTR / Transaction Ref
                    </label>
                    <input
                      id="rep-utr"
                      type="text"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      placeholder="e.g. 436108294712"
                      className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-surface-lowest px-3.5 font-mono text-sm text-civic-ink tabular-nums placeholder:text-civic-outline"
                    />
                  </div>
                </div>
              )}
            </fieldset>

            <div className="my-6 border-t border-civic-border" />

            {/* 3. Scammer's Contact or Link */}
            <div>
              <h2 className="font-display text-base font-bold text-civic-ink">
                3. Scammer&apos;s Contact or Link
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="rep-phone"
                    className="mb-1.5 block text-xs font-bold text-civic-ink"
                  >
                    Phone Number or SMS Header
                  </label>
                  <input
                    id="rep-phone"
                    type="text"
                    value={scammerPhone}
                    onChange={(e) => setScammerPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX or AD-SBIINB"
                    className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-surface-lowest px-3.5 font-mono text-sm text-civic-ink placeholder:text-civic-outline"
                  />
                </div>
                <div>
                  <label
                    htmlFor="rep-link"
                    className="mb-1.5 block text-xs font-bold text-civic-ink"
                  >
                    Suspicious Link or UPI ID
                  </label>
                  <input
                    id="rep-link"
                    type="text"
                    value={suspiciousLink}
                    onChange={(e) => setSuspiciousLink(e.target.value)}
                    placeholder="http://... or name@oksbi"
                    className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-surface-lowest px-3.5 font-mono text-sm text-civic-ink placeholder:text-civic-outline"
                  />
                </div>
              </div>
            </div>

            <div className="my-6 border-t border-civic-border" />

            {/* 4. What Happened & Evidence */}
            <div>
              <h2 className="font-display text-base font-bold text-civic-ink">
                4. What Happened &amp; Evidence
              </h2>
              <label
                htmlFor="rep-desc"
                className="mt-3 mb-1.5 block text-xs font-bold text-civic-ink"
              >
                Paste the message or describe the call
              </label>
              <textarea
                id="rep-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Received an SMS claiming my YONO account would be blocked at 6 PM..."
                className="w-full resize-y rounded-lg border border-civic-border bg-civic-surface-lowest p-3.5 text-sm leading-relaxed text-civic-ink placeholder:text-civic-outline"
              />

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,audio/*"
                onChange={handleFileChange}
                className="sr-only"
                aria-label="Attach screenshot or call recording"
              />

              <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-dashed border-civic-outline bg-civic-surface-low px-4 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <Paperclip className="h-5 w-5 shrink-0 text-civic-ink-muted" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-civic-ink">
                      {attachmentName || "Attach screenshot or call recording (optional)"}
                    </p>
                    <p className="text-[11px] text-civic-ink-muted">
                      {attachmentName
                        ? "File name noted in summary only — keep the file handy for cybercrime.gov.in"
                        : "PNG, JPG, or MP3 up to 10 MB"}
                    </p>
                  </div>
                </div>

                {attachmentName ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAttachmentName("");
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    aria-label="Remove attachment note"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-civic-ink-muted hover:bg-civic-surface-lowest hover:text-civic-tertiary"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-bold text-civic-primary whitespace-nowrap shrink-0 hover:underline"
                  >
                    Choose file
                  </button>
                )}
              </div>
            </div>

            <div className="my-6 border-t border-civic-border" />

            {/* 5. Optional Contact */}
            <div>
              <label
                htmlFor="rep-contact"
                className="mb-1.5 block text-xs font-bold text-civic-ink"
              >
                Your Phone or Email (optional)
              </label>
              <input
                id="rep-contact"
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Leave blank to keep anonymous"
                className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-surface-lowest px-3.5 text-sm text-civic-ink placeholder:text-civic-outline"
              />
              <p className="mt-1.5 text-[11px] text-civic-ink-muted">
                Stored only on this device. We never share your personal details.
              </p>
            </div>

            <div className="mt-7 flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
              <button
                type="submit"
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-lg bg-civic-primary px-6 font-display text-sm font-bold text-white transition-colors hover:bg-civic-primary-hover"
              >
                <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Submit Scam Report</span>
              </button>

              <a
                href="https://cybercrime.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-civic-ink hover:text-civic-primary hover:underline"
              >
                <span>File official FIR at cybercrime.gov.in</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
