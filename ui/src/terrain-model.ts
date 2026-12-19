// The technician page's result line, built from the quote Tom drafted. Pure, so the French wording can be tested.

export interface QuoteLine {
  label: string;
  qty: number;
  unit_cents: number;
  source?: { key?: string };
}

export interface TerrainResult {
  part: string | null;
  partRef: string | null;
  hours: number | null;
  valueCents: number;
}

const isLabour = (l: QuoteLine) => /^labour|main-d/i.test(l.label) || /main-d/i.test(l.source?.key ?? "");
const isTravel = (l: QuoteLine) => /^travel|d[ée]placement/i.test(l.label) || /d[ée]placement/i.test(l.source?.key ?? "");

export function readQuote(quote: { value_cents: number; lines: QuoteLine[] }): TerrainResult {
  const labour = quote.lines.find(isLabour);
  const part = quote.lines.find((l) => !isLabour(l) && !isTravel(l));
  const ref = part ? /\(([A-Z0-9-]{3,})\)\s*$/.exec(part.label)?.[1] ?? null : null;
  const name = part ? part.label.replace(/\s*\([^)]*\)\s*$/, "").trim() : null;
  return {
    part: name ? `${part!.qty} ${name.charAt(0).toLowerCase()}${name.slice(1)}` : null,
    partRef: ref,
    hours: labour ? labour.qty : null,
    valueCents: quote.value_cents,
  };
}

export const eurFr = (cents: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100).replace(/ | /g, " ");

const hoursFr = (h: number) => `${String(h).replace(".", ",")} h`;

/** "Tom a créé le devis : 1 joint de porte, 1,5 h · 250,42 € HT." */
export function resultLine(r: TerrainResult): string {
  const what = [r.part, r.hours !== null ? hoursFr(r.hours) : null].filter(Boolean).join(", ");
  return `Tom a créé le devis : ${what ? `${what} · ` : ""}${eurFr(r.valueCents)} HT.`;
}
