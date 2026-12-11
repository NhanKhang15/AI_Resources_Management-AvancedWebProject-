/**
 * App i18n (English default, Vietnamese).
 *
 * Keys are the English strings themselves, so English needs no dictionary and an
 * untranslated string simply shows in English. Vietnamese lives in ./vi.json.
 * The language is chosen in the top bar and stored per browser; switching
 * reloads the page so every string (including module-level constants such as
 * the navigation) is re-read in the new language.
 */
import i18next from "i18next";
import vi from "./vi.json";

export type Lang = "en" | "vi";

const KEY = "ledgerly_lang";

export function getLang(): Lang {
  try {
    return localStorage.getItem(KEY) === "vi" ? "vi" : "en";
  } catch {
    return "en";
  }
}

i18next.init({
  lng: getLang(),
  fallbackLng: false,
  resources: { vi: { translation: vi } },
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
  returnEmptyString: false,
  initAsync: false,
});

if (typeof document !== "undefined") {
  document.documentElement.lang = getLang();
}

/** Translate an English UI string; `{{name}}` placeholders are filled from `vars`. */
export function tr(key: string, vars?: Record<string, unknown>): string {
  return i18next.t(key, { ...(vars ?? {}), defaultValue: key }) as string;
}

export function setLang(lang: Lang): void {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
  window.location.reload();
}
