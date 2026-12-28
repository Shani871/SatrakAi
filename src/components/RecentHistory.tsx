import { AlertTriangle, CheckCircle2, Trash2, XCircle } from "lucide-react";
import type { HistoryEntry, Verdict } from "../../shared/types.ts";

interface RecentHistoryProps {
  entries: HistoryEntry[];
  onOpenEntry: (entry: HistoryEntry) => void;
  onClearHistory: () => void;
}

const VERDICT_BADGE: Record<
  Verdict,
  { label: string; badgeClass: string; icon: typeof XCircle; iconColor: string }
> = {
  RED: {
    label: "High Risk",
    badgeClass: "bg-civic-error-container text-civic-tertiary",
    icon: XCircle,
    iconColor: "text-civic-tertiary",
  },
  AMBER: {
    label: "Suspicious",
    badgeClass: "bg-warning-container text-on-warning-container",
    icon: AlertTriangle,
    iconColor: "text-warning",
  },
  GREEN: {
    label: "Verified Safe",
    badgeClass: "bg-success-container text-on-success-container",
    icon: CheckCircle2,
    iconColor: "text-success",
  },
};

function formatRelativeTime(iso: string): string {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";
  const diffMin = Math.floor((Date.now() - time) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function RecentHistory({
  entries,
  onOpenEntry,
  onClearHistory,
}: RecentHistoryProps) {
  return (
    <section
      id="history"
      className="scroll-mt-16 border-t border-civic-border bg-civic-surface-low py-12 sm:py-16"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-2xl font-bold tracking-tight text-civic-ink sm:text-[26px]">
            Your Recent Checks
          </h2>

          <div className="flex items-center gap-3">
            <span className="text-xs text-civic-ink-muted">
              Stored locally on this device
            </span>
            {entries.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex items-center gap-1 rounded-md border border-civic-border bg-civic-surface-lowest px-2.5 py-1.5 text-xs font-bold text-civic-ink-muted transition-colors hover:border-civic-tertiary hover:text-civic-tertiary"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="mt-5 rounded-xl border border-civic-border bg-civic-surface-lowest px-5 py-8 text-center text-sm text-civic-ink-muted">
            Your recent checks will appear here after you check a message, link, screenshot, or call recording.
          </div>
        ) : (
          <div className="mt-5 overflow-hidden rounded-xl border border-civic-border bg-civic-surface-lowest">
            <ul className="divide-y divide-civic-border">
              {entries.map((entry) => {
                const style = VERDICT_BADGE[entry.result.verdict];
                const Icon = style.icon;
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => onOpenEntry(entry)}
                      className="flex w-full flex-col justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-civic-bg sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 items-start gap-3 sm:items-center">
                        <Icon
                          className={`mt-0.5 h-5 w-5 shrink-0 sm:mt-0 ${style.iconColor}`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-mono text-sm font-semibold text-civic-ink">
                            {entry.snippet || entry.result.scam_type}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-civic-ink-muted">
                            {entry.result.headline}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
                        <span
                          className={`rounded-full px-3 py-0.5 text-[11px] font-bold whitespace-nowrap ${style.badgeClass}`}
                        >
                          {style.label}
                        </span>
                        <span className="font-mono text-xs text-civic-ink-muted tabular-nums whitespace-nowrap">
                          {formatRelativeTime(entry.result.checked_at)}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
