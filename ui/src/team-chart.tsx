import { useEffect, useMemo, useRef, useState } from "react";
import { castFor, mascotUrl } from "./agent-accent";
import { AgentFace } from "./agent-face";
import { type FaceKey, faceKeyOf } from "./agent-mood";
import { openEmployee, pageFace } from "./employee-link";
import { api } from "./backend/api";
import { useMutation, useQuery } from "./backend/react";
import { go } from "./router";
import { initialsOf } from "./team-members";
import { Button, Segmented } from "./ui";
import "./team-chart.css";

// The org chart: Marion Kone on top, one row of five departments under her (from the reporting lines in rh/salaries.csv),
// and one department open at a time below as an even grid of teams. AI employees sit in the department they work for.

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
  /** Hired by the vote: role title of the manager this employee sits next to. */
  seat?: string;
};

type FeedEvent = { id: string; ts: string; actor: string; kind: string; label: string };

/** One card in an open department: an AI employee, a team under its lead, a role group, or one person. */
type Tile =
  | { type: "ai"; key: string; person: Person }
  | { type: "team"; key: string; lead: Person; people: Person[] }
  | { type: "group"; key: string; role: string; people: Person[] }
  | { type: "person"; key: string; person: Person };

type Dept = { key: string; title: string; head: Person; people: Person[]; ai: Person[]; tiles: Tile[] };

type Picked = { type: "person"; person: Person } | { type: "list"; title: string; lead?: Person; people: Person[] };

const PARTS_ID = "emp_parts_01";

/** The department head's role title, and the department's short English name. */
const DEPTS: [string, string][] = [
  ["Directeur administratif et financier", "Finance"],
  ["Responsable RH", "HR"],
  ["Directeur des opérations", "Operations"],
  ["Directrice commerciale", "Commercial"],
  ["Directeur d'agence Lyon", "Lyon branch"],
];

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

/** Short English titles for display. The side panel keeps the French title from the HR file. */
const EN: Record<string, string> = {
  "Présidente-directrice générale": "CEO",
  "Directeur administratif et financier": "Finance director",
  "Directeur des opérations": "Operations director",
  "Directrice commerciale": "Sales director",
  "Directeur d'agence Lyon": "Lyon branch director",
  "Responsable RH": "HR manager",
  "Chargée RH et paie": "HR & payroll officer",
  "Assistante RH (alternance)": "HR apprentice",
  "Responsable comptable": "Head of accounts",
  Comptable: "Accountant",
  "Comptable (agence Lyon)": "Accountant",
  "Chargée de recouvrement": "Collections officer",
  "Assistante facturation": "Billing assistant",
  "Contrôleur de gestion": "Financial controller",
  "Responsable informatique": "IT manager",
  "Alternant informatique": "IT apprentice",
  "Office manager et accueil": "Office manager",
  "Responsable service client": "Service desk manager",
  "Chargé(e) de clientèle SAV": "Service desk agent",
  "Chargée de clientèle SAV": "Service desk agent",
  "Chargé de clientèle SAV (intérim)": "Service desk agent",
  "Responsable planification": "Planning manager",
  "Planificateur / dispatch": "Planner",
  "Planificatrice / dispatch": "Planner",
  "Chef d'équipe technique": "Technical team lead",
  "Technicien frigoriste": "Refrigeration technician",
  "Technicien cuisine professionnelle": "Kitchen technician",
  "Responsable atelier et installations": "Installations manager",
  "Monteur frigoriste installation": "Installation fitter",
  "Responsable logistique et achats": "Stores & purchasing manager",
  "Acheteur pièces détachées": "Parts buyer",
  "Acheteuse pièces et garanties": "Parts & warranty buyer",
  Magasinier: "Storekeeper",
  "Gestionnaire de flotte et outillage": "Fleet & tools manager",
  "Responsable bureau d'études": "Engineering manager",
  "Dessinateur-projeteur": "Draughtsman",
  "Chargé d'affaires installation": "Installation project manager",
  "Responsable QHSE et fluides frigorigènes": "QHSE manager",
  "Commercial terrain": "Field sales rep",
  "Responsable grands comptes": "Key account manager",
  "Assistante administration des ventes (devis)": "Quotes assistant",
  "Chargée marketing": "Marketing officer",
  "Gestionnaire contrats de maintenance": "Contracts manager",
  "Assistante de direction": "Executive assistant",
  "Assistante d'exploitation (saisie des rapports)": "Operations assistant",
};

