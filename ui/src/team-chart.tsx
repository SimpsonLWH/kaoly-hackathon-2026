import { useEffect, useMemo, useRef, useState } from "react";
import { castFor, mascotUrl } from "./agent-accent";
import { AgentFace } from "./agent-face";
import { type FaceKey, faceKeyOf } from "./agent-mood";
import { api } from "./backend/api";
import { useMutation, useQuery } from "./backend/react";
import { go } from "./router";
import { initialsOf } from "./team-members";
import { Button, Segmented } from "./ui";
import "./team-chart.css";

// The org chart: Marion Kone on top, her four directors as columns (Paris on the left, Lyon on the right), and below each
// director the reporting lines from rh/salaries.csv ("manager"). Large role groups fold into one node that opens on click.
// The AI employees sit beside the people they help, with their live face.

type Person = {
  id: string;
  kind: "ai" | "human";
  name: string;
  role: string;
  status: string;
  source_id?: string;
  manager_id?: string;
  service?: string;
  site?: string;
  origin_story?: string;
};

type FeedEvent = { id: string; ts: string; actor: string; kind: string; label: string };

type Node =
  | { type: "person"; key: string; person: Person; children: Node[] }
  | { type: "group"; key: string; role: string; site: string; people: Person[] };

const PARTS_ID = "emp_parts_01";

/** Where each AI employee works: next to the manager with this role title. */
const AI_SEAT: Record<string, string> = {
  emp_tom_01: "Directrice commerciale",
  emp_billing_01: "Responsable comptable",
  emp_dispatch_01: "Responsable planification",
  emp_parts_01: "Responsable logistique et achats",
};

/** Thread each AI employee works in. Tom takes new requests on Home. */
const THREAD: Record<string, string | null> = {
  emp_tom_01: null,
  emp_billing_01: "thread_billing",
  emp_dispatch_01: "thread_dispatch",
  emp_parts_01: "thread_parts",
};

/** Role groups with this many people or more fold into one node. */
const FOLD_AT = 3;

const branchOf = (p: Person) => (p.site === "Vénissieux" ? "Lyon" : "Paris");

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: "include", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

function buildTree(people: Person[]): { root: Node | null; humans: number; ai: number } {
  const humans = people.filter((p) => p.kind === "human");
  const ai = people.filter((p) => p.kind === "ai");
  const bySource = new Map(humans.map((h) => [h.source_id ?? h.id, h]));
  const reports = new Map<string, Person[]>();
  const ceo = humans.find((h) => !h.manager_id || !bySource.has(h.manager_id));
  for (const h of humans) {
    if (h === ceo) continue;
    const boss = h.manager_id && bySource.has(h.manager_id) ? h.manager_id : (ceo?.source_id ?? "");
    reports.set(boss, [...(reports.get(boss) ?? []), h]);
  }
  const aiUnder = new Map<string, Person[]>();
  for (const a of ai) {
    const seat = humans.find((h) => h.role === AI_SEAT[a.id]) ?? ceo;
    if (seat) aiUnder.set(seat.source_id ?? seat.id, [...(aiUnder.get(seat.source_id ?? seat.id) ?? []), a]);
  }
  const build = (p: Person): Node => {
    const id = p.source_id ?? p.id;
    const kids = reports.get(id) ?? [];
    const managers = kids.filter((k) => reports.has(k.source_id ?? k.id));
    const leaves = kids.filter((k) => !reports.has(k.source_id ?? k.id));
    const byRole = new Map<string, Person[]>();
    for (const l of leaves) byRole.set(l.role, [...(byRole.get(l.role) ?? []), l]);
    const children: Node[] = [
      ...(aiUnder.get(id) ?? []).map((a): Node => ({ type: "person", key: a.id, person: a, children: [] })),
      ...managers.map(build),
      ...[...byRole.entries()].flatMap(([role, list]): Node[] =>
        list.length >= FOLD_AT
          ? [{ type: "group", key: `${id}:${role}`, role, site: branchOf(list[0] as Person), people: list }]
          : list.map((l) => ({ type: "person", key: l.id, person: l, children: [] })),
      ),
    ];
    return { type: "person", key: p.id, person: p, children };
  };
  return { root: ceo ? build(ceo) : null, humans: humans.length, ai: ai.length };
}

