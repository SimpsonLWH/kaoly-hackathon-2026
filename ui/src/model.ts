import type { AgentSettings, Dashboard, LibraryItem, NeedsYou, Part, Session, SessionSummary, SignIn } from "./types";

// What the screens show, worked out from the server's data the way the apps do
// (apple/iOS/Design/Live/PhoneHomeMapping.swift, the Mac's LiveStore sidebar).

export interface Row {
  id: string;
  title: string;
  detail: string;
  needsYou: boolean;
  updatedAt: number;
}

export interface Lists {
  needsYou: Row[];
  inProgress: Row[];
  done: Row[];
}

const ENDED = new Set(["done", "failed"]);

function waitingLine(n: NeedsYou): string {
  switch (n.waiting?.stage) {
    case "plan":
      return "Plan to approve";
    case "result":
      return "Result to keep";
    case "request":
      return n.from ? `${n.from} asks` : "Request";
    default:
      return "Needs you";
  }
}

export function lists(board: Dashboard | null): Lists {
  const sessions = [...(board?.sessions ?? [])].sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  const needs = new Map<string, NeedsYou>();
  for (const n of board?.needsYou ?? []) if (n.sessionId) needs.set(n.sessionId, n);
  const decided = new Set((board?.decisions ?? []).map((d) => d.sessionId));
  const row = (s: SessionSummary, line: string, needsYou: boolean): Row => ({
    id: s.id,
    title: s.text?.trim() || "Job",
    detail: line,
    needsYou,
    updatedAt: s.updatedAt ?? 0,
  });
  const out: Lists = { needsYou: [], inProgress: [], done: [] };
  for (const s of sessions) {
    const n = needs.get(s.id);
    if (n) out.needsYou.push(row(s, waitingLine(n), true));
    else if (decided.has(s.id)) out.needsYou.push(row(s, "Decision to make", true));
    else if (ENDED.has(s.status ?? "")) out.done.push(row(s, s.status === "failed" ? "Didn’t finish" : "Done", false));
    else
      out.inProgress.push(
        row(s, s.status === "waiting" ? "Waiting" : s.status === "planning" ? "Planning" : "Working", false),
      );
  }
  return out;
}

let greetingClock: () => Date = () => new Date();

/** Demo only: pins the clock the greeting reads, so the landing demo says the same thing whatever the visitor's time is. */
export function setGreetingClock(now: () => Date): void {
  greetingClock = now;
}

/** "Good morning" until noon, "Good afternoon" until six, then "Good evening". */
export function partOfDay(date = greetingClock()): string {
  const h = date.getHours();
  return h >= 5 && h < 12 ? "Good morning" : h >= 12 && h < 18 ? "Good afternoon" : "Good evening";
}

/** The first word of a name or an email handle. An all-lowercase or all-capitals one ("ash", "ASH", "mary-jane") is written
 * "Ash", "Ash", "Mary-Jane"; a mixed one ("DeShawn") is left alone. */
