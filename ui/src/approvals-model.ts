import { hasDisguise } from "./approval-text";
import type { ApprovalCardData, DecidedApproval } from "./data/approvals";
import type { InboxRow } from "./inbox-model";

// How the Approvals page groups and counts what is waiting. Pure, so it can be tested.

/** One entry per card, or per combined card (the acts one turn asked share a bundleId and one answer), in the order
 * the first of each was asked. Your profile suggestions stay their own entries: they are answered one at a time. */
export type ApprovalGroup = { id: string; cards: ApprovalCardData[]; proposal: boolean };

export function groupApprovals(cards: ApprovalCardData[]): ApprovalGroup[] {
  const groups: ApprovalGroup[] = [];
  const byBundle = new Map<string, ApprovalGroup>();
  for (const card of cards) {
    const proposal = "proposal" in card && card.proposal !== undefined;
    if (card.bundleId == null) {
      groups.push({ id: card._id, cards: [card], proposal });
      continue;
    }
    const existing = byBundle.get(card.bundleId);
    if (existing) existing.cards.push(card);
    else {
      const group = { id: card._id, cards: [card], proposal: false };
      byBundle.set(card.bundleId, group);
      groups.push(group);
    }
  }
  return groups;
}

/** A card the gate flagged, or one drawn from content that looks suspicious: it is answered one at a time, on its open card. */
const warned = (card: ApprovalCardData) =>
  card.flags.length > 0 || (card.why.kind === "reading" && card.why.suspicious);

/** A held browser request: its yes needs what the owner says it costs, so it is answered one at a time on its open card. */
export const costUnchecked = (card: ApprovalCardData) => (card as { costUnchecked?: boolean }).costUnchecked === true;

/** The groups a bulk answer may cover: profile suggestions are left out (the backend answers them one at a time), and so is
 * anything carrying a warning, which should be read first. */
export const bulkable = (groups: ApprovalGroup[]) =>
  groups.filter((g) => !g.proposal && !g.cards.some(warned) && !g.cards.some(costUnchecked));

/** The most one call may answer (convex/approvals.ts MAX_BULK_DECISIONS). */
export const BULK_LIMIT = 50;

/** Sentence for what a bulk answer could not do, or null when it all went through. */
export function bulkProblem(answers: { outcome: string; reason?: string }[]): string | null {
  const refused = answers.filter((a) => a.outcome === "refused");
  if (refused.length === 0) return null;
  const expired = refused.filter((a) => a.reason === "expired").length;
  const done = refused.filter((a) => a.reason === "already_decided").length;
  const parts: string[] = [];
  if (expired > 0) parts.push(`${expired} had run out of time`);
  if (done > 0) parts.push(`${done} ${done === 1 ? "was" : "were"} already answered`);
  const gaps = refused.filter((a) => a.reason === "fill_in_first").length;
  if (gaps > 0) parts.push(`${gaps} ${gaps === 1 ? "has" : "have"} a part for you to fill in first`);
  const costs = refused.filter((a) => a.reason === "say_cost_first").length;
  if (costs > 0) parts.push(`${costs} need${costs === 1 ? "s" : ""} you to say what it costs first`);
  const rest = refused.length - expired - done - gaps - costs;
  if (rest > 0) parts.push(`${rest} couldn't be answered here`);
  return `${parts.join(", ")}.`;
}

// What a closed card's line says it IS, from the card's own fields (no model call): the subject, else the first sentence of the
// body; for an event its title and time. It is somebody's text, so it is drawn as plain text, and left out altogether when it holds
// anything that disguises (invisible or right-to-left characters), so a closed line never shows what the open card would mark.

const MAX_DETAIL = 140;

type CardField = ApprovalCardData["fields"][number];

const topKey = (f: CardField) => {
  const step = f.path.length === 1 ? f.path[0] : undefined;
  return step && "key" in step ? step.key.toLowerCase() : null;
};

const clean = (text: string) => text.replace(/\s+/g, " ").trim();