const countIn = (n: Node): number =>
  n.type === "group" ? n.people.length : 1 + n.children.reduce((s, c) => s + countIn(c), 0);

/** Switch between the chart and the table of members. */
export function ChartListSwitch(props: { value: "org" | "members" }) {
  return (
    <div className="chart-switch">
      <Segmented
        id="team-view"
        label="Team view"
        value={props.value}
        options={[
          { value: "org", label: "Chart" },
          { value: "members", label: "List" },
        ]}
        onChange={(v) => go({ name: "team", tab: v })}
      />
    </div>
  );
}

export function TeamChart() {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [feed, setFeed] = useState<FeedEvent[]>([]);
  const [picked, setPicked] = useState<Person | null>(null);
  const hire = useQuery(api.kaoly.partsHire, {}) as { hired: boolean } | null | undefined;
  const hireParts = useMutation(api.kaoly.hireParts);
  const [hiring, setHiring] = useState<"idle" | "busy" | string>("idle");
  const [justHired, setJustHired] = useState(false);

  useEffect(() => {
    let live = true;
    getJson<{ employees: Person[] }>("/api/employees")
      .then((r) => live && setPeople(r.employees ?? []))
      .catch((e: unknown) => live && setProblem(e instanceof Error ? e.message : "The team did not load."));
    getJson<{ events: FeedEvent[] }>("/api/feed?limit=200")
      .then((r) => live && setFeed(r.events ?? []))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const hired = (p: Person) => (p.id === PARTS_ID ? (hire?.hired ?? false) : p.status === "active");
  const { root, humans, ai } = useMemo(() => buildTree(people ?? []), [people]);

  const doHire = async () => {
    setHiring("busy");
    try {
      await hireParts({});
      setHiring("idle");
      setJustHired(true);
      getJson<{ events: FeedEvent[] }>("/api/feed?limit=200")
        .then((r) => setFeed(r.events ?? []))
        .catch(() => undefined);
    } catch (err) {
      setHiring(err instanceof Error ? err.message : "The hire did not go through.");
    }
  };

  const ctx: Ctx = { hired, pick: setPicked, picked, doHire, hiring: hiring === "busy", justHired };
  const directors = root?.type === "person" ? root.children : [];
  const columns = directors.filter((d) => d.type === "person" && d.children.length > 0);
  const aside = directors.filter((d) => !columns.includes(d));
  const paris = columns.filter((c) => c.type === "person" && branchOf(c.person) === "Paris");
  const lyon = columns.filter((c) => c.type === "person" && branchOf(c.person) === "Lyon");

  return (
    <div className="chart">
      <div className="chart-head">
        <div>
          <h1 className="team-page-title chart-title">Org chart</h1>
          {people && (
            <p className="chart-counts">
              {humans} people · {ai} AI employees · headcount unchanged
            </p>
          )}
        </div>
        <ChartListSwitch value="org" />
      </div>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {hiring !== "idle" && hiring !== "busy" && (
        <p className="problem" role="alert">
          {hiring}
        </p>
      )}
      {!people && !problem && <p className="team-empty">Loading the org chart…</p>}
      {root?.type === "person" && (
        <div className="chart-scroll">
          <div className="chart-canvas">
            <div className="chart-top">
              <Card node={root} ctx={ctx} />
              {aside.map((a) => (
                <Leaf key={a.key} node={a} ctx={ctx} />
              ))}
            </div>
            <div className="chart-branches">
              {paris.length > 0 && (
                <section className="chart-branch" aria-label="Paris branch, Gennevilliers">
                  <h2 className="chart-branch-name">
                    <span className="chart-tag chart-tag-paris">Paris</span> Gennevilliers
                  </h2>
                  <div className="chart-columns">
                    {paris.map((c) => (
                      <Column key={c.key} node={c} ctx={ctx} />
                    ))}
                  </div>
                </section>
              )}
              {lyon.length > 0 && (
                <section className="chart-branch chart-branch-lyon" aria-label="Lyon branch, Vénissieux">
                  <h2 className="chart-branch-name">
                    <span className="chart-tag chart-tag-lyon">Lyon</span> Vénissieux
                  </h2>
                  <div className="chart-columns">
                    {lyon.map((c) => (
                      <Column key={c.key} node={c} ctx={ctx} />
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      )}
      {picked && <Panel person={picked} people={people ?? []} feed={feed} ctx={ctx} onClose={() => setPicked(null)} />}
    </div>
  );
}

type Ctx = {
  hired: (p: Person) => boolean;
  pick: (p: Person) => void;
  picked: Person | null;
  doHire: () => void;
  hiring: boolean;
  justHired: boolean;
};

function Column(props: { node: Node; ctx: Ctx }) {
  const { node } = props;
  if (node.type !== "person") return null;
  return (
    <div className="chart-column">
      <Card node={node} ctx={props.ctx} />
      <p className="chart-column-count">{countIn(node) - 1} people</p>
      <ul className="chart-list">
        {node.children.map((c) => (
          <Branch key={c.key} node={c} ctx={props.ctx} />
        ))}
      </ul>
    </div>
  );
}

/** One line under a director: a manager with their own reports, a folded role group, or one person. */
function Branch(props: { node: Node; ctx: Ctx }) {
  const { node } = props;
  const [open, setOpen] = useState(false);
  if (node.type === "group") {
    return (
      <li className="chart-item">
        <button type="button" className="chart-group" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="chart-group-mark" aria-hidden="true">
            {node.people.length}
          </span>
          <span className="chart-node-text">
            <span className="chart-node-name" title={node.role}>{node.role}</span>
            <span className="chart-node-role">
              {node.site} · {node.people.length} people
            </span>
          </span>
          <span className="chart-chevron" aria-hidden="true">
            {open ? "−" : "+"}
          </span>
        </button>
        {open && (
          <ul className="chart-list">
            {node.people.map((p) => (
              <li key={p.id} className="chart-item">
                <Card node={{ type: "person", key: p.id, person: p, children: [] }} ctx={props.ctx} small />
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  }
  return (
    <li className="chart-item">
      <Card node={node} ctx={props.ctx} small />
      {node.children.length > 0 && (
        <ul className="chart-list">
          {node.children.map((c) => (
            <Branch key={c.key} node={c} ctx={props.ctx} />
          ))}
        </ul>
      )}
    </li>
  );
}

function Leaf(props: { node: Node; ctx: Ctx }) {
  return props.node.type === "person" ? <Card node={props.node} ctx={props.ctx} small /> : null;
}

/** A person or an AI employee, in the Team overview's teammate card style. */
function Card(props: { node: Node; ctx: Ctx; small?: boolean }) {
  const { node, ctx } = props;
  if (node.type !== "person") return null;
  const p = node.person;
  const face = p.kind === "ai" ? faceKeyOf(p.id) : null;
  const on = p.kind === "ai" && ctx.hired(p);
  const cls = [
    "chart-card",
    props.small ? "chart-card-small" : "",
    p.kind === "ai" ? "chart-card-ai" : "",
    p.kind === "ai" && !on ? "chart-card-off" : "",
    p.id === PARTS_ID && on && ctx.justHired ? "chart-card-lit" : "",
    ctx.picked?.id === p.id ? "chart-card-on" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cls}>
      <button type="button" className="chart-card-hit" onClick={() => ctx.pick(p)} aria-label={`${p.name}, ${p.role}`} />
      <span className="chart-node-text">
        <span className="chart-node-name">{p.name}</span>
        <span className="chart-node-role">{p.kind === "ai" ? `AI · ${p.role}` : p.role}</span>
        {p.kind === "ai" && !on && <span className="chart-node-note">Not hired yet</span>}
      </span>
      {face ? (
        <Face face={face} />
      ) : (
        <span className="team-person-mark chart-mark" aria-hidden="true">
          {initialsOf(p.name)}
        </span>
      )}
      {p.id === PARTS_ID && !on && (
        <Button kind="secondary" className="team-small chart-hire" disabled={ctx.hiring} onClick={ctx.doHire}>
          {ctx.hiring ? "Hiring…" : "Hire"}
        </Button>
      )}
    </div>
  );
}

function Face(props: { face: FaceKey }) {
  const img = <img src={mascotUrl(castFor({ character: "bean" }).slug)} alt="" width={48} height={48} />;
  return (
    <span className="chart-face" aria-hidden="true">
      <AgentFace face={props.face} size={56} fallback={img} />
    </span>
  );
}

function Panel(props: { person: Person; people: Person[]; feed: FeedEvent[]; ctx: Ctx; onClose: () => void }) {
  const { person: p } = props;
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props.onClose]);
  const boss =
    p.kind === "ai"
      ? props.people.find((h) => h.role === AI_SEAT[p.id])
      : props.people.find((h) => h.kind === "human" && h.source_id === p.manager_id);
  const reports = props.people.filter((h) => h.kind === "human" && h.manager_id && h.manager_id === p.source_id).length;
  const mine = props.feed.filter((e) => e.actor === p.id);
  const today = new Date().toDateString();
  const todays = mine.filter((e) => new Date(e.ts).toDateString() === today);
  const shown = (todays.length > 0 ? todays : mine).slice(0, 6);
  const thread = THREAD[p.id];
  const on = p.kind === "ai" && props.ctx.hired(p);
  return (
    <aside className="chart-panel" aria-label={`${p.name} details`}>
      <div className="chart-panel-head">
        <div>
          <h2 className="chart-panel-name">{p.name}</h2>
          <p className="chart-node-role">{p.kind === "ai" ? `AI employee · ${p.role}` : p.role}</p>
        </div>
        <button ref={ref} type="button" className="chart-panel-close" onClick={props.onClose} aria-label="Close">
          ×
        </button>
      </div>
      <dl className="chart-facts">
        <dt>Branch</dt>
        <dd>{p.kind === "ai" ? `${boss ? branchOf(boss) : "Paris"} · works with every branch` : `${branchOf(p)} · ${p.site ?? ""}`}</dd>
        {p.service && (
          <>
            <dt>Department</dt>
            <dd>{p.service}</dd>
          </>
        )}
        {boss && (
          <>
            <dt>{p.kind === "ai" ? "Works next to" : "Reports to"}</dt>
            <dd>
              {boss.name}, {boss.role}
            </dd>
          </>
        )}
        {reports > 0 && (
          <>
            <dt>Team</dt>
            <dd>{reports} direct reports</dd>
          </>
        )}
      </dl>
      {p.kind === "ai" && (
        <>
          {p.origin_story && <p className="chart-panel-story">{p.origin_story}</p>}
          <h3 className="team-section-title chart-panel-h">{todays.length > 0 ? "Today" : "Lately"}</h3>
          {!on && <p className="team-empty">Not hired yet. Hire to start work.</p>}
          {on && shown.length === 0 && <p className="team-empty">Nothing yet today.</p>}
          <ul className="team-lately">
            {shown.map((e) => (
              <li key={e.id}>
                <span className="team-lately-text">{e.label}</span>
                <time className="row-detail" dateTime={e.ts}>
                  {new Date(e.ts).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                </time>
              </li>
            ))}
          </ul>
          {on && (
            <Button
              kind="secondary"
              className="team-small"
              onClick={() => go(thread ? { name: "job", id: thread } : { name: "home" })}
            >
              Open thread
            </Button>
          )}
        </>
      )}
    </aside>
  );
}
