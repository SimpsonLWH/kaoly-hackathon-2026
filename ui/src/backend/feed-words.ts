import { plainText } from "./plain";

// One feed event (/api/feed) as one short plain line for the Activities panel and the bell. The feed's labels carry
// internal codes (quote, case, plan and technician ids, file names); none of them reach the screen.

export type Chip = "sent" | "booked" | "approved" | "hired" | "found" | "drafted" | "asked" | "new" | "note";

export type FeedWords = {
  /** The line, without the actor's name in front: "Sent the quote to the customer". */
  line: string;
  chip: Chip;
  /** The amount the line is about, when the label names one: "€250.42". */
  amount?: string;
  /** The visitor did this, whoever the feed names as the actor ("Operator approved ..." under Billing chaser). */
  you?: boolean;
  /** The line names its own subject ("A customer emailed ..."): no actor name in front. */
  bare?: boolean;
};

const MONTH_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2025-05-19" -> "19 May 2025". */
function dayWords(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${Number(m[3])} ${MONTH_LONG[Number(m[2]) - 1]} ${m[1]}` : iso;
}
const BRANCH: Record<string, string> = { paris: "Paris", lyon: "Lyon" };

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-03 10:00-12:00" -> "Thu 3 Dec, morning". */
export function slotWords(date: string, slot = ""): string {
  const d = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "a new slot";
  const day = `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  const hour = Number(/^(\d{1,2})/.exec(slot)?.[1] ?? Number.NaN);
  if (Number.isNaN(hour)) return day;
  return `${day}, ${hour < 12 ? "morning" : "afternoon"}`;
}

const CODES = /\s*\b(?:CLI-\d+|411[A-Z0-9]+|VIS-[\w-]+|FAC-[\w-]+|Q-\d{4}-[A-Z0-9]+|DV\d{2}-\d+|PLAN-\d{4}-\d+|TOM-[A-Z0-9]+|INT-[A-Z]+-\d{4}-\d+|E\d{3}|evt_\w+|ho_\w+|case_\w+)\b/g;

