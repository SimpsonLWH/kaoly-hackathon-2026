// Minimal PDF 1.4 writer for the demo quote attachment. One or more A4 pages, Helvetica, WinAnsi text.
// The caller passes the lines. This module adds the fixed banner "Demo quote, not a commercial offer" on every page.

export const PDF_BANNER = "Demo quote, not a commercial offer";

const PAGE_W = 595;
const PAGE_H = 842;
const LINES_PER_PAGE = 48;

function esc(s: string): string {
  // WinAnsi covers French accents. Characters outside Latin-1 become "?".
  let out = "";
  for (const ch of s) {
    const c = ch.codePointAt(0) ?? 63;
    const b = c === 0x20ac ? 0x80 : c <= 0xff ? c : 63;
    if (b === 0x28 || b === 0x29 || b === 0x5c) out += `\\${String.fromCharCode(b)}`;
    else if (b < 0x20) out += " ";
    else out += String.fromCharCode(b);
  }
  return out;
}

export function wrap(text: string, width = 90): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      if (line && line.length + word.length + 1 > width) {
        out.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    out.push(line);
  }
  return out;
}

/** Build a PDF. Returns raw bytes. */
export function buildPdf(title: string, body: string[]): Uint8Array {
  const lines = body.flatMap((l) => wrap(l));
  const pages: string[][] = [];
  for (let i = 0; i < Math.max(lines.length, 1); i += LINES_PER_PAGE) pages.push(lines.slice(i, i + LINES_PER_PAGE));

  const objects: string[] = [];
  const add = (s: string) => objects.push(s) ;
  add("<< /Type /Catalog /Pages 2 0 R >>");
  add(""); // pages, filled below
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const kids: number[] = [];
  pages.forEach((pageLines, idx) => {
    const ops = [
      "BT /F2 11 Tf 40 810 Td",
      `(${esc(PDF_BANNER.toUpperCase())}) Tj ET`,
      "BT /F2 16 Tf 40 780 Td",
      `(${esc(title)}) Tj ET`,
      "BT /F1 10 Tf 40 750 Td 14 TL",
      ...pageLines.map((l) => `(${esc(l)}) '`),
      "ET",
      `BT /F1 8 Tf 40 30 Td (${esc(`${PDF_BANNER}. Page ${idx + 1} of ${pages.length}.`)}) Tj ET`,
    ].join("\n");
    add(`<< /Length ${ops.length} >>\nstream\n${ops}\nendstream`);
    const contentId = objects.length;
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`);
    kids.push(objects.length);
  });
  objects[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;

  let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return bytes;
}

export interface PdfQuoteLine {
  label: string;
  qty: number;
  unit_cents: number;
  /** Plain source citation, e.g. "commerce/devis.csv DV26-01439". */
  source: string | null;
}

export function formatEur(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const euros = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${sign}${euros},${String(abs % 100).padStart(2, "0")} EUR`;
}

/** Demo quote PDF. Every line shows its source. Missing fields are listed. Totals are HT (excl. VAT). */
export function buildDemoQuotePdf(q: { quote_id: string; case_code?: string; lines: PdfQuoteLine[]; missing: string[]; date: string }): Uint8Array {
  const body: string[] = [
    `Reference: ${q.quote_id}${q.case_code ? `  Case code: KAO-${q.case_code}` : ""}  Date: ${q.date}`,
    "Prepared by Tom (AI employee, repair quotes) for a hackathon demo. Brévane is a fictional company. No work is booked and no payment is taken.",
    "",
    "Lines (amounts excl. VAT):",
  ];
  let total = 0;
  for (const l of q.lines) {
    const amount = l.qty * l.unit_cents;
    total += amount;
    body.push(`- ${l.label}: ${l.qty} x ${formatEur(l.unit_cents)} = ${formatEur(amount)}`);
    body.push(`  Source: ${l.source ?? "no source row, needs review"}`);
  }
  body.push("", `Total excl. VAT: ${formatEur(total)}`, "");
  if (q.missing.length) {
    body.push("Missing information (the quote can change when it arrives):");
    for (const m of q.missing) body.push(`- ${m}`);
  } else body.push("Missing information: none.");
  return buildPdf(`Demo quote ${q.quote_id}`, body);
}
