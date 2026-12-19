// Raw-data parsing helpers for the evidence layer.
// Handles Paris comma CSV and Lyon semicolon CSV with UTF-8 BOM and French decimals.

export type Row = Record<string, string>;

/** RFC 4180 CSV parser. Supports quoted fields, escaped quotes and newlines in quotes. */
export function parseCsv(text: string, delimiter: string = ","): Row[] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const records: string[][] = [];
  let field = "";
  let record: string[] = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === delimiter) {
      record.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      record.push(field);
      field = "";
      records.push(record);
      record = [];
    } else field += ch;
  }
  if (field !== "" || record.length > 0) {
    record.push(field);
    records.push(record);
  }
  const nonEmpty = records.filter((r) => !(r.length === 1 && r[0] === ""));
  if (nonEmpty.length === 0) return [];
  const header = nonEmpty[0].map((h) => h.trim());
  return nonEmpty.slice(1).map((r) => {
    const row: Row = {};
    header.forEach((h, idx) => (row[h] = (r[idx] ?? "").trim()));
    return row;
  });
}

/**
 * Parse a euro amount string to integer cents without float arithmetic.
 * Accepts "8242.09", "1600", "320.0", "1 140,00" (French, with normal, NBSP or narrow NBSP spaces), "-12,5".
 * Returns null for blank or unparseable input.
 */
export function toCents(raw: string | undefined | null): number | null {
  if (raw == null) return null;
  let s = String(raw).replace(/[\s  €]/g, "");
  if (s === "") return null;
  // French format: comma is the decimal separator. A dot may then be a thousands separator.
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const m = /^(-?)(\d+)(?:\.(\d*))?$/.exec(s);
  if (!m) return null;
  const sign = m[1] === "-" ? -1 : 1;
  const whole = parseInt(m[2], 10);
  const frac = (m[3] ?? "").padEnd(3, "0");
  // Round half up on the third decimal (source data has at most 2 decimals; guard anyway).
  let cents = whole * 100 + parseInt(frac.slice(0, 2), 10);
  if (parseInt(frac[2], 10) >= 5) cents += 1;
  return sign * cents;
}

/**
 * Normalize a date to ISO "YYYY-MM-DD".
 * Accepts ISO ("2026-10-02", "2026-10-02 08:19") and French ("02/10/2026", "02/10/26", "02/10/2026 08:43").
 * Two-digit years map to 20yy. Returns null for blank or unparseable input.
 */
export function toIsoDate(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const s = raw.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})/.exec(s);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

/** Whole days from ISO date a to ISO date b (b - a), UTC. */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** Median of a numeric list. Even length: mean of the two middle values. */
export function median(xs: number[]): number {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
