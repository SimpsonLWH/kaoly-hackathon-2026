import type { PageReply } from "./page-talk";
import { type ProfileField, type ProfileSection, sectionConfirmable, waiting } from "./profile-model";
import { findFact, GROUPS, isPayment } from "./you-groups";

// What your AI employee says about the You page and what it answers when you talk to it. A change (confirming a fact, correcting it, or
// forgetting it) waits for your yes. A value is never read out in a reply: only which facts there are.

export interface YouChange {
  kind: "confirm" | "correct" | "remove";
  /** The fact's row on the page: `section/key`. */
  row: string;
  section: string;
  field: ProfileField;
  text?: string;
}

const rowOf = (section: string, field: ProfileField) => `${section}/${field.key}`;

/** What I know and what I am unsure of, in your AI employee's voice. */
export function youSummary(sections: readonly ProfileSection[], first: string | null): string {
  const total = sections.reduce((n, s) => n + s.fields.length, 0);
  if (total === 0) return "I don't know much about you yet. I learn it from your email, and you can tell me too.";
  const open = waiting(sections);
  const who = first ? `I know you as ${first}.` : "I know a few things about you.";
  return open === 0
    ? `${who} Tell me anything I have wrong.`
    : `${who} I'm not sure about ${open} ${open === 1 ? "thing" : "things"}, so please check ${open === 1 ? "it" : "them"}.`;
}

/** What a sentence says about yourself, and the profile keys it is stored under. */
const SAYINGS: { re: RegExp; keys: string[]; words: string }[] = [
  {
    re: /^call me\s+(?!(?:later|back|tomorrow|when|soon|if)\b)(.+)$/i,
    keys: ["preferred name"],
    words: "what to call you",
  },
  { re: /\bmy name is\s+(.+)$/i, keys: ["name"], words: "your name" },
  {
    re: /\b(?:i work (?:at|for)|my (?:company|employer) is)\s+(.+)$/i,
    keys: ["organisation", "company", "employer"],
    words: "your company",
  },
  { re: /\b(?:my (?:role|job title) is|i work as)\s+(.+)$/i, keys: ["role", "job title"], words: "your role" },
  { re: /\bmy pronouns are\s+(.+)$/i, keys: ["pronouns"], words: "your pronouns" },
  {
    re: /\b(?:i study at|my university is)\s+(.+)$/i,
    keys: ["school or university", "university"],
    words: "your university",
  },
  {
    re: /\b(?:i(?:'m| am) studying|my (?:course|degree) is)\s+(.+)$/i,
    keys: ["course", "degree", "subject"],
    words: "your course",
  },
];

// Said the other way round ("doesn't look right", "don't forget"): that is not a request to confirm or remove anything.
const NEGATED = /\b(?:not|never|wrong|no)\b|n['’]t\b/i;

const clean = (text: string) => text.replace(/^["“]|["”.]+$/g, "").trim();

export function youReply(said: string, sections: readonly ProfileSection[]): PageReply<YouChange> {
  const t = said.trim();

  if (
    /\b(?:looks? right|that['’]?s right|all correct|all good|confirm)\b/i.test(t) &&
    !NEGATED.test(t) &&
    !/forget|remove/i.test(t)
  ) {
    const changes = sections.flatMap((s) =>
      sectionConfirmable(s.fields)
        .filter((c) => !isPayment(c.key))
        .map((c) => {
          const field = s.fields.find((f) => f.key === c.key) as ProfileField;
          return { kind: "confirm" as const, row: rowOf(s.section, field), section: s.section, field };
        }),
    );
    if (changes.length === 0) return { text: "There's nothing left for me to check with you." };
    return {
      text: `I'd mark ${changes.length === 1 ? "the one thing" : `all ${changes.length} things`} I wasn't sure about as right.`,
      proposal: { changes },
    };
  }

  const forget = NEGATED.test(t)
    ? undefined
    : /^(?:please\s+|can you\s+|could you\s+)?(?:forget|remove|delete)\s+(?:my\s+)?(.+)$/i.exec(t)?.[1];
  if (forget) {
    const wanted = clean(forget).toLowerCase();
    const spec = GROUPS.flatMap((g) => g.facts).find(
      (f) => f.label.toLowerCase() === wanted || f.keys.includes(wanted),
    );
    const hit = spec ? findFact(sections, spec.keys) : findFact(sections, [wanted]);
    if (!hit || isPayment(hit.field.key)) return { text: `I don't have "${wanted}" to forget.` };
    return {
      text: `I'd forget your ${spec?.label.toLowerCase() ?? wanted}.`,
      proposal: {
        changes: [{ kind: "remove", row: rowOf(hit.section, hit.field), section: hit.section, field: hit.field }],
      },
    };
  }

  for (const s of SAYINGS) {
    const value = s.re.exec(t)?.[1];
    if (!value) continue;
    const text = clean(value);
    if (!text) continue;
    const hit = findFact(sections, s.keys);
    if (!hit)
      return {
        text: `I don't have ${s.words} yet, and I can't add it from here. Tell me in a chat and I'll remember it.`,
      };
    return {
      text: `I'd change ${s.words} to "${text}".`,
      proposal: {
        changes: [
          { kind: "correct", row: rowOf(hit.section, hit.field), section: hit.section, field: hit.field, text },
        ],
      },
    };
  }

  if (/(what do you know|what have you|about me)/i.test(t)) {
    const labels = GROUPS.flatMap((g) => g.facts)
      .filter((f) => findFact(sections, f.keys))
      .map((f) => f.label.toLowerCase());
    return {
      text: labels.length
        ? `I know your ${labels.slice(0, 6).join(", ")}${labels.length > 6 ? " and more" : ""}.`
        : "I don't know much yet.",
    };
  }
  return {
    text: 'I can fix or forget things I know about you. Try "I work at Northwind", "call me Ada" or "everything looks right".',
  };
}
