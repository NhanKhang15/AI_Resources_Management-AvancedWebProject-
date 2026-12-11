import { useRef, useState } from "react";
import { Dropdown } from "../../../components/ui/Dropdown";
import { getLang, setLang, tr, type Lang } from "@/i18n";

/**
 * LanguageSwitcher
 * EN / VI picker for the top bar. Switching saves the choice and reloads the
 * page so every screen is re-rendered in the new language.
 */
const OPTIONS: { code: Lang; short: string; label: string }[] = [
  { code: "en", short: "EN", label: "English" },
  { code: "vi", short: "VI", label: "Tiếng Việt" },
];

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const current = getLang();
  const cur = OPTIONS.find((o) => o.code === current) ?? OPTIONS[0];

  return (
    <div className="lang-switch">
      <button
        ref={ref}
        type="button"
        className={`lang-btn${compact ? " is-compact" : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={tr("Language")}
        title={tr("Language")}
        onClick={() => setOpen((v) => !v)}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
        <b>{cur.short}</b>
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <Dropdown isOpen={open} onClose={() => setOpen(false)} anchorRef={ref} className="lang-menu">
        <div role="menu">
          {OPTIONS.map((o) => (
            <button
              key={o.code}
              type="button"
              role="menuitemradio"
              aria-checked={o.code === current}
              className={`lang-opt${o.code === current ? " is-on" : ""}`}
              onClick={() => {
                setOpen(false);
                if (o.code !== current) setLang(o.code);
              }}
            >
              <span className="lang-code">{o.short}</span>
              {o.label}
            </button>
          ))}
        </div>
      </Dropdown>
    </div>
  );
}
