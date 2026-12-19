import { useState } from "react";
import { AnswerCards, ContactRequestCards, HandoffCards, TeamOfferCards } from "./contact-cards";
import { useContactsOn } from "./contacts-flag";
import { OutsideAssistants } from "./contacts-outside";
import {
  type Asked,
  CATEGORIES,
  CATEGORY_LABEL,
  type Contact,
  LEVEL_LABEL,
  type Level,
  type Received,
  type TaskLevel,
  theirPemble,
  useAsked,
  useContactActions,
  useContacts,
  useHandoffs,
  usePendingContacts,
  useReceived,
  useTeamOffers,
} from "./data/contacts";
import { askConfirm } from "./dialogs";
import { LoadBoundary } from "./load-boundary";
import { errorText, Group, RemoveButton, Row } from "./settings-parts";
import { Button, Segmented } from "./ui";
import "./team-settings.css";

// Settings → Contacts (convex/a2a.ts): the AI employees you are connected to, what each may ask yours, the requests going each way, and
// the questions asked and answered.

const WHEN = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });

const LEVEL_DETAIL: Record<Level, string> = {
  ask: "Every answer comes to you first.",
  auto: "Your AI employee answers by itself.",
  off: "They can't ask this.",
};
const TASK_DETAIL: Record<TaskLevel, string> = {
  ask: "Each one waits for you to start it.",
  off: "They can't hand you tasks, and any in progress stop.",
};
const CATEGORY_DETAIL: Record<(typeof CATEGORIES)[number], string> = {
  availability: "Free or busy, never what is in the calendar.",
  work: "Your projects at work.",
  general: "Anything else they'd ask.",
};

function Problem(props: { text: string | null }) {
  return props.text ? (
    <p className="problem" role="alert">
      {props.text}
    </p>
  ) : null;
}

export function ContactsSettings() {
  // Nothing is asked of the backend until contacts are on for this person; a flag-off read throws.
  const on = useContactsOn();
  if (!on) return <p className="empty">Contacts aren't switched on for you yet.</p>;
  // A refused read still says so in a line instead of leaving a blank page.
  return (
    <LoadBoundary>
      <ContactsBody />
    </LoadBoundary>
  );
}

