import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { AgentFace, faceColor, StillFace } from "./agent-face";
import { type FaceKey, faceKeyOf } from "./agent-mood";
import { api } from "./backend/api";
import { type Chip, feedWords } from "./backend/feed-words";
import { eur } from "./backend/live";
import { useMutation, useQuery } from "./backend/react";
import { useServerDraft } from "./data/server-draft";
import { type ActivityItem, type MyTeam, useMyTeams, useTeamActivity, useTeamView } from "./data/teams";
import { extrasHidden } from "./features";
import { Home, HomeComposer, HomeTeamInvites } from "./pages";
import "./team-page.css";
import { go, parse, takePrefill } from "./router";
import { TeamAdminPanels } from "./team-admin";
import { activityLine } from "./team-joining";
import { initialsOf } from "./team-members";
import { Button } from "./ui";

// Team overview, which is also the app's home (/): the four AI employees, quick actions, what waits for your OK, the
// shared money counter, a box to start new work, and what happened lately. The 150 people are on the org chart.

type Employee = { id: string; face: FaceKey; name: string; role: string; line: string };
const EMPLOYEES: Employee[] = [
  { id: "emp_tom_01", face: "tom", name: "Tom", role: "Repair quotes", line: "Writes repair quotes from the price list" },
  { id: "emp_billing_01", face: "billing", name: "Billing chaser", role: "Billing", line: "Finds finished work nobody invoiced" },
  { id: "emp_dispatch_01", face: "dispatch", name: "Dispatch", role: "Scheduling", line: "Books technicians for accepted jobs" },
  { id: "emp_parts_01", face: "parts", name: "Parts coordinator", role: "Parts", line: "Finds parts for jobs that are stuck" },
];

// Each employee's own thread, for when the employee page is not in this build.
const THREAD: Record<string, string> = {
  emp_billing_01: "thread_billing",
  emp_dispatch_01: "thread_dispatch",
  emp_parts_01: "thread_parts",
};

/** Opens the employee's page (/team/employee/<id>); without that page, their thread (Tom: a new request). */
function openEmployee(id: string) {
  const page = parse(`/team/employee/${id}`);
  if (page.name !== "notfound") return go(page);
  const thread = THREAD[id];
  go(thread ? { name: "job", id: thread } : { name: "new" });
}

export function TeamOverview(props: { team: MyTeam }) {
  const { members } = useTeamView(props.team.teamId);
  const hire = useQuery(api.kaoly.partsHire, {}) as { hired: boolean; at: number | null } | null | undefined;
  const hireParts = useMutation(api.kaoly.hireParts);
  const [hiring, setHiring] = useState<"idle" | "busy" | string>("idle");
  const people = members?.filter((m) => !faceKeyOf(m.userId)).length;
  const serverDraft = useServerDraft();
  const [prefill] = useState(takePrefill);
  return (
    <>
      <h1 className="team-page-title">Team overview</h1>
      <div className="team-overview">
        <div className="team-overview-main">
          {!extrasHidden() && <TeamAdminPanels team={props.team} />}
          <SharedCounter />
          <HomeTeamInvites />
          <div className="team-quick" role="group" aria-label="Quick actions">
            <span className="team-quick-label">Quick actions</span>
            <Button kind="secondary" className="team-small" onClick={() => go({ name: "inbox" })}>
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
                AI employees<span className="team-count"> • {EMPLOYEES.length}</span>
              </h2>
              <Button kind="text" className="team-small team-plain" onClick={() => go({ name: "team", tab: "org" })}>
                {people ? `View org chart · ${people} people` : "View org chart"}
              </Button>
            </div>
            <div className="team-people team-people-ai">
              {EMPLOYEES.map((e) => (
                <button type="button" className="team-person team-person-ai" key={e.id} onClick={() => openEmployee(e.id)}>
                  <span className="team-person-text">
                    <span className="team-person-name">{e.name}</span>
                    <span className="team-person-pemble">
                      {e.face === "parts" && hire && !hire.hired ? "Next hire" : e.role}
                    </span>
                    <span className="team-person-line">{e.line}</span>
                  </span>
                  <span className="team-person-face" aria-hidden="true">
                    <AgentFace
                      face={e.face}
                      size={100}
                      label={e.name}
                      fallback={<StillFace face={e.face} size={96} />}
                    />
                  </span>
                </button>
              ))}
            </div>
          </section>
          <div className="team-home-composer">
            <HomeComposer prefill={prefill} serverDraft={serverDraft} autoFocus={false} />
          </div>
        </div>
        <aside className="team-overview-side">
          <Lately teamId={props.team.teamId} />
        </aside>
      </div>
    </>
  );
}

