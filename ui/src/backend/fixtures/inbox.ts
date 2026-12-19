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
    title: "Brandt & Co replied about the contract",
    body: "Lena Brandt agreed to the new payment terms and asked for a signed copy by Friday.",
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
    title: "Monday standup moved to 10:30",
    body: "Rowan moved the standup by half an hour. It now overlaps your call with Teo.",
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
    body: "Three meetings today, two invoices still unpaid, and Imani is waiting on your review of the job post.",
    trigger: "Every weekday at 8:00",
    status: "read",
    tainted: false,
    createdAt: NOW - 5 * HOUR,
    deliveredAt: NOW - 5 * HOUR,
  },
  {
    id: "inbox_dentist_reminder",
    family: "reminder",
    title: "Dentist tomorrow at 15:00",
    body: "You asked me to remind you a day before. The clinic is on Hauptstrasse 12.",
    trigger: "A reminder you set",
    status: "read",
    tainted: false,
    createdAt: NOW - 9 * HOUR,
    deliveredAt: NOW - 9 * HOUR,
  },
  {
    id: "inbox_invoice_paid",
    family: "mail",
    title: "Halden Studio paid invoice #1042",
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
    title: "Lisbon fares dropped",
    body: "Return flights for 12 to 16 March are now 186 EUR, down from 240 EUR last week.",
    trigger: "A price you asked me to watch",
    status: "read",
    tainted: false,
    createdAt: NOW - 2 * DAY,
    deliveredAt: NOW - 2 * DAY,
  },
];

// Approvals already answered, newest first.
const HISTORY = [
  {
    _id: "approval_done_1",
    title: "Send email",
    fields: [],
    outcome: "approved",
    decidedAt: NOW - 3 * HOUR,
    result: "Sent",
  },
  {
    _id: "approval_done_2",
    title: "Add calendar event",
    fields: [],
    outcome: "approved",
    decidedAt: NOW - DAY,
    result: "Added",
  },
  {
    _id: "approval_done_3",
    title: "Reply to Halden Studio",
    fields: [],
    outcome: "rejected",
    decidedAt: NOW - 2 * DAY,
  },
];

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
    title: "Reply to Imani about the job post",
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
      field("languages", "English, German"),
      field("birthday", "14 May", "unconfirmed"),
    ],
  },
  {
    section: "contact",
    fields: [field("email addresses", OWNER.email), field("phone", "+49 151 2345 6789", "unconfirmed")],
  },
  {
    section: "places",
    fields: [field("home", "Berlin, Kreuzberg"), field("work", "Northgate Studio, Oranienstrasse 25, Berlin")],
  },
  {
    section: "work",
    fields: [field("organisation", "Northgate Studio"), field("role", "Founder"), field("start date", "March 2021")],
  },
  {
    section: "booking",
    fields: [
      field("seat", "Aisle", "unconfirmed"),
      field("dietary", "Vegetarian"),
      field("loyalty numbers", "Lufthansa Miles & More 9920 1144"),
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

// The wiki: your story, page by page.
const WIKI_PAGES = [
  { slug: "overview", kind: "overview", title: "Overview", version: 6, updatedAt: NOW - 3 * HOUR },
  { slug: "profile", kind: "profile", title: "Profile", version: 4, updatedAt: NOW - DAY },
  { slug: "profile-work", kind: "profile_section", title: "Profile work", version: 3, updatedAt: NOW - DAY },
  { slug: "goals", kind: "goals", title: "Goals", version: 2, updatedAt: NOW - 3 * DAY },
  { slug: "projects", kind: "projects", title: "Projects", version: 5, updatedAt: NOW - 5 * HOUR },
  { slug: "people", kind: "people", title: "People", version: 3, updatedAt: NOW - 2 * DAY },
  { slug: "rowan-diaz", kind: "person", title: "Rowan Diaz", version: 2, updatedAt: NOW - 2 * DAY },
  { slug: "imani-okafor", kind: "person", title: "Imani Okafor", version: 1, updatedAt: NOW - 4 * DAY },
  { slug: "notes", kind: "notes", title: "Notes", version: 1, updatedAt: NOW - 6 * DAY },
];

const WIKI_TEXT: Record<string, string[]> = {
  overview: [
    "Ash Thapa runs Northgate Studio, a small design and engineering studio in Berlin with four people.",
    "## This month\n\nAsh is closing the Brandt & Co contract, hiring a second engineer and planning a trip to Lisbon in March.",
    "## How Ash works\n\nShort emails, no meetings before 9:30, and invoices chased after two weeks.",
  ],
  profile: ["Ash lives in Kreuzberg, speaks English and German, and prefers aisle seats and vegetarian meals."],
  "profile-work": ["Founder of Northgate Studio since March 2021. Reports to nobody; Rowan Diaz leads design."],
  goals: ["- Sign two new clients before the end of the quarter\n- Hire a second engineer\n- Take a week off in March"],
  projects: [
    "## Brandt & Co website\n\nContract in final review. Payment terms agreed on the latest call.",
    "## Engineer hire\n\nJob post drafted by Imani, waiting on Ash's review.",
  ],
  people: ["Rowan Diaz (design lead), Imani Okafor (engineer) and Teo Lindqvist (operations) work with Ash."],
  "rowan-diaz": ["Design lead at Northgate Studio. Runs the Monday standup and owns the Brandt & Co designs."],
  "imani-okafor": ["Engineer at Northgate Studio. Wrote the draft job post for the second engineer role."],
  notes: ["Ash likes the Thursday lunch place on Oranienstrasse and books it for client lunches."],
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

const WIKI_CHANGES = [
  {
    at: NOW - 3 * HOUR,
    cause: "nightly",
    summary: "Added the Brandt & Co payment terms to Projects.",
    pagesTouched: ["projects"],
    pagesReviewed: [],
  },
  {
    at: NOW - DAY,
    cause: "chat",
    summary: "Noted that you prefer aisle seats.",
    pagesTouched: ["profile"],
    pagesReviewed: [],
  },
  {
    at: NOW - 2 * DAY,
    cause: "nightly",
    summary: "Wrote a page for Rowan Diaz.",
    pagesTouched: ["rowan-diaz"],
    pagesReviewed: ["people"],
  },
];

export const QUERIES: Record<string, Answer> = {
  "nudgeControls:state": () => ({ mutedKinds: [] }),
  "a2a:pending": () => ({
    requests: [
      {
        _id: "contact_lena",
        name: "Lena Brandt",
        email: "lena@brandt.co",
        state: "pending_in",
        createdAt: NOW - 4 * HOUR,
      },
    ],
    questions: [],
  }),
  "forYou:summary": () => ({
    timeZone: "Europe/Berlin",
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
