import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import {
  CATEGORY_LABEL,
  type Contact,
  type Handoff,
  type TeamOffer,
  theirPemble,
  useContactActions,
  useOutsideActions,
  type Waiting,
} from "./data/contacts";
import { askConfirm } from "./dialogs";
import { Inert } from "./needs-go";
import { errorText } from "./settings-parts";
import { Button, SPRING } from "./ui";
import "./needs-go.css";
import "./team.css";

// What waits on you from other people's AI employees: a request to connect, and a question to answer. A request is the same card Home
// uses for "Your AI employee is asking"; a question is the same approval card a thread shows, with what the answer will say in it.
// A card leaves by itself once the backend has it settled.

function useAct() {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** `stays`: the card is still there after this works (a saved draft, a rewrite), so the buttons come back. */
  const act = async (what: string, go: () => Promise<unknown>, stays = false): Promise<boolean> => {
    setBusy(what);
    setProblem(null);
    try {
      await go();
      if (stays) setBusy(null);
      return true;
    } catch (err) {
      setProblem(errorText(err));
      setBusy(null);
      return false;
    }
  };
  return { busy, problem, act };
}

export function ContactRequestCards(props: { requests: Contact[] }) {
  if (props.requests.length === 0) return null;
  return (
    <section className="team-requests" aria-label="Requests to connect">
      <AnimatePresence initial={false}>
        {props.requests.map((r) => (
          <RequestCard key={r._id} request={r} />
        ))}
      </AnimatePresence>
    </section>
  );
}

function RequestCard({ request }: { request: Contact }) {
  const actions = useContactActions();
  const { busy, problem, act } = useAct();
  return (
    <motion.div
      className="card needs-you team-card"
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={SPRING}
    >
      <h3>Connect with {request.name}?</h3>
      <p className="card-detail">{request.name} wants to ask your AI employee questions, and have you ask theirs.</p>
      <p className="card-note">
        You choose what they can ask, and every answer comes to you first unless you say otherwise. You can end it any
        time.
      </p>
      <div className="card-actions">
        <Button
          kind="primary"
          disabled={busy !== null}
          onClick={() => void act("accept", () => actions.accept(request._id))}
        >
          Connect
        </Button>
        <Button
          kind="secondary"
          disabled={busy !== null}
          onClick={() => void act("reject", () => actions.reject(request._id))}
        >
          Not now
        </Button>
      </div>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </motion.div>
  );
}

export function TeamOfferCards(props: { offers: TeamOffer[] }) {
  if (props.offers.length === 0) return null;
  return (
    <section className="team-requests" aria-label="Teammates' AI employees">
      <AnimatePresence initial={false}>
        {props.offers.map((o) => (
          <TeamOfferCard key={o._id} offer={o} />
        ))}
      </AnimatePresence>
    </section>
  );
}

/** "You joined a team": one click connects your AI employee to the teammates' AI employees with the ordinary defaults, so each one still asks you. */
function TeamOfferCard({ offer }: { offer: TeamOffer }) {
  const actions = useContactActions();
  const { busy, problem, act } = useAct();
  const who =
    offer.names.length > 3
      ? `${offer.names.slice(0, 3).join(", ")} and ${offer.names.length - 3} more`
      : offer.names.join(", ");
  return (
    <motion.div
      className="card needs-you team-card"
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={SPRING}
    >
      <h3>Connect with your teammates' AI employees?</h3>
      <p className="card-detail">
        You joined {offer.teamName}. {who} {offer.names.length === 1 ? "is" : "are"} there too.
      </p>
      <p className="card-note">
        You can ask each other's AI employees questions. Every answer comes to you first unless you say otherwise, and you
        can end it with any of them at any time.
      </p>
      <div className="card-actions">
        <Button
          kind="primary"
          disabled={busy !== null}
          onClick={() => void act("accept", () => actions.acceptOffer(offer._id))}
        >
          Connect
        </Button>
        <Button
          kind="secondary"
          disabled={busy !== null}
          onClick={() => void act("dismiss", () => actions.dismissOffer(offer._id))}
        >
          Not now
        </Button>
      </div>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </motion.div>
  );
}

export function HandoffCards(props: { handoffs: Handoff[]; onNote: (note: string) => void }) {
  if (props.handoffs.length === 0) return null;
  return (
    <section className="team-requests" aria-label="Requests from other assistants">
      <AnimatePresence initial={false}>
        {props.handoffs.map((h) => (
          <HandoffCard key={h._id} handoff={h} onNote={props.onNote} />
        ))}
      </AnimatePresence>
    </section>
  );
}

/** A request another assistant mailed you, from an address you allowed. It only runs if you take it on, and your AI employee still
 * asks before anything leaves. */
