// Fixed data for For you and the briefing, served to the real pages in mock mode through serveMockCalls. It is Ash's
// (mock/data.ts and the persona), and it sends nothing: every write is accepted and forgotten.
import { ApiError } from "../request";

type Role = { id: string; label: string };
type Suggestion = {
  id: string;
  kind: "task" | "routine" | "confirm" | "teach" | "connect" | "tune";
  title: string;
  reason: string;
  action: string;
  tags: ("quick" | "routine" | "level")[];
  role: string | null;
  new: boolean;
};
type Prefs = {
  daily: { on: boolean; time: string; topics: ("schedule" | "flags" | "help" | "team" | "jobs")[] };
  weekly: { on: boolean; day: "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat"; time: string };
  roles: string[];
};

const ROLES: Role[] = [
  { id: "course", label: "Course" },
  { id: "shop", label: "Spoke & Sprocket" },
  { id: "flat", label: "Flat" },
];

const SUGGESTIONS: Suggestion[] = [
  {
    id: "s-boiler",
    kind: "task",
    title: "Reply to Mrs Pathak about the boiler window",
    reason: "She wants a time in writing. The engineer said sometime Friday morning.",
    action: "Draft it",
    tags: ["quick"],
    role: "flat",
    new: true,
  },
  {
    id: "s-brief",
    kind: "routine",
    title: "Monday brief",
    reason: "Runs at 8:00 every Monday with your week: the practical, the shifts and the flat.",
    action: "Open it",
    tags: ["routine"],
    role: null,
    new: false,
  },
  {
    id: "s-write-up",
    kind: "confirm",
    title: "Keep Wednesday 6 to 8pm for the lab write-up",
    reason: "It is in your calendar, and the study group clashes with the Thursday shift.",
    action: "Keep it",
    tags: ["quick"],
    role: "course",
    new: true,
  },
  {
    id: "s-mum",
    kind: "teach",
    title: "Mum likes a voice note back, not a text",
    reason: "You sent her a text on Sunday. She answered with a voice note.",
    action: "Remember it",
    tags: ["level"],
    role: null,
    new: false,
  },
  {
    id: "s-bills",
    kind: "connect",
    title: "Connect the bills sheet",
    reason: "Wren keeps the shared bills sheet. Pip can read the broadband due date from it.",
    action: "Connect",
    tags: ["level"],
    role: "flat",
    new: false,
  },
  {
    id: "s-quiet",
    kind: "tune",
    title: "Quieter on Saturday mornings",
    reason: "You have moved three reminders on Saturday mornings, before your shift.",
    action: "Change it",
    tags: ["level"],
    role: null,
    new: false,
  },
];

const PREFS: Prefs = {
  daily: { on: true, time: "07:30", topics: ["schedule", "help"] },
  weekly: { on: true, day: "sun", time: "18:00" },
  roles: ["course", "shop", "flat"],
};

const BRIEFING = {
  id: "b-daily",
  kind: "daily" as const,
  at: Date.parse("2026-11-03T09:30:00Z"),
  title: "Morning, Ash",
  markdown: [
    "Three things wait for your go. Nothing has gone out.",
    "**Today, Monday**\n\n- 8:00 · Monday brief, which Pip has just written\n- Today · Wren's broadband bill is due. Your share is £18.40, and Pip has the bank reference ready",
    "**Waiting for your go**\n\n- Dmitri asked about Thursday. Pip drafted a yes for the 6 to 10pm shift.\n- Mrs Pathak wants a time for the boiler engineer. Pip drafted a two-hour window on Friday morning.\n- Hana asked you to the study group, Thursday 6 to 8pm, library room 3. It clashes with the shift Dmitri is asking you to take. Pip flagged it in the card.",
    "**Coming up**\n\n- Tuesday 6 to 10pm · your shift at the bike shop\n- Wednesday 6 to 8pm · lab report write-up, in your calendar. The report is due Thursday.\n- Friday the 14th, 7:30pm · Joss's birthday dinner at Tbilisi Corner. The table is booked for seven.\n- Sunday 6pm · Mum's call, which Pip put in the calendar",
  ].join("\n\n"),
  help: [
    { label: "Draft the boiler reply", kind: "task" as const, text: "Ask for a two-hour window on Friday morning." },
  ],
};

// The server's filters, as the page sends them: all, quick, routine, level, or role:<id>. `new=1` keeps only new ones.
function filtered(filter: string, onlyNew: boolean): Suggestion[] {
  const match = (s: Suggestion) => {
    if (filter === "all") return true;
    if (filter.startsWith("role:")) return s.role === filter.slice(5);
    return s.tags.includes(filter as Suggestion["tags"][number]);
  };
  return SUGGESTIONS.filter((s) => match(s) && (!onlyNew || s.new));
}

// Where a card's action leads, for the cards whose thread the screen fixture holds.
const ACTS: Record<string, { type: "job"; sessionId: string }> = {
  "s-boiler": { type: "job", sessionId: "t-boiler" },
  "s-brief": { type: "job", sessionId: "t-morning" },
};

// The one fixed answer for each route the For you and briefing pages call.
export async function serveForYou(method: string, path: string, body?: unknown): Promise<unknown> {
  const route = path.split("?")[0] ?? path;
  if (method === "GET" && route === "/v1/assistant/foryou") {
    const query = new URLSearchParams(path.split("?")[1] ?? "");
    return { suggestions: filtered(query.get("filter") ?? "all", query.get("new") === "1"), roles: ROLES };
  }
  if (method === "GET" && route === "/v1/assistant/agent") return { identity: { name: "Pip" } };
  if (method === "GET" && route === "/v1/assistant/rhythm/prefs") return { prefs: PREFS, roles: ROLES };
  if (method === "PUT" && route === "/v1/assistant/rhythm/prefs") return { prefs: { ...PREFS, ...(body as object) } };
  if (method === "POST" && route === "/v1/assistant/foryou/refresh") return { added: 0 };
  // Opening a card's action goes to the thread it is about, where there is one in the fixture; the rest say nothing.
  if (method === "POST" && route.endsWith("/act")) {
    const id = route.split("/")[4] ?? "";
    return ACTS[id] ?? { type: "remembered" };
  }
  if (route.startsWith("/v1/assistant/foryou/")) return {};
  if (method === "POST" && route === "/v1/assistant/briefings/now") return { briefing: BRIEFING };
  if (method === "GET" && route.startsWith("/v1/assistant/briefings/")) return { briefing: BRIEFING };
  if (route.includes("/help/")) return { type: "remembered" };
  // Anything else is not in the fixture: refuse as the live app does, so a page's own catch shows its line.
  throw new ApiError(404, `No mock fixture for ${method} ${route}`);
}

// The same suggestions as the For you page's Convex reads give them (forYou:list, forYou:summary), for the mock's idle client.
export function forYouList(section: string) {
  return filtered(section, false).map((s) => ({ ...s, isNew: s.new, dueAt: null }));
}
export function forYouSummary() {
  return { groups: ROLES.map((r) => ({ role: r.id, count: SUGGESTIONS.filter((s) => s.role === r.id).length })) };
}
