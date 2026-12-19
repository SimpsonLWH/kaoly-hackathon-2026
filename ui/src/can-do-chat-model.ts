import { ACTIONS, LEVEL_MEANING, type Level, levelFor } from "./can-do-model";
import type { PageReply } from "./page-talk";

// The page's own chat for "What your AI employee can do": the one-line summary at the top, and what your AI employee answers when you talk to
// the page. For now the answers are worked out here, from what is on the page; a settings change is only ever a proposal, and it
// is applied after you say yes.

export interface ChatGroup {
  name: string;
  /** "skip" means your AI employee may write to them without waiting for your Go. */
  mode: "skip" | "known";
}

export interface ChatContext {
  levels: Record<string, Level | undefined>;
  groups: readonly ChatGroup[];
  /** False while what the gate allows is still loading: nothing is proposed until it has. */
  ready?: boolean;
  /** The steps the gate offers for sending an email; when "trusted" is not one of them it is never proposed. */
  sendLevels?: readonly Level[];
}

/** A change, with what it was proposed against: if that has changed since, it is asked again, not overwritten. */
export type Change =
  | { kind: "level"; action: string; level: Level; from: Level }
  | { kind: "trust"; group: string; from: "skip" | "known" };

export type Reply = PageReply<Change>;

const SEND = ACTIONS.find((a) => a.id === "send-email") as (typeof ACTIONS)[number];

/** What is set right now, in your AI employee's voice, for the top of the page. */
export function summaryLine(ctx: ChatContext): string {
  const level = levelFor(SEND, ctx.levels["send-email"]);
  const skipping = ctx.groups.filter((g) => g.mode === "skip").length;
  const base =
    level === "ask"
      ? "I ask before every email."
      : level === "trusted"
        ? "I email people you trust on my own, and ask about everyone else."
        : "I send emails on my own, except to someone new.";
  const groups = skipping === 0 ? "" : ` ${skipping} ${skipping === 1 ? "group" : "groups"} can skip that.`;
  return `${base}${level === "trusted" ? groups : ""}`;
}

const SKIP_WORDS = /(without (asking|checking)|\bskip(?:s|ped|ping)?\b|just send|on my own|no need to ask|don't ask)/i;
// Said the other way round ("never email Family without asking"): that is not a request to loosen anything.
const NEGATED = /\b(?:never|do not|dont|not|stop|no)\b|n['’]t\b/i;

/** The words of a group's name, for finding it in a sentence. */
const mentions = (text: string, name: string) =>
  new RegExp(`(?:^|[^\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[^\\p{L}\\p{N}])`, "iu").test(
    text,
  );

export function replyTo(text: string, ctx: ChatContext): Reply {
  const said = text.trim();
  const group = ctx.groups.find((g) => mentions(said, g.name));
  if (group && SKIP_WORDS.test(said)) {
    if (ctx.ready === false) return { text: "I'm still looking at what I can do. Ask me again in a moment." };
    if (NEGATED.test(said.replace(/\bno need to ask\b|\bdon['’]t ask\b/gi, ""))) {
      return {
        text: `I ask first about everyone unless you trust them. Tell me if you'd like me to email ${group.name} without asking.`,
      };
    }
    const level = levelFor(SEND, ctx.levels["send-email"]);
    if (level === "do") {
      return {
        text: `That's already how it is. I send on my own, except to someone new, so ${group.name} needs nothing more.`,
      };
    }
    if (level === "ask" && ctx.sendLevels && !ctx.sendLevels.includes("trusted")) {
      return { text: "I can't be set to ask unless someone is trusted yet, so I'd leave it asking every time." };
    }
    const changes: Change[] = [];
    if (level === "ask") changes.push({ kind: "level", action: "send-email", level: "trusted", from: level });
    if (group.mode !== "skip") changes.push({ kind: "trust", group: group.name, from: group.mode });
    if (changes.length === 0) return { text: `That's already how it is. I email ${group.name} without asking.` };
    const steps = [
      level === "ask" ? 'set Send an email to "Unless trusted"' : null,
      group.mode !== "skip" ? `trust ${group.name}` : null,
    ].filter(Boolean);
    return {
      text: `Sure. I'd ${steps.join(" and ")}. After that I'd email ${group.name} without asking, and I'd still ask about everyone else.`,
      proposal: { changes },
    };
  }
  if (/(unless trusted|just do it|\bask\b).*(mean|do)|what (does|is)/i.test(said)) {
    const level = /unless trusted/i.test(said) ? "trusted" : /just do it/i.test(said) ? "do" : "ask";
    return { text: LEVEL_MEANING[level] };
  }
  if (/(always ask|locked|why)/i.test(said)) {
    return {
      text: "Spending money, deleting anything, sharing outside and writing to someone you've never emailed always wait for your yes.",
    };
  }
  return {
    text: 'I can change what I do on my own and who I trust. Try "let me email Brévane team without asking", or ask what a step means.',
  };
}

/** The row to light for a change, and the group whose rows to light. */
export function targetOf(change: Change): { row?: string; group?: string } {
  return change.kind === "level" ? { row: change.action } : { group: change.group };
}
