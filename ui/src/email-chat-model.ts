import {
  type EmailSettings,
  MAIL_CLIENT_LABEL,
  type MailClient,
  signOffLine,
  signOffTemplate,
} from "./email-settings-model";
import { type PageReply, seen } from "./page-talk";

// What your AI employee says about the Email page, and what it answers when you talk to it. A change is a proposal until you say yes; it
// names the row it lands on so the page can scroll to it and light it.

export interface EmailChange {
  /** The row the change lands on (`rowId` on the page). */
  row: string;
  patch: Partial<EmailSettings>;
  /** What the keys in `patch` held when the change was proposed: if they have changed since, it is asked again, not overwritten. */
  from?: Partial<EmailSettings>;
}

export interface EmailChatContext {
  settings: EmailSettings;
  names: { agent: string; owner: string | null };
}

/** What is set right now, in your AI employee's voice. */
export function emailSummary({ settings: e, names }: EmailChatContext): string {
  const line = signOffLine(e.signOff, names);
  const where = e.signNew && e.signReplies ? "new emails and replies" : e.signNew ? "new emails" : "replies";
  const signing = (e.signNew || e.signReplies) && line ? `I sign ${where} with "${line}".` : "I don't add a sign-off.";
  return `${signing} ${e.showDrafts ? "My drafts show in your inbox." : "My drafts stay out of your inbox."}`;
}

const reply = (text: string, changes?: EmailChange[]): PageReply<EmailChange> =>
  changes && changes.length > 0 ? { text, proposal: { changes } } : { text };

/** Which emails get the sign-off, as one choice. */
export type SignWhen = "off" | "new" | "both" | "replies";

export function signWhen(e: Pick<EmailSettings, "signNew" | "signReplies">): SignWhen {
  if (e.signNew) return e.signReplies ? "both" : "new";
  return e.signReplies ? "replies" : "off";
}

export const SIGN_PATCH: Record<SignWhen, Pick<EmailSettings, "signNew" | "signReplies">> = {
  off: { signNew: false, signReplies: false },
  new: { signNew: true, signReplies: false },
  both: { signNew: true, signReplies: true },
  replies: { signNew: false, signReplies: true },
};

/** The reply, with each change remembering the values it was proposed against. */
export function emailReply(said: string, ctx: EmailChatContext): PageReply<EmailChange> {
  const r = emailReplyRaw(said, ctx);
  if (!r.proposal) return r;
  return {
    ...r,
    proposal: { changes: r.proposal.changes.map((c) => ({ ...c, from: seen(c.patch, ctx.settings) })) },
  };
}

