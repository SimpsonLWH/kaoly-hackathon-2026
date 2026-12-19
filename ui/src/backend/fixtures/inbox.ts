// The inbox, For you, your profile and the wiki. Everything here is made up.

import { OWNER } from "./people";

type Args = Record<string, unknown>;
type Answer = (args: Args) => unknown;

const NOW = Date.now();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// The inbox: what Pip noticed in mail and the calendar, newest first.
const INBOX = [
  {
    id: "inbox_brandt_reply",
    family: "mail",
    title: "A Paris bakery asked for a freezer repair",
    body: "The bakery's freezer stopped overnight. Tom drafted the quote and waits for your approval.",
    trigger: "A reply in a thread you asked me to watch",
    status: "unread",
    tainted: true,
    mailId: "mail_brandt_1",
    createdAt: NOW - 25 * MIN,
    deliveredAt: NOW - 25 * MIN,
  },
  {
    id: "inbox_standup_moved",
    family: "calendar",
    title: "Paris planning meeting moved to 10:30",
    body: "The operations director moved the planning meeting by half an hour. It now overlaps your call with Lyon.",
    trigger: "A change to an event you are going to",
    status: "unread",
    tainted: false,
    createdAt: NOW - 2 * HOUR,
    deliveredAt: NOW - 2 * HOUR,
  },
  {
    id: "inbox_morning_brief",
    family: "brief",
    title: "Your morning brief",
    body: "Three quotes wait for approval, €3.44M of invoices is unpaid, and the CFO waits for your review of the cash note.",
    trigger: "Every weekday at 8:00",
    status: "read",
    tainted: false,
    createdAt: NOW - 5 * HOUR,
    deliveredAt: NOW - 5 * HOUR,
  },
  {
    id: "inbox_dentist_reminder",
    family: "reminder",
    title: "Safeguard plan review tomorrow at 15:00",
    body: "You asked me to remind you a day before. The administrator wants the cash forecast first.",
    trigger: "A reminder you set",
    status: "read",
    tainted: false,
    createdAt: NOW - 9 * HOUR,
    deliveredAt: NOW - 9 * HOUR,
  },
  {
    id: "inbox_invoice_paid",
    family: "mail",
    title: "A Lyon customer paid invoice #1042",
    body: "The payment of 2,400 EUR arrived. Two invoices are still open.",
    trigger: "A payment you were waiting for",
    status: "read",
    tainted: true,
    mailId: "mail_halden_1",
    createdAt: NOW - DAY - 3 * HOUR,
    deliveredAt: NOW - DAY - 3 * HOUR,
  },
  {
    id: "inbox_lisbon_flights",
    family: "other",
    title: "Refrigerant memo is ready",
    body: "The 2026 refrigerant memo lists the charges that Lyon has not logged.",
    trigger: "A price you asked me to watch",
    status: "read",
    tainted: false,
    createdAt: NOW - 2 * DAY,
    deliveredAt: NOW - 2 * DAY,
  },
];

// Approvals already answered, newest first.
const HISTORY: { _id: string; title: string; fields: never[]; outcome: string; decidedAt: number; result?: string }[] = [];

// For you: suggestions, each in one section.
const FOR_YOU = [
  {
    id: "fy_chase_invoices",
    kind: "task",
    title: "Chase the two unpaid invoices",
    reason: "Invoices #1038 and #1040 are 14 days past due.",
    action: "Draft reminders",
    tags: ["quick"],
    role: null,
    dueAt: NOW + DAY,
    isNew: true,
  },
  {
    id: "fy_reply_imani",
    kind: "task",
    title: "Reply to the CFO about the cash note",
    reason: "She asked for your review on Tuesday and is waiting.",
    action: "Open the draft",
    tags: ["quick"],
    role: null,
    dueAt: null,
    isNew: true,
  },
  {
    id: "fy_weekly_digest",
    kind: "routine",
    title: "A Friday summary of open client threads",
    reason: "You check the same five client threads every Friday afternoon.",
    action: "Set it up",
    tags: ["routine"],
    role: null,
    dueAt: null,
    isNew: false,
  },
  {
    id: "fy_receipts",
    kind: "routine",
    title: "File receipts into the expenses folder",
    reason: "Twelve receipts arrived by email this month.",
    action: "Set it up",
    tags: ["routine"],
    role: null,
    dueAt: null,
    isNew: false,
  },
  {
    id: "fy_confirm_seat",
    kind: "confirm",
    title: "Do you prefer an aisle seat?",
    reason: "Your last four bookings were aisle seats.",
    action: "Yes, remember it",
    tags: ["level"],
    role: null,
    dueAt: null,
    isNew: false,
  },
  {
    id: "fy_connect_calendar",
    kind: "connect",
    title: "Connect your work calendar",
    reason: "Then I can plan around meetings that are not on your personal calendar.",
    action: "Connect",
    tags: ["level"],
    role: null,
    dueAt: null,
    isNew: false,
  },
];