function ContactsBody() {
  const contacts = useContacts();
  const pending = usePendingContacts();
  const asked = useAsked();
  const received = useReceived();
  const teamOffers = useTeamOffers();
  const handoffs = useHandoffs();
  const actions = useContactActions();
  const [email, setEmail] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  if (contacts === undefined || pending === undefined) return <p className="empty">Loading…</p>;
  const connected = contacts.filter((c) => c.state === "connected");
  const outgoing = contacts.filter((c) => c.state === "pending_out" || c.state === "declined");

  async function run(go: () => Promise<unknown>) {
    setProblem(null);
    try {
      await go();
    } catch (err) {
      setProblem(errorText(err));
    }
  }

  async function request(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setNote(null);
    await run(async () => {
      setNote((await actions.request(email.trim())).message);
      setEmail("");
    });
  }

  async function remove(c: Contact) {
    const ok = await askConfirm({
      title: `Remove ${c.name}?`,
      body: `You and ${c.name} stop asking each other's AI employees. A question still waiting between you is closed.`,
      confirmLabel: "Remove",
      danger: true,
    });
    if (ok) await run(() => actions.remove(c._id));
  }

  return (
    <>
      <p className="lead settings-lead">
        Connect your AI employee to other people's. Ask someone's AI employee something and it answers from what that person
        knows, after they say yes. Your own things stay yours: they only get what you approve.
      </p>
      <ContactRequestCards requests={pending.requests} />
      <TeamOfferCards offers={teamOffers ?? []} />
      <HandoffCards handoffs={handoffs ?? []} onNote={setNote} />
      <AnswerCards questions={pending.questions} agent="your AI employee" />
      <Group
        title="Connected"
        foot={connected.length === 0 ? undefined : "Choose what each person's AI employee can ask yours."}
      >
        {connected.length === 0 && <p className="empty">No one yet.</p>}
        {connected.map((c) => (
          <div className="team-member" key={c._id}>
            <div className="team-member-head">
              <div className="settings-row-text">
                <span className="settings-label">{c.name}</span>
                <span className="row-detail">{c.email}</span>
              </div>
              <RemoveButton label={`Remove ${c.name}`} onClick={() => void remove(c)} />
            </div>
            <div className="team-member-controls">
              {CATEGORIES.map((cat) => {
                const level = c.permissions?.[cat] ?? "ask";
                return (
                  <Row
                    key={cat}
                    stacked
                    label={CATEGORY_LABEL[cat]}
                    detail={`${CATEGORY_DETAIL[cat]} ${LEVEL_DETAIL[level]}`}
                  >
                    <Segmented
                      id={`perm-${c._id}-${cat}`}
                      label={`${CATEGORY_LABEL[cat]}, for ${c.name}`}
                      value={level}
                      options={(cat === "availability"
                        ? (["ask", "auto", "off"] as Level[])
                        : (["ask", "off"] as Level[])
                      ).map((l) => ({
                        value: l,
                        label: LEVEL_LABEL[l],
                      }))}
                      onChange={(l) => void run(() => actions.setPermission(c._id, cat, l))}
                    />
                  </Row>
                );
              })}
              <Row
                stacked
                label="Tasks"
                detail={`Jobs ${c.name.split(" ")[0]}'s AI employee hands yours. ${TASK_DETAIL[c.permissions?.tasks ?? "ask"]}`}
              >
                <Segmented
                  id={`perm-${c._id}-tasks`}
                  label={`Tasks, for ${c.name}`}
                  value={c.permissions?.tasks ?? "ask"}
                  options={(["ask", "off"] as TaskLevel[]).map((l) => ({ value: l, label: LEVEL_LABEL[l] }))}
                  onChange={async (l) => {
                    if (l === "off") {
                      const first = c.name.split(" ")[0];
                      const ok = await askConfirm({
                        title: `Turn off tasks from ${first}?`,
                        body: "Tasks from them that are waiting or running stop.",
                        confirmLabel: "Turn off",
                        danger: true,
                      });
                      if (!ok) return;
                    }
                    await run(() => actions.setPermission(c._id, "tasks", l));
                  }}
                />
              </Row>
            </div>
          </div>
        ))}
      </Group>
      <Group title="Ask to connect" foot="They see your request in Kaoly and choose. You'll see it here once they do.">
        <form className="email-form team-invite" onSubmit={request} aria-label="Ask to connect">
          <input
            aria-label="Email"
            placeholder="Their email"
            type="email"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button kind="glass" type="submit" disabled={!email.trim()}>
            Ask
          </Button>
        </form>
        {note && (
          <p className="row-detail" role="status">
            {note}
          </p>
        )}
        {outgoing.map((c) => (
          <div className="team-member" key={c._id}>
            <div className="team-member-head">
              <div className="settings-row-text">
                <span className="settings-label">{c.name}</span>
                <span className="row-detail">
                  {c.state === "declined" ? "Not accepted" : `Waiting for them since ${WHEN(c.createdAt)}`}
                </span>
              </div>
              <Button
                kind="text"
                onClick={() =>
                  void askConfirm({
                    title: c.state === "declined" ? "Clear this?" : `Withdraw your request to ${c.name}?`,
                    confirmLabel: c.state === "declined" ? "Clear" : "Withdraw",
                    danger: true,
                  }).then((ok) => (ok ? run(() => actions.withdraw(c._id)) : undefined))
                }
              >
                {c.state === "declined" ? "Clear" : "Withdraw"}
              </Button>
            </div>
          </div>
        ))}
      </Group>
      <OutsideAssistants />
      <Activity asked={asked} received={received} />
      <Problem text={problem} />
    </>
  );
}

const ASKED_OUTCOME: Record<Asked["status"], string> = {
  waiting: "Waiting",
  answered: "Answered",
  refused: "Not answered",
  blocked: "Not sent",
  expired: "No answer",
};
const RECEIVED_OUTCOME: Record<Received["status"], string> = {
  offered: "Waiting for you to start it",
  running: "Your AI employee is on it",
  drafting: "Writing a draft",
  needs_approval: "Waiting for you",
  delivered: "Answered",
  refused: "Refused",
  blocked: "Not sent",
  expired: "Expired",
};

function Activity(props: { asked: Asked[] | undefined; received: Received[] | undefined }) {
  const asked = props.asked ?? [];
  // What is waiting on you is already a card above.
  const received = (props.received ?? []).filter((r) => r.status !== "needs_approval" && r.status !== "offered");
  if (asked.length === 0 && received.length === 0) return null;
  return (
    <>
      {asked.length > 0 && (
        <Group title="Questions you asked">
          {asked.map((a) => (
            <div className="team-member" key={a._id}>
              <div className="settings-row-text">
                <span className="settings-label">{a.question}</span>
                <span className="row-detail">
                  {theirPemble(a.to)} · {a.kind === "task" ? "Task · " : ""}
                  {ASKED_OUTCOME[a.status]} · {WHEN(a.createdAt)}
                </span>
                {a.answer && <span className="share-answer">{a.answer}</span>}
              </div>
            </div>
          ))}
        </Group>
      )}
      {received.length > 0 && (
        <Group title="Questions asked of you">
          {received.map((r) => (
            <div className="team-member" key={r._id}>
              <div className="settings-row-text">
                <span className="settings-label">{r.question}</span>
                <span className="row-detail">
                  {theirPemble(r.from)} · {r.kind === "task" ? "Task · " : ""}
                  {r.auto ? "Answered by itself" : r.notSent ? "Not sent" : RECEIVED_OUTCOME[r.status]} ·{" "}
                  {WHEN(r.createdAt)}
                </span>
                {r.sent && <span className="share-answer">{r.sent}</span>}
              </div>
            </div>
          ))}
        </Group>
      )}
    </>
  );
}
