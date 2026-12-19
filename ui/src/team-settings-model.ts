// Pure helpers for Settings → Team, Plan & billing and Appearance.

export type Theme = "system" | "light" | "dark";
const THEME_KEY = "split.theme";

export function parseTheme(v: unknown): Theme {
  return v === "light" || v === "dark" ? v : "system";
}

// The theme this browser picked, or light: the site is light for every visitor until they pick another. Storage can be
// missing or blocked.
export function savedTheme(): Theme {
  try {
    const saved = parseTheme(localStorage.getItem(THEME_KEY));
    return saved === "system" ? "light" : saved;
  } catch {
    return "light";
  }
}

export const THEME_EVENT = "pemblo-theme";

/** Calls `onChange` whenever the theme is applied, so a label that shows it stays in step. Returns the way to stop. */
export function onThemeChange(onChange: () => void): () => void {
  window.addEventListener(THEME_EVENT, onChange);
  return () => window.removeEventListener(THEME_EVENT, onChange);
}

export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Not remembered; it still applies to this page.
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(THEME_EVENT));
}

/** Another tab of this browser changed the theme: this tab follows it (the storage event fires in the others, not the one that
 * wrote). Returns the way to stop. */
export function followThemeFromOtherTabs(root: HTMLElement = document.documentElement): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== null && e.key !== THEME_KEY) return;
    const theme = parseTheme(e.key === null ? null : e.newValue);
    if (theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
    window.dispatchEvent(new Event(THEME_EVENT));
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

export function dollars(usd: number): string {
  if (usd === 0) return "$0";
  if (usd < 0.01) return "under 1¢";
  return `$${usd.toFixed(2)}`;
}

// A limit typed in: blank means no limit of their own; otherwise 0–1000 dollars.
export function parseLimit(text: string): { ok: true; value: number | null } | { ok: false } {
  const t = text.trim().replace(/^\$/, "");
  if (!t) return { ok: true, value: null };
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n <= 1000 ? { ok: true, value: Math.round(n * 100) / 100 } : { ok: false };
}

export function inviteLink(origin: string, token: string): string {
  return `${origin}/settings#join=${encodeURIComponent(token)}`;
}

// "#join=abc" → "abc".
export function joinToken(hash: string): string | null {
  const m = hash.match(/^#join=([A-Za-z0-9_-]{10,100})$/);
  return m?.[1] ?? null;
}

// Bar widths (0–100) for a list of amounts, against the largest.
export function bars<T extends { usd: number }>(rows: T[]): (T & { pct: number })[] {
  const top = Math.max(0, ...rows.map((r) => r.usd));
  return rows.map((r) => ({ ...r, pct: top > 0 ? Math.max(2, Math.round((r.usd / top) * 100)) : 0 }));
}
