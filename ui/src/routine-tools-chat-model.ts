import type { PageReply } from "./page-talk";
import { MODE_LABEL, offered, type RoutineToolMode, type RoutineToolRow, toolTitle } from "./routine-tools-model";

// What your Pemble answers when you talk to a routine's permissions page: what a step means, and what to change. A change is only ever
// a proposal; it is made on the page's own control after you say yes, and only if the step is still as it was when you were asked.

/** One step's mode, with what it was proposed against. */
export type Change = { tool: string; mode: RoutineToolMode; from: RoutineToolMode };

export type Reply = PageReply<Change>;

const WORDS: { mode: RoutineToolMode; says: RegExp }[] = [
  {
    mode: "always_allow",
    says: /(just do it|without (asking|checking)|on its own|on your own|no need to ask|\bdon'?t ask\b)/i,
  },
  { mode: "ask", says: /(always ask|ask (me )?(first|every time|before)|check with me|wait for (my|me))/i },
  { mode: "auto", says: /(as usual|usual settings|\bdefault\b)/i },
];

// Said the other way round ("don't just do it"): never read as a request, so it can't loosen anything by mistake.
const NEGATED = /\b(?:never|do not|dont|not|stop|no)\b|n['\u2019]t\b/i;
const ALLOWED_NEGATION = /\bno need to ask\b|\bdon['\u2019]?t ask\b/gi;

const SKIP = new Set(["a", "an", "the", "to", "of", "for", "my", "it", "and", "as", "your", "you", "on", "in", "with"]);
const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, "");
const bits = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 1 && !SKIP.has(w))
    .map(stem);

/** The steps a sentence points at: every step for "everything", otherwise the best match by words in its title. More than one best is
 * not guessed at: the caller asks which. */
function targets(said: string, rows: readonly RoutineToolRow[]): RoutineToolRow[] {
  const all = said.replace(/like (?:everything|all)\b/gi, "");
  if (/\b(everything|every step|all steps|all of them)\b/i.test(all)) return [...rows];
  const spoken = new Set(bits(said));
  const scored = rows.map((r) => ({ r, n: bits(r.title).filter((w) => spoken.has(w)).length }));
  const best = Math.max(0, ...scored.map((x) => x.n));
  return best === 0 ? [] : scored.filter((x) => x.n === best).map((x) => x.r);
}

const QUESTION = /(\?\s*$|^\s*(what|why|how|does|do|is|which|explain)\b)/i;

export function replyTo(text: string, rows: readonly RoutineToolRow[] | null): Reply {
  const said = text.trim();
  if (!rows) return { text: "I'm still looking at what this routine does. Ask me again in a moment." };
  if (rows.length === 0) {
    return { text: "This routine doesn't do anything that needs your say, so there is nothing to change." };
  }
  if (QUESTION.test(said)) {
    return {
      text: `"${MODE_LABEL.auto}" follows what you've set on Your Pemble. "${MODE_LABEL.ask}" waits for your yes every time this routine does it. "${MODE_LABEL.always_allow}" does it without asking. Some things always ask, whatever you pick.`,
    };
  }
  const modes = WORDS.filter((w) => w.says.test(said)).map((w) => w.mode);
  if (NEGATED.test(said.replace(ALLOWED_NEGATION, "")) || modes.length > 1) {
    return {
      text: 'Tell me one setting at a time, in a positive way, for example "always ask before sending an email".',
    };
  }
  const want = modes[0];
  if (!want) {
    return {
      text: 'I can change what this routine asks about. Try "always ask before sending an email", or ask what a choice means.',
    };
  }
  const hit = targets(said, rows);
  if (hit.length === 0 || (hit.length > 1 && hit.length < rows.length)) {
    const pool = hit.length > 1 ? hit : rows;
    return { text: `Which step do you mean? ${pool.map((r) => toolTitle(r)).join(", ")}.` };
  }
  const can = hit.filter((r) => offered(r).includes(want));
  const locked = hit.filter((r) => !offered(r).includes(want));
  const changes: Change[] = can.filter((r) => r.mode !== want).map((r) => ({ tool: r.tool, mode: want, from: r.mode }));
  const lockedNote = locked.map((r) => `${toolTitle(r)} always asks first. I can't change that here.`).join(" ");
  if (changes.length === 0) {
    return { text: can.length > 0 ? `That's already how it is.${lockedNote ? ` ${lockedNote}` : ""}` : lockedNote };
  }
  const names = changes.map((c) => toolTitle(rows.find((r) => r.tool === c.tool) as RoutineToolRow));
  return {
    text: `I'll set ${names.join(" and ")} to ${MODE_LABEL[want]}.${lockedNote ? ` ${lockedNote}` : ""}`,
    proposal: { changes },
  };
}
