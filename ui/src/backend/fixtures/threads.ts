// The threads in the sidebar and what was said in each. The newest sits first, as the sidebar reads them.

import type { MessageDoc, RunDoc, ThreadDoc } from "../data-model";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// One fixed moment, so the relative times on screen ("2h ago") stay the same through a session.
export const NOW = Date.now();

type Seed = {
  id: string;
  title: string;
  ago: number;
  pinned?: boolean;
  archived?: boolean;
  unread?: boolean;
  working?: boolean;
  waiting?: boolean;
  said: [role: "user" | "assistant", text: string][];
};

const SEEDS: Seed[] = [
  {
    id: "thread_invoices",
    title: "Chase the three unpaid invoices",
    ago: 18 * MINUTE,
    pinned: true,
    working: true,
    said: [
      ["user", "Three invoices are past due. Chase them, but keep it friendly. Nothing rude."],
      [
        "assistant",
        "I found three past due:\n\n- **Fieldnotes Co.** — £4,200, 21 days late\n- **Orbit Pay** — £1,850, 9 days late\n- **Brandt Law** — £760, 4 days late\n\nI have drafted a short note for each. The Brandt one is only four days late, so I kept it very light. Want to read them before I send?",
      ],
      ["user", "Show me the Fieldnotes one."],
      [
        "assistant",
        "Here it is:\n\n> Hi Mara, hope the launch went well. Invoice 2041 (£4,200) came due on the 28th. No rush if it is already in the run, just flagging it in case it slipped. Thanks!\n\nI can send it now, or change the tone.",
      ],
    ],
  },
  {
    id: "thread_lisbon",
    title: "Book the Lisbon trip in March",
    ago: 2 * HOUR,
    waiting: true,
    said: [
      ["user", "I need to be in Lisbon the week of the 16th. Flights and a hotel near the old town."],
      [
        "assistant",
        "I have held the best pair I could find:\n\n- **Out** Mon 16 Mar, 07:40 LHR → 10:25 LIS, £118\n- **Back** Fri 20 Mar, 19:05 LIS → 21:50 LHR, £131\n- **Hotel** Casa Mayor, Alfama, 4 nights, £620\n\nThat is £869 all in. The hold runs out in about forty minutes. Shall I book it?",
      ],
    ],
  },
  {
    id: "thread_notes",
    title: "Write up Tuesday's call with Rowan",
    ago: 5 * HOUR,
    unread: true,
    said: [
      ["user", "Turn my call notes into something I can send round."],
      [
        "assistant",
        "Done. Three decisions, two open questions, one thing for Imani:\n\n**Decided**\n1. Ship the new onboarding behind a switch first.\n2. Drop the second survey. It was not earning its place.\n3. Rowan owns the design review on Thursday.\n\n**Open**\n- Do we still need the legacy importer?\n- Who talks to Orbit Pay about the rate change?\n\n**For Imani** — the migration script needs a dry run before Thursday.",
      ],
    ],
  },
  {
    id: "thread_groceries",
    title: "Weekly shop, same as last week",
    ago: 26 * HOUR,
    said: [
      ["user", "Same shop as last week, but swap the oat milk for whole milk and add coffee."],
      [
        "assistant",
        "Basket is ready: 23 items, £61.40, delivery Saturday 09:00 to 10:00. I swapped the oat milk for two litres of whole, and added the Monmouth beans you had in November. Nothing else changed.",
      ],
      ["user", "Perfect, go ahead."],
      ["assistant", "Ordered. You will get the slot confirmation by email in a minute or two."],
    ],
  },
  {
    id: "thread_contract",
    title: "Read the Brandt contract and flag anything odd",
    ago: 2 * DAY,
    said: [
      ["user", "Read this and tell me what I should push back on."],
      [
        "assistant",
        "Two clauses I would push on:\n\n**9.2 — Notice period.** They want 90 days from you and 30 from them. Make it even.\n\n**14.1 — IP assignment.** As written it covers work made *before* the agreement starts. That is too wide. Narrow it to work made under this contract.\n\nThe rest reads normal for this kind of deal.",
      ],
    ],
  },
  {
    id: "thread_standup",
    title: "Monday standup summary",
    ago: 3 * DAY,
    said: [
      ["user", "Summarise the standup thread and tell me what is blocked."],
      [
        "assistant",
        "Blocked: the migration (waiting on Imani's dry run) and the Orbit Pay rate change (waiting on their legal). Everything else moved. Teo closed the two support tickets from Friday.",
      ],
    ],
  },
  {
    id: "thread_dentist",
    title: "Move the dentist to the afternoon",
    ago: 4 * DAY,
    said: [
      ["user", "The dentist is at 9am on the 12th. Move it to an afternoon that week."],
      ["assistant", "Moved to Thursday 14 Mar, 15:30. They confirmed by text. Your calendar is updated."],
    ],
  },
  {
    id: "thread_hiring",
    title: "Draft the engineer job post",
    ago: 6 * DAY,
    said: [
      ["user", "We need a job post for a product engineer. Short, no buzzwords."],
      [
        "assistant",
        "Here is a first pass, 180 words, no buzzwords. I kept the salary band in because you said you wanted it visible. Have a read and tell me what to cut.",
      ],
    ],
  },
  {
    id: "thread_receipts",
    title: "Sort last quarter's receipts",
    ago: 9 * DAY,
    archived: true,
    said: [
      ["user", "Pull the receipts out of my email for Q4 and group them."],
      ["assistant", "41 receipts, £3,812 in total, grouped into travel, software, and meals. The sheet is in your Docs."],
    ],
  },
  {
    id: "thread_birthday",
    title: "Find a present for Rowan",
    ago: 12 * DAY,
    archived: true,
    said: [
      ["user", "Rowan's birthday is in two weeks. Something under £60, not another mug."],
      ["assistant", "Three ideas, all under £60 and none of them a mug. The bookbinding kit is my pick."],
    ],
  },
];