type Totals = { pipeline: number; billable_candidate: number; overdue_cash: number };

/** Totals across every visitor (/api/counter "all"), read every 5 s so one visitor sees another's approvals land. */
function SharedCounter() {
  const [all, setAll] = useState<Totals | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/counter", { credentials: "include", headers: { accept: "application/json" } })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => live && j?.all && setAll(j.all))
        .catch(() => undefined);
    };
    load();
    const t = window.setInterval(load, 5000);
    return () => {
      live = false;
      window.clearInterval(t);
    };
  }, []);
  if (!all) return null;
  const stats = [
    all.pipeline > 0 ? { label: "Quotes approved", value: eur(all.pipeline) } : null,
    all.billable_candidate > 0 ? { label: "Missed invoices found", value: eur(all.billable_candidate) } : null,
    all.overdue_cash > 0 ? { label: "Overdue invoices chased", value: eur(all.overdue_cash) } : null,
  ].filter((s): s is { label: string; value: string } => s !== null);
  if (stats.length === 0) return null;
  return (
    <section className="team-counter" aria-label="Totals from everyone using Brévane today">
      <span className="team-counter-head">Across all visitors</span>
      {stats.map((s) => (
        <span className="team-counter-stat" key={s.label}>
          <span className="team-counter-label">{s.label}</span>
          <span className="team-counter-value">{s.value}</span>
        </span>
      ))}
    </section>
  );
}

/** A day the way the reference's Activities show it: "Nov 1", with the year only when it is not this year's. */
export function dayOf(at: number, now: number = Date.now()): string {
  const d = new Date(at);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
}

/** "just now", "2 min ago", "3 h ago", then the day. */
export function agoOf(at: number, now: number = Date.now()): string {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 45) return "just now";
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return dayOf(at, now);
}

const CHIP_WORD: Record<Chip, string> = {
  sent: "Sent",
  booked: "Booked",
  approved: "Approved",
  hired: "Hired",
  found: "Found",
  drafted: "Drafted",
  asked: "Asked",
  new: "New",
  note: "Note",
};

type Row = { item: ActivityItem; more: number };

/** Repeated lines for one case by one employee fold into the newest, with a count of the earlier steps. */
export function foldRows(items: ActivityItem[], max = 12): Row[] {
  const rows: Row[] = [];
  for (const item of items) {
    const last = rows[rows.length - 1];
    const sameCase = item.caseId && last?.item.caseId === item.caseId;
    const sameLine = item.kind === "feed" && last?.item.kind === "feed" && feedWords(last.item.detail).line === feedWords(item.detail).line;
    if (last && last.item.actorId === item.actorId && (sameCase || sameLine)) {
      last.more += 1;
      continue;
    }
    rows.push({ item, more: 0 });
    if (rows.length > max) break;
  }
  return rows.slice(0, max);
}

const MAX_ROWS = 12;

