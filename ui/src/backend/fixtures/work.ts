// A thread, Powers, Team and Content. Everything here is made up.

import { OWNER, TEAM, TEAMMATES } from "./people";

type Args = Record<string, unknown>;
type Answer = (args: Args) => unknown;

const NOW = Date.now();
const HOUR = 36e5;
const DAY = 864e5;

const ME = { userId: OWNER._id, name: OWNER.name };

// ---- One thread ----

// Threads you share with teammates; every other thread is only yours.
const SHARED: Record<string, { userId: string; name: string }[]> = {
  thread_notes: [{ userId: "user_rowan", name: "Rowan Diaz" }],
  thread_hiring: [
    { userId: "user_imani", name: "Imani Okafor" },
    { userId: "user_teo", name: "Teo Lindqvist" },
  ],
};

function members(args: Args) {
  const others = SHARED[String(args.threadId)] ?? [];
  return { creator: ME, members: others, invited: [], isCreator: true, autoShare: false, mode: "auto" };
}

// ---- Powers ----

const routine = (
  id: string,
  name: string,
  description: string,
  enabled: boolean,
  color: string,
  daysOld: number,
  updatedHoursAgo: number,
) => ({
  _id: id,
  _creationTime: NOW - daysOld * DAY,
  updatedAt: NOW - updatedHoursAgo * HOUR,
  name,
  description,
  enabled,
  currentVersion: 3,
  icon: "bolt",
  color,
});

export const ROUTINES = [
  routine(
    "routine_brief",
    "Morning brief",
    "At 7:30 on weekdays, today's meetings, mail that needs an answer and anything due.",
    true,
    "#8b6fd8",
    60,
    3,
  ),
  routine(
    "routine_invoices",
    "Chase unpaid invoices",
    "Every Monday, find invoices more than 14 days overdue and draft a polite reminder for each.",
    true,
    "#d4666b",
    40,
    26,
  ),
  routine(
    "routine_receipts",
    "File receipts",
    "When a receipt lands in Gmail, save it to the Receipts folder in Drive and log the amount.",
    true,
    "#4fb86e",
    32,
    50,
  ),
  routine(
    "routine_weekly",
    "Friday wrap-up",
    "Friday at 5pm, what got done this week, what slipped and what is first on Monday.",
    false,
    "#e0a43b",
    18,
    120,
  ),
];

const STOCK = [
  {
    slug: "evening-wrap",
    name: "Evening wrap-up",
    description: "At 6pm, what is still open and what can wait until tomorrow.",
    icon: "bolt",
    onByDefault: false,
    enabled: false,
  },
  {
    slug: "unanswered-mail",
    name: "Unanswered mail",
    description: "Every morning, mail you have not replied to in two days.",
    icon: "bolt",
    onByDefault: false,
    enabled: false,
  },
  {
    slug: "meeting-prep",
    name: "Meeting prep",
    description: "An hour before each meeting, who is coming and what you last said to them.",
    icon: "bolt",
    onByDefault: true,
    enabled: false,
  },
  {
    slug: "travel-watch",
    name: "Travel watch",
    description: "The day before a trip, check-in times, the weather and your bookings in one place.",
    icon: "bolt",
    onByDefault: false,
    enabled: false,
  },
];

const card = (
  slug: string,
  name: string,
  kind: string,
  status: "available" | "soon",
  category: string,
  blurb: string,
  accounts = 0,
) => ({ slug, name, kind, status, category, blurb, accounts, connected: accounts > 0 });

const CATALOG = [
  card("google", "Google", "google", "available", "Productivity", "Mail, calendar, Drive, Docs and contacts", 2),
  card("text", "Text messages", "messaging", "available", "Communication", "Text Pip from your phone", 1),
  card("slack", "Slack", "messaging", "available", "Communication", "Read and send messages", 1),
  card("microsoft", "Outlook", "microsoft", "soon", "Communication", "Outlook mail and calendar"),
  card("whatsapp", "WhatsApp", "messaging", "soon", "Communication", "Message Pip on WhatsApp"),
  card("notion", "Notion", "direct", "soon", "Productivity", "Pages and databases"),
  card("linear", "Linear", "direct", "soon", "Productivity", "Issues and projects"),
  card("github", "GitHub", "direct", "soon", "Engineering & Data", "Repositories and pull requests"),
];

