// Small CSV reader for the raw export files.
// Paris files use "," and no BOM. Lyon files use ";", a UTF-8 BOM and French decimals.

export type Row = Record<string, string>;

/** Parse CSV text into rows keyed by header. Handles quoted fields, "" escapes, CRLF and a leading BOM. */
export function parseCsv(text: string, delimiter?: string): Row[] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const firstLine = text.slice(0, text.indexOf("\n") === -1 ? text.length : text.indexOf("\n"));
  const delim = delimiter ?? (firstLine.split(";").length > firstLine.split(",").length ? ";" : ",");
  const records: string[][] = [];
  let field = "";
  let record: string[] = [];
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
      record.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      record.push(field);
      field = "";
      if (record.length > 1 || record[0] !== "") records.push(record);
      record = [];
    } else field += c;
  }
  if (field !== "" || record.length) {
    record.push(field);
    records.push(record);
  }
  const [header, ...body] = records;
  if (!header) return [];
  return body.map((r) => {
    const row: Row = {};
    header.forEach((h, idx) => (row[h.trim()] = (r[idx] ?? "").trim()));
    return row;
  });
}

/**
 * Convert a euro amount string to integer cents.
 * Accepts "8242.09", "1 140,00", "1 140,00", "79". Returns null when empty or not a number.
 */
export function eurosToCents(value: string | undefined | null): number | null {
  if (value == null) return null;
  let s = value.replace(/[\s  €]/g, "");
  if (s === "") return null;
  if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const [int, dec = ""] = s.replace("-", "").split(".");
  const cents = Number(int) * 100 + Number((dec + "00").slice(0, 2)) + (Number(dec[2] ?? 0) >= 5 ? 1 : 0);
  return s.startsWith("-") ? -cents : cents;
}

/** Median of a non-empty number list (mean of the two middle values for even length). */
export function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
