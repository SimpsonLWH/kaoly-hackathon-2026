// Parsers for the raw Brévane exports. Paris files use "," and ISO dates.
// Lyon files use ";", a UTF-8 BOM, French decimals ("1 140,00") and dd/mm/yy or dd/mm/yyyy dates.

/** Parse CSV text into header-keyed rows. Handles quotes, escaped quotes, newlines in quotes and a BOM. */
export function parseCsv(text: string, delimiter: "," | ";"): Record<string, string>[] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += ch;
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === delimiter) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift() ?? [];
  return rows.map((r) => {
    const o: Record<string, string> = {};
    header.forEach((h, idx) => { o[h.trim()] = (r[idx] ?? "").trim(); });
    return o;
  });
}

/** "1 140,00" | "1600" | "320.0" -> integer cents. Empty or invalid -> null. No float math. */
export function amountToCents(raw: string | undefined): number | null {
  if (raw == null) return null;
  let s = raw.replace(/[\s  €]/g, "");
  if (s === "") return null;
  s = s.replace(",", ".");
  const m = /^(-?)(\d+)(?:\.(\d*))?$/.exec(s);
  if (!m) return null;
  const sign = m[1] === "-" ? -1 : 1;
  const frac = (m[3] ?? "").padEnd(3, "0");
  let cents = Number(m[2]) * 100 + Number(frac.slice(0, 2));
  if (Number(frac[2]) >= 5) cents += 1;
  return sign * cents;
}

/** ISO "2024-12-01[ 08:19]" or French "01/12/2024[ 08:43]" / "02/12/24" -> "YYYY-MM-DD". */
export function toIsoDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?!\d)/.exec(s);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

/** "0h51" | "1h16" -> minutes. IDF uses plain minutes. */
export function durationToMinutes(raw: string | undefined): number | null {
  if (!raw) return null;
  const m = /^(\d+)h(\d{1,2})$/.exec(raw.trim());
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  if (/^\d+$/.test(raw.trim())) return Number(raw.trim());
  return null;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export function addDays(d: string, n: number): string {
  return new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}
