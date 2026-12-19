// Minimal PDF writer: A4 pages of left-aligned text in Helvetica (WinAnsi). No dependencies.
// Enough for a one- or two-page demo quote. Not a general PDF library.

export interface PdfLine {
  text: string;
  size?: number; // points, default 10
  bold?: boolean;
  gap?: number; // extra space above, points
}

const WIN_ANSI_EXTRA: Record<string, number> = {
  "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94,
  "–": 0x96, "—": 0x97, "œ": 0x9c, "Œ": 0x8c, " ": 0x20, " ": 0x20,
};

/** Encode one character to a WinAnsi byte, or "?" when it has none. */
function winAnsi(ch: string): number {
  if (WIN_ANSI_EXTRA[ch] != null) return WIN_ANSI_EXTRA[ch];
  const c = ch.charCodeAt(0);
  return c < 0x20 ? 0x20 : c <= 0xff ? c : 0x3f;
}

/** PDF literal string body: WinAnsi bytes as a binary string, with ( ) \ escaped. */
function pdfString(text: string): string {
  let out = "";
  for (const ch of text) {
    const b = winAnsi(ch);
    const s = String.fromCharCode(b);
    out += s === "(" || s === ")" || s === "\\" ? "\\" + s : s;
  }
  return out;
}

/** Very rough Helvetica width estimate used only for wrapping. */
function wrap(text: string, size: number, maxWidth: number): string[] {
  const maxChars = Math.max(10, Math.floor(maxWidth / (size * 0.5)));
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      if ((line + " " + word).trim().length > maxChars) {
        if (line) out.push(line);
        line = word;
      } else line = (line + " " + word).trim();
    }
    out.push(line);
  }
  return out;
}

export function renderPdf(lines: PdfLine[], opts: { title?: string } = {}): Uint8Array {
  const W = 595, H = 842, M = 50;
  const pages: string[] = [];
  let ops = "";
  let y = H - M;
  for (const l of lines) {
    const size = l.size ?? 10;
    for (const part of wrap(l.text, size, W - 2 * M)) {
      y -= (l.gap ?? 0) + size * 1.35;
      if (y < M) {
        pages.push(ops);
        ops = "";
        y = H - M - size * 1.35;
      }
      ops += `BT /${l.bold ? "F2" : "F1"} ${size} Tf ${M} ${y.toFixed(1)} Td (${pdfString(part)}) Tj ET\n`;
    }
  }
  pages.push(ops);

  const objs: string[] = [];
  const add = (s: string) => objs.push(s) ;
  add("<< /Type /Catalog /Pages 2 0 R >>"); // 1
  const pageIds = pages.map((_, i) => 5 + i * 2);
  add(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`); // 2
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"); // 3
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"); // 4
  for (let i = 0; i < pages.length; i++) {
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageIds[i] + 1} 0 R >>`);
    add(`<< /Length ${pages[i].length} >>\nstream\n${pages[i]}endstream`);
  }
  const infoId = objs.length + 1;
  add(`<< /Title (${pdfString(opts.title ?? "Document")}) /Producer (kaoly minimal pdf) >>`);

  let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets: number[] = [];
  objs.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return bytes;
}
