import { ConvexProvider } from "../backend/react";
import { getFunctionName } from "../backend/server";
import { useEffect } from "react";
import type { LibraryRow } from "../content-types";
import { serveMockConvex } from "../data/backend";
import { fakeConvex } from "../data/fake-convex";
import { toRoutine } from "../data/routines";
import { DialogHost } from "../dialogs";
import { switchOnHere } from "../features";
import { Library } from "../library";
import { Palette } from "../palette";
import { Powers } from "../powers";
import type { PowersTab } from "../powers-types";
import { ApiError } from "../request";
import { openPalette } from "../shell";
import { openGetHelp, ShellDialogs } from "../shell-menus";
import { applyTheme } from "../team-settings-model";
import { serveForYou } from "./foryou-data";
import { AppFrame } from "./shell";

// ?mock=library, powers, search and help: the real Library, Powers, search window and Get help dialog over fixed data for Ash, with
// nothing sent anywhere. &theme=light|dark picks the theme. library takes &q= (typed into the search box by hand), &view=grid;
// powers takes &tab=mine|routines|skills|integrations|shared|explore; search takes &q= and opens the window; help takes &menu=1 to
// open the ? menu instead of the dialog.

const NOW = Date.now();
const DAY = 864e5;

const rows: LibraryRow[] = [
  { id: "d1", kind: "doc", title: "Boiler service: what Mrs Pathak was told", at: NOW - 2 * DAY, source: "mine" },
  { id: "d2", kind: "doc", title: "Lab write-up outline", at: NOW - 3 * DAY, source: "mine", collection: "c-course" },
  {
    id: "k1",
    kind: "deck",
    title: "Spoke & Sprocket: summer rota",
    at: NOW - 9 * DAY,
    source: "shared",
    ownerName: "Dmitri",
  },
  {
    id: "r1",
    kind: "recording",
    title: "Study group, Tuesday",
    at: NOW - 6 * DAY,
    source: "thread",
    threadId: "job-study",
  },
  {
    id: "f1",
    kind: "file",
    title: "Tenancy agreement.pdf",
    at: NOW - 40 * DAY,
    source: "mine",
    mime: "application/pdf",
    collection: "c-flat",
  },
  {
    id: "f2",
    kind: "file",
    title: "Rota changes October.xlsx",
    at: NOW - 12 * DAY,
    source: "shared",
    ownerName: "Dmitri",
    mime: "application/vnd.ms-excel",
  },
  {
    id: "g1",
    kind: "file",
    title: "Practical 4 results",
    at: NOW - 1 * DAY,
    source: "mine",
    google: "sheets",
    openUrl: "https://docs.google.com/spreadsheets/d/x",
  },
];
const view = {
  rows,
  suggested: rows.slice(0, 2),
  embed: false,
  collections: [
    { id: "c-course", name: "Course", count: 1, custom: true },
    { id: "c-flat", name: "Flat", count: 1, custom: true },
  ],
};

const iso = (days: number) => new Date(NOW - days * DAY).toISOString();
const doc = (id: string, name: string, description: string, enabled: boolean, icon: string, color: string) => ({
  _id: id,
  _creationTime: NOW - 30 * DAY,
  updatedAt: NOW - 3 * DAY,
  name,
  description,
  enabled,
  currentVersion: 2,
  icon,
  color,
});
const ROUTINES = [
  doc("rt1", "Monday brief", "Your week on one page: the practical, the shifts and the flat.", true, "bolt", "#8b6fd8"),
  doc(
    "rt2",
    "Chase the landlord",
    "Every Thursday, check whether the repair request has an answer.",
    false,
    "bolt",
    "#d4666b",
  ),
  doc("rt3", "Rota check", "When a new rota lands, tell me what clashes with my course.", true, "bolt", "#4fb86e"),
];
const STOCK = [
  {
    slug: "evening-wrap",
    name: "Evening wrap-up",
    description: "At 6pm, what is still open and what can wait.",
    icon: "bolt",
    onByDefault: false,
    enabled: false,
  },
  {
    slug: "unanswered",
    name: "Unanswered mail",
    description: "Every morning, mail you have not replied to for two days.",
    icon: "bolt",
    onByDefault: false,
    enabled: false,
  },
];
const SKILLS = [
  {
    id: "sk1",
    name: "Polite chaser",
    description: "How to word a second reminder without sounding cross.",
    body: "",
    files: [],
    createdAt: iso(20),
    updatedAt: iso(20),
  },
];
const APPS = ["Gmail", "Google Calendar", "Slack", "Notion"].map((name, i) => ({
  id: `i${i}`,
  name,
  status: i < 2 ? "connected" : "available",
  reason: null,
  docsUrl: "https://example.com",
  description: `${name} for Pemblo.`,
  popular: true,
  app: name.toLowerCase(),
}));

async function serve(method: string, path: string, body?: unknown): Promise<unknown> {
  const route = (path.split("?")[0] ?? path).replace("/v1/assistant/powers", "");
  if (method === "GET" && route === "/routines")
    return {
      routines: ROUTINES.map((d) => ({
        ...toRoutine(d),
        createdAt: d._creationTime,
        updatedAt: d.updatedAt,
      })),
    };
  if (method === "GET" && route === "/skills") return { skills: SKILLS };
  if (method === "GET" && route === "/integrations") return { integrations: APPS };
  if (method === "GET" && route === "/mcp") return { servers: [] };
  if (method === "GET" && route === "/bundles") return { bundles: [] };
  if (method === "GET" && route === "/library") return { routines: [] };
  if (method === "GET" && route === "/shared") return { withMe: [], explore: [] };
  if (path.startsWith("/v1/assistant/powers/")) throw new ApiError(404, `No mock fixture for ${method} ${route}`);
  return serveForYou(method, path, body);
}

