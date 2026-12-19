import { useState } from "react";
import { api } from "./backend/api";
import type { Id } from "./backend/data-model";
import { useMutation, useQuery } from "./backend/react";
import { castFor, mascotUrl } from "./agent-accent";
import { AgentFace } from "./agent-face";
import { type FaceKey, faceKeyOf, useMood } from "./agent-mood";
import { AgentRoleBadge, AgentStatus, JOB, statusOf } from "./agent-status";
import { type MyTeam, type TeamMember, useTeamActivity, useTeamView } from "./data/teams";
import { extrasHidden } from "./features";
import { go } from "./router";
import { TeamAdminPanels } from "./team-admin";
import { activityLine } from "./team-joining";
import { initialsOf } from "./team-members";
import { AGENT_NAME } from "./thread-panel-model";
import { Button } from "./ui";

// Team overview: the team's routines, quick actions, the people on it, and what has happened lately.

export function TeamOverview(props: { team: MyTeam }) {
  const { members } = useTeamView(props.team.teamId);
  const hire = useQuery(api.kaoly.partsHire, {}) as { hired: boolean; at: number | null } | null | undefined;
  const hireParts = useMutation(api.kaoly.hireParts);
  const [hiring, setHiring] = useState<"idle" | "busy" | string>("idle");
  return (
    <>
      <h1 className="team-page-title">Team overview</h1>
      <div className="team-overview">
        <div className="team-overview-main">
          {/* The setup checklist and health panel are ours alone; they stay with the extra screens. */}
          {!extrasHidden() && <TeamAdminPanels team={props.team} />}
          <div className="team-quick" role="group" aria-label="Quick actions">
            <span className="team-quick-label">Quick actions</span>
            <Button kind="secondary" className="team-small" onClick={() => go({ name: "home" })}>
              Open approvals
            </Button>
            <Button kind="secondary" className="team-small" onClick={() => go({ name: "wiki" })}>
              Ask the company
            </Button>
            {/* Hiring is per visitor (POST /api/hire): the hire and its handoff to Dispatch then show in Activities. */}
            {hire && (
              <Button
                kind="secondary"
                className="team-small"
                disabled={hire.hired || hiring === "busy"}
                onClick={async () => {
                  setHiring("busy");
                  try {
                    await hireParts({});
                    setHiring("idle");
                  } catch (err) {
                    setHiring(err instanceof Error ? err.message : "The hire did not go through.");
                  }
                }}
              >
                {hire.hired
                  ? `Parts coordinator hired${hire.at ? ` ${dayOf(hire.at)}` : ""}`
                  : hiring === "busy"
                    ? "Hiring the parts coordinator…"
                    : "Hire Parts coordinator"}
              </Button>
            )}
          </div>
          {hiring !== "idle" && hiring !== "busy" && (
            <p className="problem" role="alert">
              {hiring}
            </p>
          )}
          <section aria-labelledby="team-people-h">
            <div className="team-section-head">
              <h2 id="team-people-h" className="team-section-title">
                Teammates{members ? <span className="team-count"> • {members.length}</span> : null}
              </h2>
              <Button
                kind="text"
                className="team-small team-plain"
                onClick={() => go({ name: "team", tab: "members" })}
              >
                View all
              </Button>
            </div>
            <div className="team-people">
              {members?.slice(0, 6).map((m) => (
                <TeamPerson key={m.userId} member={m} partsHired={hire?.hired} />
              ))}
            </div>
          </section>
        </div>
        <aside className="team-overview-side">
          <Lately teamId={props.team.teamId} />
        </aside>
      </div>
    </>
  );
}

function TeamPerson({ member, partsHired }: { member: TeamMember; partsHired?: boolean }) {
  const face = faceKeyOf(member.userId);
  if (face) return <AITeamPerson member={member} face={face} partsHired={partsHired} />;
  return (
    <div className="team-person">
      <span className="team-person-text">
        <span className="team-person-name">{member.name ?? member.email ?? "Someone"}</span>
        {/* Their AI employee's name, as the chat sidebar's header shows yours. */}
        <span className="team-person-pemble">{member.pemble?.name || AGENT_NAME}</span>
      </span>
      <span className="team-person-mark" aria-hidden="true">
        {initialsOf(member.name ?? member.email)}
      </span>
    </div>
  );
}

function AITeamPerson({
  member,
  face,
  partsHired,
}: {
  member: TeamMember;
  face: FaceKey;
  partsHired?: boolean;
}) {
  const mood = useMood(face);
  const hired = face === "parts" ? partsHired : undefined;
  const state = statusOf(mood, { hired }).state;
  const name = member.name ?? member.email ?? "Someone";
  return (
    <div className="team-person team-person-ai" data-agent-state={state}>
      <span className="team-person-text">
        <span className="team-person-name">{name}</span>
        <span className="team-person-job">{JOB[face]}</span>
        <AgentStatus face={face} hired={hired} variant="bubble" />
      </span>
      <PembleFace character={member.pemble?.character} face={face} className="team-person-face" size={56} mood={mood} />
      <span className="team-person-mark" aria-hidden="true">
        {initialsOf(member.name ?? member.email)}
      </span>
    </div>
  );
}

/** A day the way the reference's Activities show it: "Nov 1", with the year only when it is not this year's. */
export function dayOf(at: number, now: number = Date.now()): string {
  const d = new Date(at);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
}

/** A AI employee's picture: the same mascot the chat sidebar's header shows for yours. */
function PembleFace(props: {
  character: string | null | undefined;
  face?: FaceKey | null;
  className: string;
  size: number;
  mood?: ReturnType<typeof useMood>;
}) {
  const slug = castFor({ character: props.character ?? null }).slug;
  const img = <img src={mascotUrl(slug)} alt="" width={props.size} height={props.size} />;
  return (
    <span className={props.className} aria-hidden="true" data-agent-mood={props.mood}>
      {props.face ? <AgentFace face={props.face} size={props.size} fallback={img} /> : img}
      {props.face && props.mood && <AgentRoleBadge face={props.face} mood={props.mood} />}
    </span>
  );
}

function Lately(props: { teamId: Id<"teams"> }) {
  const items = useTeamActivity(props.teamId);
  return (
    <section aria-labelledby="team-lately-h">
      <h2 id="team-lately-h" className="team-section-title">
        Activities
      </h2>
      {items && items.length === 0 && <p className="team-empty">Nothing yet. Approvals, hires and handoffs show up here.</p>}
      <ul className="team-lately">
        {items?.map((i) => (
          <li key={i.id} className={i.kind === "pemble_updated" ? "team-lately-pemble" : undefined}>
            <span className="team-lately-text">
              {i.kind === "pemble_updated" ? (
                <>
                  <span className="team-lately-who">{i.actorName ?? "Someone"}</span> updated their AI employee:{" "}
                  {i.detail || AGENT_NAME}
                </>
              ) : (
                activityLine(i)
              )}
            </span>
            <time className="row-detail" dateTime={new Date(i.at).toISOString()}>
              {dayOf(i.at)}
            </time>
            {i.kind === "pemble_updated" && (
              <PembleFace character={i.character} className="team-lately-face" size={40} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