function emailReplyRaw(said: string, ctx: EmailChatContext): PageReply<EmailChange> {
  const t = said.trim();
  const e = ctx.settings;
  const quoted = /["“](.+?)["”]/.exec(t)?.[1];

  const signWord = /\bsign(?:s|ed|ing)?\b|\bsign-?off\b/i.test(t);
  const line = /\bsign(?:ing)?[- ]off (?:with|as|to)\s+(.+)$/i
    .exec(t)?.[1]
    ?.replace(/^["“]|["”.]$/g, "")
    .trim();
  const wanted = /\bsign[- ]?off\b/i.test(t) ? (quoted ?? line) : undefined;
  if (wanted) {
    const next = signOffTemplate(wanted, ctx.names);
    if (next === e.signOff) return reply("That's already my sign-off.");
    return reply(`I'd change my sign-off to "${wanted}". You'll see it in the example email.`, [
      { row: "email", patch: { signOff: next } },
    ]);
  }

  const sign = (when: SignWhen, text: string): PageReply<EmailChange> =>
    signWhen(e) === when
      ? reply(when === "off" ? "I'm not adding a sign-off right now." : "That's already how I sign.")
      : reply(text, [{ row: "sign-when", patch: SIGN_PATCH[when] }]);

  const ownSig = /\bown signature\b/i.test(t);
  if (signWord && !ownSig && !/\bdrafts?\b/i.test(t)) {
    const replies = /\brepl(?:y|ies)\b/i.test(t);
    const fresh = /\bnew\b/i.test(t);
    const stop = /\b(?:stop|don't|dont|do not|never|no more|without|turn off|no)\b/i.test(t);
    const only = /\b(?:only|just)\b/i.test(t);
    const now = signWhen(e);
    if (stop) {
      if (replies && !fresh) return sign(now === "both" ? "new" : "off", "I'd stop signing replies.");
      if (fresh && !replies) return sign(now === "both" ? "replies" : "off", "I'd stop signing new emails.");
      return sign("off", "I'd stop adding my sign-off to your emails.");
    }
    if (replies && fresh) return sign("both", "I'd sign new emails and replies.");
    if (replies) {
      if (only || now === "off") return sign("replies", "I'd sign replies only.");
      return sign("both", "I'd sign replies too.");
    }
    if (fresh) {
      if (only || now === "off") return sign("new", "I'd sign new emails only.");
      return sign("both", "I'd sign new emails too.");
    }
    if (/\b(?:everything|all|both)\b/i.test(t)) return sign("both", "I'd sign new emails and replies.");
  }
  if (/\b(?:plain|no formatting|text only)\b/i.test(t)) {
    return e.signatureStyle === "text"
      ? reply("My sign-off is already plain text.")
      : reply("I'd make my sign-off plain text.", [{ row: "email", patch: { signatureStyle: "text" } }]);
  }
  if (/\b(?:with formatting|rich|fancy)\b/i.test(t) && signWord) {
    return e.signatureStyle === "rich"
      ? reply("My sign-off already has formatting.")
      : reply("I'd use formatting in my sign-off.", [{ row: "email", patch: { signatureStyle: "rich" } }]);
  }
  if (/\b(?:hide|remove|no|without|stop)\b.*\b(?:picture|photo|avatar|face)\b/i.test(t)) {
    return e.showAvatar
      ? reply("I'd stop showing my picture in my sign-off.", [{ row: "email", patch: { showAvatar: false } }])
      : reply("My picture isn't in my sign-off already.");
  }
  if (/\b(?:show|add|use)\b.*\b(?:picture|photo|avatar|face)\b/i.test(t)) {
    return e.showAvatar
      ? reply("My picture is already in my sign-off.")
      : reply("I'd show my picture in my sign-off.", [{ row: "email", patch: { showAvatar: true } }]);
  }
  if (ownSig) {
    const off = /\b(?:stop|no|remove|without|don't)\b/i.test(t);
    if (off === !e.ownSignature)
      return reply(off ? "I'm not adding your own signature." : "Your own signature is already added.");
    return reply(off ? "I'd leave your own signature off." : "I'd add your own signature after my sign-off.", [
      { row: "email", patch: { ownSignature: !off } },
    ]);
  }
  if (/(hide|don't show|stop showing).*draft/i.test(t)) {
    return e.showDrafts
      ? reply("I'd keep my drafts out of your inbox.", [{ row: "show-drafts", patch: { showDrafts: false } }])
      : reply("My drafts are already out of your inbox.");
  }
  if (/show.*draft/i.test(t)) {
    return e.showDrafts
      ? reply("My drafts already show in your inbox.")
      : reply("I'd show my drafts in your inbox.", [{ row: "show-drafts", patch: { showDrafts: true } }]);
  }
  if (/\b(?:copied|cc)\b/i.test(t) && /(mean|what|why)/i.test(t)) {
    return reply(
      "When someone copies me on a thread that isn't mine, I sign as myself or as you. Tell me which you'd like.",
    );
  }
  if (/\b(?:copied|cc)\b/i.test(t) && /\b(?:as me|myself|my name)\b/i.test(t)) {
    return e.copiedAs === "owner"
      ? reply("When I'm copied on a thread, I already sign as you.")
      : reply("When I'm copied on a thread, I'd sign as you.", [{ row: "email", patch: { copiedAs: "owner" } }]);
  }
  if (/\b(?:copied|cc)\b/i.test(t) && /\b(?:as you|yourself|as the pemble)\b/i.test(t)) {
    return e.copiedAs === "agent"
      ? reply("When I'm copied on a thread, I already sign as myself.")
      : reply("When I'm copied on a thread, I'd sign as myself.", [{ row: "email", patch: { copiedAs: "agent" } }]);
  }
  const client = /open .*(?:in|with)\s+(gmail|apple mail|outlook|my usual|default)/i.exec(t)?.[1]?.toLowerCase();
  if (client) {
    const value: MailClient =
      client === "gmail"
        ? "gmail"
        : client === "apple mail"
          ? "apple_mail"
          : client === "outlook"
            ? "outlook"
            : "default";
    return e.mailClient === value
      ? reply(`Emails already open in ${MAIL_CLIENT_LABEL[value]}.`)
      : reply(`I'd open your emails in ${MAIL_CLIENT_LABEL[value]}.`, [{ row: "email", patch: { mailClient: value } }]);
  }
  return reply(
    'I can change how I sign my emails and whether my drafts show in your inbox. Try "stop signing my emails" or "make my sign-off plain text".',
  );
}