export function firstName(me: string | undefined): string {
  const word = (me ?? "").split(/[\s@]/)[0] ?? "";
  if (word === "") return "there";
  if (word !== word.toLowerCase() && word !== word.toUpperCase()) return word;
  return word
    .toLowerCase()
    .split(/([-'])/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");
}

export function partLine(
  p: Part,
  me: string | undefined,
): { owner: string; detail: string; tone: "done" | "running" | "needs-you" | "waiting" | "failed" } {
  const mine = p.person === me;
  const owner = mine ? "Your AI employee" : `${p.person}’s AI employee`;
  switch (p.status) {
    case "done":
      return { owner, detail: "Done", tone: "done" };
    case "working":
      return { owner, detail: "Running", tone: "running" };
    case "on-mac":
      return {
        owner,
        detail: mine ? "Waiting for your Go" : `Waiting for ${p.person}’s Go`,
        tone: mine ? "needs-you" : "waiting",
      };
    case "needs-approval":
      return { owner, detail: "Waiting for Keep", tone: mine ? "needs-you" : "waiting" };
    case "no-mac":
      // Nowhere could run it: the server's own line says why.
      return { owner, detail: p.message ?? "Couldn’t start", tone: "failed" };
    case "declined":
      return { owner, detail: mine ? "You said no" : `${p.person} said no`, tone: "failed" };
    case "failed":
      return { owner, detail: p.message ?? "Didn’t finish", tone: "failed" };
    case "stopped":
      return { owner, detail: "Stopped", tone: "failed" };
    case "discarded":
      return { owner, detail: mine ? "You discarded it" : `${p.person} discarded it`, tone: "failed" };
    default:
      // Not started yet. Only work that needs a Mac's own files or checks waits for one, and the
      // server's line says so; anything else is about to start.
      return { owner, detail: p.message ?? "Starting", tone: "waiting" };
  }
}

export function when(ms: number | undefined): string {
  if (!ms) return "";
  const d = new Date(ms);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "numeric", month: "short" });
}

/** A message's time of day, for a thread that already shows the day above it. */
export function clockTime(ms: number | undefined): string {
  return ms ? new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
}

/** The needs-you item for a job, if this person has one there. */
export function needsYouFor(board: Dashboard | null, session: Session | undefined): NeedsYou | undefined {
  if (!session) return undefined;
  return (board?.needsYou ?? []).find((n) => n.sessionId === session.id);
}

/** The Auto default, until the server has a setting for this person. */
export const DEFAULT_SETTINGS: AgentSettings = { mode: "auto", instructions: "" };

/** Parts not replaced by a later attempt, in the order they were made. */
function liveParts(session: Session): Part[] {
  return (session.parts ?? []).filter((p) => !p.superseded);
}

/** The caller's own running part that works in a browser, if any: the one the browser card shows. */
export function browserPart(session: Session, me: string | undefined): Part | undefined {
  return liveParts(session)
    .reverse()
    .find((p) => p.person === me && p.status === "working" && p.browser);
}

/** What the caller's running part is doing in its browser now, for the status line above the composer. */
export function statusLine(session: Session, me: string | undefined): string | null {
  return browserPart(session, me)?.browser?.activity?.trim() || null;
}

/** A step the agent took, as plain words for the status line ("Waiting for you to sign in to
 * zapier.com"), never the raw outcome the server keeps for the record. Null when there's nothing
 * worth saying beyond "working on it". */
export function stepLine(step: { tool: string; target: string; outcome: string }, mine: boolean): string | null {
  const site = hostOf(step.target) || step.target.trim();
  const you = mine ? "you" : "them";
  const outcome = step.outcome.toLowerCase();
  switch (step.tool) {
    case "sign_in":
      if (/wants a sign-in|saved login didn.t/.test(outcome))
        return site ? `Waiting for ${you} to sign in to ${site}` : `Waiting for ${you} to sign in`;
      if (/human check/.test(outcome))
        return site ? `Waiting for ${you} to finish a check on ${site}` : `Waiting for ${you} to finish a check`;
      if (/wants a code/.test(outcome))
        return site ? `Waiting for ${you} to enter a code on ${site}` : `Waiting for ${you} to enter a code`;
      if (/signed in/.test(outcome)) return site ? `Signed in to ${site}` : "Signed in";
      return null;
    case "open_page":
      return site ? `Opened ${site}` : null;
    case "read_page":
    case "look":
      return "Reading the page";
    case "click":
    case "type":
    case "press_enter":
    case "scroll":
    case "back":
      return /said no|refused/.test(outcome) ? null : "Working on the page";
    case "send_or_submit":
    case "app":
      return /^done/.test(outcome) ? "Done what you approved" : null;
    default:
      return null;
  }
}

/** The caller's parts that have a sign-in request, newest first. */
export function signInParts(session: Session, me: string | undefined): Part[] {
  return liveParts(session)
    .filter((p) => p.person === me && p.signIn)
    .reverse();
}

// A part whose job is over: its browser is closed, so there's nothing left to take control of.
const PART_OVER: ReadonlySet<string> = new Set(["done", "declined", "discarded", "failed", "stopped", "no-mac"]);

/** Whether Take control can still do anything for this part: only while its job is still going. */
export function canTakeControl(part: Pick<Part, "status">): boolean {
  return !PART_OVER.has(part.status ?? "");
}

/** What a chat shows of the caller's browser (the same rules as SplitKit's BrowserThread): one live card for
 * the latest page, one sign-in card only while a sign-in is still open and no later page got past it, and a
 * plain line for each earlier page (consecutive pages on one host count once). Parts run oldest first. */
export interface BrowserThread {
  earlier: string[];
  live?: Part;
  signIn?: Part;
}

const BROWSER_ENDED: ReadonlySet<string> = new Set(["done", "declined", "discarded", "failed", "stopped", "no-mac"]);

export function browserThread(session: Session, me: string | undefined, now = Date.now()): BrowserThread {
  const steps = liveParts(session).filter((p) => p.person === me);
  const lastBrowser = steps.reduce((last, p, i) => (p.browser ? i : last), -1);
  const earlier: string[] = [];
  // Once the part has finished, its page folds into a line like the earlier ones: nothing is live.
  const ended = lastBrowser >= 0 && BROWSER_ENDED.has(steps[lastBrowser]?.status ?? "");
  steps.forEach((p, i) => {
    if (!p.browser || (i >= lastBrowser && !ended)) return;
    // A held browser that has closed leaves no line at all (owner, 5 Nov 2026).
    if (p.viewOnly && p.status === "stopped") return;
    const line = `Opened ${hostOf(p.browser.url) || p.browser.url}`;
    if (earlier[earlier.length - 1] !== line) earlier.push(line);
  });
  let signIn: Part | undefined;
  steps.forEach((p, i) => {
    if (p.signIn && signInView(p.signIn, now) === "open" && i >= lastBrowser) signIn = p;
  });
  return { earlier, live: lastBrowser >= 0 && !ended ? steps[lastBrowser] : undefined, signIn };
}

/** How a sign-in card reads: still open, or closed. A request past its time is closed even when the
 * server still says open. */
export function signInView(signIn: SignIn, now = Date.now()): SignIn["state"] {
  if (signIn.state === "open") return now > signIn.expiresAt ? "expired" : "open";
  return signIn.state;
}

/** The host of a page, "www." dropped; "" when the address doesn't parse. */
export function hostOf(url: string | undefined): string {
  try {
    return new URL(url ?? "").hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export interface LibraryRow {
  key: string;
  title: string;
  host: string;
  /** Only pages open; a file has no address to open here. */
  href?: string;
}

/** The job's library, newest first, as the rows the panel draws. A page or file used again shows once,
 * at its newest use. */
export function libraryRows(items: LibraryItem[] | undefined): LibraryRow[] {
  const seen = new Set<string>();
  const rows: LibraryRow[] = [];
  for (const item of [...(items ?? [])].sort((a, b) => b.at - a.at)) {
    const identity = item.url ?? item.fileId ?? item.title;
    if (seen.has(identity)) continue;
    seen.add(identity);
    const host = hostOf(item.url);
    rows.push({
      key: `${item.at}-${rows.length}`,
      title: item.title.trim() || host || "Untitled",
      host,
      ...(item.kind === "page" && item.url ? { href: item.url } : {}),
    });
  }
  return rows;
}

/** Where a part runs, quietly, in the words the apps use. Null until the part has started somewhere. */
export function placeLabel(part: Part, me: string | undefined): string | null {
  if (!part.body) return null;
  if (part.body === "cloud") return part.person === me ? "Magic browser" : `${part.person}'s magic browser`;
  return part.person === me ? "On your Mac" : `On ${part.person}’s Mac`;
}