function message(threadId: string, index: number, role: "user" | "assistant", text: string, at: number): MessageDoc {
  return {
    _id: `msg_${threadId}_${index}`,
    _creationTime: at,
    threadId,
    role,
    status: "final",
    text,
    createdAt: at,
    finalAt: at,
    ...(role === "user" ? { authorUserId: "user_ash" } : {}),
  };
}

export const THREADS: ThreadDoc[] = SEEDS.map((seed) => ({
  _id: seed.id,
  _creationTime: NOW - seed.ago,
  title: seed.title,
  archived: seed.archived === true,
  pinned: seed.pinned === true,
  updatedAt: NOW - seed.ago,
  ...(seed.unread ? {} : { lastReadAt: NOW }),
}));

/** Every thread's messages, newest first, as the paged list hands them over. */
export const MESSAGES: Record<string, MessageDoc[]> = Object.fromEntries(
  SEEDS.map((seed) => {
    const start = NOW - seed.ago - seed.said.length * 2 * MINUTE;
    const said = seed.said.map(([role, text], i) => message(seed.id, i, role, text, start + i * 2 * MINUTE));
    return [seed.id, said.reverse()];
  }),
);

/** The latest run of each thread: what drives the working strip and the Stop button. */
export const RUNS: Record<string, RunDoc> = Object.fromEntries(
  SEEDS.map((seed) => {
    const at = NOW - seed.ago;
    const status: RunDoc["status"] = seed.working ? "running" : seed.waiting ? "waiting_approval" : "done";
    const run: RunDoc = {
      _id: `run_${seed.id}`,
      _creationTime: at,
      threadId: seed.id,
      status,
      createdAt: at,
      updatedAt: at,
      startedAt: at,
      ...(status === "done" ? { replySavedAt: at, endedAt: at } : {}),
      ...(seed.working ? { step: "Reading your sent mail" } : {}),
    };
    return [seed.id, run];
  }),
);

export const UNREAD: string[] = SEEDS.filter((s) => s.unread).map((s) => s.id);

export const STATES = SEEDS.filter((s) => s.working || s.waiting).map((s) => ({
  threadId: s.id,
  state: s.working ? "working" : "waiting",
}));

export const FOLDERS = {
  collections: [
    { id: "folder_work", name: "Work", threadIds: ["thread_invoices", "thread_notes", "thread_contract"] },
    { id: "folder_home", name: "Home", threadIds: ["thread_groceries", "thread_dentist"] },
  ],
};

export const LIVE = THREADS.filter((t) => !t.archived);
export const ARCHIVED = THREADS.filter((t) => t.archived);
