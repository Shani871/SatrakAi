import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Phone,
  Save,
  UserCheck,
  X,
} from "lucide-react";
import type { PreferredLang, TriageResult, TrustedContact } from "../../shared/types.ts";
import { matchHelplines } from "../../shared/helplines.ts";
import { UI_COPY } from "../lib/i18n.ts";

const TRUSTED_CONTACT_KEY = "satarkai_trusted_contact_v1";

function sanitizePhoneDigits(raw: string): string {
  return raw.replace(/[^\d]/g, "");
}

function formatWhatsAppNumber(raw: string): string {
  const digits = sanitizePhoneDigits(raw);
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 13) return digits;
  return "";
}

function loadTrustedContact(): TrustedContact | null {
  try {
    const raw = localStorage.getItem(TRUSTED_CONTACT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TrustedContact>;
    if (typeof parsed.name === "string" && typeof parsed.phone === "string" && parsed.phone.trim()) {
      return { name: parsed.name.trim(), phone: parsed.phone.trim() };
    }
    return null;
  } catch {
    return null;
  }
}

interface FamilyAlertDrawerProps {
  open: boolean;
  onClose: () => void;
  result: TriageResult;
  lang: PreferredLang;
  lastSnippet: string;
}

export function FamilyAlertDrawer({
  open,
  onClose,
  result,
  lang,
  lastSnippet,
}: FamilyAlertDrawerProps) {
  const copy = UI_COPY[lang];
  const [contact, setContact] = useState<TrustedContact | null>(() => loadTrustedContact());
  const [editingContact, setEditingContact] = useState(false);
  const [nameInput, setNameInput] = useState(contact?.name ?? "");
  const [phoneInput, setPhoneInput] = useState(contact?.phone ?? "");
  const [contactError, setContactError] = useState("");
  const [draftText, setDraftText] = useState("");
  const [copiedDraft, setCopiedDraft] = useState(false);

  useEffect(() => {
    const dateLabel = new Date(result.checked_at).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    const sourceLine =
      result.input_mode === "audio"
        ? "Suspicious phone call (audio recording checked)"
        : result.input_mode === "image"
          ? "Suspicious screenshot / message image"
          : `Suspicious message/link/UPI: "${lastSnippet || "Not specified"}"`;
    const draft = [
      `Incident Date/Time: ${dateLabel}`,
      `Channel: ${sourceLine}`,
      `Suspected Category: ${result.scam_type}`,
      `Summary: ${result.complaint_summary || result.headline}`,
      result.reasons.length > 0 ? `Key Indicators: ${result.reasons.join("; ")}` : "",
      "",
      "Additional details to add before submitting on cybercrime.gov.in:",
      "- Caller phone number / WhatsApp number / UPI ID:",
      "- Any money transferred (amount, date, bank/UTR reference):",
    ]
      .filter((line) => line !== "")
      .join("\n");
    setDraftText(draft);
    setCopiedDraft(false);
  }, [result, lastSnippet]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const matchedCallbacks = matchHelplines(result.matched_entities, lastSnippet);
  const isRed = result.verdict === "RED";

  const alertMessage = [
    isRed
      ? `SatarkAI Scam Alert: I just checked a suspicious ${result.input_mode === "audio" ? "call" : "message"} and it looks like a ${result.scam_type}.`
      : `SatarkAI Check: I received a suspicious ${result.input_mode === "audio" ? "call" : "message"} (${result.scam_type}) and want to verify with you first.`,
    "",
    result.headline,
    result.reasons[0] ? `Main sign: ${result.reasons[0]}` : "",
    "",
    "I have paused and have NOT shared any OTP or sent money. Please call me back right away.",
  ]
    .filter((l) => l !== "")
    .join("\n");

  const waNumber = contact ? formatWhatsAppNumber(contact.phone) : "";
  const waHref = waNumber
    ? `https://wa.me/${waNumber}?text=${encodeURIComponent(alertMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(alertMessage)}`;
  const telDigits = contact ? sanitizePhoneDigits(contact.phone) : "";

  function handleSaveContact(e: React.FormEvent) {
    e.preventDefault();
    setContactError("");
    const trimmedName = nameInput.trim();
    const digits = sanitizePhoneDigits(phoneInput);
    if (!trimmedName) {
      setContactError("Please enter a family member's name (for example: Ramesh).");
      return;
    }
    if (digits.length < 10 || digits.length > 13) {
      setContactError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    const saved: TrustedContact = { name: trimmedName, phone: phoneInput.trim() };
    setContact(saved);
    try {
      localStorage.setItem(TRUSTED_CONTACT_KEY, JSON.stringify(saved));
    } catch {
      // Ignore storage failures
    }
    setEditingContact(false);
  }

  async function handleCopyDraft() {
    try {
      await navigator.clipboard.writeText(draftText);
      setCopiedDraft(true);
      window.setTimeout(() => setCopiedDraft(false), 2500);
    } catch {
      // Fallback: user can manually select textarea
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch"
      role="dialog"
      aria-modal="true"
      aria-labelledby="family-drawer-title"
    >
      <div
        className="fixed inset-0 bg-civic-ink/45 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full flex-col overflow-y-auto rounded-t-2xl border-l border-civic-border bg-civic-bg p-5 sm:h-full sm:max-h-full sm:max-w-lg sm:rounded-l-2xl sm:rounded-tr-none sm:p-7">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-civic-border sm:hidden" aria-hidden="true" />

        <div className="flex items-start justify-between gap-4 border-b border-civic-border pb-4">
          <div>
            <p className={`text-xs font-bold ${isRed ? "text-civic-tertiary" : "text-warning"}`}>
              {isRed ? "Urgent Safety Steps" : "Verify & Act"}
            </p>
            <h2 id="family-drawer-title" className="mt-1 font-display text-xl font-bold text-civic-ink sm:text-2xl">
              {isRed ? "Warn your family & stay safe" : "Official help & complaint draft"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-civic-border bg-civic-surface-lowest text-civic-ink-muted hover:border-civic-primary hover:text-civic-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-5 pb-4">
          {/* 1. Trusted Family Member */}
          <div className="flex flex-col gap-3 rounded-xl border border-civic-border bg-civic-surface-lowest p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-base font-bold text-civic-ink">
                <UserCheck className="h-5 w-5 text-success" aria-hidden="true" />
                <span>Trusted family member</span>
              </div>
              {contact && !editingContact && (
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(contact.name);
                    setPhoneInput(contact.phone);
                    setEditingContact(true);
                  }}
                  className="text-xs font-bold text-civic-primary hover:underline"
                >
                  Edit
                </button>
              )}
            </div>

            {editingContact || !contact ? (
              <form onSubmit={handleSaveContact} className="flex flex-col gap-2.5">
                <p className="text-xs leading-relaxed text-civic-ink-muted">
                  Save a son, daughter, or trusted relative once on this device for one-tap alerts.
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Name (e.g. Ramesh)"
                    aria-label="Family member name"
                    className="min-h-[44px] rounded-lg border border-civic-border bg-civic-surface-lowest px-3 text-sm text-civic-ink placeholder:text-civic-outline"
                  />
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="Phone (10 digits)"
                    aria-label="Family member phone number"
                    className="min-h-[44px] rounded-lg border border-civic-border bg-civic-surface-lowest px-3 font-mono text-sm text-civic-ink placeholder:text-civic-outline"
                  />
                </div>
                {contactError && (
                  <p className="text-xs font-medium text-civic-tertiary">{contactError}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-civic-primary px-4 text-xs font-bold text-white hover:bg-civic-primary-hover"
                  >
                    <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Save contact</span>
                  </button>
                  {contact && (
                    <button
                      type="button"
                      onClick={() => setEditingContact(false)}
                      className="min-h-[42px] rounded-lg border border-civic-border bg-civic-surface-lowest px-4 text-xs font-bold text-civic-ink-muted hover:text-civic-ink"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-civic-ink">
                  Saved: <strong>{contact.name}</strong>{" "}
                  <span className="font-mono text-civic-ink-muted tabular-nums">
                    ({contact.phone})
                  </span>
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <a
                    href={`tel:${telDigits}`}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-civic-primary px-4 text-sm font-bold text-white hover:bg-civic-primary-hover"
                  >
                    <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">Call {contact.name}</span>
                  </a>
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-success px-4 text-sm font-bold text-white hover:bg-[#14532d]"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>WhatsApp Alert</span>
                  </a>
                </div>
              </div>
            )}

            {!contact && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-success px-4 text-sm font-bold text-white hover:bg-[#14532d]"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Send WhatsApp Alert to Family</span>
              </a>
            )}
          </div>

          {/* 2. Verified official callback numbers */}
          <div className="flex flex-col gap-2">
            <h3 className="font-display text-base font-bold text-civic-ink">
              {copy.callbackTitle}
            </h3>
            <div className="grid grid-cols-1 gap-2">
              {matchedCallbacks.map((h) => (
                <a
                  key={h.id}
                  href={`tel:${h.number}`}
                  className="flex min-h-[48px] items-center justify-between gap-3 rounded-lg border border-civic-border bg-civic-surface-lowest px-4 py-2.5 transition-colors hover:border-civic-primary"
                >
                  <span className="truncate text-sm font-bold text-civic-ink">{h.name}</span>
                  <span className="font-mono text-sm font-semibold text-civic-tertiary tabular-nums whitespace-nowrap shrink-0">
                    {h.displayNumber}
                  </span>
                </a>
              ))}
            </div>
          </div>

          {/* 3. Editable cybercrime.gov.in draft */}
          <div className="flex flex-col gap-2.5 rounded-xl border border-civic-border bg-civic-surface-low p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-civic-ink">
                {copy.complaintTitle}
              </h3>
              <a
                href="https://cybercrime.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold text-civic-primary hover:underline"
              >
                <span>{copy.openPortal}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
            <p className="text-xs text-civic-ink-muted">{copy.complaintNote}</p>
            <textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              rows={6}
              aria-label={copy.complaintTitle}
              className="w-full rounded-lg border border-civic-border bg-civic-surface-lowest p-3 font-mono text-xs leading-relaxed text-civic-ink"
            />
            <button
              type="button"
              onClick={handleCopyDraft}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-civic-primary px-4 text-sm font-bold text-white hover:bg-civic-primary-hover"
            >
              {copiedDraft ? (
                <>
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{copy.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{copy.copyDraft}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