// ---- Team ----

const TEAM_ID = TEAM._id;
const COLOR = "#5cc16b";

const PEOPLE = TEAMMATES.map((p, i) => ({
  userId: p.userId,
  name: p.name,
  email: p.email,
  role: p.role,
  joinedAt: TEAM.createdAt + i * 3 * DAY,
}));

const FEED = [
  { id: "a1", kind: "join_requested", role: null, at: NOW - 2 * HOUR, actorName: "Lena Hart", targetName: null },
  { id: "a2", kind: "joined", role: null, at: NOW - 3 * DAY, actorName: "Teo Lindqvist", targetName: null },
  {
    id: "a3",
    kind: "role_changed",
    role: "admin",
    at: NOW - 6 * DAY,
    actorName: "Ash Thapa",
    targetName: "Rowan Diaz",
  },
  { id: "a4", kind: "joined", role: null, at: NOW - 9 * DAY, actorName: "Imani Okafor", targetName: null },
  { id: "a5", kind: "created", role: null, at: TEAM.createdAt, actorName: "Ash Thapa", targetName: null },
];

const ASKING = [
  {
    requestId: "request_lena",
    userId: "user_lena",
    name: "Lena Hart",
    email: "lena@northgate.studio",
    requestedAt: NOW - 2 * HOUR,
  },
];

const FLOORS: [string, string, string][] = [
  ["access.manage", "admin", "admin"],
  ["access.read", "member", "member"],
  ["connection.manage", "member", "member"],
  ["domain.associate", "admin", "admin"],
  ["member.approve_request", "admin", "admin"],
  ["member.invite", "admin", "admin"],
  ["team_routine.create", "member", "member"],
  ["team_routine.share", "admin", "owner"],
  ["skill.create", "admin", "admin"],
];

const NOTES = [
  {
    id: "note_1",
    text: "Client calls go on the shared calendar, never a personal one.",
    at: NOW - 2 * DAY,
    by: { userId: "user_rowan", name: "Rowan Diaz" },
    shared: true,
    canRemove: true,
  },
  {
    id: "note_2",
    text: "Invoices go out on the 1st and are due in 30 days.",
    at: NOW - 5 * DAY,
    by: ME,
    shared: true,
    canRemove: true,
  },
  {
    id: "note_3",
    text: "Brand files live in Drive > Northgate > Brand, updated each quarter.",
    at: NOW - 11 * DAY,
    by: { userId: "user_imani", name: "Imani Okafor" },
    shared: false,
    canRemove: true,
  },
];

const TEAM_CHATS = [
  { _id: "team_chat_launch", title: "Spring site launch plan", updatedAt: NOW - 40 * 60_000, pinned: true },
  { _id: "team_chat_rota", title: "Holiday cover for December", updatedAt: NOW - 5 * HOUR, pinned: false },
  { _id: "team_chat_supplier", title: "Orbit Pay rate change", updatedAt: NOW - 2 * DAY, pinned: false },
  { _id: "team_chat_offsite", title: "January offsite ideas", updatedAt: NOW - 6 * DAY, pinned: false },
];

const ACCOUNTS = [
  {
    connectionId: "connection_studio",
    accountEmail: "studio@northgate.studio",
    mode: "all",
    userIds: [],
    status: "active",
  },
  {
    connectionId: "connection_billing",
    accountEmail: "billing@northgate.studio",
    mode: "restricted",
    userIds: [OWNER._id, "user_teo"],
    status: "active",
  },
].map((a) => ({ ...a, provider: "google", products: ["gmail", "calendar", "drive"], canUse: true, canManage: true }));

const ABILITIES = [
  "member.invite",
  "access.read",
  "member.approve_request",
  "domain.associate",
  "access.manage",
  "connection.manage",
  "team.manage",
  "audit_log.read",
  "billing.manage",
];

const TEAM_ROUTINES = [
  {
    routineId: "team_routine_recap",
    name: "Weekly client recap",
    description: "Every Friday, a short note on each client project: what moved and what is blocked.",
    installable: true,
  },
  {
    routineId: "team_routine_calls",
    name: "Call notes to Drive",
    description: "After each client call, file the notes in the client's folder.",
    installable: true,
  },
];