function HandoffCard({ handoff: h, onNote }: { handoff: Handoff; onNote: (note: string) => void }) {
  const actions = useOutsideActions();
  const { busy, problem, act } = useAct();
  const off = busy !== null;
  return (
    <motion.section
      className="needs-go"
      aria-label={`Request from ${h.from}`}
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={SPRING}
    >
      <header className="needs-go-head">
        <span className="needs-go-kicker">{h.from} sent a request</span>
      </header>
      <div className="needs-go-field">
        <span className="needs-go-head-row">
          <span className="needs-go-label">The request</span>
        </span>
        <span className="needs-go-value bare">
          <Inert text={h.text} newlines="plain" />
        </span>
      </div>
      <p className="needs-go-meta">
        If you take it on, your AI employee does it with your own things and asks you before anything leaves. Nothing goes
        back to {h.from} unless you ask.
      </p>
      <div className="needs-go-options decide" role="group" aria-label="Choose one">
        <button
          type="button"
          className="needs-go-option primary"
          disabled={off}
          onClick={() =>
            void act("accept", async () => {
              // The note outlives the card: it is already gone when the answer comes back.
              const result = await actions.acceptHandoff(h._id);
              onNote(
                result === "started"
                  ? "Your AI employee is on it. It's in your chats."
                  : "That request can't be taken on any more.",
              );
            })
          }
        >
          {busy === "accept" ? "…" : "Take it on"}
        </button>
        <button
          type="button"
          className="needs-go-option"
          disabled={off}
          onClick={() => void act("dismiss", () => actions.dismissHandoff(h._id))}
        >
          {busy === "dismiss" ? "…" : "Not now"}
        </button>
      </div>
      {problem && (
        <p className="needs-go-problem" role="alert">
          {problem}
        </p>
      )}
    </motion.section>
  );
}

/** A task another person's AI employee handed yours. Nothing happens until you say so; then your AI employee does it with your own things, and
 * the result only goes back after you've read it and approved it. */
function TaskOfferCard({ task: q }: { task: Waiting }) {
  const actions = useContactActions();
  const { busy, problem, act } = useAct();
  const who = theirPemble(q.from);
  const off = busy !== null;
  return (
    <motion.section
      className="needs-go"
      aria-label={`${who} handed you a task`}
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={SPRING}
    >
      <header className="needs-go-head">
        <span className="needs-go-kicker">{who} handed you a task</span>
      </header>
      <div className="needs-go-field">
        <span className="needs-go-head-row">
          <span className="needs-go-label">The task</span>
        </span>
        <span className="needs-go-value bare">
          <Inert text={q.question} newlines="plain" />
        </span>
      </div>
      <p className="needs-go-meta">
        If you start it, your AI employee does it with your own things and asks you before anything leaves. Nothing goes back
        to {q.from.trim().split(/\s+/)[0] || "them"} until you've read the result and said yes.
      </p>
      <div className="needs-go-options decide" role="group" aria-label="Choose one">
        <button
          type="button"
          className="needs-go-option primary"
          disabled={off}
          onClick={() => void act("accept", () => actions.acceptTask(q._id))}
        >
          {busy === "accept" ? "…" : "Start it"}
        </button>
        <button
          type="button"
          className="needs-go-option"
          disabled={off}
          onClick={() => void act("dismiss", () => actions.dismissTask(q._id))}
        >
          {busy === "dismiss" ? "…" : "Not now"}
        </button>
      </div>
      {problem && (
        <p className="needs-go-problem" role="alert">
          {problem}
        </p>
      )}
    </motion.section>
  );
}

