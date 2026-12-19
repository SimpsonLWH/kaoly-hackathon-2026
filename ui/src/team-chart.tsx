import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AgentFace, faceColor, StillFace } from "./agent-face";
import { type FaceKey, faceKeyOf, useMood } from "./agent-mood";
import { api } from "./backend/api";
import { useMutation, useQuery } from "./backend/react";
import { openEmployee, pageFace } from "./employee-link";
import { go } from "./router";
import { initialsOf } from "./team-members";
import { Button, Segmented } from "./ui";
import "./team-chart.css";

// The org chart: people and AI employees in one tree. People come from /api/employees with their real reporting lines;
// each AI employee sits under the person who owns it. A team opens on click. An AI employee with a pending approval is
// "waiting", and its request travels up the line in amber to its owner, who can Approve or Reply.
// Layout: a tidy top-down tree with 230px cards; a team's people stack in one column with a rail on its left.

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
  hired_at?: string;
};

type Bottleneck = { key: GapKey; role: string; employee_id: string; number: string; line: string; hired: boolean };
type GapKey = "parts" | "warranty" | "renewals";

/** A gap the hiring engine found (/api/askhire), and the hire it proposes. */
const GAPS: Record<GapKey, { id: string; seat: string; title: string; dept: string; does: string }> = {
  parts: {
    id: "emp_parts_01",
    seat: "Responsable logistique et achats",
    title: "Gap found: parts",
    dept: "Operations",
    does: "checks stock for every planned job and tells Dispatch where the part is.",
  },
  warranty: {
    id: "emp_warranty_01",
    seat: "Acheteuse pièces et garanties",
    title: "Gap found: warranty claims",
    dept: "Operations",
    does: "finds parts fitted under warranty with no claim and drafts the claims for your approval.",
  },
  renewals: {
    id: "emp_renewals_01",
    seat: "Directrice commerciale",
    title: "Gap found: renewals",
    dept: "Sales",
    does: "lists the contracts that end soon and drafts a renewal plan for your approval.",
  },
};
const gapOf = (id: string): GapKey | null =>
  (Object.keys(GAPS) as GapKey[]).find((k) => GAPS[k].id === id) ?? null;
const isToday = (iso?: string | number | null) => !!iso && new Date(iso).toDateString() === new Date().toDateString();

type Approval = { id: string; kind: string; owner: string; title: string; amount_cents: number; state: string };

type Status = "working" | "waiting" | "idle" | "next";

type TNode = {
  id: string;
  kind: "person" | "agent" | "group";
  name: string;
  sub: string;
  person?: Person;
  people?: Person[];
  parent: TNode | null;
  kids: TNode[];
  pinned: boolean;
};

const PARTS_ID = "emp_parts_01";
const W = 230;
const H = 104;
const GAP = 16;
const LEVEL = 44;
const STACK_IN = 18;
const STACK_GAP = 12;

/** Who owns each AI employee, by the owner's job title in the HR file. */
const OWNER_ROLE: Record<string, string> = {
  emp_tom_01: "Directrice commerciale",
  emp_billing_01: "Responsable comptable",
  emp_dispatch_01: "Responsable planification",
  emp_parts_01: "Responsable logistique et achats",
};

/** The thread each AI employee works in. Tom takes new requests on Home. */
const THREAD: Record<string, string | null> = {
  emp_tom_01: null,
  emp_billing_01: "thread_billing",
  emp_dispatch_01: "thread_dispatch",
  emp_parts_01: "thread_parts",
};

/** Short English titles. The panel keeps the French title from the HR file. */
const EN: Record<string, string> = {
  "Présidente-directrice générale": "CEO",
  "Directeur administratif et financier": "Finance director",
  "Directeur des opérations": "Operations director",
  "Directrice commerciale": "Sales director",
  "Directeur d'agence Lyon": "Lyon director",
  "Responsable RH": "HR manager",
  "Chargée RH et paie": "HR & payroll",
  "Assistante RH (alternance)": "HR apprentice",
  "Responsable comptable": "Head of accounts",
  Comptable: "Accountant",
  "Comptable (agence Lyon)": "Accountant",
  "Chargée de recouvrement": "Collections",
  "Assistante facturation": "Billing assistant",
  "Contrôleur de gestion": "Financial controller",
  "Responsable informatique": "IT manager",
  "Alternant informatique": "IT apprentice",
  "Office manager et accueil": "Office manager",
  "Responsable service client": "Service desk lead",
  "Chargé(e) de clientèle SAV": "Service desk agent",
  "Chargée de clientèle SAV": "Service desk agent",
  "Chargé de clientèle SAV (intérim)": "Service desk agent",
  "Responsable planification": "Head of planning",
  "Planificateur / dispatch": "Planner",
  "Planificatrice / dispatch": "Planner",
  "Chef d'équipe technique": "Team lead",
  "Technicien frigoriste": "Refrigeration technician",
  "Technicien cuisine professionnelle": "Kitchen technician",
  "Responsable atelier et installations": "Installations lead",
  "Monteur frigoriste installation": "Installation fitter",
  "Responsable logistique et achats": "Head of stores",
  "Acheteur pièces détachées": "Parts buyer",
  "Acheteuse pièces et garanties": "Parts & warranty buyer",
  Magasinier: "Storekeeper",
  "Gestionnaire de flotte et outillage": "Fleet & tools",
  "Responsable bureau d'études": "Engineering lead",
  "Dessinateur-projeteur": "Draughtsman",
  "Chargé d'affaires installation": "Installation projects",
  "Responsable QHSE et fluides frigorigènes": "Safety & refrigerants",
  "Commercial terrain": "Field sales rep",
  "Responsable grands comptes": "Key accounts",
  "Assistante administration des ventes (devis)": "Quotes assistant",
  "Chargée marketing": "Marketing",
  "Gestionnaire contrats de maintenance": "Contracts manager",
  "Assistante de direction": "Executive assistant",
  "Assistante d'exploitation (saisie des rapports)": "Operations assistant",
};

