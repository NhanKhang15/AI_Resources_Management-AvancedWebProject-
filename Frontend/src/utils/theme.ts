/**
 * Theme preference for the app shell (Light / Dark / System).
 * Stored per browser; public pages (landing, sign-in, event, apply) stay light.
 */
export type ThemePref = "light" | "dark" | "system";

const KEY = "ledgerly_theme";
const EVENT = "ledgerly-theme-change";

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "light" || v === "dark" || v === "system") return v;
  } catch {
    /* storage unavailable: fall back to light */
  }
  return "light";
}

export function setThemePref(pref: ThemePref): void {
  try {
    localStorage.setItem(KEY, pref);
  } catch {
    /* ignore: the choice still applies for this page view */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: pref }));
}

export function resolveTheme(pref: ThemePref): "light" | "dark" {
  if (pref === "system") {
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return pref;
}

let mounted = 0;

/** Applies the theme to <html> while the app shell is mounted; returns a cleanup that restores light
 *  only once no shell remains (page-to-page navigation remounts the shell, which must not flash). */
export function bindAppTheme(): () => void {
  mounted += 1;
  const root = document.documentElement;
  const apply = () => {
    root.dataset.theme = resolveTheme(getThemePref());
  };
  apply();
  const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
  mq?.addEventListener?.("change", apply);
  window.addEventListener(EVENT, apply);
  window.addEventListener("storage", apply);
  return () => {
    mq?.removeEventListener?.("change", apply);
    window.removeEventListener(EVENT, apply);
    window.removeEventListener("storage", apply);
    mounted -= 1;
    requestAnimationFrame(() => {
      if (mounted === 0) delete root.dataset.theme;
    });
  };
}
