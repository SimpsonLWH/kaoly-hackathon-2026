import { OPEN_APPROVALS } from "./home-briefing";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { type FaceKey, faceKeyOf } from "./agent-mood";
import { TIcon } from "./glyphs";
import type { MyInvite, ReviewRequest } from "./data/teams";
import { useJoinActions, useTeamActions } from "./data/teams";
import { errorText } from "./settings-parts";
import { AgentLogo, Button, SPRING } from "./ui";
import "./team.css";

// Invitations to join a team, as cards: the same cards Home uses for "Your AI employee is asking". Accepting puts you on the team;
// declining tells the team nothing more than that the invitation is closed.

export function TeamInviteCards(props: { invites: MyInvite[] }) {
  if (props.invites.length === 0) return null;
  return (
    <section className="team-requests" aria-label="Invitations to a team">
      <AnimatePresence initial={false}>
        {props.invites.map((i) => (
          <InviteCard key={i.inviteId} invite={i} />
        ))}
      </AnimatePresence>
    </section>
  );
}

function InviteCard({ invite }: { invite: MyInvite }) {
  const actions = useTeamActions();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // The card leaves by itself: the invitation is no longer waiting once the backend has it answered.
  const act = async (go: () => Promise<unknown>) => {
    setBusy(true);
    setProblem(null);
    try {
      await go();
    } catch (err) {
      setProblem(errorText(err));
      setBusy(false);
    }
  };
  return (
    <motion.div
      className="card needs-you team-card"
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={SPRING}
    >
      <h3>Join {invite.teamName}?</h3>
      <p className="card-detail">
        {invite.invitedByName ? `${invite.invitedByName} invited you` : "You're invited"} to the team {invite.teamName}.
      </p>
      <p className="card-note">
        Your AI employee will know what the team knows. Your private things stay private, and you can leave any time.
      </p>
      <div className="card-actions">
        <Button kind="primary" disabled={busy} onClick={() => void act(() => actions.accept(invite.inviteId))}>
          Join
        </Button>
        <Button kind="secondary" disabled={busy} onClick={() => void act(() => actions.decline(invite.inviteId))}>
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

/** What waits on your OK, as one compact row above the greeting: the count and the employees' faces. A click opens the
 * cards, each with Approve and Reject. A new item shows one quiet line that goes away by itself. */
export function JoinRequestCards(props: { requests: ReviewRequest[] }) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_APPROVALS, show);
    return () => window.removeEventListener(OPEN_APPROVALS, show);
  }, []);
  const seen = useRef<Set<string> | null>(null);
  const ids = props.requests.map((r) => r.requestId).join(",");
  useEffect(() => {
    const now = new Set(props.requests.map((r) => r.requestId));
    // The first list is what was already waiting: no notice for it.
    if (seen.current) {
      const fresh = props.requests.find((r) => !seen.current?.has(r.requestId));
      const title = liveOf(fresh ?? ({} as ReviewRequest))?.title ?? "";
      const email = /^Email quote · ([^·]+)/.exec(title)?.[1]?.trim();
      if (fresh) setNotice(email ? `New email for Tom: ${email}` : `New: ${title || "a request needs your OK"}`);
    }
    seen.current = now;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);
  if (props.requests.length === 0) return null;
  const n = props.requests.length;
  const faces = [...new Set(props.requests.map((r) => faceOf(r)).filter((f): f is FaceKey => f !== null))];
  return (
    <section className="team-requests team-ok" aria-label="Waiting on your OK">
      <button type="button" className="team-ok-row" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="team-ok-faces" aria-hidden="true">
          {faces.map((f) => (
            <AgentLogo key={f} size={24} face={f} />
          ))}
        </span>
        <span className="team-ok-text">{n === 1 ? "1 thing needs your OK" : `${n} things need your OK`}</span>
        <TIcon name={open ? "chevronDown" : "chevronRight"} size={16} />
      </button>
      {notice && !open && (
        <p className="team-ok-notice" role="status">
          {notice}
        </p>
      )}
      {open && (
        <AnimatePresence initial={false}>
          {props.requests.map((r) => (
            <RequestCard key={r.requestId} request={r} />
          ))}
        </AnimatePresence>
      )}
    </section>
  );
}

type LiveWords = { title: string; detail: string; note: string };
const liveOf = (r: ReviewRequest) => (r as ReviewRequest & { approval?: LiveWords }).approval;
/** The employee asking, from the card's "<name> needs your OK" line. */
const faceOf = (r: ReviewRequest): FaceKey | null => faceKeyOf(liveOf(r)?.detail.split(" needs ")[0]) ?? (liveOf(r) ? "tom" : null);

function RequestCard({ request }: { request: ReviewRequest }) {
  const actions = useJoinActions();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const who = request.name ?? request.email ?? "Someone";
  // A live approval from the Brévane queue (src/backend/live.ts) carries its own words.
  const live = (request as ReviewRequest & { approval?: { title: string; detail: string; note: string } }).approval;
  const act = async (go: () => Promise<unknown>) => {
    setBusy(true);
    setProblem(null);
    try {
      await go();
    } catch (err) {
      setProblem(errorText(err));
      setBusy(false);
    }
  };
  return (
    <motion.div
      className="card needs-you team-card"
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={SPRING}
    >
      <h3>{live ? live.title : `Let ${who} join ${request.teamName}?`}</h3>
      <p className="card-detail">
        {live ? (
          live.detail
        ) : (
          <>
            {who}
            {request.name && request.email ? ` (${request.email})` : ""} asked to join the team {request.teamName}.
          </>
        )}
      </p>
      <p className="card-note">{live ? live.note : "They'll see what the team knows once you say yes."}</p>
      <div className="card-actions">
        <Button kind="primary" disabled={busy} onClick={() => void act(() => actions.approve(request.requestId))}>
          {live ? "Approve" : "Let them in"}
        </Button>
        <Button kind="secondary" disabled={busy} onClick={() => void act(() => actions.ignore(request.requestId))}>
          {live ? "Reject" : "Not now"}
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