/** What a team is called, by its lead's role. */
const TEAM_NAME: Record<string, string> = {
  "Responsable RH": "HR",
  "Responsable comptable": "Accounts",
  "Responsable service client": "Service desk",
  "Responsable planification": "Planning",
  "Chef d'équipe technique": "Technical team",
  "Responsable atelier et installations": "Installations",
  "Responsable logistique et achats": "Stores & purchasing",
};

const en = (p: Person) => (p.kind === "ai" ? p.role : (EN[p.role] ?? p.role));
const enRole = (role: string) => EN[role] ?? role;
const plural = (title: string) => (title.endsWith("s") ? title : `${title}s`);
const branchOf = (p: Person) => (p.site === "Vénissieux" ? "Lyon" : "Paris");
const idOf = (p: Person) => p.source_id ?? p.id;

/** Role groups with this many people or more show as one card. */
const GROUP_AT = 3;

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: "include", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

function buildChart(all: Person[]) {
  const humans = all.filter((p) => p.kind === "human");
  const ai = all.filter((p) => p.kind === "ai");
  const known = new Set(humans.map(idOf));
  const ceo = humans.find((h) => !h.manager_id || !known.has(h.manager_id));
  const reports = new Map<string, Person[]>();
  for (const h of humans) {
    if (h === ceo) continue;
    const boss = h.manager_id && known.has(h.manager_id) ? h.manager_id : ceo ? idOf(ceo) : "";
    reports.set(boss, [...(reports.get(boss) ?? []), h]);
  }
  const heads = new Set(DEPTS.map(([role]) => role));
  const under = (p: Person): Person[] =>
    (reports.get(idOf(p)) ?? []).filter((k) => !heads.has(k.role)).flatMap((k) => [k, ...under(k)]);
  const aiAt = (p: Person) => ai.filter((a) => (AI_SEAT[a.id] ?? a.seat) === p.role);

  const depts: Dept[] = [];
  for (const [role, title] of DEPTS) {
    const head = humans.find((h) => h.role === role);
    if (!head) continue;
    const people = [head, ...under(head)];
    const kids = (reports.get(idOf(head)) ?? []).filter((k) => !heads.has(k.role));
    const deptAi = people.flatMap(aiAt);
    const tiles: Tile[] = [
      ...deptAi.map((a): Tile => ({ type: "ai", key: a.id, person: a })),
      ...kids
        .filter((k) => reports.has(idOf(k)))
        .map((lead): Tile => ({ type: "team", key: lead.id, lead, people: under(lead) })),
    ];
    const leaves = kids.filter((k) => !reports.has(idOf(k)));
    const byRole = new Map<string, Person[]>();
    for (const l of leaves) {
      const r = enRole(l.role);
      byRole.set(r, [...(byRole.get(r) ?? []), l]);
    }
    for (const [r, list] of byRole) {
      if (list.length >= GROUP_AT) tiles.push({ type: "group", key: `${head.id}:${r}`, role: r, people: list });
      else for (const l of list) tiles.push({ type: "person", key: l.id, person: l });
    }
    depts.push({ key: head.id, title, head, people, ai: deptAi, tiles });
  }
  const aside = ceo ? (reports.get(idOf(ceo)) ?? []).filter((k) => !heads.has(k.role) && !reports.has(idOf(k))) : [];
  return { ceo, aside, depts, humans: humans.length, ai: ai.length };
}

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

type Ctx = {
  hired: (p: Person) => boolean;
  pick: (p: Picked) => void;
  doHire: () => void;
  hiring: boolean;
  justHired: boolean;
};