function Lately(props: { teamId: Parameters<typeof useTeamActivity>[0] }) {
  const items = useTeamActivity(props.teamId, 60);
  const reduce = useReducedMotion();
  // Ids on screen at first draw are not new; anything after that slides in with a short highlight.
  const [seen] = useState(() => new Set<string>());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!items) return;
    for (const i of items) seen.add(i.id);
    setReady(true);
  }, [items, seen]);
  const rows = items ? foldRows(items, MAX_ROWS) : [];
  return (
    <section aria-labelledby="team-lately-h">
      <div className="team-section-head">
        <h2 id="team-lately-h" className="team-section-title">
          Activities
        </h2>
        {items && items.length > 0 && (
          <Button kind="text" className="team-small team-plain" onClick={() => go({ name: "team", tab: "logs" })}>
            See all
          </Button>
        )}
      </div>
      {items && items.length === 0 && <p className="team-empty">Nothing yet. Approvals, hires and handoffs show up here.</p>}
      <ul className="team-lately team-feed">
        <AnimatePresence initial={false}>
          {rows.map(({ item, more }) => (
            <motion.li
              key={item.id}
              layout={!reduce}
              className={`team-feed-row${ready && !seen.has(item.id) ? " team-feed-fresh" : ""}`}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
            >
              <FeedRow item={item} more={more} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}

function Avatar({ face, size = 28, name = "You" }: { face: FaceKey | null; size?: number; name?: string }) {
  if (face) return <StillFace face={face} size={size} />;
  const you = name === "You";
  return (
    <span className="team-feed-you" data-person={you ? undefined : ""} style={{ width: size, height: size }} aria-hidden="true">
      {you ? "You" : initialsOf(name)}
    </span>
  );
}

function FeedRow({ item, more }: { item: ActivityItem; more: number }) {
  if (item.kind !== "feed") {
    return (
      <span className="team-feed-body">
        <span className="team-feed-line">{activityLine(item)}</span>
        <time className="team-feed-time" dateTime={new Date(item.at).toISOString()}>
          {agoOf(item.at)}
        </time>
      </span>
    );
  }
  const who = item.actorName ?? "Someone";
  const face = faceKeyOf(item.actorId) ?? faceKeyOf(who);
  const words = feedWords(item.detail, who);
  // Only a handoff names who it went to; other lines' "to" is just who was copied.
  const toFace =
    item.feedKind === "handoff"
      ? ((item.toIds ?? []).map((t) => faceKeyOf(t)).find((f): f is FaceKey => f !== null) ?? null)
      : null;
  const toName = toFace ? EMPLOYEES.find((e) => e.face === toFace)?.name : null;
  const isYou = who === "You";
  const hireCard = words.chip === "hired" && face === "parts";
  const nameStyle = face ? { color: faceColor(face) } : undefined;
  const line = isYou ? `You ${words.line.charAt(0).toLowerCase()}${words.line.slice(1)}` : words.line;
  return (
    <span className={`team-feed-item${hireCard ? " team-feed-hire" : ""}`}>
      <span className="team-feed-faces">
        <Avatar face={isYou ? null : face} name={who} />
        {toFace && <Avatar face={toFace} size={22} />}
      </span>
      <span className="team-feed-body">
        {hireCard ? (
          <span className="team-feed-who" style={nameStyle}>
            New hire: Parts coordinator
          </span>
        ) : (
          !isYou && (
            <span className="team-feed-who" style={nameStyle}>
              {who}
              {toName ? ` → ${toName}` : ""}
            </span>
          )
        )}
        <span className="team-feed-line">
          {line}
          {words.amount ? ` · ${words.amount}` : ""}
        </span>
        <span className="team-feed-meta">
          <span className="team-feed-chip" data-chip={words.chip}>
            {CHIP_WORD[words.chip]}
          </span>
          {more > 0 && <span className="team-feed-more">+{more} earlier {more === 1 ? "step" : "steps"}</span>}
          <time className="team-feed-time" dateTime={new Date(item.at).toISOString()}>
            {agoOf(item.at)}
          </time>
        </span>
      </span>
    </span>
  );
}

/** Home (/): the team overview for your first team, in the page beside the threads list. */
export function HomeOverview() {
  const teams = useMyTeams();
  const team = teams?.[0];
  if (teams === undefined) return <p className="empty">Loading…</p>;
  if (!team) return <Home />;
  return (
    <div className="team-home">
      <div className="team-page">
        <TeamOverview team={team} />
      </div>
    </div>
  );
}
