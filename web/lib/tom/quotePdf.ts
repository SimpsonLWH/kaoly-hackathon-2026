// Quote PDF content. Every line shows its data source. No company address, no customer address.
import { renderPdf, type PdfLine } from "../pdf/minimal";
import type { CaseView } from "./machine";

const eur = (cents: number) => `${(cents / 100).toFixed(2)} EUR`;

export function quotePdfLines(v: CaseView): PdfLine[] {
  const q = v.quote;
  const out: PdfLine[] = [
    { text: "DEMO QUOTE, NOT A COMMERCIAL OFFER", size: 16, bold: true },
    { text: "Prepared by Tom (AI employee, repair quotes) on synthetic challenge data. No work is booked and no payment is taken.", size: 9 },
    { text: `Quote ${q.id}   Reference ${v.meta.case_code}`, size: 12, bold: true, gap: 10 },
    { text: `For: ${v.case.customer_label}` },
    { text: `Machine: ${v.meta.machine_type ?? "not stated"}   Branch rates: ${v.meta.branch === "paris" ? "Île-de-France" : "Lyon"}` },
    { text: `Requested: ${q.requested_at}${q.ready_at ? `   Ready for review: ${q.ready_at}` : ""}` },
    { text: "Lines (amounts excl. VAT)", bold: true, gap: 10 },
  ];
  for (const l of q.lines) {
    out.push({ text: `${l.label}`, gap: 4 });
    out.push({ text: `   ${l.qty} x ${eur(l.unit_cents)} = ${eur(Math.round(l.qty * l.unit_cents))}`, size: 9 });
    out.push({ text: `   Source: ${l.source ? `${l.source.file} / ${l.source.key}` : "none"}${l.note ? ` (${l.note})` : ""}`, size: 8 });
  }
  out.push({ text: `Total excl. VAT: ${eur(q.value_cents)}`, bold: true, size: 12, gap: 8 });
  out.push({ text: "VAT is not included. VAT basis: HT.", size: 9 });
  if (q.missing.length) {
    out.push({ text: "Missing information and how it was resolved", bold: true, gap: 10 });
    for (const m of q.missing) {
      out.push({
        text: `- ${m.field}: asked of ${m.asked_of.startsWith("human:") ? "a technician" : m.asked_of}; ${m.answered_at ? `answered ${m.simulated_answer ? "(simulated reply)" : ""}` : "still open"}`,
        size: 9,
      });
    }
  }
  out.push({ text: "Labour hours come from the median on-site time of past breakdown visits on the same machine type. Parts use the catalogue selling price. Rates come from the 2026 rate card.", size: 8, gap: 10 });
  out.push({ text: "Demo quote, not a commercial offer.", bold: true, gap: 6 });
  return out;
}

export function renderQuotePdf(v: CaseView): Uint8Array {
  return renderPdf(quotePdfLines(v), { title: `Demo quote ${v.quote.id}` });
}