/** The first sentence of a message, one line. */
export function firstSentence(text: string): string {
  const one = clean(text);
  const end = one.search(/[.!?](\s|$)/);
  const sentence = end === -1 ? one : one.slice(0, end + 1);
  return sentence.length > MAX_DETAIL ? `${sentence.slice(0, MAX_DETAIL - 1).trimEnd()}…` : sentence;
}

function safe(text: string | null | undefined): string | null {
  if (!text) return null;
  // The raw text is checked: collapsing whitespace first would turn a no-break space or a line separator into a plain space.
  if (hasDisguise(text.replace(/\r?\n/g, " "))) return null;
  const one = clean(text);
  return one ? one : null;
}

const TO_KEYS = ["to", "cc", "bcc", "recipient", "recipients", "guests", "attendees", "invitees"];
const HIDDEN_TO = "an address that can't be shown here";
const MAX_SHOWN_TO = 3;

/** Who a card's act goes to, one entry per address: the to/cc/bcc/guest values, however nested, deduplicated. An address that
 * holds disguising characters is not shown as typed, but it is not left out either: the line says one is there. */
export function cardRecipients(card: ApprovalCardData): string[] {
  if ("proposal" in card && card.proposal) return [];
  const out: string[] = [];
  for (const f of card.fields) {
    if (f.type !== "string" || f.value.trim() === "") continue;
    const first = f.path[0];
    if (!first || !("key" in first) || !TO_KEYS.includes(first.key.toLowerCase())) continue;
    const shown = safe(f.value) ?? HIDDEN_TO;
    if (!out.includes(shown)) out.push(shown);
  }
  return out;
}

/** "To a@x.com, b@x.com and 2 more" for the closed line, or null when the act goes to nobody (a note, a profile suggestion). */
export function recipientsLine(group: ApprovalGroup): string | null {
  const all: string[] = [];
  for (const c of group.cards) for (const r of cardRecipients(c)) if (!all.includes(r)) all.push(r);
  if (all.length === 0) return null;
  const head = all.slice(0, MAX_SHOWN_TO).join(", ");
  const rest = all.length - MAX_SHOWN_TO;
  return rest > 0 ? `To ${head} and ${rest} more` : `To ${head}`;
}

/** One card's short description, or null when there is nothing safe to say. */
export function cardDetail(card: ApprovalCardData): string | null {
  if ("proposal" in card && card.proposal) return safe(card.proposal.value);
  return fieldsDetail(card.fields);
}

const clip = (text: string) => (text.length > MAX_DETAIL ? `${text.slice(0, MAX_DETAIL - 1).trimEnd()}…` : text);

/** "2026-11-06" and "09:00" as "Thu 6 Nov, 09:00" (the date alone, or the time alone, when only one is given). */
function friendlyWhen(date: string | null, time: string | null): string | null {
  const m = date?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const day = m
    ? (() => {
        const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
        const part = (o: Intl.DateTimeFormatOptions) =>
          new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(d);
        return `${part({ weekday: "short" })} ${d.getUTCDate()} ${part({ month: "short" })}`;
      })()
    : date;
  return [day, time].filter(Boolean).join(", ") || null;
}

/** The same, from a card's fields alone. */
export function fieldsDetail(fields: CardField[]): string | null {
  const strings = fields.filter((f) => f.type === "string" && f.value.trim() !== "");
  const by = (...keys: string[]) => strings.find((f) => keys.includes(topKey(f) ?? ""))?.value;
  const subject = safe(by("subject"));
  if (subject) return subject;
  // A change to a reminder says which reminder, and what happens to it ("Mark done: Call Sam").
  const current = safe(by("current"));
  const action = by("action");
  if (current && (action === "done" || action === "cancel" || action === "change")) {
    const lead = action === "done" ? "Mark done" : action === "cancel" ? "Cancel" : "Change";
    const words = action === "change" ? safe(by("text")) : null;
    const date = action === "change" ? safe(by("date")) : null;
    const time = action === "change" ? safe(by("time")) : null;
    const when = friendlyWhen(date, time);
    const what = words ? ` to "${words}"` : "";
    return clip(`${lead}: ${current}${what}${when ? ` on ${when}` : ""}`);
  }
  const title = safe(by("title", "summary", "name"));
  if (title) {
    const when = safe(by("start", "time", "date"));
    return when ? `${title}, ${when}` : title;
  }
  const body = by("body", "text", "message", "content", "description");
  if (body) return safe(body) ? safe(firstSentence(body)) : null;
  return safe(by("to", "recipient", "guests", "attendees"));
}

