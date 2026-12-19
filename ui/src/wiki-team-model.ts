import type {
  ClaimConfidence,
  ClaimSourceKind,
  GraphEdge,
  GraphNode,
  KnowledgeGraph,
  KnowledgeHit,
  TeamClaim,
} from "./types";

// The team's wiki, as plain words: whose agent a fact came from, where a claim's source is named,
// how the map is laid out, and what a search result opens. Nothing here is technical; the copy
// reads the way the rest of the app does.

/** "Priya's", or "Jess'" for a name that ends in s. */
export function possessive(name: string): string {
  const n = name.trim() || "Teammate";
  return /s$/i.test(n) ? `${n}'` : `${n}'s`;
}

/** "from Priya's AI employee" for someone else's fact; nothing for the asker's own. */
export function fromLine(from: string, mine: boolean): string {
  if (mine) return "";
  return `from ${possessive(from)} AI employee`;
}

const SOURCE_WORDS: Record<ClaimSourceKind, string> = { mail: "Email", calendar: "Calendar", chat: "Chat" };

/** "Email: Renewal order form", the source a claim names in its own words. */
export function sourceLine(kind: ClaimSourceKind, ref: string): string {
  return `${SOURCE_WORDS[kind] ?? "Source"}: ${ref}`;
}

const CONFIDENCE_WORDS: Record<ClaimConfidence, string> = { high: "High", medium: "Medium", low: "Low" };

export function confidenceWord(c: ClaimConfidence): string {
  return CONFIDENCE_WORDS[c] ?? "Medium";
}