export const QUERIES: Record<string, Answer> = {
  // One thread.
  "threadMembers:members": members,
  "followUps:list": () => [],
  "reactions:forThread": () => [],
  "browserPrompts:pending": () => [],

  // Powers.
  "routines:list": () => ({ page: ROUTINES, isDone: true, continueCursor: "" }),
  "stockRoutines:list": () => STOCK,
  "integrations:catalog": () => CATALOG,

  // Team.
  "teams:listMine": () => [{ teamId: TEAM_ID, name: TEAM.name, role: "owner", color: COLOR, logoUrl: null }],
  "teams:members": () => PEOPLE,
  "teams:details": () => ({
    teamId: TEAM_ID,
    name: TEAM.name,
    role: "owner",
    abilities: ABILITIES,
    memberCount: PEOPLE.length,
    maxMembers: 50,
    autoConnect: true,
    description: "Brand and product design for small companies.",
    color: COLOR,
    logoUrl: null,
  }),
  "teams:pendingInvites": () => [
    { inviteId: "invite_mo", email: "mo@northgate.studio", role: "member", expiresAt: NOW + 10 * DAY },
  ],
  "orgs:mine": () => ({ state: "none" }),
  "teamsJoin:joinable": () => [],
  "teamsJoin:joinSettings": () => ({ policy: "request", domains: ["northgate.studio"] }),
  "teamsJoin:listRequests": () => ASKING,
  "teamsJoin:listRequestsAwaitingMyReview": () => ASKING.map((r) => ({ ...r, teamId: TEAM_ID, teamName: TEAM.name })),
  "teamsConnections:listForTeam": () => ACCOUNTS,
  "teamsAccess:rules": () => FLOORS.map(([ability, defaultRole, currentRole]) => ({ ability, defaultRole, currentRole })),
  "teamMemory:facts": () => NOTES,
  "teamBilling:overview": () => ({ plan: "team", planName: "Team", seats: PEOPLE.length, pickPlan: "Change plan", plans: [] }),
  "teamsAdmin:setup": () => ({
    steps: [
      { step: "profile", done: true },
      { step: "invite", done: true },
      { step: "join_policy", done: true },
      { step: "account", done: true },
      { step: "access", done: false },
    ],
    allDone: false,
    dismissed: false,
  }),
  "teamsAdmin:health": () => ({
    members: PEOPLE.length,
    versions: [{ version: "2.14.0", count: 3 }, { version: "2.13.2", count: 1 }],
    newestVersion: "2.14.0",
    unknownVersion: 0,
    behind: [{ name: "Teo Lindqvist", version: "2.13.2" }],
    failedJobs: 0,
    failedJobsCapped: false,
    connectionsNeedingReconnect: 0,
  }),
  "teamRoutines:list": () => TEAM_ROUTINES,
  "teamRoutineInstalls:mine": () => [{ templateId: "team_routine_calls" }],
  // Billing.
  "credits:balance": () => ({ plan: "team", credits: 3200, monthCredits: 5000, usedCredits: 1800, promoCredits: 0 }),
  "credits:trialStatus": () => null,
  "billing:packs": () => [
    { slug: "small", name: "1,000 credits", priceCents: 1000, credits: 1000 },
    { slug: "large", name: "5,000 credits", priceCents: 4500, credits: 5000 },
  ],
  "threads:listTeam": () => ({ page: TEAM_CHATS, isDone: true, continueCursor: "" }),
};

export const LISTS: Record<string, (args: Args) => unknown[]> = {
  "routines:list": () => ROUTINES,
  "threads:listTeam": () => TEAM_CHATS,
  "teams:membersPage": () => PEOPLE,
  "teamsJoin:activity": () => FEED,
  "teamsAudit:audit": () => FEED.map((f) => ({ ...f, detail: null })),
};

export const WRITES: Record<string, Answer> = {
  "stockRoutines:turnOn": () => ({ routineId: ROUTINES[0]?._id }),
  "teamRoutineInstalls:install": () => ({ installId: "install_1", routineId: ROUTINES[0]?._id }),
};