export function TeamChart() {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [feed, setFeed] = useState<FeedEvent[]>([]);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const hire = useQuery(api.kaoly.partsHire, {}) as { hired: boolean } | null | undefined;
  const hireParts = useMutation(api.kaoly.hireParts);
  const [hiring, setHiring] = useState<"idle" | "busy" | string>("idle");
  const [justHired, setJustHired] = useState(false);

  const loadFeed = () =>
    getJson<{ events: FeedEvent[] }>("/api/feed?limit=200")
      .then((r) => setFeed(r.events ?? []))
      .catch(() => undefined);

  useEffect(() => {
    let live = true;
    getJson<{ employees: Person[] }>("/api/employees")
      .then((r) => live && setPeople(r.employees ?? []))
      .catch((e: unknown) => live && setProblem(e instanceof Error ? e.message : "The team did not load."));
    loadFeed();
    return () => {
      live = false;
    };
  }, []);

  const chart = useMemo(() => buildChart(people ?? []), [people]);
  const hired = (p: Person) => (p.id === PARTS_ID ? (hire?.hired ?? false) : p.status === "active");

  const doHire = async () => {
    setHiring("busy");
    try {
      await hireParts({});
      setHiring("idle");
      setJustHired(true);
      loadFeed();
    } catch (err) {
      setHiring(err instanceof Error ? err.message : "The hire did not go through.");
    }
  };

  const ctx: Ctx = { hired, pick: setPicked, doHire, hiring: hiring === "busy", justHired };
  const openIndex = chart.depts.findIndex((d) => d.key === open);
  const openDept = chart.depts[openIndex];

  return (
    <div className="chart">
      <div className="chart-head">
        <div>
          <h1 className="team-page-title chart-title">Org chart</h1>
          {people && (
            <p className="chart-counts">
              {chart.humans} people · {chart.ai} AI employees · headcount unchanged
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
      {chart.ceo && (
        <div className="chart-tree">
          <div className="chart-root">
            <PersonCard person={chart.ceo} ctx={ctx} wide>
              {chart.aside.length > 0 && (
                <span className="chart-note">
                  With {chart.aside.map((a) => `${a.name}, ${en(a).toLowerCase()}`).join("; ")}
                </span>
              )}
            </PersonCard>
          </div>
          <div className="chart-depts" style={{ "--open": openIndex < 0 ? 99 : openIndex * 2 + 1 } as React.CSSProperties}>
            {chart.depts.map((d, i) => (
              <DeptCard
                key={d.key}
                dept={d}
                order={i * 2}
                open={open === d.key}
                toggle={() => setOpen(open === d.key ? null : d.key)}
                ctx={ctx}
              />
            ))}
            {openDept && <DeptGrid key={openDept.key} dept={openDept} ctx={ctx} />}
          </div>
        </div>
      )}
      {picked && (
        <Panel picked={picked} people={people ?? []} feed={feed} ctx={ctx} onClose={() => setPicked(null)} />
      )}
    </div>
  );
}

function Tag(props: { person: Person }) {
  const b = branchOf(props.person);
  return <span className={`chart-tag chart-tag-${b.toLowerCase()}`}>{b}</span>;
}

function DeptCard(props: { dept: Dept; order: number; open: boolean; toggle: () => void; ctx: Ctx }) {
  const { dept, ctx } = props;
  const count = dept.people.length;
  return (
    <div className={`chart-dept${props.open ? " chart-dept-open" : ""}`} style={{ order: props.order }}>
      <button type="button" className="chart-dept-hit" aria-expanded={props.open} onClick={props.toggle}>
        <span className="chart-dept-top">
          <span className="chart-dept-title">{dept.title}</span>
          <Tag person={dept.head} />
        </span>
        <span className="chart-dept-head">
          <span className="team-person-mark" aria-hidden="true">
            {initialsOf(dept.head.name)}
          </span>
          <span className="chart-node-text">
            <span className="chart-node-name">{dept.head.name}</span>
            <span className="chart-node-role">{en(dept.head)}</span>
          </span>
        </span>
        <span className="chart-dept-count">
          {count} {count === 1 ? "person" : "people"}
          <span className="chart-chevron" aria-hidden="true">
            {props.open ? "Hide teams" : "Show teams"}
          </span>
        </span>
      </button>
      {dept.ai.length > 0 && (
        <span className="chart-chips">
          {dept.ai.map((a) => {
            const on = ctx.hired(a);
            return (
              <button
                type="button"
                key={a.id}
                className={`chart-chip${on ? "" : " chart-chip-off"}${a.id === PARTS_ID && on && ctx.justHired ? " chart-lit" : ""}`}
                onClick={() => (pageFace(a.id) ? openEmployee(pageFace(a.id)!) : ctx.pick({ type: "person", person: a }))}
              >
                <Face id={a.id} size={24} />+ {a.name}
                {!on && <span className="sr-only"> (not hired yet)</span>}
              </button>
            );
          })}
        </span>
      )}
    </div>
  );
}

function DeptGrid(props: { dept: Dept; ctx: Ctx }) {
  const { dept, ctx } = props;
  return (
    <section className="chart-grid-wrap" aria-label={`${dept.title} teams`}>
      <ul className="chart-grid">
        {dept.tiles.map((t) => (
          <li key={t.key}>
            {t.type === "ai" || t.type === "person" ? (
              <PersonCard person={t.person} ctx={ctx} />
            ) : t.type === "team" ? (
              <button
                type="button"
                className="chart-card chart-card-click"
                onClick={() =>
                  ctx.pick({ type: "list", title: `${TEAM_NAME[t.lead.role] ?? en(t.lead)}`, lead: t.lead, people: t.people })
                }
              >
                <span className="chart-card-top">
                  <span className="chart-node-name">{TEAM_NAME[t.lead.role] ?? en(t.lead)}</span>
                  <Tag person={t.lead} />
                </span>
                <span className="chart-node-role">
                  {t.lead.name} · {t.people.length + 1} people
                </span>
                <span className="chart-mix">{mix(t.people)}</span>
              </button>
            ) : (
              <button
                type="button"
                className="chart-card chart-card-click"
                onClick={() => ctx.pick({ type: "list", title: plural(t.role), people: t.people })}
              >
                <span className="chart-card-top">
                  <span className="chart-node-name">{plural(t.role)}</span>
                  <Tag person={t.people[0] as Person} />
                </span>
                <span className="chart-node-role">{t.people.length} people</span>
                <span className="chart-stack" aria-hidden="true">
                  {t.people.slice(0, 5).map((p) => (
                    <span key={p.id} className="team-person-mark">
                      {initialsOf(p.name)}
                    </span>
                  ))}
                </span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "7 Refrigeration technicians · 4 Kitchen technicians" */
function mix(people: Person[]): string {
  const n = new Map<string, number>();
  for (const p of people) n.set(en(p), (n.get(en(p)) ?? 0) + 1);
  return [...n.entries()].map(([r, c]) => `${c} ${c > 1 ? plural(r) : r}`).join(" · ");
}

function PersonCard(props: { person: Person; ctx: Ctx; wide?: boolean; children?: React.ReactNode }) {
  const { person: p, ctx } = props;
  const isAi = p.kind === "ai";
  const on = isAi && ctx.hired(p);
  const cls = [
    "chart-card",
    props.wide ? "chart-card-wide" : "",
    isAi ? "chart-card-ai" : "",
    isAi && !on ? "chart-card-off" : "",
    p.id === PARTS_ID && on && ctx.justHired ? "chart-lit" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cls}>
      <button
        type="button"
        className="chart-card-hit"
        onClick={() => (isAi && pageFace(p.id) ? openEmployee(pageFace(p.id)!) : ctx.pick({ type: "person", person: p }))}
        aria-label={`${p.name}, ${en(p)}`}
      />
      <span className="chart-card-top">
        <span className="chart-node-name">{p.name}</span>
        {isAi ? <Face id={p.id} size={40} /> : <Tag person={p} />}
      </span>
      <span className="chart-node-role">{isAi ? `AI employee · ${p.role}` : en(p)}</span>
      {props.children}
      {isAi && !on && p.id === PARTS_ID && (
        <span className="chart-hire-row">
          <span className="chart-chip-note">Not hired yet</span>
          <Button kind="secondary" className="team-small chart-hire" disabled={ctx.hiring} onClick={ctx.doHire}>
            {ctx.hiring ? "Hiring…" : "Hire"}
          </Button>
        </span>
      )}
    </div>
  );
}

function Face(props: { id: string; size: number }) {
  const face: FaceKey | null = faceKeyOf(props.id);
  const img = <img src={face ? `/faces/${face}.png` : mascotUrl(castFor({ character: "bean" }).slug)} alt="" width={props.size} height={props.size} />;
  return (
    <span className="chart-face" style={{ width: props.size, height: props.size }} aria-hidden="true">
      {face ? <AgentFace face={face} size={props.size} fallback={img} /> : img}
    </span>
  );
}

function Panel(props: { picked: Picked; people: Person[]; feed: FeedEvent[]; ctx: Ctx; onClose: () => void }) {
  const { picked, onClose } = props;
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <aside className="chart-panel" aria-label="Details">
      <button ref={ref} type="button" className="chart-panel-close" onClick={onClose} aria-label="Close">
        ×
      </button>
      {picked.type === "person" ? (
        <PersonFacts person={picked.person} {...props} />
      ) : (
        <>
          <h2 className="chart-panel-name">{picked.title}</h2>
          <p className="chart-node-role">
            {picked.people.length + (picked.lead ? 1 : 0)} people
            {picked.lead ? ` · led by ${picked.lead.name}` : ""}
          </p>
          <ul className="chart-roster">
            {[...(picked.lead ? [picked.lead] : []), ...picked.people].map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => props.ctx.pick({ type: "person", person: p })}>
                  <span className="team-person-mark" aria-hidden="true">
                    {initialsOf(p.name)}
                  </span>
                  <span className="chart-node-text">
                    <span className="chart-node-name">{p.name}</span>
                    <span className="chart-node-role">
                      {en(p)} · {branchOf(p)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </aside>
  );
}

function PersonFacts(props: { person: Person; people: Person[]; feed: FeedEvent[]; ctx: Ctx }) {
  const { person: p } = props;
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
    <>
      <h2 className="chart-panel-name">{p.name}</h2>
      <p className="chart-node-role">{p.kind === "ai" ? `AI employee · ${p.role}` : en(p)}</p>
      <dl className="chart-facts">
        {p.kind === "human" && (
          <>
            <dt>Title</dt>
            <dd lang="fr">{p.role}</dd>
          </>
        )}
        <dt>Branch</dt>
        <dd>{p.kind === "ai" ? "Paris · works with both branches" : `${branchOf(p)} · ${p.site ?? ""}`}</dd>
        {p.service && (
          <>
            <dt>Department</dt>
            <dd lang="fr">{p.service}</dd>
          </>
        )}
        {boss && (
          <>
            <dt>{p.kind === "ai" ? "Works next to" : "Reports to"}</dt>
            <dd>
              {boss.name}, {en(boss)}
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
          {on ? (
            <Button
              kind="secondary"
              className="team-small"
              onClick={() => go(thread ? { name: "job", id: thread } : { name: "home" })}
            >
              Open thread
            </Button>
          ) : null}
          {on && p.id === "emp_tom_01" && (
            <Button kind="secondary" className="team-small" onClick={() => go({ name: "quotes-waiting" })}>
              Quotes never sent
            </Button>
          )}
          {on ? null : (
            p.id === PARTS_ID && (
              <Button kind="primary" className="team-small" disabled={props.ctx.hiring} onClick={props.ctx.doHire}>
                {props.ctx.hiring ? "Hiring…" : "Hire Parts coordinator"}
              </Button>
            )
          )}
        </>
      )}
    </>
  );
}
