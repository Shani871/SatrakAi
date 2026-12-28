import { ArrowRight, QrCode, Smartphone, VideoOff } from "lucide-react";
import { SCAM_EXAMPLES } from "../../shared/examples.ts";

interface ScamPatternsProps {
  onSelectExample: (sampleText: string) => void;
}

const PATTERN_UI: Record<
  string,
  {
    title: string;
    badge: string;
    badgeClass: string;
    description: string;
    icon: typeof VideoOff;
    iconColor: string;
  }
> = {
  "digital-arrest": {
    title: "Digital Arrest",
    badge: "High Risk",
    badgeClass: "bg-civic-error-container text-civic-tertiary",
    description:
      "Fake police, CBI, or TRAI callers on video demanding money to clear a parcel or Aadhaar case. Real officers never demand payment online.",
    icon: VideoOff,
    iconColor: "text-civic-tertiary",
  },
  "fake-kyc": {
    title: "Fake KYC",
    badge: "SMS / Link",
    badgeClass: "bg-warning-container text-on-warning-container",
    description:
      "Urgent texts warning your bank account, PAN, or SIM will be blocked tonight unless you click a short link or install an APK.",
    icon: Smartphone,
    iconColor: "text-civic-primary",
  },
  "upi-refund": {
    title: "UPI Refund",
    badge: "Payment Trap",
    badgeClass: "bg-civic-error-container text-civic-tertiary",
    description:
      "Fake buyers or support agents sending a QR code or UPI collect request. You never need to enter your UPI PIN to receive money.",
    icon: QrCode,
    iconColor: "text-civic-tertiary",
  },
};

export function ScamPatterns({ onSelectExample }: ScamPatternsProps) {
  const featured = SCAM_EXAMPLES.filter((item) => item.id in PATTERN_UI);

  return (
    <section
      id="learn"
      className="scroll-mt-16 border-t border-civic-border bg-civic-surface-low py-12 sm:py-16"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <h2 className="font-display text-2xl font-bold tracking-tight text-civic-ink sm:text-[26px]">
          Recognise Common Scams
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-civic-ink-muted sm:text-base">
          Spot the red flags before you share an OTP, click a link, or scan a QR code.
        </p>

        <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-3">
          {featured.map((item) => {
            const ui = PATTERN_UI[item.id];
            const Icon = ui.icon;
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-5 rounded-xl border border-civic-border bg-civic-surface-lowest p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className={`h-5 w-5 shrink-0 ${ui.iconColor}`} aria-hidden="true" />
                      <h3 className="font-display text-lg font-bold text-civic-ink truncate">
                        {ui.title}
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${ui.badgeClass}`}
                    >
                      {ui.badge}
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-civic-ink-muted">
                    {ui.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectExample(item.sampleText)}
                  className="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-civic-primary transition-colors hover:text-civic-primary-hover hover:underline"
                >
                  <span>Test example</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