/** A removal card (the page's removal cap): it asks "Remove N lines from <page>?", so its answers are Remove and Keep. */
export const isRemoval = (card: ApprovalCardData | undefined): boolean =>
  !!card && card.tool === "memory.removal" && "proposal" in card && !!card.proposal;

/** The line for a group: its title, and what it is. A combined card says how many actions, then what each one is. */
export function groupLine(
  group: ApprovalGroup,
  titleOf: (card: ApprovalCardData) => string,
): { title: string; detail: string | null } {
  const [first] = group.cards;
  // A removal card (the page's removal cap) states its own question: "Remove 3 lines from Projects?".
  if (first && isRemoval(first) && "proposal" in first && first.proposal)
    return { title: first.proposal.value, detail: null };
  if (group.proposal) return { title: "Add to your profile", detail: first ? cardDetail(first) : null };
  if (group.cards.length === 1 && first) return { title: titleOf(first), detail: cardDetail(first) };
  // The first action's own title and a count; then what the first one is about, and what each of the others does.
  const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
  const detail = [first ? cardDetail(first) : null, ...group.cards.slice(1).map((c) => lower(titleOf(c)))]
    .filter((p): p is string => !!p)
    .join(", ");
  return {
    title: `${first ? titleOf(first) : "Actions"} + ${group.cards.length - 1} more`,
    detail: detail.length > MAX_DETAIL * 2 ? `${detail.slice(0, MAX_DETAIL * 2 - 1).trimEnd()}…` : detail,
  };
}

const firstKey = (f: CardField) => {
  const step = f.path[0];
  return step && "key" in step ? step.key.toLowerCase() : null;
};

/** Who a card goes to: its to / recipient / guests lines (a list or a single one), two at most, then a count. */
export function recipientsOf(fields: CardField[]): string | null {
  const names = fields
    .filter((f) => f.type === "string" && ["to", "recipient", "guests", "attendees"].includes(firstKey(f) ?? ""))
    .map((f) => safe(f.value))
    .filter((n): n is string => !!n);
  if (names.length === 0) return null;
  const shown = names.slice(0, 2).join(", ");
  return names.length > 2 ? `${shown} + ${names.length - 2} more` : shown;
}

const OUTCOME_WORD: Record<DecidedApproval["outcome"], string> = {
  approved: "Approved",
  rejected: "Rejected",
  expired: "Ran out of time",
  cancelled: "Cancelled",
};

/** What a decided approval was about, and to whom: "Re: Thursday at 3pm, to sam@example.com". */
function decidedDetail(fields: CardField[]): string {
  const what = fieldsDetail(fields);
  const who = recipientsOf(fields);
  if (what && who && what !== who) return `${what}, to ${who}`;
  return what ?? (who ? `To ${who}` : "");
}

/** A decided approval as a line in History: its title, what it was, and what you decided. */
export function decidedRow(a: DecidedApproval): InboxRow {
  return {
    id: `approval:${a._id}`,
    kind: "other",
    title: a.title,
    body: decidedDetail(a.fields),
    // The line shows what it was while closed: a friend cannot tell two drafts apart by their title alone.
    preview: true,
    trigger: null,
    quoted: true,
    status: "acted",
    at: a.decidedAt,
    label: a.result ?? OUTCOME_WORD[a.outcome],
  };
}
