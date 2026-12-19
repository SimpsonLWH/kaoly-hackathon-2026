// A work document as PDF lines: title, summary, table rows, drafted messages, sources.
import { renderPdf, type PdfLine } from "../pdf/minimal";
import type { WorkDoc } from "./docs";

export function docPdfLines(d: WorkDoc): PdfLine[] {
  const lines: PdfLine[] = [
    { text: d.title, size: 16, bold: true },
    { text: d.summary, gap: 6 },
    { text: d.table.columns.join("  |  "), bold: true, gap: 12 },
    ...d.table.rows.map((r) => ({ text: r.join("  |  "), size: 9 })),
  ];
  if (d.table.note) lines.push({ text: d.table.note, size: 8, gap: 6 });
  for (const m of d.drafts) {
    lines.push({ text: `${m.label} (draft, not sent)`, bold: true, gap: 14 });
    for (const t of m.text.split("\n")) lines.push({ text: t, size: 9 });
  }
  lines.push({ text: d.on_approve, size: 9, gap: 14 });
  lines.push({ text: `Sources: ${[...new Set(d.sources.map((s) => s.file))].join(", ")} (${d.sources.length} rows)`, size: 8, gap: 6 });
  return lines;
}

export function docPdf(d: WorkDoc): Uint8Array {
  return renderPdf(docPdfLines(d), { title: d.title });
}