const en = (role: string) => EN[role] ?? role;
const plural = (t: string) => (t.endsWith("s") ? t : `${t}s`);
const branchOf = (p: Person) => (p.site === "Vénissieux" ? "Lyon" : "Paris");
const idOf = (p: Person) => p.source_id ?? p.id;
const euros = (cents: number) =>
  (cents / 100).toLocaleString("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

/** Plain words for a pending approval: what it is and how much. No internal codes. */
function askOf(a: Approval): string {
  const money = a.amount_cents > 0 ? euros(a.amount_cents) : "";
  if (a.kind === "invoice_draft") {
    const d = /(\d{4}-\d{2}-\d{2})/.exec(a.title)?.[1];
    const when = d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "";
    return `Draft a ${money} invoice for a visit${when ? ` in ${when}` : ""}?`;
  }
  if (a.kind === "reminder") {
    const days = /(\d+) days overdue/.exec(a.title)?.[1];
    return `Draft a reminder for ${money}${days ? `, ${days} days late` : ""}?`;
  }
  if (a.kind === "quote") return `Send a ${money} repair quote?`;
  const t = a.title.replace(/\b[A-Z]{2,4}[-\d][\w-]*\d\b/g, "").replace(/\([^)]*\)/g, "").replace(/\s{2,}/g, " ").trim();
  return `${t}${money ? `, ${money}` : ""}?`;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: "include", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

function buildTree(all: Person[]): { root: TNode | null; byId: Map<string, TNode>; humans: number; agents: number } {
  const humans = all.filter((p) => p.kind === "human");
  const agents = all.filter((p) => p.kind === "ai");
  const known = new Set(humans.map(idOf));
  const ceo = humans.find((h) => !h.manager_id || !known.has(h.manager_id));
  const byId = new Map<string, TNode>();
  if (!ceo) return { root: null, byId, humans: humans.length, agents: agents.length };
  const reports = new Map<string, Person[]>();
  for (const h of humans) {
    if (h === ceo) continue;
    const boss = h.manager_id && known.has(h.manager_id) ? h.manager_id : idOf(ceo);
    reports.set(boss, [...(reports.get(boss) ?? []), h]);
  }
  const make = (p: Person, parent: TNode | null): TNode => {
    const n: TNode = { id: p.id, kind: "person", name: p.name, sub: en(p.role), person: p, parent, kids: [], pinned: false };
    byId.set(n.id, n);
    for (const a of agents.filter((x) => (OWNER_ROLE[x.id] ?? x.seat) === p.role)) {
      const an: TNode = { id: a.id, kind: "agent", name: a.name, sub: a.role === a.name ? "AI employee" : a.role, person: a, parent: n, kids: [], pinned: true };
      byId.set(an.id, an);
      n.kids.push(an);
    }
    const kids = reports.get(idOf(p)) ?? [];
    const leads = kids.filter((k) => reports.has(idOf(k)));
    const leaves = kids.filter((k) => !reports.has(idOf(k)));
    for (const l of leads) n.kids.push(make(l, n));
    const byRole = new Map<string, Person[]>();
    for (const l of leaves) byRole.set(en(l.role), [...(byRole.get(en(l.role)) ?? []), l]);
    for (const [role, list] of byRole) {
      if (list.length >= 3) {
        const g: TNode = {
          id: `${p.id}:${role}`,
          kind: "group",
          name: plural(role),
          sub: `${list.length} people`,
          people: list,
          parent: n,
          kids: [],
          pinned: false,
        };
        byId.set(g.id, g);
        n.kids.push(g);
      } else for (const l of list) n.kids.push(make(l, n));
    }
    return n;
  };
  const root = make(ceo, null);
  // Every AI employee's line up to the top stays open, so they show among the people from the start.
  for (const n of byId.values()) {
    if (n.kind !== "agent") continue;
    for (let up = n.parent; up; up = up.parent) up.pinned = true;
  }
  // Every department head under the CEO shows too.
  for (const k of root.kids) if (k.kind === "person" && k.kids.length > 0) k.pinned = true;
  return { root, byId, humans: humans.length, agents: agents.length };
}

const headcount = (n: TNode): number =>
  n.kind === "group" ? (n.people?.length ?? 0) : n.kids.reduce((s, k) => s + (k.kind === "agent" ? 0 : headcount(k) + (k.kind === "person" ? 1 : 0)), 0);

// ---- Layout ----

type Box = { node: TNode; x: number; y: number; depth: number };
type Edge = { from: TNode; to: TNode; pts: [number, number][] };
type Layout = { boxes: Box[]; edges: Edge[]; ports: { node: TNode; x: number; y: number }[]; width: number; height: number };

function layoutTree(root: TNode, shown: (n: TNode) => TNode[]): Layout {
  const boxes: Box[] = [];
  const edges: Edge[] = [];
  const ports: Layout["ports"] = [];
  type Item = { kind: "node"; node: TNode } | { kind: "stack"; nodes: TNode[] };
  const itemsOf = (n: TNode): Item[] => {
    const kids = shown(n);
    const open = kids.filter((k) => shown(k).length > 0);
    const leaves = kids.filter((k) => shown(k).length === 0);
    if (leaves.length <= 1) return kids.map((k) => ({ kind: "node" as const, node: k }));
    return [...open.map((k) => ({ kind: "node" as const, node: k })), { kind: "stack" as const, nodes: leaves }];
  };
  const widths = new Map<TNode, number>();
  const widthOf = (n: TNode): number => {
    const items = itemsOf(n);
    const w = items.length === 0 ? W : Math.max(W, items.reduce((s, it) => s + itemWidth(it), 0) + GAP * (items.length - 1));
    widths.set(n, w);
    return w;
  };
  const itemWidth = (it: Item) => (it.kind === "node" ? widthOf(it.node) : STACK_IN + W);
  let maxY = 0;
  const place = (n: TNode, left: number, y: number, depth: number): number => {
    const items = itemsOf(n);
    const total = items.length ? items.reduce((s, it) => s + itemWidth(it), 0) + GAP * (items.length - 1) : W;
    const w = widths.get(n) ?? W;
    let x = left + (w - total) / 2;
    const childY = y + H + LEVEL;
    const centres: number[] = [];
    const drops: { node: TNode; pts: (px: number, railY: number) => [number, number][] }[] = [];
    for (const it of items) {
      if (it.kind === "node") {
        const c = place(it.node, x, childY, depth + 1);
        centres.push(c);
        drops.push({ node: it.node, pts: (px, railY) => [[px, railY - 14], [px, railY], [c, railY], [c, childY]] });
        x += itemWidth(it) + GAP;
      } else {
        const sx = x;
        const railX = sx + 6;
        it.nodes.forEach((k, i) => {
          const ky = childY + i * (H + STACK_GAP);
          boxes.push({ node: k, x: sx + STACK_IN, y: ky, depth: depth + 1 });
          maxY = Math.max(maxY, ky + H);
          const mid = ky + H / 2;
          drops.push({ node: k, pts: (px, railY) => [[px, railY - 14], [px, railY], [railX, railY], [railX, mid], [sx + STACK_IN, mid]] });
        });
        centres.push(x + STACK_IN + W / 2);
        x += itemWidth(it) + GAP;
      }
    }
    const cx = centres.length ? ((centres[0] as number) + (centres[centres.length - 1] as number)) / 2 : left + w / 2;
    boxes.push({ node: n, x: cx - W / 2, y, depth });
    maxY = Math.max(maxY, y + H);
    if (drops.length) {
      const portY = y + H + 5;
      ports.push({ node: n, x: cx, y: portY });
      for (const d of drops) {
        const pts = d.pts(cx, portY + 19);
        pts[0] = [cx, portY + 5];
        edges.push({ from: n, to: d.node, pts });
      }
    }
    return cx;
  };
  const width = widthOf(root);
  place(root, 0, 0, 0);
  return { boxes, edges, ports, width, height: maxY };
}

/** A polyline with rounded elbows (radius 10). */
function pathOf(pts: [number, number][]): string {
  const r = 10;
  let d = `M${pts[0]?.[0]},${pts[0]?.[1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i] as [number, number];
    const next = pts[i + 1];
    if (!next) {
      d += ` L${x},${y}`;
      break;
    }
    const [px, py] = pts[i - 1] as [number, number];
    const [nx, ny] = next;
    const inLen = Math.hypot(x - px, y - py);
    const outLen = Math.hypot(nx - x, ny - y);
    if (inLen < 0.5 || outLen < 0.5) {
      d += ` L${x},${y}`;
      continue;
    }
    const rr = Math.min(r, inLen / 2, outLen / 2);
    const ax = x - ((x - px) / inLen) * rr;
    const ay = y - ((y - py) / inLen) * rr;
    const bx = x + ((nx - x) / outLen) * rr;
    const by = y + ((ny - y) / outLen) * rr;
    d += ` L${ax},${ay} Q${x},${y} ${bx},${by}`;
  }
  return d;
}

// ---- The chart ----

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
        onChange={(v) => {
          document.querySelector(".section-main")?.scrollTo({ top: 0 });
          window.scrollTo({ top: 0 });
          go({ name: "team", tab: v });
        }}
      />
    </div>
  );
}

type Esc = { agent: TNode; owner: TNode; approvals: Approval[] };

export function TeamChart() {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [justHired, setJustHired] = useState<Set<GapKey>>(new Set());
  const hire = useQuery(api.kaoly.partsHire, {}) as { hired: boolean; at: number | null } | null | undefined;
  const hireParts = useMutation(api.kaoly.hireParts);
  const approve = useMutation(api.teamsJoin.approveRequest);
  const moods: Record<FaceKey, string> = {
    tom: useMood("tom"),
    billing: useMood("billing"),
    dispatch: useMood("dispatch"),
    parts: useMood("parts"),
  } as Record<FaceKey, string>;

  const loadApprovals = () =>
    getJson<{ items: Approval[] }>("/api/approvals?state=pending")
      .then((r) => setApprovals((r.items ?? []).filter((i) => i.state === "pending")))
      .catch(() => undefined);

  useEffect(() => {
    let live = true;
    getJson<{ employees: Person[] }>("/api/employees")
      .then((r) => live && setPeople(r.employees ?? []))
      .catch((e: unknown) => live && setProblem(e instanceof Error ? e.message : "The team did not load."));
    loadApprovals();
    const t = setInterval(loadApprovals, 15_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);

  const [gaps, setGaps] = useState<Bottleneck[]>([]);
  const loadPeople = () =>
    getJson<{ employees: Person[] }>("/api/employees")
      .then((r) => setPeople(r.employees ?? []))
      .catch(() => undefined);
  const loadGaps = () =>
    getJson<{ bottlenecks: Bottleneck[] }>("/api/askhire")
      .then((r) => setGaps(r.bottlenecks ?? []))
      .catch(() => undefined);
  useEffect(() => {
    loadGaps();
  }, []);
  const everyone = useMemo(() => {
    const list = [...(people ?? [])];
    for (const g of gaps) {
      const spec = GAPS[g.key];
      if (!spec || g.hired || list.some((p) => p.id === spec.id)) continue;
      list.push({ id: spec.id, kind: "ai", name: g.role, role: g.role, status: "not_hired", seat: spec.seat });
    }
    return list;
  }, [people, gaps]);
  const tree = useMemo(() => buildTree(everyone), [everyone]);
  const hired = (p: Person) =>
    p.id === PARTS_ID ? (hire?.hired ?? false) || p.status === "active" : p.status !== "not_hired";

  const escs: Esc[] = useMemo(() => {
    const out: Esc[] = [];
    for (const n of tree.byId.values()) {
      if (n.kind !== "agent" || !n.parent) continue;
      const mine = approvals.filter((a) => a.owner === n.id);
      if (mine.length) out.push({ agent: n, owner: n.parent, approvals: mine });
    }
    return out;
  }, [tree, approvals]);

  const statusOf = (n: TNode): Status => {
    if (!n.person) return "idle";
    if (!hired(n.person)) return "next";
    if (escs.some((e) => e.agent.id === n.id)) return "waiting";
    const key = faceKeyOf(n.id);
    return key && (moods[key] === "working" || moods[key] === "talking") ? "working" : "idle";
  };

  const shown = (n: TNode): TNode[] => (expanded.has(n.id) ? n.kids : n.kids.filter((k) => k.pinned));
  const layout = useMemo(() => (tree.root ? layoutTree(tree.root, shown) : null), [tree, expanded]);

  // Responsive fit: scale down to a readable minimum, then allow horizontal pan/scroll.
  // Never switch to a vertical list — the org chart always stays a top-down tree.
  const MIN_SCALE = 0.72;
  const wrap = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const [zoom, setZoom] = useState<number | "fit" | "all">("fit");
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ x: number; left: number } | null>(null);
  const centeredRef = useRef(false);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setRoom(el.clientWidth));
    ro.observe(el);
    setRoom(el.clientWidth);
    return () => ro.disconnect();
  }, [people]);
  const fitScale = layout && room ? Math.min(1, room / layout.width) : 1;
  const minZoom = Math.min(0.5, Math.max(0.15, fitScale));
  const scale = zoom === "fit" ? Math.max(MIN_SCALE, fitScale) : zoom === "all" ? Math.max(0.15, fitScale) : zoom;
  const scaledW = layout ? layout.width * scale : 0;
  const canPan = !!layout && room > 0 && scaledW > room + 1;
  useEffect(() => {
    const el = wrap.current;
    if (!el || !layout || room <= 0 || centeredRef.current) return;
    if (scaledW > room) {
      el.scrollLeft = Math.round((scaledW - room) / 2);
    }
    centeredRef.current = true;
  }, [layout, room, scaledW]);
  useEffect(() => {
    const el = wrap.current;
    if (!el || !openId) return;
    const raf = requestAnimationFrame(() => {
      const panel = el.querySelector<HTMLElement>(".chart-panel");
      if (!panel) return;
      const wRect = el.getBoundingClientRect();
      const pRect = panel.getBoundingClientRect();
      const pad = 12;
      if (pRect.right > wRect.right - pad) {
        el.scrollLeft += Math.ceil(pRect.right - wRect.right + pad);
      } else if (pRect.left < wRect.left + pad) {
        el.scrollLeft -= Math.ceil(wRect.left + pad - pRect.left);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [openId, layout, scale]);
  const stepZoom = (delta: number) => {
    const cur = scale;
    const next = Math.round(Math.min(1.25, Math.max(minZoom, cur + delta)) * 20) / 20;
    setZoom(next);
  };
  const onWrapPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canPan || e.button !== 0) return;
    const t = e.target as HTMLElement;
    if (t.closest("button, a, input, .chart-card, .chart-panel")) return;
    const el = wrap.current;
    if (!el) return;
    dragRef.current = { x: e.clientX, left: el.scrollLeft };
    setDragging(true);
    el.setPointerCapture(e.pointerId);
  };
  const onWrapPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = wrap.current;
    if (!d || !el) return;
    el.scrollLeft = d.left - (e.clientX - d.x);
  };
  const onWrapPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDragging(false);
    wrap.current?.releasePointerCapture(e.pointerId);
  };

  const toggle = (n: TNode) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(n.id)) {
        next.delete(n.id);
        return next;
      }
      // One team open per level: close the others under the same parent.
      for (const s of n.parent?.kids ?? []) next.delete(s.id);
      next.add(n.id);
      return next;
    });

  const doHire = async (key: GapKey) => {
    setBusy(`hire:${key}`);
    try {
      if (key === "parts") await hireParts({});
      else {
        const res = await fetch("/api/askhire/hire", {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify({ role: key }),
        });
        if (!res.ok) throw new Error(`hire: ${res.status}`);
      }
      setJustHired((cur) => new Set(cur).add(key));
      await Promise.all([loadPeople(), loadGaps()]);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "The hire did not go through.");
    } finally {
      setBusy(null);
    }
  };
  const doApprove = async (a: Approval) => {
    setBusy(a.id);
    try {
      await approve({ requestId: a.id });
    } finally {
      setBusy(null);
      loadApprovals();
    }
  };
  const doReply = (agentId: string) => {
    const t = THREAD[agentId];
    go(t ? { name: "job", id: t } : { name: "home" });
  };

  // Chain highlight: the hovered (or focused) card's line to the top.
  const active = hover ?? (cursor && document.activeElement?.id === `card-${cursor}` ? cursor : null);
  const chain = new Set<string>();
  for (let n = active ? tree.byId.get(active) : undefined; n; n = n.parent ?? undefined) chain.add(n.id);
  const amber = new Set<string>(); // edges "parent>child" on an open request's path
  const ownerOf = new Map<string, Esc[]>();
  for (const e of escs) {
    amber.add(`${e.owner.id}>${e.agent.id}`);
    ownerOf.set(e.owner.id, [...(ownerOf.get(e.owner.id) ?? []), e]);
    for (let n: TNode | null = e.owner; n; n = n.parent) chain.add(`dark:${n.id}`);
  }

  const agentNodes = [...tree.byId.values()].filter((n) => n.kind === "agent");
  const openGaps = agentNodes.filter((n) => statusOf(n) === "next").length;
  const hiredCount = agentNodes.length - openGaps;
  const hiredToday = (n: TNode) => {
    const k = gapOf(n.id);
    if (!k || statusOf(n) === "next") return false;
    return justHired.has(k) || isToday(n.person?.hired_at) || (k === "parts" && isToday(hire?.at));
  };
  const working = [...tree.byId.values()].filter((n) => n.kind === "agent" && statusOf(n) === "working").length;
  const waiting = escs.length;
  const ctx: CardCtx = {
    statusOf,
    hired,
    ownerOf,
    escs,
    open: openId,
    setOpen: (id) => setOpenId((cur) => (cur === id ? null : id)),
    toggle,
    expanded,
    shown,
    doHire,
    busy,
    justHired,
    hiredToday,
    gaps,
  };

  // Keyboard: the chart is one Tab stop; arrows move between cards.
  const order = layout ? [...layout.boxes].sort((a, b) => a.depth - b.depth || a.x - b.x || a.y - b.y) : [];
  const onKey = (e: ReactKeyboardEvent) => {
    if (!layout || !tree.root) return;
    if (e.key === "Escape") {
      setOpenId(null);
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target?.closest(".chart-panel, button:not(.chart-card)")) return;
    const cur = tree.byId.get(cursor ?? tree.root.id) ?? tree.root;
    const box = order.find((b) => b.node.id === cur.id);
    let next: TNode | undefined;
    if (e.key === "ArrowUp") next = cur.parent ?? undefined;
    else if (e.key === "ArrowDown") next = shown(cur)[0];
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const same = order.filter((b) => b.depth === box?.depth);
      const i = same.findIndex((b) => b.node.id === cur.id);
      next = same[i + (e.key === "ArrowLeft" ? -1 : 1)]?.node;
    } else if (e.key === "Home") next = tree.root;
    else if (e.key === "End") next = order[order.length - 1]?.node;
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      ctx.setOpen(cur.id);
      return;
    } else return;
    e.preventDefault();
    if (next) {
      setCursor(next.id);
      document.getElementById(`card-${next.id}`)?.focus();
    }
  };

  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const openBox = openId && layout ? layout.boxes.find((b) => b.node.id === openId) : null;
  const neededH = layout ? Math.max(layout.height, openBox ? openBox.y + H + 480 : 0) : 0;

  return (
    <div className="chart">
      <div className="chart-head">
        <div>
          <h1 className="team-page-title chart-title">Org chart</h1>
          {people && (
            <p className="chart-counts">
              {waiting > 0 && <span className="chart-waiting-chip">{waiting} waiting</span>}
              <span>
                {tree.humans} people · {hiredCount} AI employees{openGaps > 0 ? ` · ${openGaps} ${openGaps === 1 ? "gap" : "gaps"} found` : ""}
                {working > 0 ? ` · ${working} working now` : ""}
              </span>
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
      {!people && !problem && <p className="team-empty">Loading the org chart…</p>}
      <div className="sr-only" aria-live="polite">
        {escs.map((e) => `${e.agent.name} asks ${e.owner.name}: ${askOf(e.approvals[0] as Approval)}`).join(". ")}
      </div>
      {layout && (canPan || zoom !== "fit") && (
        <div className="chart-zoom-bar" role="group" aria-label="Chart zoom">
          <button type="button" className="chart-zoom-btn" aria-label="Zoom out" onClick={() => stepZoom(-0.1)} disabled={scale <= minZoom + 0.005}>
            −
          </button>
          <button
            type="button"
            className="chart-zoom-btn chart-zoom-pct"
            aria-label="Reset zoom to fit"
            onClick={() => {
              centeredRef.current = false;
              setZoom("fit");
              const el = wrap.current;
              if (el && layout && room > 0) {
                const nextW = layout.width * Math.max(MIN_SCALE, fitScale);
                el.scrollLeft = nextW > room ? Math.round((nextW - room) / 2) : 0;
              }
            }}
            title="Reset zoom"
          >
            {Math.round(scale * 100)}%
          </button>
          <button type="button" className="chart-zoom-btn" aria-label="Zoom in" onClick={() => stepZoom(0.1)} disabled={scale >= 1.25}>
            +
          </button>
          {fitScale < MIN_SCALE && (
            <button
              type="button"
              className={`chart-zoom-btn${zoom === "all" ? " on" : ""}`}
              onClick={() => {
                setZoom("all");
                if (wrap.current) wrap.current.scrollLeft = 0;
              }}
            >
              Fit all
            </button>
          )}
        </div>
      )}
      <div
        ref={wrap}
        className={`chart-wrap${canPan ? " chart-wrap-pan" : ""}${dragging ? " chart-wrap-dragging" : ""}`}
        onPointerDown={onWrapPointerDown}
        onPointerMove={onWrapPointerMove}
        onPointerUp={onWrapPointerUp}
        onPointerCancel={onWrapPointerUp}
      >
        {layout && tree.root && (
          <div className="chart-fit" style={{ width: Math.max(room, scaledW), height: neededH * scale + 24 }}>
            <div
              className="chart-canvas"
              role="tree"
              aria-label="Org chart"
              tabIndex={-1}
              onKeyDown={onKey}
              style={{ width: layout.width, height: layout.height, transform: `scale(${scale})`, left: Math.max(0, (room - scaledW) / 2) }}
            >
              <svg className="chart-lines" width={layout.width} height={layout.height + 8} aria-hidden="true">
                <defs>
                  <marker id="arr" viewBox="0 0 8 8" refX="7.5" refY="4" markerWidth="8" markerHeight="8" orient="auto">
                    <path d="M0,0 L8,4 L0,8 z" className="chart-arrow" />
                  </marker>
                  <marker id="arr-dark" viewBox="0 0 8 8" refX="7.5" refY="4" markerWidth="8" markerHeight="8" orient="auto">
                    <path d="M0,0 L8,4 L0,8 z" className="chart-arrow-dark" />
                  </marker>
                  <marker id="arr-amber" viewBox="0 0 8 8" refX="7.5" refY="4" markerWidth="8" markerHeight="8" orient="auto">
                    <path d="M0,0 L8,4 L0,8 z" className="chart-arrow-amber" />
                  </marker>
                </defs>
                {layout.edges.map((e) => {
                  const key = `${e.from.id}>${e.to.id}`;
                  const isAmber = amber.has(key);
                  const isDark = !isAmber && ((chain.has(e.to.id) && chain.has(e.from.id)) || chain.has(`dark:${e.to.id}`));
                  const cls = isAmber ? "chart-line-amber" : isDark ? "chart-line-dark" : "chart-line";
                  const d = pathOf(e.pts);
                  return (
                    <g key={key}>
                      <path
                        d={d}
                        className={`${cls}${active && !chain.has(e.to.id) ? " chart-line-faded" : ""}`}
                        markerEnd={`url(#${isAmber ? "arr-amber" : isDark ? "arr-dark" : "arr"})`}
                      />
                      {isAmber && !reduced && (
                        <circle r="3" className="chart-light">
                          <animateMotion dur="1.2s" repeatCount="indefinite" keyPoints="1;0" keyTimes="0;1" calcMode="linear" path={d} />
                        </circle>
                      )}
                    </g>
                  );
                })}
                {layout.ports.map((p) => (
                  <circle
                    key={p.node.id}
                    cx={p.x}
                    cy={p.y}
                    r="5"
                    className={`chart-port${ownerOf.has(p.node.id) ? " chart-port-amber" : ""}`}
                  />
                ))}
              </svg>
              {layout.boxes.map((b, i) => (
                <div
                  key={b.node.id}
                  className={`chart-slot${active && !chain.has(b.node.id) ? " chart-faded" : ""}`}
                  style={{ left: b.x, top: b.y, animationDelay: `${Math.min(i, 12) * 15}ms` }}
                  onPointerEnter={() => setHover(b.node.id)}
                  onPointerLeave={() => setHover(null)}
                >
                  <Card node={b.node} ctx={ctx} level={b.depth + 1} tabbable={(cursor ?? tree.root?.id) === b.node.id} onFocus={(el) => el.matches(":focus-visible") && setCursor(b.node.id)} />
                  {openId === b.node.id && (
                    <Panel
                      node={b.node}
                      ctx={ctx}
                      alignRight={b.x + 352 > layout.width && b.x + W - 352 >= 0}
                      onApprove={doApprove}
                      onReply={doReply}
                      onClose={() => setOpenId(null)}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

type CardCtx = {
  statusOf: (n: TNode) => Status;
  hired: (p: Person) => boolean;
  ownerOf: Map<string, Esc[]>;
  escs: Esc[];
  open: string | null;
  setOpen: (id: string) => void;
  toggle: (n: TNode) => void;
  expanded: Set<string>;
  shown: (n: TNode) => TNode[];
  doHire: (key: GapKey) => void;
  busy: string | null;
  justHired: Set<GapKey>;
  hiredToday: (n: TNode) => boolean;
  gaps: Bottleneck[];
};

function Mark(props: { node: TNode; size: number; live?: boolean }) {
  const key = faceKeyOf(props.node.id);
  if (props.node.kind === "agent" && key) {
    return (
      <span className="chart-mark-tile" style={{ width: props.size, height: props.size, "--accent": faceColor(key) } as React.CSSProperties}>
        {props.live ? <AgentFace face={key} size={props.size - 6} fallback={<StillFace face={key} size={props.size - 6} />} /> : <StillFace face={key} size={props.size - 4} />}
      </span>
    );
  }
  return (
    <span className="chart-avatar" style={{ width: props.size, height: props.size, fontSize: Math.round(props.size * 0.34) }} aria-hidden="true">
      {props.node.kind === "group" ? props.node.people?.length : initialsOf(props.node.name)}
    </span>
  );
}

function StatusWord(props: { status: Status }) {
  if (props.status === "waiting") return <span className="chart-pill">Waiting</span>;
  if (props.status === "working") return <span className="chart-working">Working</span>;
  if (props.status === "next") return <span className="chart-next">Next hire</span>;
  return <span className="chart-idle">Idle</span>;
}

function gapNumbers(ctx: CardCtx, key: GapKey) {
  const g = ctx.gaps.find((x) => x.key === key);
  const n = (re: RegExp, fallback: string) => re.exec(`${g?.number ?? ""} ${g?.line ?? ""}`)?.[1] ?? fallback;
  if (key === "parts") return { short: `${n(/(\d+) jobs/, "43")} jobs stuck waiting for parts`, inside: n(/For (\d+) of them/, "15"), blocked: n(/(\d+) jobs/, "43") };
  if (key === "warranty") return { short: `${g?.number ?? "€32,990"} of warranty credit never claimed`, inside: "", blocked: "" };
  return { short: `${g?.number ?? "81 contracts"} ending soon`, inside: "", blocked: "" };
}

function GapCard(props: { node: TNode; ctx: CardCtx; level: number; tabbable: boolean; onFocus?: (el: HTMLElement) => void }) {
  const { node, ctx } = props;
  const key = gapOf(node.id) ?? "parts";
  const nums = gapNumbers(ctx, key);
  return (
    <div className="chart-card chart-card-gap" data-card-id={node.id}>
      <button
        type="button"
        id={`card-${node.id}`}
        className="chart-card-main"
        role="treeitem"
        aria-level={props.level}
        aria-expanded={ctx.open === node.id}
        aria-label={`${GAPS[key].title}. ${nums.short}.`}
        tabIndex={props.tabbable ? 0 : -1}
        onFocus={(e) => props.onFocus?.(e.currentTarget)}
        onClick={() => ctx.setOpen(node.id)}
      >
        <span className="chart-gap-mark" aria-hidden="true">
          !
        </span>
        <span className="chart-text">
          <span className="chart-name">{GAPS[key].title}</span>
          <span className="chart-sub">{nums.short}</span>
        </span>
      </button>
      <span className="chart-band chart-band-gap">
        <Button kind="secondary" className="team-small chart-hire" disabled={!!ctx.busy?.startsWith("hire")} onClick={() => ctx.doHire(key)}>
          {ctx.busy === `hire:${key}` ? "Creating…" : `Create ${node.name}`}
        </Button>
      </span>
    </div>
  );
}

function Card(props: { node: TNode; ctx: CardCtx; level: number; tabbable: boolean; onFocus?: (el: HTMLElement) => void }) {
  const { node, ctx } = props;
  const status = node.kind === "agent" ? ctx.statusOf(node) : null;
  if (status === "next") return <GapCard {...props} />;
  const asks = ctx.ownerOf.get(node.id);
  const count = headcount(node);
  const canOpen = node.kind === "person" && node.kids.some((k) => !k.pinned);
  const isOpen = ctx.expanded.has(node.id);
  const key = faceKeyOf(node.id);
  const name = [
    node.name,
    node.sub,
    status ?? (count ? `leads ${count} people` : ""),
    asks ? `${asks.map((a) => a.agent.name).join(" and ")} asks` : "",
  ]
    .filter(Boolean)
    .join(", ");
  const cls = [
    "chart-card",
    `chart-card-${node.kind}`,
    "",
    asks ? "chart-card-asked" : "",
    gapOf(node.id) && ctx.justHired.has(gapOf(node.id) as GapKey) ? "chart-lit" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cls} data-card-id={node.id} style={key ? ({ "--accent": faceColor(key) } as React.CSSProperties) : undefined}>
      <button
        type="button"
        id={`card-${node.id}`}
        className="chart-card-main"
        role="treeitem"
        aria-level={props.level}
        aria-expanded={ctx.open === node.id}
        aria-label={name}
        tabIndex={props.tabbable ? 0 : -1}
        onFocus={(e) => props.onFocus?.(e.currentTarget)}
        onBlur={() => undefined}
        onClick={() => ctx.setOpen(node.id)}
      >
        <span className="chart-mark-wrap">
          <Mark node={node} size={44} live={node.kind === "agent"} />
          {(status === "waiting" || asks) && <span className="chart-dot" aria-hidden="true" />}
        </span>
        <span className="chart-text">
          <span className="chart-name">{node.name}</span>
          <span className="chart-sub">
            {node.kind === "person" && node.person && <span className={`chart-branch chart-branch-${branchOf(node.person).toLowerCase()}`}>{branchOf(node.person)}</span>}
            <span className="chart-role-text">{node.sub}</span>
          </span>
        </span>
      </button>
      {asks ? (
        <button type="button" className="chart-band chart-band-ask" onClick={() => ctx.setOpen(node.id)}>
          <StillFace face={faceKeyOf(asks[0]?.agent.id) ?? "tom"} size={18} />
          <span>{asks.map((a) => a.agent.name).join(" and ")} asks</span>
          <span className="chart-band-end" aria-hidden="true">
            →
          </span>
        </button>
      ) : node.kind === "agent" ? (
        <span className="chart-band">
          {ctx.hiredToday(node) ? (
            <span className="chart-hired-chip">Hired today</span>
          ) : (
            <span className="chart-band-text">Owned by {node.parent?.name.split(" ")[0]}</span>
          )}
          <span className="chart-band-end">
            <StatusWord status={status ?? "idle"} />
          </span>
        </span>
      ) : canOpen || node.kind === "group" ? (
        <button
          type="button"
          className="chart-band"
          aria-expanded={node.kind === "group" ? ctx.open === node.id : isOpen}
          onClick={() => (node.kind === "group" ? ctx.setOpen(node.id) : ctx.toggle(node))}
        >
          <span className="chart-minis" aria-hidden="true">
            {(node.kind === "group" ? (node.people ?? []) : node.kids.filter((k) => k.kind !== "agent").map((k) => k.person).filter(Boolean))
              .slice(0, 2)
              .map((p) => (
                <span key={(p as Person).id} className="chart-mini">
                  {initialsOf((p as Person).name).slice(0, 1)}
                </span>
              ))}
          </span>
          <span>{node.kind === "group" ? "See who" : `Leads ${count} ${count === 1 ? "person" : "people"}`}</span>
          <span className="chart-band-end chart-band-toggle">{node.kind === "group" ? "" : isOpen ? "Hide" : "Show"}</span>
        </button>
      ) : (
        <span className="chart-band" />
      )}
    </div>
  );
}

function Panel(props: {
  node: TNode;
  ctx: CardCtx;
  alignRight?: boolean;
  onApprove: (a: Approval) => void;
  onReply: (id: string) => void;
  onClose: () => void;
}) {
  const { node, ctx, onClose } = props;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const first = ref.current?.querySelector<HTMLButtonElement>(".chart-approve");
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        document.getElementById(`card-${node.id}`)?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!ref.current?.contains(t) && !t.closest(`[data-card-id="${CSS.escape(node.id)}"]`)) onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [node.id, onClose]);
  const asks =
    node.kind === "agent"
      ? ctx.escs.filter((e) => e.agent.id === node.id)
      : (ctx.ownerOf.get(node.id) ?? []);
  const p = node.person;
  const count = headcount(node);
  const canOpen = node.kind === "person" && node.kids.some((k) => !k.pinned);
  const isOpen = ctx.expanded.has(node.id);
  const panelCls = props.alignRight ? "chart-panel chart-panel-right" : "chart-panel";
  const gapKey = node.kind === "agent" && ctx.statusOf(node) === "next" ? gapOf(node.id) : null;
  if (gapKey) {
    const spec = GAPS[gapKey];
    const nums = gapNumbers(ctx, gapKey);
    const g = ctx.gaps.find((x) => x.key === gapKey);
    const owner = node.parent;
    return (
      <div ref={ref} className={`${panelCls} chart-panel-gap`} role="dialog" aria-label={`Gap found in ${spec.dept}`}>
        <div className="chart-panel-head">
          <span className="chart-gap-mark" aria-hidden="true">
            !
          </span>
          <span className="chart-panel-name">Gap found in {spec.dept}</span>
        </div>
        <p className="chart-gap-lead">
          {gapKey === "parts"
            ? `${nums.blocked} planned jobs are waiting for a part. ${nums.inside} of those parts are already in the building.`
            : g?.line}
        </p>
        <dl className="chart-rows">
          <dt>Proposed hire</dt>
          <dd>
            <strong>{node.name}</strong>: {spec.does}
          </dd>
          {owner && (
            <>
              <dt>Owner</dt>
              <dd className="chart-row-who">
                <Mark node={owner} size={18} /> {owner.name} ({owner.sub})
              </dd>
            </>
          )}
          <dt>Cost</dt>
          <dd>€250/month</dd>
        </dl>
        <span className="chart-ask-buttons">
          <Button kind="primary" className="team-small" disabled={!!ctx.busy?.startsWith("hire")} onClick={() => ctx.doHire(gapKey)}>
            {ctx.busy === `hire:${gapKey}` ? "Creating…" : `Create ${node.name}`}
          </Button>
        </span>
      </div>
    );
  }
  return (
    <div ref={ref} className={panelCls} role="dialog" aria-label={node.name}>
      <div className="chart-panel-head">
        <Mark node={node} size={node.kind === "agent" ? 40 : 36} />
        <span className="chart-text">
          <span className="chart-panel-name">{node.name}</span>
          <span className="chart-sub">{node.kind === "agent" && node.sub !== "AI employee" ? `AI employee · ${node.sub}` : node.sub}</span>
        </span>
        {node.kind === "agent" && <StatusWord status={ctx.statusOf(node)} />}
      </div>
      {asks.map((e) => {
        const a = e.approvals[0] as Approval;
        return (
          <div key={e.agent.id} className="chart-ask">
            <span className="chart-ask-who">
              <StillFace face={faceKeyOf(e.agent.id) ?? "tom"} size={18} /> {e.agent.name} asks
              {e.approvals.length > 1 && <span className="chart-ask-more"> · {e.approvals.length} open</span>}
            </span>
            <p className="chart-ask-q">{askOf(a)}</p>
            <span className="chart-ask-buttons">
              <button type="button" className="chart-btn" onClick={() => props.onReply(e.agent.id)}>
                Reply
              </button>
              <button type="button" className="chart-btn chart-btn-dark chart-approve" disabled={ctx.busy === a.id} onClick={() => props.onApprove(a)}>
                {ctx.busy === a.id ? "Approving…" : "Approve"}
              </button>
            </span>
          </div>
        );
      })}
      <dl className="chart-rows">
        {node.kind === "person" && p && (
          <>
            <dt>Title</dt>
            <dd lang="fr">{p.role}</dd>
            {p.service && (
              <>
                <dt>Department</dt>
                <dd>{p.service}</dd>
              </>
            )}
            <dt>Branch</dt>
            <dd>
              {branchOf(p)} · {p.site}
            </dd>
            {count > 0 && (
              <>
                <dt>Team</dt>
                <dd>
                  Leads {count} {count === 1 ? "person" : "people"}
                </dd>
              </>
            )}
          </>
        )}
        {node.parent && (
          <>
            <dt>{node.kind === "agent" ? "Owner" : "Reports to"}</dt>
            <dd className="chart-row-who">
              <Mark node={node.parent} size={18} /> {node.parent.name}
            </dd>
          </>
        )}
        {node.kind === "agent" && p && (
          <>
            <dt>Now</dt>
            <dd>
              {
                {
                  working: "Working on a request",
                  waiting: `Waiting for ${node.parent?.name.split(" ")[0]}`,
                  idle: "Nothing running",
                  next: "Not hired yet",
                }[ctx.statusOf(node)]
              }
            </dd>
            {p.origin_story && (
              <>
                <dt>Does</dt>
                <dd>{p.origin_story}</dd>
              </>
            )}
          </>
        )}
      </dl>
      {node.kind === "person" && node.kids.some((k) => k.kind === "agent") && (
        <>
          <p className="chart-rows-label">Owns {node.kids.filter((k) => k.kind === "agent").length === 1 ? "1 AI employee" : `${node.kids.filter((k) => k.kind === "agent").length} AI employees`}</p>
          {node.kids
            .filter((k) => k.kind === "agent")
            .map((k) => (
              <div key={k.id} className="chart-own-row">
                <Mark node={k} size={18} /> <span>{k.name}</span>
                <StatusWord status={ctx.statusOf(k)} />
              </div>
            ))}
        </>
      )}
      {node.kind === "group" && (
        <ul className="chart-roster">
          {(node.people ?? []).map((x) => (
            <li key={x.id}>
              <span className="chart-avatar" style={{ width: 24, height: 24, fontSize: 9 }}>
                {initialsOf(x.name)}
              </span>
              {x.name}
              <span className="chart-sub">{branchOf(x)}</span>
            </li>
          ))}
        </ul>
      )}
      {canOpen && (
        <span className="chart-ask-buttons">
          <Button kind="secondary" className="team-small" onClick={() => ctx.toggle(node)}>
            {isOpen ? "Hide team" : `Show team (${count})`}
          </Button>
        </span>
      )}
      {node.kind === "agent" && (
        <span className="chart-ask-buttons">
          {ctx.statusOf(node) === "next" ? null : (
            <>
              {pageFace(node.id) && (
                <Button kind="secondary" className="team-small" onClick={() => openEmployee(pageFace(node.id) as FaceKey)}>
                  Open page
                </Button>
              )}
              <Button kind="secondary" className="team-small" onClick={() => props.onReply(node.id)}>
                Open thread
              </Button>
            </>
          )}
        </span>
      )}
    </div>
  );
}
