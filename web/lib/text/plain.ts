// Plain wording for stored text. Cases made before the copy sweep keep their old words in the store,
// so every screen and the PDF pass text through here. Same rules as ui/src/backend/plain.ts. Keep the two equal.

const SOURCES: [RegExp, string][] = [
  [/grille_tarifaire|rate.?card/i, "2026 rate card"],
  [/catalogue_pieces|catalogue/i, "Parts catalogue"],
  [/pieces_utilisees/i, "Parts used on past visits"],
  [/interventions/i, "Past visits"],
  [/devis/i, "Past quotes"],
  [/factur|invoice/i, "Invoices"],
  [/conditions_contrats|contrat/i, "Contract terms"],
  [/stock/i, "Stock list"],
  [/SCHEMA\.json/i, "Data guide"],
];

/** A data file path as a plain label: "documents/grille_tarifaire_2026.md" -> "2026 rate card". */
export function sourceLabel(file: string | undefined | null): string {
  if (!file) return "None";
  for (const [re, label] of SOURCES) if (re.test(file)) return label;
  return "Company records";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-19T12:43:02.079Z" -> "19 Dec 2026, 12:43" (Paris time); bad input comes back as given. */
export function plainDate(iso: string | undefined | null, withTime = true): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  const date = `${Number(get("day"))} ${MONTHS[Number(get("month")) - 1]} ${get("year")}`;
  return withTime ? `${date}, ${get("hour")}:${get("minute")}` : date;
}

const REWRITES: [RegExp, string][] = [
  [/Tom's email reply did not go out \([^)]*\)/gi, "Tom's reply could not be delivered"],
  [/\bfailed_final\b|\bfailed_retryable\b/g, "not delivered"],
  [/Simulated reply from ([^:]+):[^\n]*/g, "$1 confirmed the part"],
  [/\bSimulated reply\b/g, "Technician reply"],
  [/\(simulated reply\)/gi, "(technician reply)"],
  [/\bsimulated technician reply\b/gi, "technician reply"],
  [/\s*\((?:sandbox|internal question)[^)]*\)/gi, ""],
  [/\s*\(ack in review\)/gi, ""],
  [/Tom opened case \S+ and quote \S+/g, "Tom opened a new repair case"],
  [/Tom emailed quote \S+ to the requester/g, "Tom sent the quote to the customer"],
  [/Tom emailed the approved quote with the PDF on the thread/g, "Tom sent the quote to the customer"],
  [/Tom replied on the email thread/g, "Tom replied to the customer"],
  [/Quote Q-\d{4}-[A-Z0-9]+ approved for sending/g, "You approved a quote"],
  [/Tom drafted quote Q-\d{4}-[A-Z0-9]+: (€[\d.,]+)[^\n]*/g, "Tom drafted a quote: $1"],
  [/Quote Q-\d{4}-[A-Z0-9]+ marked approved; no email sent/g, "Quote approved. No email was sent"],
  [/Booking: \S+ with \S+ on \d{4}-\d{2}-\d{2} [^.\n]*\.?/g, "Dispatch booked a technician."],
  [/Reschedule proposal: \S+ moved to [^\n]*/g, "Dispatch proposed a new slot."],
  [/\bon synthetic challenge data\b/gi, ""],
  [/\bHere is a demo quote\b/g, "Here is a quote"],
  [/\bThis is a demo quote, not a commercial offer\.?/g, "This quote is not a commercial offer."],
  [/\bDEMO QUOTE, NOT A COMMERCIAL OFFER\b/g, "QUOTE, NOT A COMMERCIAL OFFER"],
  [/\bDemo quote, not a commercial offer\.?/g, "This quote is not a commercial offer."],
  [/\bdemo quote\b/gi, "quote"],
  [/\b(?:sandbox|test mode|seeded|mock)\b ?/gi, ""],
  // Customer codes never show: "a cash-risk note for client CLI-18362" -> "a cash-risk note".
  [/\s*for (?:client|customer) CLI-[A-Z0-9-]+/g, ""],
  [/\b(?:client |customer )?CLI-[A-Z0-9-]+\b/g, "a customer"],
  [/\b(?:documents|commerce|interventions|stock|finance|crm|rh|parc|contrats)\/[\w.\-]+\.(?:md|csv|json)\b/g, (m: string) => sourceLabel(m)] as unknown as [RegExp, string],
  [/\s*\b(?:col|line):\s?[\w\-]+/gi, ""],
  [/\bSCHEMA\.json\b/g, "Data guide"],
  [/(\[(\d+)\]\(cite:\2[^)]*\))(?:\s*\[\2\]\(cite:\2[^)]*\))+/g, "$1"],
  [/(\[\d+\])(?:\s*\1)+/g, "$1"],
];

/** Stored text in plain words. */
export function plainText(text: string | undefined | null): string {
  let s = String(text ?? "");
  for (const [re, to] of REWRITES) s = s.replace(re, to as never);
  return s.replace(/[ \t]{2,}/g, " ").replace(/ +([.,])/g, "$1");
}
