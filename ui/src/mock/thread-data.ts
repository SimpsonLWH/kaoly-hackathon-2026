// Ash's threads for the landing demo's real thread screens (Job, Threads). These fixtures replace the live reads only in mock
// mode, through ThreadDataProvider. The actions send nothing: every press on the demo is a fixed state.
// Invented names throughout.

import type { ApprovalCardData } from "../data/approvals";
import type { ServerDraft } from "../data/server-draft";
import type { ThreadDataSource } from "../data/thread-source";
import type { ThreadHome, ThreadRow } from "../threads-types";
import type { Session } from "../types";
import { DEMO_THREAD_ID, demoActions, demoCards, demoHelpers, demoSession, useDemoState } from "./demo-thread";

const NOW = Date.UTC(2026, 10, 2, 9, 30);

const rows: ThreadRow[] = [
  {
    id: "t-morning",
    title: "Morning brief",
    status: "waiting",
    task: false,
    startedBy: "pip",
    members: ["ash", "pip"],
    updatedAt: NOW,
    unread: 1,
    preview: "Three things wait for your go.",
    collections: [],
    pinned: true,
  },
  {
    id: "t-swap",
    title: "Shift swap with Dmitri",
    status: "waiting",
    task: true,
    startedBy: "dmitri",
    members: ["ash", "dmitri"],
    updatedAt: NOW - 3_600_000,
    unread: 0,
    preview: "He asked on Sunday night.",
    collections: [],
  },
  {
    id: "t-study",
    title: "Study group, Hana",
    status: "waiting",
    task: true,
    startedBy: "hana",
    members: ["ash", "hana"],
    updatedAt: NOW - 7_200_000,
    unread: 0,
    preview: "Thursday, 6 to 8pm, library room 3.",
    collections: [],
  },
  {
    id: "t-lab",
    title: "Lab report, due Thursday",
    status: "done",
    task: false,
    startedBy: "pip",
    members: ["ash", "pip"],
    updatedAt: NOW - 86_400_000,
    unread: 0,
    preview: "Write-up block booked for Wednesday.",
    collections: [],
  },
  {
    id: "t-boiler",
    title: "Boiler, Mrs Pathak",
    status: "waiting",
    task: true,
    startedBy: "gwen",
    members: ["ash", "gwen"],
    updatedAt: NOW - 7_200_000,
    unread: 0,
    preview: "Engineer sometime Friday.",
    collections: [],
  },
];

const HOME: ThreadHome = {
  main: "t-morning",
  filter: "all",
  threads: rows,
  collections: [],
  counts: { all: rows.length, tasks: 2, unread: 1, unreadMessages: 1, needYou: 3 },
};

const MORNING: Session = {
  id: "t-morning",
  startedBy: "pip",
  text: "Morning brief",
  members: ["ash", "pip"],
  status: "done",
  messages: [
    {
      id: "m-morning",
      author: "pip",
      kind: "said",
      text: "Morning, Ash. Three things wait for your go. Nothing has gone out.",
      at: NOW,
    },
  ],
} as unknown as Session;

// Hana's study group thread: Ash asks for a short reply, and Pip drafts it. The real thread view shows it in Say it once.
const HANA: Session = {
  id: "t-hana",
  startedBy: "ash",
  text: "Study group, Hana",
  names: { ash: "Ash", pip: "Pip" },
  members: ["ash", "pip"],
  status: "done",
  messages: [
    {
      id: "h1",
      author: "ash",
      kind: "said",
      text: "Tell Hana I can do the study group, but not Thursday.",
      at: NOW,
    },
    { id: "h2", author: "pip", kind: "said", text: "Drafted. It's waiting for your go.", at: NOW },
    { id: "h3", author: "ash", kind: "said", text: "Shorter, please.", at: NOW },
    {
      id: "h4",
      author: "pip",
      kind: "said",
      text: "Done. I'll keep Hana's replies this short from now on.",
      at: NOW,
    },
  ],
} as unknown as Session;

// Mrs Pathak's thread: the boiler window. Pip has drafted the reply, and it waits for Ash's go.
const BOILER: Session = {
  id: "t-boiler",
  startedBy: "pip",
  text: "Boiler, Mrs Pathak",
  members: ["ash", "pip"],
  status: "done",
  messages: [
    {
      id: "m-boiler",
      author: "pip",
      kind: "said",
      text: "Mrs Pathak says the engineer is coming sometime Friday morning. I've drafted a reply asking for a two-hour window. It waits for your go.",
      at: NOW,
    },
  ],
} as unknown as Session;

// Dmitri's reply, waiting for Ash's go in the morning thread. Built the way the app's approval card reads it.
const SWAP_CARD = {
  _id: "a-swap",
  runId: "run-swap",
  threadId: "t-morning",
  alsoThreadId: null,
  tool: "send",
  title: "Reply to Dmitri about the shift swap",
  input: {},
  fields: [
    { path: [{ key: "to" }], type: "string", value: "Dmitri <dmitri@spokeandsprocket.example>" },
    { path: [{ key: "subject" }], type: "string", value: "Thursday shift" },
    { path: [{ key: "body" }], type: "string", value: "Hi Dmitri, yes, I can take your Thursday 6 to 10pm shift." },
  ],
  notSent: true,
  canAlwaysAllow: false,
  agentKey: "default",
  why: {
    kind: "reading" as const,
    context: "Dmitri asked on Sunday night. He needs an answer by noon.",
    suspicious: false,
  },
  flags: [],
  subagent: false,
  bundleId: null,
  expiresAt: NOW + 86_400_000,
} as unknown as ApprovalCardData;

// The actions are fixed: each one resolves and changes nothing outside the page.
const noop = async () => undefined;
// The demo thread's one action that does something: approving a draft marks it Sent in the thread (mock data only).
const DEMO_ACTIONS = new Proxy(
  {
    decide: async (id: string, approve: boolean) => {
      if (approve) demoActions.approve(id);
    },
  },
  { get: (target, key) => (key in target ? target[key as keyof typeof target] : noop) },
) as unknown as ThreadDataSource["actions"];

// No draft is kept in the demo: saving does nothing.
const NO_DRAFT: ServerDraft = { value: null, save: () => undefined, clear: () => undefined };

export const ASH_THREAD_DATA: ThreadDataSource = {
  useServerDraft: () => NO_DRAFT,
  useThreadApprovals: (threadId) => {
    const demo = useDemoState();
    if (threadId === DEMO_THREAD_ID) return demoCards(demo);
    return threadId === "t-morning" ? [SWAP_CARD] : [];
  },
  useThreadQuestions: () => ({ cards: [], unreadable: 0 }),
  useThreadReconnects: () => [],
  useCanDeleteThread: () => false,
  useThreadBrowserPrompts: () => [],
  useFollowUps: () => [],
  useThreadHelpers: (threadId) => {
    const demo = useDemoState();
    return threadId === DEMO_THREAD_ID ? demoHelpers(demo) : null;
  },
  useThreadHome: (query = "") => {
    const q = query.trim().toLowerCase();
    if (!q) return HOME;
    return { ...HOME, threads: rows.filter((r) => r.title.toLowerCase().includes(q)) };
  },
  useThreadSession: (id) => {
    const demo = useDemoState();
    return {
      session:
        id === DEMO_THREAD_ID ? demoSession(demo) : id === "t-boiler" ? BOILER : id === "t-hana" ? HANA : MORNING,
      runId: null,
      locked: false,
      loadOlder: null,
    };
  },
  actions: DEMO_ACTIONS,
};
