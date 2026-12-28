import { useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Phone, Search } from "lucide-react";
import { OFFICIAL_HELPLINES } from "../../shared/helplines.ts";
import type { HelplineCategory, HelplineEntry } from "../../shared/types.ts";
import { safeUrl } from "../lib/media.ts";

interface DirectoryItem extends HelplineEntry {
  badgeText: string;
  badgeTone: "urgent" | "primary";
  domainLabel?: string;
  portalOnly?: boolean;
}

const CHAKSHU_ITEM: DirectoryItem = {
  id: "chakshu-dot",
  name: "Chakshu — Report Fraud Calls & SMS",
  shortName: "Chakshu",
  number: "",
  displayNumber: "Official DoT",
  category: "government",
  note: "Department of Telecom portal to block scam numbers and fake KYC senders.",
  keywords: ["chakshu", "sanchar saathi", "dot", "telecom", "block sender", "spam", "sms", "call"],
  website: "https://sancharsaathi.gov.in",
  badgeText: "Official DoT",
  badgeTone: "primary",
  domainLabel: "sancharsaathi.gov.in",
  portalOnly: true,
};

function toDirectoryItem(entry: HelplineEntry): DirectoryItem {
  let domainLabel: string | undefined;
  if (entry.website) {
    try {
      domainLabel = new URL(entry.website).hostname.replace(/^www\./, "");
    } catch {
      domainLabel = undefined;
    }
  }
  return {
    ...entry,
    badgeText: entry.displayNumber,
    badgeTone: entry.id === "cyber-1930" || entry.id === "emergency-112" ? "urgent" : "primary",
    domainLabel,
  };
}

const ALL_ITEMS: DirectoryItem[] = [
  ...OFFICIAL_HELPLINES.map(toDirectoryItem),
  CHAKSHU_ITEM,
];

const FEATURED_IDS = ["cyber-1930", "rbi-14448", "npci", "chakshu-dot"];

const CATEGORY_FILTERS: Array<{ id: "featured" | "all" | HelplineCategory; label: string }> = [
  { id: "featured", label: "Key Helplines" },
  { id: "all", label: `All (${OFFICIAL_HELPLINES.length + 1})` },
  { id: "bank", label: "Banks" },
  { id: "upi", label: "UPI & Apps" },
  { id: "emergency", label: "Emergency" },
  { id: "government", label: "Government" },
];

export function HelplineDirectory() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"featured" | "all" | HelplineCategory>("featured");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return ALL_ITEMS.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.displayNumber.toLowerCase().includes(q) ||
          item.note.toLowerCase().includes(q) ||
          (item.domainLabel?.toLowerCase().includes(q) ?? false) ||
          item.keywords.some((kw) => kw.includes(q))
      );
    }
    if (category === "featured") {
      return FEATURED_IDS.map((id) => ALL_ITEMS.find((item) => item.id === id)).filter(
        (x): x is DirectoryItem => Boolean(x)
      );
    }
    if (category === "all") return ALL_ITEMS;
    return ALL_ITEMS.filter((item) => item.category === category);
  }, [query, category]);

  async function copyNumber(id: string, number: string) {
    try {
      await navigator.clipboard.writeText(number);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard may be unavailable; tel: link still works
    }
  }

  return (
    <section
      id="helplines"
      className="scroll-mt-16 border-t border-civic-border bg-civic-bg py-12 sm:py-16"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-civic-ink sm:text-[26px]">
              Find a Trusted Helpline
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-civic-ink-muted sm:text-base">
              Verified official numbers only. Never call helpline numbers found in search ads or SMS.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-civic-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search bank, cyber, or UPI..."
              aria-label="Search official helpline numbers"
              className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-surface-lowest pl-10 pr-3.5 text-sm text-civic-ink placeholder:text-civic-outline"
            />
          </div>
        </div>

        {/* Category filter tabs */}
        <div
          role="tablist"
          aria-label="Filter helplines"
          className="mt-5 flex flex-wrap gap-2"
        >
          {CATEGORY_FILTERS.map((tab) => {
            const active = !query.trim() && category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setQuery("");
                  setCategory(tab.id);
                }}
                className={`min-h-[34px] rounded-full border px-3.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? "border-civic-primary bg-civic-secondary-container text-civic-primary"
                    : "border-civic-border bg-civic-surface-lowest text-civic-ink-muted hover:border-civic-primary hover:text-civic-ink"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="mt-6 rounded-xl border border-civic-border bg-civic-surface-lowest p-8 text-center text-sm text-civic-ink-muted">
            No matching helpline found. Call{" "}
            <strong className="font-mono font-semibold text-civic-tertiary">1930</strong> for any financial cyber-fraud.
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((item) => {
              const website = safeUrl(item.website);
              const isCopied = copiedId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-civic-border bg-civic-surface-lowest p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold text-civic-ink">
                        {item.name}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-civic-ink-muted sm:text-[13px]">
                        {item.note}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-md px-2.5 py-1 text-center font-mono text-xs font-semibold tabular-nums ${
                        item.badgeTone === "urgent"
                          ? "bg-civic-error-container text-civic-tertiary"
                          : "bg-civic-secondary-container text-civic-primary"
                      }`}
                    >
                      {item.badgeText}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-civic-border pt-3.5">
                    {item.portalOnly && website ? (
                      <a
                        href={website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-civic-primary hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Report on Sanchar Saathi</span>
                      </a>
                    ) : (
                      <div className="flex items-center gap-2.5">
                        <a
                          href={`tel:${item.number}`}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-civic-primary hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Call {item.displayNumber}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => copyNumber(item.id, item.displayNumber)}
                          aria-label={`Copy ${item.name} number`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-civic-border text-civic-ink-muted hover:border-civic-primary hover:text-civic-primary"
                        >
                          {isCopied ? (
                            <Check className="h-3.5 w-3.5 text-success" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    )}

                    {website && item.domainLabel && (
                      <a
                        href={website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-xs font-medium text-civic-ink hover:text-civic-primary hover:underline"
                      >
                        {item.domainLabel}
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