function forYouSection(section: unknown) {
  if (section === "tasks") return FOR_YOU.filter((i) => i.kind === "task");
  if (section === "routines") return FOR_YOU.filter((i) => i.kind === "routine");
  if (section === "level-up") return FOR_YOU.filter((i) => i.tags.includes("level"));
  return FOR_YOU;
}

// Your profile, section by section.
const field = (key: string, value: string, state: "confirmed" | "unconfirmed" = "confirmed", version = 1) => ({
  key,
  state,
  fieldVersion: version,
  value,
});

const PROFILE = [
  {
    section: "basics",
    fields: [
      field("name", OWNER.name),
      field("preferred name", "Ash"),
      field("languages", "English, French"),
      field("birthday", "14 May", "unconfirmed"),
    ],
  },
  {
    section: "contact",
    fields: [field("email addresses", OWNER.email), field("phone", "+33 6 12 34 56 78", "unconfirmed")],
  },
  {
    section: "places",
    fields: [field("home", "Paris"), field("work", "Brévane, Gennevilliers")],
  },
  {
    section: "work",
    fields: [field("organisation", "Brévane"), field("role", "Owner"), field("start date", "March 2021")],
  },
  {
    section: "booking",
    fields: [
      field("seat", "Aisle", "unconfirmed"),
      field("dietary", "Vegetarian"),
      field("loyalty numbers", "None saved"),
    ],
  },
  {
    section: "style",
    fields: [
      field("greeting", "Hi"),
      field("informal sign-off", "Cheers, Ash"),
      field("formal sign-off", "Best regards, Ash Thapa"),
      field("formality", "Friendly and direct"),
    ],
  },
  {
    section: "preferences",
    fields: [
      field("writing", "Short emails, no exclamation marks"),
      field("standing_rules", "Never book meetings before 9:30", "unconfirmed"),
    ],
  },
].map((s) => ({ ...s, unconfirmed: s.fields.filter((f) => f.state !== "confirmed").length }));

// The wiki: the company brain, page by page. The live app reads /api/wiki instead (ui/src/data/wiki.ts).
const WIKI_PAGES = [
  { slug: "overview", kind: "overview", title: "Overview", version: 1, updatedAt: NOW - 3 * HOUR },
];

const WIKI_TEXT: Record<string, string[]> = {
  overview: [
    "Brévane installs, maintains and repairs commercial refrigeration and professional kitchens in Île-de-France and the Lyon area.",
  ],
};

function wikiPage(args: Args) {
  const row = WIKI_PAGES.find((p) => p.slug === String(args.slug));
  if (!row) return null;
  const blocks = (WIKI_TEXT[row.slug] ?? []).map((text, i) => ({
    id: `${row.slug}_b${i}`,
    version: 1,
    state: "text",
    text,
    ownerEdited: false,
    hasSources: false,
  }));
  const links = WIKI_PAGES.filter((p) => p.slug !== row.slug)
    .slice(0, 3)
    .map((p) => p.slug);
  return { ...row, blocks, next: null, linksOut: links, linksHere: links.slice(0, 2) };
}

const WIKI_CHANGES: unknown[] = [];

export const QUERIES: Record<string, Answer> = {
  "nudgeControls:state": () => ({ mutedKinds: [] }),
  "a2a:pending": () => ({
    requests: [],
    questions: [],
  }),
  "forYou:summary": () => ({
    timeZone: "Europe/Paris",
    groups: [{ role: null, count: FOR_YOU.length }],
    total: FOR_YOU.length,
    unseen: FOR_YOU.filter((i) => i.isNew).length,
    working: false,
    done: { count: 1, items: [{ id: "fy_done_1", title: "Booked the Thursday client lunch", result: "Booked" }] },
  }),
  "memoryProfile:page": () => PROFILE,
  "memoryProgress:gettingToKnow": () => false,
  "memoryWiki:pages": () => WIKI_PAGES,
  "memoryWiki:page": wikiPage,
  "memoryWiki:changes": () => WIKI_CHANGES,
  "retryParked:mine": () => [],
};

export const LISTS: Record<string, (args: Args) => unknown[]> = {
  "inbox:list": () => INBOX,
  "approvals:history": () => HISTORY,
  "forYou:list": (args) => forYouSection(args.section),
};

export const WRITES: Record<string, Answer> = {
  "inbox:markAllRead": () => ({ more: false }),
};
