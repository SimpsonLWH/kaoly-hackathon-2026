import { useRef } from "react";
import { useAgentLook } from "./agent-look";
import { useEmailSettings } from "./data/email-settings";
import { type EmailChange, emailReply, emailSummary, SIGN_PATCH, type SignWhen, signWhen } from "./email-chat-model";
import { type EmailSettings, previewLines } from "./email-settings-model";
import { type ApplyResult, PageSummary, TalkToPage, unchanged, useVisibleChange } from "./page-talk";
import { Group, Row, Switch } from "./settings-parts";
import { useStore } from "./store";
import { AgentLogo, Segmented } from "./ui";
import "./email-page.css";

// Email: a sample of an email your AI employee writes, exactly as it will go out, and two controls. Everything else (the sign-off line,
// plain text or formatting, the picture, who signs when you are copied, which mail app opens) is changed by talking to your AI employee,
// and the sample shows the result.

const SIGN_OPTIONS: { value: SignWhen; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "new", label: "New emails" },
  { value: "both", label: "New emails and replies" },
];

export function EmailPage() {
  const { settings: e, problem, change } = useEmailSettings();
  // The sign-off names you the way you asked to be called (the chat uses it too), else by your first name.
  const call = useStore((s) => s.dashboard?.callName)?.trim();
  const full = useStore((s) => s.dashboard?.myName);
  const me = call || full?.trim().split(/\s+/)[0] || null;
  const look = useAgentLook();
  const visible = useVisibleChange();
  // What the settings are right now, for checking a proposal when you say yes.
  const latest = useRef(e);
  latest.current = e;
  if (!e) return <p className="empty">Loading…</p>;
  const set = (patch: Partial<EmailSettings>) => void change(patch);
  const names = { agent: look.name, owner: me };
  const ctx = { settings: e, names };
  // A change from the chat lands where you can see it: the control scrolls into view, changes and lights, then the sample email.
  const apply = async (changes: EmailChange[]): Promise<ApplyResult> => {
    // Only what the proposal changes, and only if it still holds what you were shown; otherwise it is asked again.
    const now = latest.current;
    if (now && changes.some((c) => c.from && !unchanged(c.from, now))) return "stale";
    let done = 0;
    for (const c of changes) {
      if (!(await visible.change({ row: c.row }, () => change(c.patch)))) return done > 0 ? "partial" : "failed";
      done++;
    }
    // The sample is lit last, so the result is what you are left looking at.
    await visible.change({ row: "email" }, () => undefined);
  };
  const lit = (row: string) => visible.lit.row === row;
  return (
    <div className="email-settings">
      <PageSummary slug={look.slug}>{emailSummary(ctx)}</PageSummary>
      <SampleEmail e={e} agent={look.name} slug={look.slug} owner={me} flash={lit("email")} />
      <TalkToPage<EmailChange> name={look.name} reply={(said) => emailReply(said, ctx)} apply={apply} />
      <Group title="Settings">
        <Row rowId="sign-when" flash={lit("sign-when")} label="Add a sign-off">
          <Segmented
            id="sign-when"
            value={signWhen(e)}
            options={
              signWhen(e) === "replies" ? [...SIGN_OPTIONS, { value: "replies", label: "Replies only" }] : SIGN_OPTIONS
            }
            onChange={(when) => set(SIGN_PATCH[when])}
          />
        </Row>
        <Row
          rowId="show-drafts"
          flash={lit("show-drafts")}
          label="Show drafts in your inbox"
          detail="Drafts appear next to your mail for review."
        >
          <Switch label="Show drafts in your inbox" on={e.showDrafts} onChange={(showDrafts) => set({ showDrafts })} />
        </Row>
      </Group>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

/** A real-looking email from your AI employee on a plain white page, ending in the sign-off exactly as your settings send it. */
function SampleEmail({
  e,
  agent,
  slug,
  owner,
  flash,
}: {
  e: EmailSettings;
  agent: string;
  slug: string;
  owner: string | null;
  flash?: boolean;
}) {
  const lines = previewLines(e, { agent, owner });
  const rich = e.signatureStyle === "rich";
  const repliesNote = e.signReplies ? "Replies are signed the same way." : "Replies aren't signed.";
  return (
    <section className={`email-sample${flash ? " page-flash" : ""}`} data-row="email" aria-label="An example email">
      <p className="email-sample-tag">Example</p>
      <div className="email-sample-card">
        <dl className="email-sample-head">
          <dt>To</dt>
          <dd>Priya Shah</dd>
          <dt>Subject</dt>
          <dd>Thursday's review</dd>
        </dl>
        <div className="email-sample-body">
          <p>Hi Priya,</p>
          <p>Thursday at 2pm works for me. I'll bring the Northwind numbers so we can settle the budget in one go.</p>
          <p>{owner ?? "Your name"}</p>
          {(lines.signOff || lines.ownSignature) && (
            <div className={`email-sample-sign${rich ? " rich" : ""}`}>
              {lines.signOff && (
                <p className="email-sample-off">
                  {lines.picture && <AgentLogo size={28} slug={slug} />}
                  {lines.signOff}
                </p>
              )}
              {lines.ownSignature && <p className="email-sample-own">{owner ?? "Your name"} · your own signature</p>}
            </div>
          )}
        </div>
      </div>
      <p className="email-sample-note">
        {e.signNew || e.signReplies ? repliesNote : "Nothing is added at the bottom."}
      </p>
    </section>
  );
}
