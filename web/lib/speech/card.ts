// What the AI team shows on screen next to a short spoken reply. The voice says "say" (two short sentences, rounded
// numbers, no codes or lists); the details go in a Card. Code writes both, from the employee's real data.
import type { Lang } from "./reply";

export type CardTarget = "approvals" | "quote" | "billing" | "dispatch" | "parts" | "wiki";

export interface CardRow {
  label: string;
  amount?: string;
  date?: string;
  /** Opens this row's page (a case id for target "quote"). */
  target?: CardTarget;
  id?: string;
}

export interface Card {
  title: string;
  rows: CardRow[];
  note?: string;
  action?: { label: string; target: CardTarget; id?: string };
}

const loc = (lang: Lang) => (lang === "fr" ? "fr-FR" : "en-GB");

/** €1,357 / 1 357 €: whole euros, digits, for the screen. */
export function eurosShown(cents: number, lang: Lang): string {
  return new Intl.NumberFormat(loc(lang), { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(Math.round(cents / 100));
}

/** 2026-05-21 -> 21 May 2026 / 21 mai 2026. */
export function dateShown(iso: string | undefined, lang: Lang): string | undefined {
  if (!iso) return undefined;
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(loc(lang), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** Two significant figures, digits: 1985 -> "2,000", 41 -> "41". */
export function roundCount(n: number, lang: Lang): string {
  const r = n < 100 ? Math.round(n) : Number(n.toPrecision(2));
  return r.toLocaleString(loc(lang));
}

/** A spoken money amount, rounded: 119710 euros -> "120 thousand euros", 1357 -> "1,400 euros". */
export function eurosSpoken(cents: number, lang: Lang): string {
  const e = Math.round(cents / 100);
  const fr = lang === "fr";
  if (e >= 1_000_000) return `${Number((e / 1_000_000).toPrecision(2)).toLocaleString(loc(lang))} ${fr ? "millions d'euros" : "million euros"}`;
  if (e >= 10_000) return `${Number((e / 1000).toPrecision(2)).toLocaleString(loc(lang))} ${fr ? "mille euros" : "thousand euros"}`;
  return `${(e < 100 ? e : Number(e.toPrecision(2))).toLocaleString(loc(lang))} euros`;
}

/** The first `max` sentences of a text, for speech. */
export function firstSentences(text: string, max = 2): string {
  return text.trim().split(/(?<=[.!?])\s+/).slice(0, max).join(" ");
}