const HITS = [
  {
    kind: "message",
    threadId: "job-boiler",
    threadTitle: "Boiler, Mrs Pathak",
    archived: false,
    messageId: "m1",
    role: "assistant",
    snippet: "The engineer said sometime Friday morning.",
    at: NOW - DAY,
  },
  {
    kind: "thread",
    threadId: "job-study",
    threadTitle: "Study group, Hana",
    archived: false,
    snippet: "",
    at: NOW - 2 * DAY,
  },
];
const PEOPLE = [
  {
    name: "Dmitri",
    slug: "dmitri",
    description: "Works the Thursday shift at Spoke & Sprocket",
    email: "dmitri@example.com",
    sources: ["wiki"],
  },
  { name: "Mrs Pathak", slug: "gwen", description: "Landlady, the flat", sources: ["wiki"] },
];

// A mirror fixture for side-by-sides (dev only): `&fixture=local` reads { recents: [{ kind: "thread" | "doc", title }] }, newest
// first, from localStorage "pemblo.mock-fixture", so the search's Recents can carry the same titles as a reference shot.
// Nothing in it is committed.
type FixtureRecent = { kind: "thread" | "doc"; title: string };
export function recentsFixture(raw: string | null): { threads: unknown[]; files: LibraryRow[] } | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const list = (parsed as { recents?: unknown }).recents;
  if (!Array.isArray(list)) return null;
  const items = list.filter(
    (r): r is FixtureRecent =>
      typeof r === "object" &&
      r !== null &&
      typeof (r as FixtureRecent).title === "string" &&
      ["thread", "doc"].includes((r as FixtureRecent).kind),
  );
  const at = (i: number) => NOW - (i + 1) * 60_000;
  return {
    threads: items
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => r.kind === "thread")
      .map(({ r, i }) => ({ _id: `fx-t${i}`, _creationTime: at(i), updatedAt: at(i), title: r.title })),
    files: items
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => r.kind === "doc")
      .map(({ r, i }) => ({
        id: `fx-d${i}`,
        kind: "doc" as const,
        title: r.title,
        at: at(i),
        source: "mine" as const,
      })),
  };
}

function install(theme: string | null, fixture: ReturnType<typeof recentsFixture> = null) {
  if (theme === "light" || theme === "dark") applyTheme(theme);
  for (const f of ["help", "feedback", "search"] as const) {
    try {
      switchOnHere(f as never);
    } catch {
      /* not a feature on this build */
    }
  }
  const handlers = {
    "library:list": (a: Record<string, unknown>) => {
      const q = String(a.q ?? "").toLowerCase();
      const t = a.type ? String(a.type) : "";
      const c = a.collection ? String(a.collection) : "";
      const src = a.source ? String(a.source) : "";
      return {
        ...view,
        ...(fixture ? { suggested: fixture.files } : {}),
        rows: rows.filter(
          (r) =>
            (!q || r.title.toLowerCase().includes(q)) &&
            (!t || r.kind === t) &&
            (!c || r.collection === c) &&
            (!src || r.source === src),
        ),
      };
    },
    ...(fixture ? { "threads:list": () => fixture.threads } : {}),
    "search:all": () => ({ page: HITS, isDone: true, continueCursor: "" }),
    "searchContent:pagesAndContent": () => ({
      pages: [{ slug: "work", title: "Work", snippet: "Shifts at Spoke & Sprocket, Thursday and Saturday." }],
      content: [{ claimId: "n1", snippet: "Mum likes a voice note back, not a text." }],
    }),
    "routines:list": () => ({
      page: ROUTINES,
      isDone: true,
      continueCursor: "",
    }),
    "stockRoutines:list": () => STOCK,
    "peoplePage:list": () => ({ people: PEOPLE }),
  } as Record<string, (a: Record<string, unknown>) => unknown>;
  const fake = fakeConvex(handlers);
  const c = fake.client as unknown as {
    query: (ref: never, args: Record<string, unknown>) => Promise<unknown>;
    action: () => Promise<unknown>;
    mutation: () => Promise<unknown>;
  };
  c.query = (ref, args) => Promise.resolve(handlers[getFunctionName(ref)]?.(args ?? {}) ?? []);
  c.action = () => Promise.resolve(0);
  c.mutation = () => Promise.resolve(null);
  serveMockConvex(fake.client);
  return fake.client;
}

export function ContentMock({ params }: { params: URLSearchParams }) {
  const mock = params.get("mock");
  const client = install(
    params.get("theme"),
    params.get("fixture") === "local" ? recentsFixture(localStorage.getItem("pemblo.mock-fixture")) : null,
  );
  useEffect(() => {
    if (mock === "search") openPalette();
    if (mock === "help") openGetHelp();
  }, [mock]);
  return (
    <ConvexProvider client={client}>
      <AppFrame>
        <DialogHost />
        <ShellDialogs />
        {mock === "library" && <Library />}
        {mock === "powers" && <Powers tab={(params.get("tab") ?? "mine") as PowersTab} />}
        {mock === "search" && <Palette />}
        {mock === "help" && null}
      </AppFrame>
    </ConvexProvider>
  );
}

export { serve as serveContent };
