// Which fixture answers which backend function. The key is the function's own name ("threads:list").
//
// QUERIES answer one read. LISTS answer a paged read, and hand over the whole list; the hook slices it.
// WRITES answer a mutation or an action, so the screen that called it carries on.

import { AGENT, CONTACTS, OWNER, TEAM, TEAMMATES } from "./people";
import { ARCHIVED, FOLDERS, LIVE, MESSAGES, RUNS, STATES, THREADS, UNREAD } from "./threads";
import * as inbox from "./inbox";
import * as settings from "./settings";
import * as work from "./work";

type Args = Record<string, unknown>;
type Answer = (args: Args) => unknown;

const thread = (args: Args) => THREADS.find((t) => t._id === String(args.threadId)) ?? null;

const BASE_QUERIES: Record<string, Answer> = {
  // Who you are. The whole app waits on these two: without them the stage stays empty.
  "users:me": () => OWNER,
  "assistantNames:get": () => ({ agentName: AGENT.name, callName: AGENT.callName }),
  // The terms were accepted long ago, so the gate lets you straight through.
  "consent:mine": () => ({ enabled: false, pending: [], current: {} }),

  // Setup is finished, so the app opens on the main screen.
  "onboarding:state": () => ({
    enabled: true,
    version: 2,
    finished: true,
    surveyed: true,
    steps: [{ id: "terms" }, { id: "google" }, { id: "profile" }, { id: "profile_review" }],
    ready: { terms: true, google: true, timezone: true, building: "done" },
  }),
  "yourPemble:get": () => ({
    character: "bean",
    pembleAddress: "tom@brevane.pemblo.com",
    ownAddresses: [OWNER.email],
    createdAt: Date.parse("2026-09-02T09:20:00Z"),
  }),

  // Features that are switched on.
  "a2a:enabled": () => true,
  "docSharing:enabled": () => true,
  "teams:enabled": () => true,

  // The sidebar.
  "sidebar:get": () => ({
    sections: { routines: true },
    badges: { approvals: 0, questions: 0, unreadResults: 2, routinesRunning: 1 },
    capped: false,
  }),
  "approvals:pending": () => [],
  "inbox:unreadCount": () => ({ count: 2 }),
  "threads:canDelete": () => true,
  "dictation:available": () => false,
  "drafts:get": () => null,
  "home:today": () => null,
  "userPreferences:getTeamTabHidden": () => false,
  "teams:listMine": () => [],
  "teams:listMyInvites": () => [],
  "teamsJoin:listRequestsAwaitingMyReview": () => [],
  "threadMembers:invites": () => [],
  "threads:list": () => LIVE,
  "threads:listJoined": () => [],
  "threads:unread": () => UNREAD,
  "threads:states": () => STATES,
  "threadCollections:folders": () => FOLDERS,
  "threads:archived": () => ARCHIVED,

  // One thread.
  "threads:get": thread,
  "runs:latest": (args) => RUNS[String(args.threadId)] ?? null,
  "messages:streamingText": () => null,
  "browserThread:forThread": () => null,
  "attachments:forThread": () => [],

  // The team.
  "teams:mine": () => [{ teamId: TEAM._id, name: TEAM.name, role: "member" }],
  "teams:get": () => TEAM,
  "teams:members": () => TEAMMATES,
  "teamContacts:list": () => CONTACTS,
};

const BASE_LISTS: Record<string, (args: Args) => unknown[]> = {
  "messages:list": (args) => MESSAGES[String(args.threadId)] ?? [],
  "threads:listPaginated": () => LIVE,
  "routines:list": () => [],
};

const BASE_WRITES: Record<string, Answer> = {
  // Starting a thread hands back an id the screen then opens.
  "messages:startThread": () => ({ threadId: LIVE[0]?._id ?? "thread_invoices" }),
  "threads:create": () => ({ threadId: LIVE[0]?._id ?? "thread_invoices" }),
  // A routine run answers with whether it was accepted.
  "routines:runNow": () => ({ ok: true, queued: true, message: "Queued. It will run in a moment." }),
};

// Each screen group keeps its own fixtures: the inbox and your profile, the settings pages, and the work screens
// (a thread, Powers, Team, Content).
const groups = [inbox, settings, work];

export const QUERIES: Record<string, Answer> = Object.assign({}, BASE_QUERIES, ...groups.map((g) => g.QUERIES));
export const LISTS: Record<string, (args: Args) => unknown[]> = Object.assign(
  {},
  BASE_LISTS,
  ...groups.map((g) => g.LISTS),
);
export const WRITES: Record<string, Answer> = Object.assign({}, BASE_WRITES, ...groups.map((g) => g.WRITES));
