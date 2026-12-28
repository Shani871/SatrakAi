import { useEffect, useRef, useState } from "react";
import { Check, Globe, Phone, Shield } from "lucide-react";
import type { PreferredLang } from "../../shared/types.ts";

export type AppView = "home" | "result" | "report";

interface HeaderProps {
  activeView: AppView;
  lang: PreferredLang;
  onLangChange: (lang: PreferredLang) => void;
  onNavigateHome: (sectionId?: string) => void;
}

const LANG_OPTIONS: Array<{ id: PreferredLang; label: string; short: string }> = [
  { id: "en", label: "English", short: "EN" },
  { id: "te", label: "తెలుగు", short: "TE" },
  { id: "hi", label: "हिन्दी", short: "HI" },
];

export function Header({
  activeView,
  lang,
  onLangChange,
  onNavigateHome,
}: HeaderProps) {
  const [langOpen, setLangOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<"check" | "learn" | "helplines">("check");
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setLangOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setLangOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  function handleNavClick(nav: "check" | "learn" | "helplines") {
    setActiveNav(nav);
    const sectionMap = {
      check: "check",
      learn: "learn",
      helplines: "helplines",
    };
    onNavigateHome(sectionMap[nav]);
  }

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-civic-border bg-civic-bg/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6 sm:gap-8 min-w-0">
          <button
            type="button"
            onClick={() => handleNavClick("check")}
            className="flex items-center gap-2 text-civic-ink whitespace-nowrap shrink-0"
            aria-label="SatarkAI Home"
          >
            <Shield
              className="h-6 w-6 text-civic-primary shrink-0"
              strokeWidth={2.2}
              aria-hidden="true"
            />
            <span className="font-display text-xl font-bold tracking-tight">
              SatarkAI
            </span>
          </button>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-6 text-[15px] font-medium sm:flex"
          >
            <button
              type="button"
              onClick={() => handleNavClick("check")}
              className={`h-16 border-b-2 px-0.5 transition-colors whitespace-nowrap shrink-0 ${
                activeView !== "report" && activeNav === "check"
                  ? "border-civic-primary font-bold text-civic-primary"
                  : "border-transparent text-civic-ink-muted hover:text-civic-ink"
              }`}
            >
              Check
            </button>
            <button
              type="button"
              onClick={() => handleNavClick("learn")}
              className={`h-16 border-b-2 px-0.5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === "home" && activeNav === "learn"
                  ? "border-civic-primary font-bold text-civic-primary"
                  : "border-transparent text-civic-ink-muted hover:text-civic-ink"
              }`}
            >
              Learn
            </button>
            <button
              type="button"
              onClick={() => handleNavClick("helplines")}
              className={`h-16 border-b-2 px-0.5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === "home" && activeNav === "helplines"
                  ? "border-civic-primary font-bold text-civic-primary"
                  : "border-transparent text-civic-ink-muted hover:text-civic-ink"
              }`}
            >
              Helplines
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Language dropdown */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setLangOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={langOpen}
              aria-label="Select language"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-civic-border bg-civic-surface-lowest text-civic-ink transition-colors hover:border-civic-primary hover:text-civic-primary"
            >
              <Globe className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>

            {langOpen && (
              <div
                role="menu"
                aria-label="Language options"
                className="absolute right-0 mt-2 w-40 overflow-hidden rounded-lg border border-civic-border bg-civic-surface-lowest py-1"
              >
                {LANG_OPTIONS.map((opt) => {
                  const selected = lang === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => {
                        onLangChange(opt.id);
                        setLangOpen(false);
                      }}
                      className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm transition-colors ${
                        selected
                          ? "bg-civic-secondary-container/60 font-bold text-civic-primary"
                          : "text-civic-ink hover:bg-civic-surface-low"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Emergency 1930 pill */}
          <a
            href="tel:1930"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-civic-tertiary-container px-4 text-sm font-bold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-civic-tertiary"
          >
            <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-mono tabular-nums tracking-tight">1930</span>
          </a>
        </div>
      </div>
    </header>
  );
}