export function AnswerCards(props: { questions: Waiting[]; agent: string }) {
  const actions = useContactActions();
  const { busy, problem, act } = useAct();
  if (props.questions.length === 0) return null;
  return (
    <section className="team-requests" aria-label="Waiting for you">
      <AnimatePresence initial={false}>
        {props.questions.map((q) =>
          q.status === "offered" ? (
            <TaskOfferCard key={q._id} task={q} />
          ) : (
            <AnswerCard key={q._id} question={q} agent={props.agent} />
          ),
        )}
      </AnimatePresence>
      {props.questions.length > 1 && (
        <div className="card-actions">
          <Button
            kind="text"
            disabled={busy !== null}
            onClick={() =>
              void askConfirm({
                title: "Refuse all of them?",
                body: "Each person is told you chose not to answer.",
                confirmLabel: "Refuse all",
                danger: true,
              }).then((ok) => ok && act("all", () => actions.rejectAll()))
            }
          >
            Refuse all
          </Button>
        </div>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}

type Mode = "view" | "edit" | "steer";

/** One question another person's AI employee asked yours. Approve sends the draft as it is; Edit sends your own words; Change it has the
 * draft written again from one instruction; Refuse tells them you chose not to answer. */
function AnswerCard({ question: q, agent }: { question: Waiting; agent: string }) {
  const actions = useContactActions();
  const { busy, problem, act } = useAct();
  const [mode, setMode] = useState<Mode>("view");
  const [text, setText] = useState(q.draft);
  // A rewrite changes the draft behind the card: show the new one, not the old text.
  useEffect(() => setText(q.draft), [q.draft]);
  const [instruction, setInstruction] = useState("");
  const [share, setShare] = useState(false);
  const who = theirPemble(q.from);
  const off = busy !== null;
  const task = q.kind === "task";
  return (
    <motion.section
      className="needs-go"
      aria-label={task ? `${who} handed you a task` : `${who} is asking`}
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={SPRING}
    >
      <header className="needs-go-head">
        <span className="needs-go-kicker">
          {task ? `Result of ${q.from.trim().split(/\s+/)[0] || "their"}'s task` : `${who} is asking`}
        </span>
      </header>
      <div className="needs-go-field">
        <span className="needs-go-head-row">
          <span className="needs-go-label">{task ? "The task" : CATEGORY_LABEL[q.category]}</span>
        </span>
        <span className="needs-go-value bare">
          <Inert text={q.question} newlines="plain" />
        </span>
      </div>
      {q.sharedWithYou?.map((s, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: shares have no id of their own and the list never reorders
        <div className="needs-go-field" key={i}>
          <span className="needs-go-head-row">
            <span className="needs-go-label">{`${s.from.trim().split(/\s+/)[0] || "Someone"} shared`}</span>
          </span>
          <span className="needs-go-value bare">
            <Inert text={s.text} newlines="plain" />
          </span>
        </div>
      ))}
      <div className="needs-go-field">
        <span className="needs-go-head-row">
          <span className="needs-go-label">{task ? "What you'd send back" : `What ${agent} would say`}</span>
        </span>
        {mode === "edit" ? (
          <textarea
            className="team-answer"
            aria-label="Your answer"
            rows={4}
            maxLength={1500}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        ) : (
          <p className="needs-go-preview">{q.draft || "No draft yet."}</p>
        )}
      </div>
      {q.huddleOthers !== undefined && q.huddleOthers > 0 && !task && mode !== "steer" && (
        <div className="needs-go-field">
          <label className="needs-go-label">
            <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Share this answer
            with the others
          </label>
          {q.shareNote && <p className="needs-go-meta">{q.shareNote}</p>}
        </div>
      )}
      {mode === "steer" && (
        <div className="needs-go-answer">
          <input
            aria-label="What to change"
            placeholder="What to change, for example only say Thursday afternoon"
            maxLength={300}
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
          />
        </div>
      )}
      <div className="needs-go-options decide" role="group" aria-label="Choose one">
        {mode === "view" && (
          <>
            <button
              type="button"
              className="needs-go-option primary"
              disabled={off}
              onClick={() => void act("approve", () => actions.approve(q._id, share))}
            >
              {busy === "approve" ? "…" : "Approve"}
            </button>
            <button type="button" className="needs-go-option" disabled={off} onClick={() => setMode("edit")}>
              Edit
            </button>
            {q.steersLeft > 0 && (
              <button type="button" className="needs-go-option" disabled={off} onClick={() => setMode("steer")}>
                Change it
              </button>
            )}
            <button
              type="button"
              className="needs-go-option"
              disabled={off}
              onClick={() => void act("refuse", () => actions.refuse(q._id))}
            >
              {busy === "refuse" ? "…" : "Refuse"}
            </button>
          </>
        )}
        {mode === "edit" && (
          <>
            <button
              type="button"
              className="needs-go-option primary"
              disabled={off || !text.trim()}
              onClick={() => void act("send", () => actions.editAndApprove(q._id, text, share))}
            >
              {busy === "send" ? "…" : "Send this"}
            </button>
            <button
              type="button"
              className="needs-go-option"
              disabled={off}
              onClick={() =>
                void act("save", () => actions.saveDraft(q._id, text), true).then((ok) => ok && setMode("view"))
              }
            >
              {busy === "save" ? "…" : "Save draft"}
            </button>
            <button type="button" className="needs-go-option" disabled={off} onClick={() => setMode("view")}>
              Cancel
            </button>
          </>
        )}
        {mode === "steer" && (
          <>
            <button
              type="button"
              className="needs-go-option primary"
              disabled={off || !instruction.trim()}
              onClick={() =>
                void act("steer", () => actions.steer(q._id, instruction), true).then((ok) => {
                  if (!ok) return;
                  setInstruction("");
                  setMode("view");
                })
              }
            >
              {busy === "steer" ? "…" : "Write it again"}
            </button>
            <button type="button" className="needs-go-option" disabled={off} onClick={() => setMode("view")}>
              Cancel
            </button>
          </>
        )}
      </div>
      {mode === "steer" && (
        <p className="needs-go-meta">
          {q.steersLeft === 1 ? "One change left" : `${q.steersLeft} changes left`} for this answer.
        </p>
      )}
      {problem && (
        <p className="needs-go-problem" role="alert">
          {problem}
        </p>
      )}
    </motion.section>
  );
}
