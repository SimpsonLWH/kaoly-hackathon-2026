/** Minimal RFC 4180 CSV parser: quotes, "" escapes, embedded newlines, BOM, custom delimiter. */
export function parseCsv(text: string, delim = ","): Record<string, string>[] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
      continue;
    }
    if (c === '"') inQuotes = true;
    else if (c === delim) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  const header = rows.shift() ?? [];
  return rows
    .filter((r) => r.length > 1 || r[0] !== "")
    .map((r) => Object.fromEntries(header.map((h, j) => [h, r[j] ?? ""])));
}

/** "1 140,00" / "1140.5" / "1 140" -> integer cents. Returns null on blank or junk. */
export function toCents(v: string | undefined | null): number | null {
  if (v == null) return null;
  const s = String(v).replace(/[   ]/g, "").replace("€", "").trim();
  if (!s) return null;
  const norm = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  const n = Number(norm);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
}

export function toNum(v: string | undefined | null): number | null {
  const c = toCents(v);
  return c == null ? null : c / 100;
}

/** ISO "2026-01-02[ T]hh:mm" or French "02/01/26[ hh:mm]" / "02/01/2026" -> "YYYY-MM-DD". */
export function toIsoDate(v: string | undefined | null): string | null {
  if (!v) return null;
  const s = v.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?!\d)/.exec(s);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

/** Lyon "0h34" / "1h16" / "58" -> minutes. */
export function toMinutes(v: string | undefined | null): number | null {
  if (!v) return null;
  const s = v.trim();
  const m = /^(\d+)h(\d{1,2})?$/.exec(s);
  if (m) return Number(m[1]) * 60 + Number(m[2] ?? 0);
  const n = Number(s);
  return Number.isFinite(n) && s !== "" ? n : null;
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const a = [...xs].sort((x, y) => x - y);
  const mid = a.length >> 1;
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

export function pct(n: number, d: number): string {
  return d ? `${((100 * n) / d).toFixed(1)}%` : "n/a";
}

export function eur(cents: number): string {
  const s = Math.round(cents / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `€${s}`;
}
