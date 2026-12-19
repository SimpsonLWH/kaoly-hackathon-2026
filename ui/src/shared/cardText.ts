// The owner's words for a card, the question that asks, and the flag that turns card approval on (texting spec 9, owner
// decisions 30 Oct). Pure, so the rules are tested without a database.

export type ReplyWord = "approve" | "decline" | "stop" | "other";

// The owner's whole reply is one of these (run-engine spec R7.1, owner-approved 1 Nov). Nothing else approves or declines.
const APPROVE = new Set([
  "yes",
  "yeah",
  "yep",
  "yup",
  "ok",
  "okay",
  "sure",
  "fine",
  "send",
  "send it",
  "go",
  "go ahead",
  "do it",
  "yes send",
  "yes send it",
  "yes please",
  "yes do it",
  "ok send it",
  "sure send it",
  "please send",
  "please do",
]);
const DECLINE = new Set(["no", "nope", "cancel", "don't", "dont", "don't send", "do not send", "no thanks"]);

// How long after the ask was accepted a yes still answers it, and how soon after one answer the next is in doubt (R7.2).
export const STALE_ASK_MS = 60 * 60 * 1000;
export const DOUBLE_ANSWER_MS = 10 * 1000;

// The word a whole reply is: lower-cased, inner spaces collapsed, curly apostrophes made straight, a final "." or "!" removed.
// A reply with "?" anywhere is never an answer (R7.1). A reply with more words than a listed phrase is "other".
export function replyWord(text: string): ReplyWord {
  const word = text
    .trim()
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, " ")
    .replace(/[.!]$/, "")
    .trim();
  if (word.includes("?")) return "other";
  if (word === "stop") return "stop";
  if (APPROVE.has(word)) return "approve";
  if (DECLINE.has(word)) return "decline";
  return "other";
}

// An approve phrase that names the send itself. With no card waiting it is answered "nothing is waiting"; a bare "yes" or "ok"
// may answer an ordinary question, so it is a message like any other (R7.3).
export function sendsOnly(text: string): boolean {
  return replyWord(text) === "approve" && /\bsend\b/i.test(text);
}

// The payload the owner reads: the input's string values, one per line, exactly as the action will use them.
export function payloadText(input: unknown): string {
  if (input === null || typeof input !== "object") return "";
  return Object.values(input)
    .filter((value): value is string => typeof value === "string" && value.length > 0)
    .join("\n");
}

// What the card asks to do: the tool's own words for it. `notSent` is set for an act: its card then shows the full draft and says
// nothing is sent yet, so that holds whatever the model wrote. The ask names no account (R5, owner-approved 1 Nov).
export type CardQuestion = { verb: string; ask?: string; notSent?: boolean; routine?: string };

// A routine's name as the text shows it: one line, at most 60 characters.
export function routineLabel(name: string): string {
  const one = name.replace(/\s+/g, " ").trim();
  return one.length > 60 ? `${one.slice(0, 59).trimEnd()}…` : one;
}

// The short question each act asks (R5).
const ASKS: Record<string, string> = {
  "gmail.send": "send this",
  "gmail.reply": "send this reply",
  "gmail.create_draft": "save this draft",
  "calendar.create_event": "add this event",
  "calendar.respond_invite": "send this answer",
};
export const askFor = (tool: string): string => ASKS[tool] ?? "do this";

// The draft's fields, labelled, in full: the recipients, subject and message of a mail, or an event's details.
export const DRAFT_LABELS: Record<string, string> = {
  to: "To",
  cc: "Cc",
  attendees: "Attendees",
  subject: "Subject",
  body: "Message",
  title: "Event",
  start: "Starts",
  end: "Ends",
  timeZone: "Time zone",
  location: "Place",
  description: "Note",
  calendarId: "Calendar",
  organiser: "Organiser",
  response: "Answer",
  eventId: "Event ID",
};
export function draftText(input: unknown): string {
  if (input === null || typeof input !== "object") return "";
  return Object.entries(DRAFT_LABELS)
    .flatMap(([key, label]) => {
      const value = (input as Record<string, unknown>)[key];
      const text = Array.isArray(value) ? value.join(", ") : typeof value === "string" ? value : "";
      return text.length > 0 ? [`${label}: ${text}`] : [];
    })
    .join("\n");
}

// The text the owner is sent to ask: for an act, a line about an earlier send of it (when the card names one), the draft in full,
// and the short question. A re-ask says it is just to check.
export function askText(input: unknown, recheck: boolean, question: CardQuestion, repeatLine?: string): string {
  const lead = question.routine ? `From your routine "${routineLabel(question.routine)}".\n\n` : "";
  return lead + askBody(input, recheck, question, repeatLine);
}

function askBody(input: unknown, recheck: boolean, question: CardQuestion, repeatLine?: string): string {
  const phrase = question.ask ?? "do this";
  const ask = recheck
    ? `Just to check: ${phrase}? yes / no`
    : `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)}? yes / no`;
  if (question.notSent) {
    return [repeatLine ?? "", draftText(input), "Nothing sent yet.", ask].filter((part) => part !== "").join("\n\n");
  }
  const payload = payloadText(input);
  return payload ? `${payload}\n\n${ask}` : ask;
}

// The approvals flag. There is no server to set it, so it reads as off, which is today's behaviour.
export function textApprovalsOn(): boolean {
  return false;
}
