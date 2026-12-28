import { Send, Shield } from "lucide-react";

interface FooterProps {
  telegramUrl: string | null;
  onOpenTelegramFallback: () => void;
  onOpenReport: () => void;
}

export function Footer({
  telegramUrl,
  onOpenTelegramFallback,
  onOpenReport,
}: FooterProps) {
  return (
    <footer className="border-t border-civic-border bg-civic-bg py-8">
      <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-2 text-sm text-civic-ink-muted">
          <Shield className="h-4 w-4 text-civic-primary shrink-0" aria-hidden="true" />
          <span>SatarkAI — Public Scam Verification</span>
        </div>

        <div className="flex flex-wrap items-center gap-5">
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
              onClick={onOpenTelegramFallback}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-civic-primary bg-civic-secondary-container px-5 text-sm font-bold text-civic-primary whitespace-nowrap shrink-0 transition-colors hover:bg-[#bddbdb]"
            >
              <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Check on Telegram</span>
            </button>
          )}

          <div className="flex flex-wrap items-center gap-3 text-xs text-civic-ink-muted">
            <button
              type="button"
              onClick={onOpenReport}
              className="hover:text-civic-primary hover:underline"
            >
              Report Scam
            </button>
            <span aria-hidden="true">·</span>
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-civic-primary hover:underline"
            >
              cybercrime.gov.in
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://sancharsaathi.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-civic-primary hover:underline"
            >
              Sanchar Saathi
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