/** "Oct 26, 2026, 4:10 PM", as the claims table shows when a fact was seen. */
export function observedWhen(at: number, locale?: string): string {
  return new Date(at).toLocaleString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** A page's title from its slug, for a page that has no version yet: "people/priya-shah" -> "Priya Shah". */
export function titleFromSlug(slug: string): string {
  const last = slug.split("/").pop() ?? slug;
  return last
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/** The claims a person sees on a page, newest first; the asker's own claims are the ones they may change. */
export function claimsOwnedBy(claims: TeamClaim[]): { mine: TeamClaim[]; others: TeamClaim[] } {
  return { mine: claims.filter((c) => c.mine), others: claims.filter((c) => !c.mine) };
}

// ---- The map -------------------------------------------------------------------------------

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 640;

export interface MapNode extends GraphNode {
  x: number;
  y: number;
  // The asker's own member node, drawn at the centre.
  you: boolean;
}

export interface MapEdge {
  from: string;
  to: string;
  kind: GraphEdge["kind"];
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface MapLayout {
  nodes: MapNode[];
  edges: MapEdge[];
}

// Evenly spaced positions along [from, to] for n items; one item sits in the middle.
function spread(n: number, from: number, to: number): number[] {
  if (n === 0) return [];
  if (n === 1) return [(from + to) / 2];
  return Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));
}

/**
 * Places the team's graph: the asker in the centre, people on the left, the teammates on the right,
 * projects along the top and everything else (clients, topics) along the bottom. The team's own
 * node is not drawn; its edges to the members are implied by the layout.
 */
export function mapLayout(graph: KnowledgeGraph, width = MAP_WIDTH, height = MAP_HEIGHT): MapLayout {
  const shown = graph.nodes.filter((n) => n.kind !== "team");
  const you = shown.find((n) => n.kind === "member" && n.mine) ?? null;
  const people = shown.filter((n) => n.kind === "person");
  const members = shown.filter((n) => n.kind === "member" && n !== you);
  const projects = shown.filter((n) => n.kind === "project");
  const others = shown.filter((n) => !["member", "person", "project"].includes(n.kind));

  const at = new Map<string, { x: number; y: number }>();
  const cx = width / 2;
  const cy = height / 2;
  if (you) at.set(you.id, { x: cx, y: cy });
  // spread(n) returns exactly n positions, so every index has a person.
  spread(people.length, height * 0.2, height * 0.8).forEach((y, i) => {
    const p = people[i];
    if (p) at.set(p.id, { x: width * 0.22, y });
  });
  spread(members.length, height * 0.2, height * 0.8).forEach((y, i) => {
    const p = members[i];
    if (p) at.set(p.id, { x: width * 0.78, y });
  });
  spread(projects.length, width * 0.3, width * 0.7).forEach((x, i) => {
    const p = projects[i];
    if (p) at.set(p.id, { x, y: height * 0.12 });
  });
  spread(others.length, width * 0.3, width * 0.7).forEach((x, i) => {
    const p = others[i];
    if (p) at.set(p.id, { x, y: height * 0.9 });
  });

  const nodes: MapNode[] = [];
  for (const n of shown) {
    const p = at.get(n.id);
    if (p) nodes.push({ ...n, x: p.x, y: p.y, you: n === you });
  }
  const edges: MapEdge[] = [];
  for (const e of graph.edges) {
    const a = at.get(e.from);
    const b = at.get(e.to);
    // The team's edges to its members are not drawn.
    if (!a || !b || graph.nodes.find((n) => n.id === e.from)?.kind === "team") continue;
    edges.push({ from: e.from, to: e.to, kind: e.kind, x1: a.x, y1: a.y, x2: b.x, y2: b.y });
  }
  return { nodes, edges };
}

/** The rows the map's side panel shows for a node: what it is, and what it is connected to. */
export function nodeRows(node: GraphNode, graph: KnowledgeGraph): [string, string][] {
  const label = new Map(graph.nodes.map((n) => [n.id, n.label]));
  // The names of what this node is joined to by these kinds of edge, either way round.
  const around = (kinds: GraphEdge["kind"][]) =>
    [
      ...new Set(
        graph.edges
          .filter((e) => kinds.includes(e.kind) && (e.from === node.id || e.to === node.id))
          .map((e) => label.get(e.from === node.id ? e.to : e.from) ?? "")
          .filter(Boolean),
      ),
    ].sort((a, b) => a.localeCompare(b));

  if (node.kind === "member") {
    const pages = graph.edges.filter((e) => e.from === node.id && (e.kind === "owns" || e.kind === "works-on")).length;
    const facts = graph.edges
      .filter((e) => e.kind === "claim" && e.to === node.id)
      .reduce((sum, e) => sum + (e.count ?? 1), 0);
    return [
      ["Pages", `${pages} ${pages === 1 ? "page" : "pages"}`],
      ["Facts", `${facts} ${facts === 1 ? "fact" : "facts"}`],
    ];
  }
  if (node.kind === "person") {
    const rows: [string, string][] = [["Known from", around(["owns"]).join(", ") || "Their owner's AI employee"]];
    const works = around(["link", "company"]);
    if (works.length) rows.push(["Works on", works.join(", ")]);
    return rows;
  }
  if (node.kind === "project") {
    const rows: [string, string][] = [["On the team", around(["works-on"]).join(", ") || "Nobody yet"]];
    const linked = around(["link"]);
    if (linked.length) rows.push(["Linked to", linked.join(", ")]);
    return rows;
  }
  return [["Kind", node.kind === "client" ? "Client" : "Topic"]];
}

// ---- Search --------------------------------------------------------------------------------

/** The first line of a result, shortened to fit a row. */
export function snippet(text: string, max = 160): string {
  const first = text.split("\n")[0]?.trim() ?? "";
  return first.length > max ? `${first.slice(0, max - 1).trimEnd()}…` : first;
}

/** The page a result opens: a section of a wiki page opens that page; anything else opens nothing. */
export function hitPageSlug(hit: KnowledgeHit): string | null {
  if (hit.kind !== "wiki_section") return null;
  const slug = hit.ref.split("#")[0] ?? "";
  return slug || null;
}