type Rule = [RegExp, (m: RegExpExecArray) => FeedWords];
const RULES: Rule[] = [
  // Billing chaser
  [
    /^Operator approved Draft invoice for visit \S+ \((\w+), (\d{4}-\d{2}-\d{2})\)/i,
    (m) => ({ line: `approved an invoice draft · ${BRANCH[m[1]?.toLowerCase() ?? ""] ?? m[1]} visit, ${dayWords(m[2] ?? "")}`, chip: "approved", you: true }),
  ],
  [
    /^Operator approved Payment reminder draft for invoice \S+ \((\d+) days overdue\)/i,
    (m) => ({ line: `approved a payment reminder · ${m[1]} days overdue`, chip: "approved", you: true }),
  ],
  [/^Operator approved/i, () => ({ line: "approved a draft", chip: "approved", you: true })],
  [/^Operator rejected Draft invoice/i, () => ({ line: "turned down an invoice draft", chip: "note", you: true })],
  [/^Operator rejected Payment reminder/i, () => ({ line: "turned down a payment reminder", chip: "note", you: true })],
  [/^Operator rejected/i, () => ({ line: "turned down a draft", chip: "note", you: true })],
  [/^Invoice draft saved for finance/i, () => ({ line: "Saved an invoice draft for finance", chip: "drafted" })],
  [/^Reminder draft saved for finance/i, () => ({ line: "Saved a payment reminder draft for finance", chip: "drafted" })],
  [/cash-risk note/i, () => ({ line: "Flagged a customer who pays late", chip: "asked" })],
  // Dispatch
  [/^Dispatch received .* with no bookable job/i, () => ({ line: "Got a handoff with no job to book. A person needs to look", chip: "note" })],
  // Tom, the rest of his steps
  [/read the original draft: .*?(€[\d.,\s]+) excl/i, (m) => ({ line: "Read the original draft", chip: "found", amount: m[1]?.trim() })],
  [/refreshed the draft at its original price: (€[\d.,\s]+) excl/i, (m) => ({ line: "Refreshed the draft at its original price", chip: "drafted", amount: m[1]?.trim() })],
  [/received a reply on/i, () => ({ line: "Customer replied", chip: "new", bare: true })],
  [/^Reply from \S+ \(technician\)/i, () => ({ line: "Confirmed which part fits", chip: "found" })],
  [/^Quote \S+ rejected/i, () => ({ line: "rejected a quote", chip: "note", you: true })],
  [/^Send of \S+ failed/i, () => ({ line: "Sending failed. The quote is still approved", chip: "note" })],
  [/^Customer accepted/i, () => ({ line: "The customer accepted the quote. The job goes to Dispatch", chip: "approved" })],
  [/handed the accepted job to Dispatch/i, () => ({ line: "Handed the accepted job to Dispatch", chip: "sent" })],
  [/^DV\d{2}-\d+: drafted (€[\d.,]+)[^,]*?, never sent/i, (m) => ({ line: "Found a quote that was never sent", chip: "found", amount: m[1] })],
  [/^Replayed quotes \d+-(\d+) of ([\d,]+)/i, (m) => ({ line: `Re-read past quotes: ${m[1]} of ${m[2]}`, chip: "found" })],
  [/^Replay started/i, () => ({ line: "Started re-reading two years of past quotes", chip: "new" })],
  [/^Replay finished/i, () => ({ line: "Finished re-reading past quotes", chip: "found" })],
  [/instruction-like text/i, () => ({ line: "Ignored instructions hidden in an email", chip: "note" })],
  [/emailed quote \S+ to the requester|emailed the approved quote/i, () => ({ line: "Sent the quote to the customer", chip: "sent" })],
  [/replied on the email thread/i, () => ({ line: "Replied by email", chip: "sent" })],
  [/drafted quote \S+: (€[\d.,]+)/i, (m) => ({ line: "Drafted a quote, ready for your OK", chip: "drafted", amount: m[1] })],
  [/opened case/i, () => ({ line: "Opened a new repair case", chip: "new" })],
  [/received a repair request (by voice|in chat|from the app): ([^,]+)/i, (m) => ({ line: `Got a repair request ${m[1]}: ${m[2]?.trim()}`, chip: "new" })],
  [/received a repair request by email: ([^,]+)/i, (m) => ({ line: `A customer emailed about an ${m[1]?.trim()}`.replace(/\ban ([^aeiou])/i, "a $1"), chip: "new", bare: true })],
  [/^Reply attached to the thread/i, () => ({ line: "Added the customer's reply to the thread", chip: "note" })],
  [/drafted quote \S+ for [^:]+: (€[\d.,]+)/i, (m) => ({ line: `Drafted a quote: ${m[1]} · waiting for your OK`, chip: "drafted" })],
  [/asked (\w+) \([^)]*\) (which .+)$/i, (m) => ({ line: `Asked ${m[1]} ${m[2]}`, chip: "asked" })],
  [/^Missing: ([^.(]+)[.(]/i, (m) => ({ line: `Needs one detail: ${m[1]?.trim()}`, chip: "asked" })],
  [/received a bakery request/i, () => ({ line: "Got a new repair request: a freezer is down", chip: "new" })],
  [/received a (quote|repair) request/i, () => ({ line: "Got a new repair request by email", chip: "new" })],
  [/was copied on a quote request/i, () => ({ line: "Picked up a quote request", chip: "new" })],
  [/checked the 2026 rate card and (\d+) past/i, (m) => ({ line: `Checked the price list and ${m[1]} past visits`, chip: "found" })],
  [/^Missing: (.+?)(?: \(|$)/i, (m) => ({ line: `Needs one detail: ${m[1]}`, chip: "asked" })],
  [/asked (\w+) which (.+?) fits/i, (m) => ({ line: `Asked ${m[1]} which ${m[2]} fits`, chip: "asked" })],
  [/reply did not go out/i, () => ({ line: "A reply could not be delivered", chip: "note" })],
  [/Simulated reply from ([^:]+):/i, () => ({ line: "Confirmed which part fits", chip: "found" })],
  [/marked approved; no email sent/i, () => ({ line: "approved a quote. No email was sent", chip: "approved", you: true })],
  [/approved for sending/i, () => ({ line: "approved a quote", chip: "approved", you: true })],
  [
    /hired: (\d+) planned jobs.*?for (\d+) of them/i,
    (m) => ({ line: `${m[1]} jobs were stuck waiting for parts. For ${m[2]}, the part is already in a warehouse`, chip: "hired" }),
  ],
  [/hired/i, () => ({ line: "joined the team", chip: "hired" })],
  [/to Dispatch:.*? at (\S+) warehouse/i, (m) => ({ line: `Found the part in the ${m[1]} warehouse`, chip: "found" })],
  [/to Dispatch:.*?van stock/i, () => ({ line: "Found the part in a technician's van", chip: "found" })],
  [/to Dispatch:.*?Other branch/i, () => ({ line: "Found the part at another branch", chip: "found" })],
  [/unresolved blocker to Dispatch/i, () => ({ line: "Found no part in stock. A person needs to look", chip: "note" })],
  [/^Booking: \S+ with \S+ on (\d{4}-\d{2}-\d{2}) (\S+)/i, (m) => ({ line: `Booked a technician for ${slotWords(m[1] ?? "", m[2])}`, chip: "booked" })],
  [/^Reschedule proposal: .*? on (\d{4}-\d{2}-\d{2}) (\S+)/i, (m) => ({ line: `Proposed a new slot: ${slotWords(m[1] ?? "", m[2])}`, chip: "booked" })],
  [/found no free technician/i, () => ({ line: "Found no free technician. A person needs to look", chip: "note" })],
  [/Candidate invoice prepared/i, () => ({ line: "Found work nobody invoiced", chip: "found" })],
  [/Reminder prepared for overdue invoice/i, () => ({ line: "Prepared a reminder for an overdue invoice", chip: "drafted" })],
];

/** The plain words for one feed event. `who` is the actor's display name ("Tom", "You"). */
export function feedWords(label: string | null | undefined, who = ""): FeedWords {
  const raw = String(label ?? "");
  for (const [re, make] of RULES) {
    const m = re.exec(raw);
    if (m) return make(m);
  }
  let line = plainText(raw).replace(CODES, "").replace(/\s{2,}/g, " ").trim();
  if (who && line.toLowerCase().startsWith(`${who.toLowerCase()} `)) line = line.slice(who.length + 1);
  // "Billing sent ...", "Parts sent ...", "Operator ...": the feed's short actor word, already shown as the name.
  const first = who.split(" ")[0]?.toLowerCase();
  if (first && line.toLowerCase().startsWith(`${first} `)) line = line.slice(first.length + 1);
  line = line.replace(/^Operator /i, "");
  line = line.charAt(0).toUpperCase() + line.slice(1);
  return { line: line || "Did some work", chip: "note" };
}

/** The whole sentence, name first: "Tom sent the quote to the customer", "You approved a quote". For the bell. */
export function feedSentence(label: string | null | undefined, who: string): string {
  const w = feedWords(label, who);
  const line = w.line.charAt(0).toLowerCase() + w.line.slice(1);
  const name = w.you ? "You" : who;
  if (w.bare || /^The /.test(w.line)) return w.amount ? `${w.line} · ${w.amount}` : w.line;
  const text = w.chip === "hired" && /jobs were stuck/.test(w.line) ? `${name} hired: ${line}` : `${name} ${line}`;
  return w.amount ? `${text} · ${w.amount}` : text;
}
