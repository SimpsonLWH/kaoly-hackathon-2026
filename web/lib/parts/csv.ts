// Small CSV reader for the Brévane exports.
// Paris files use "," and plain UTF-8. Lyon files use ";" and start with a BOM.
// Pure functions only, so the integrator can swap in the shared loader later.

export type Row = Record<string, string>;

/** Detect the delimiter from the header line: ";" if it has more ";" than ",". */
export function detectDelimiter(headerLine: string): "," | ";" {
  const semis = (headerLine.match(/;/g) ?? []).length;
  const commas = (headerLine.match(/,/g) ?? []).length;
  return semis > commas ? ";" : ",";
}

/** Parse CSV text into rows keyed by header. Handles BOM, quotes, CRLF, embedded delimiters. */
export function parseCsv(text: string): Row[] {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const firstNl = src.indexOf("\n");
  const delim = detectDelimiter(firstNl === -1 ? src : src.slice(0, firstNl));
  const records: string[][] = [];
  let field = "";
  let rec: string[] = [];
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
      continue;
    }
    if (c === '"') inQuotes = true;
    else if (c === delim) {
      rec.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      rec.push(field);
      field = "";
      if (!(rec.length === 1 && rec[0] === "")) records.push(rec);
      rec = [];
    } else field += c;
  }
  if (field !== "" || rec.length) {
    rec.push(field);
    if (!(rec.length === 1 && rec[0] === "")) records.push(rec);
  }
  const [header, ...body] = records;
  if (!header) return [];
  const keys = header.map((h) => h.trim());
  return body.map((r) => {
    const o: Row = {};
    keys.forEach((k, idx) => (o[k] = (r[idx] ?? "").trim()));
    return o;
  });
}

/** Parse "12,5" or "12.5" or "1 234,50" into a number. Empty string gives null. */
export function parseNumber(v: string | undefined): number | null {
  if (v == null) return null;
  const s = v.replace(/[\s  ]/g, "").replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
