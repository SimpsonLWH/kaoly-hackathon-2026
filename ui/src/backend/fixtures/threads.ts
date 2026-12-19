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

// The AI employee threads: these guide words, then live data from the API (src/backend/live-threads.ts).
const SEEDS: Seed[] = [
  {
    id: "thread_billing",
    title: "Billing chaser: visits not invoiced yet",
    ago: 18 * MINUTE,
    pinned: true,
    said: [
      ["user", "Which finished visits have no invoice yet?"],
      [
        "assistant",
        "I compare finished visits with issued invoices in the Brévane data. The current list is below. Approve or reject each draft here or on Home. On approve, the invoice draft is saved for finance. No invoice or email goes to the customer. Ask me a question in the box below.",
      ],
    ],
  },
  {
    id: "thread_dispatch",
    title: "Dispatch: accepted jobs",
    ago: 2 * HOUR,
    said: [
      ["user", "What happens when a customer accepts a quote?"],
      [
        "assistant",
        "When a customer accepts a quote, I book a slot for the right technician in the Kaoly planning. No message goes to the technician. The accepted jobs are below.",
      ],
    ],
  },
  {
    id: "thread_parts",
    title: "Parts coordinator: jobs waiting for parts",
    ago: 5 * HOUR,
    said: [
      ["user", "Do we need someone to check parts stock?"],
      [
        "assistant",
        "Brévane hires the parts coordinator only when the data shows a need. Its hire status and the planned jobs that wait for a part are below.",
      ],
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
  // The sidebar lists the AI employees in its own section (threads.tsx), so no folder repeats them.
  collections: [] as { id: string; name: string; threadIds: string[] }[],
};

export const LIVE = THREADS.filter((t) => !t.archived);
export const ARCHIVED = THREADS.filter((t) => t.archived);
