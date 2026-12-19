/** Pure parsers for the raw Brévane data room. No I/O here. */

export type Row = Record<string, string>;

/** RFC 4180 CSV parser. Handles quotes, embedded delimiters/newlines, and a leading UTF-8 BOM. */
export function parseCsv(text: string, delimiter: "," | ";" = ","): Row[] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const records: string[][] = [];
  let field = "";
  let rec: string[] = [];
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
    } else if (c === '"') inQuotes = true;
    else if (c === delimiter) {
      rec.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      rec.push(field);
      field = "";
      if (rec.length > 1 || rec[0] !== "") records.push(rec);
      rec = [];
    } else field += c;
  }
  if (field !== "" || rec.length) {
    rec.push(field);
    records.push(rec);
  }
  const [header, ...body] = records;
  if (!header) return [];
  return body.map((r) => {
    const o: Row = {};
    header.forEach((h, j) => (o[h.trim()] = (r[j] ?? "").trim()));
    return o;
  });
}

export function parseJsonl<T = Record<string, unknown>>(text: string): T[] {
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as T);
}

/**
 * Euro amount to integer cents. Accepts "1018.5", "1 140,00", "1 140,00", "8 000,00 €".
 * Returns null for empty or unparseable input (never guesses).
 */
export function eurosToCents(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? Math.round(raw * 100) : null;
  let s = raw.replace(/[\s  €]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/**
 * Normalise a date to ISO "YYYY-MM-DD" (and keep " HH:MM" when present).
 * Accepts "2024-12-01", "2024-12-01 08:19", "01/12/2024", "02/12/24", "01/12/2024 08:43".
 */
export function normDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?/);
  if (m) return m[4] ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}` : `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    const d = `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return m[4] ? `${d} ${m[4].padStart(2, "0")}:${m[5]}` : d;
  }
  return null;
}

/** "0h34" / "1h16" to minutes. */
export function durationToMin(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d+)h(\d{1,2})$/i);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const n = Number(raw);
  return Number.isFinite(n) && raw.trim() !== "" ? n : null;
}

export function intOrNull(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined || raw.trim() === "") return null;
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) ? Math.round(n) : null;
}

/** Strip spaces from SIRET for cross-branch joins. */
export function normSiret(raw: string | null | undefined): string | null {
  const s = (raw ?? "").replace(/\s/g, "");
  return s || null;
}

export function branchFromSite(site: string): "paris" | "lyon" | null {
  const s = site.toLowerCase();
  if (s.includes("vénissieux") || s.includes("venissieux") || s.includes("lyon")) return "lyon";
  if (s.includes("gennevilliers") || s.includes("paris") || s.includes("idf")) return "paris";
  return null;
}
