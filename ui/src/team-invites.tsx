import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { MyInvite, ReviewRequest } from "./data/teams";
import { useJoinActions, useTeamActions } from "./data/teams";
import { errorText } from "./settings-parts";
import { Button, SPRING } from "./ui";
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

/** People asking to join a team you can decide for, as cards above the greeting. */
export function JoinRequestCards(props: { requests: ReviewRequest[] }) {
  if (props.requests.length === 0) return null;
  return (
    <section className="team-requests" aria-label="People asking to join">
      <AnimatePresence initial={false}>
        {props.requests.map((r) => (
          <RequestCard key={r.requestId} request={r} />
        ))}
      </AnimatePresence>
    </section>
  );
}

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
