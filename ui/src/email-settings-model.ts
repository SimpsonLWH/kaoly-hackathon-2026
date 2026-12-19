// Pure helpers for the Email settings page (convex/emailSettings.ts, parity 6.6, 6.7, 6.21).

export type MailClient = "default" | "gmail" | "apple_mail" | "outlook";

export interface EmailSettings {
  showDrafts: boolean;
  signNew: boolean;
  signReplies: boolean;
  signOff: string;
  copiedAs: "agent" | "owner";
  signatureStyle: "rich" | "text";
  ownSignature: boolean;
  showAvatar: boolean;
  mailClient: MailClient;
}

export const MAIL_CLIENT_LABEL: Record<MailClient, string> = {
  default: "Your usual mail app",
  gmail: "Gmail",
  apple_mail: "Apple Mail",
  outlook: "Outlook",
};

/** The sign-off with the names filled in, as the email will read. */
export function signOffLine(template: string, names: { agent: string; owner: string | null }): string {
  const owner = names.owner?.trim();
  // With no name to put in front, "{owner}'s" reads as "your" ("your AI employee") rather than as a stray "'s".
  const line = owner ? template : template.replaceAll("{owner}'s", "your");
  return line
    .replaceAll("{agent}", names.agent)
    .replaceAll("{owner}", owner || "you")
    .trim();
}

/** The line as someone typed it, back to the stored form: the AI employee's name and yours become the tokens again. */
export function signOffTemplate(text: string, names: { agent: string; owner: string | null }): string {
  const owner = names.owner?.trim();
  let out = text;
  if (names.agent) out = out.replaceAll(names.agent, "{agent}");
  if (owner) out = out.replaceAll(owner, "{owner}");
  return out;
}

/** The lines at the bottom of an email as it will go out: the sign-off (when one is added), then your own signature (when it is). */
export function previewLines(
  e: EmailSettings,
  names: { agent: string; owner: string | null },
): { signOff: string | null; picture: boolean; ownSignature: boolean } {
  const line = signOffLine(e.signOff, names);
  const signs = e.signNew || e.signReplies;
  return {
    signOff: signs && line ? line : null,
    picture: signs && e.signatureStyle === "rich" && e.showAvatar,
    ownSignature: e.ownSignature,
  };
}
