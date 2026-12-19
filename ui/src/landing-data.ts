// Mock data for the landing page: Ash Thapa, a student who works part-time, and Pip, her AI employee. Nothing here is fetched or real.
// The shapes match the app's own types, so the real components render them as they render live data.

import type { ApprovalCardData } from "./data/approvals";
import type { HelperRow } from "./helpers-model";

export const ASH = { first: "Ash", name: "Ash Thapa" };

export const PIP = { name: "Pip", slug: "bean", pose: "pip-holding-card", accent: "#C08A6A" };

export const CAST_HELPERS = [
  { name: "Dash", pose: "dash-carrying-letter" },
  { name: "Juno", pose: "juno-calendar" },
];

const NOW = Date.now();

export const HELPER_ROWS: HelperRow[] = [
  {
    runId: "h1",
    parentRunId: "p",
    status: "succeeded",
    statusLine: "Finished",
    topic: "Bills sheet for the flat",
    helperThreadId: null,
    startedAt: NOW - 9 * 60_000,
    endedAt: NOW - 6 * 60_000,
  },
  {
    runId: "h2",
    parentRunId: "p",
    status: "running",
    statusLine: "Reading",
    topic: "The study group thread with Hana",
    helperThreadId: null,
    startedAt: NOW - 2 * 60_000,
    endedAt: null,
  },
];

/** A send or a reply that waits on Ash's go. Built the way the app builds one from a draft. */
function draftCard(
  id: string,
  title: string,
  to: string,
  body: string,
  why: ApprovalCardData["why"],
): ApprovalCardData {
  return {
    _id: id,
    runId: `run-${id}`,
    threadId: `thread-${id}`,
    alsoThreadId: null,
    tool: "gmail_send",
    title,
    input: {},
    fields: [
      { path: [{ key: "to" }], type: "string", value: to },
      { path: [{ key: "body" }], type: "string", value: body },
    ],
    notSent: true,
    canAlwaysAllow: false,
    agentKey: "pip",
    why,
    flags: [],
    repeatAt: null,
    repeatClock: null,
    subagent: false,
    bundleId: null,
    expiresAt: NOW + 86_400_000,
  } as unknown as ApprovalCardData;
}

/** The three cards waiting on Ash's go this morning. The study group one flags the Thursday clash. */
export const MORNING_CARDS: ApprovalCardData[] = [
  draftCard(
    "dmitri",
    "Reply to Dmitri about the shift swap",
    "Dmitri <dmitri@spokeandsprocket.example>",
    "Hi Dmitri, yes, I can take your Thursday 6 to 10pm shift.",
    {
      kind: "reading",
      context: "Dmitri asked on Sunday night. He needs an answer by noon.",
      suspicious: false,
    } as ApprovalCardData["why"],
  ),
  draftCard(
    "pathak",
    "Reply to Mrs Pathak about the boiler",
    "Mrs Pathak <gwen.pathak@cobblers-row.example>",
    "Hi Mrs Pathak, could the engineer come between 8 and 12 on Friday? I'll be in.",
    {
      kind: "reading",
      context: "Your landlord wrote that the engineer is coming sometime Friday morning.",
      suspicious: false,
    } as ApprovalCardData["why"],
  ),
  draftCard(
    "hana",
    "Reply to Hana about the study group",
    "Hana <hana@library-room-three.example>",
    "Hi Hana, I can come to the study group on Thursday at 6.",
    {
      kind: "reading",
      context: "Clash: Dmitri's shift is 6 to 10pm the same evening, so you can't do both.",
      suspicious: false,
    } as ApprovalCardData["why"],
  ),
];

/** The sidebar: Ash's threads, as the app lists them. */
export const THREADS = [
  { label: "Morning brief", on: true },
  { label: "Shift swap, Dmitri", on: false },
  { label: "Boiler, Mrs Pathak", on: false },
  { label: "Study group, Hana", on: false },
  { label: "Lab report, due Thursday", on: false },
  { label: "Mum's voice note", on: false },
];
