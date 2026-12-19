import type {
  Approval,
  Integration,
  IntegrationStatus,
  Routine,
  RoutineInput,
  RoutineMode,
  Run,
  Step,
  ToolPolicy,
  Trigger,
} from "./powers-types";

// The Powers screens' plain logic: words for routines, steps and tools, the form a routine is
// edited in, and the rules for bulk actions. Kept apart from the screens so it can be tested.

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function spendText(cents: number): string {
  if (!Number.isFinite(cents) || cents <= 0) return "Nothing spent in the last 30 days";
  return `Spent $${(cents / 100).toFixed(2)} in the last 30 days`;
}

export function ownerText(routine: Pick<Routine, "source">): string {
  if (!routine.source) return "Yours";
  return routine.source.ownerId === "split" ? "From the library" : "Shared copy";
}

export function modeLabel(mode: RoutineMode): string {
  return mode === "human" ? "Human in the loop" : "Auto";
}

export const MODE_HELP: Record<RoutineMode, string> = {
  auto: "Tools set to Auto run on their own. Anything that sends, posts, books or deletes still waits for your Go.",
  human: "Every tool waits for your Go before it runs.",
};

const TOOL_LABELS: Record<string, string> = {
  "mail.read": "Read mail",
  "mail.draft": "Draft mail",
  "mail.send": "Send mail",
  "calendar.read": "Read calendar",
  "calendar.book": "Book calendar events",
  "slack.read": "Read Slack",
  "slack.post": "Post to Slack",
  "wiki.read": "Read the company brain",
  "wiki.write": "Write to the company brain",
  "doc.write": "Write documents",
  "sheet.append": "Add rows to sheets",
  "task.create": "Create tasks",
  "web.search": "Search the web",
  "web.fetch": "Open web pages",
};

/** Plain words for a tool, or nothing when there are none. */
export function knownToolLabel(tool: string): string | null {
  return TOOL_LABELS[tool] ?? null;
}

export function toolLabel(tool: string): string {
  return TOOL_LABELS[tool] ?? tool;
}

export const POLICY_LABELS: Record<ToolPolicy, string> = {
  auto: "Auto",
  ask: "Ask every time",
  "always-ask": "Always ask",
};

export const POLICY_HELP: Record<ToolPolicy, string> = {
  auto: "Follows the routine's mode.",
  ask: "Waits for your Go every time.",
  "always-ask": "Waits every time, and Allow all skips it.",
};

function clock(time: unknown): string {
  return typeof time === "string" && /^\d{1,2}:\d{2}$/.test(time) ? time : "07:30";
}

function offsetText(offset: unknown): string {
  switch (offset) {
    case "-15m":
      return "15 minutes before";
    case "-1h":
      return "1 hour before";
    case "+5m":
      return "5 minutes after";
    default:
      return "Around";
  }
}

/** One trigger in plain words: "Every weekday at 07:30", "When email arrives". */
export function triggerText(trigger: Trigger): string {
  const c = trigger.config;
  switch (trigger.kind) {
    case "manual":
      return "Run by hand";
    case "schedule": {
      const at = clock(c.time);
      if (c.repeat === "weekdays") return `Weekdays at ${at}`;
      if (c.repeat === "weekly") {
        const day = typeof c.weekday === "number" ? (DAYS[c.weekday] ?? "week") : "week";
        return `Every ${day} at ${at}`;
      }
      return `Every day at ${at}`;
    }
    case "email-incoming":
      return "When email arrives";
    case "email-outgoing":
      return "When you send an email";
    case "email-smart":
      return typeof c.condition === "string" && c.condition
        ? `When an email matches: ${c.condition}`
        : "When an email matches a rule";
    case "email-to-agent":
      return "When you email the AI employee";
    case "calendar-start":
      return `${offsetText(c.offset)} an event starts`;
    case "calendar-end":
      return "When an event ends";
    case "calendar-rsvp":
      return c.response === "any" || !c.response
        ? "When someone answers an invite"
        : `When someone ${c.response} an invite`;
    case "calendar-changed":
      return c.change === "cancelled"
        ? "When an event is cancelled"
        : c.change === "created"
          ? "When an event is added"
          : "When an event changes";
    case "slack-mention":
      return "When someone mentions you in Slack";
    case "voice":
      return "When you talk to the AI employee";
    case "webhook":
      return "When another app starts it";
    default:
      return trigger.kind;
  }
}

/** One step in plain words. A step's prompt is shown in full in the detail view, not here. */
export function stepText(step: Step): string {
  if (step.kind === "ai") {
    const tools = step.tools.length ? ` Uses ${step.tools.map(toolLabel).join(", ")}.` : "";
    return `Ask the AI employee to work.${tools}`;
  }
  if (step.kind === "call") return "Run another routine";
  const keys = Object.keys(step.transform);
  if (keys.includes("filter")) return "Keep only the items that match";
  if (keys.includes("take")) return "Keep the first few items";
  if (keys.includes("pick")) return "Keep only some fields";
  if (keys.includes("format")) return "Format the result as text";
  return "Reshape the result";
}

export function statusText(run: Pick<Run, "status" | "dryRun">): string {
  const base = { running: "Running", waiting: "Waiting for you", done: "Done", failed: "Failed" }[run.status];
  return run.dryRun ? `${base} (dry run)` : base;
}

/** Output from a run is shown as text. Objects are shown as indented JSON, never as markup. */
export function outputText(output: unknown): string {
  if (typeof output === "string") return output;
  if (output && typeof output === "object" && typeof (output as { text?: unknown }).text === "string") {
    return (output as { text: string }).text;
  }
  try {
    return JSON.stringify(output, null, 2) ?? "";
  } catch {
    return "";
  }
}

function timeValue(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const ms = typeof value === "number" ? value : Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** "Updated 5 min ago", "Updated 3 hours ago", then the date. */
export function updatedText(value: string | number | null | undefined, now: number): string {
  const then = timeValue(value);
  if (then === null) return "Not saved yet";
  const minutes = Math.round((now - then) / 60000);
  if (minutes < 1) return "Updated just now";
  if (minutes < 60) return `Updated ${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Updated ${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `Updated ${days} ${days === 1 ? "day" : "days"} ago`;
  return `Updated ${new Date(then).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;
}

export function clockText(value: string | number | null | undefined): string {
  const then = timeValue(value);
  if (then === null) return "";
  return new Date(then).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

/** The routine form: what the owner edits. Triggers and steps come from the draft and stay as they are. */
export interface RoutineForm {
  name: string;
  goal: string;
  mode: RoutineMode;
  tools: Record<string, ToolPolicy>;
  triggers: Trigger[];
  steps: Step[];
  callable: string[];
}

export function draftToForm(input: RoutineInput): RoutineForm {
  return {
    name: input.name,
    goal: input.goal,
    mode: input.mode,
    tools: { ...input.tools },
    triggers: input.triggers,
    steps: input.steps,
    callable: input.callable,
  };
}

export function formToInput(form: RoutineForm): RoutineInput {
  return {
    name: form.name.trim(),
    goal: form.goal.trim(),
    mode: form.mode,
    tools: { ...form.tools },
    triggers: form.triggers,
    steps: form.steps,
    callable: form.callable,
  };
}

/** The first problem with a form, in plain words, or null when it can be saved. */
export function formProblem(form: RoutineForm): string | null {
  if (!form.name.trim()) return "Give the routine a name.";
  if (form.name.trim().length > 80) return "Keep the name to 80 characters or fewer.";
  if (!form.goal.trim()) return "Say what the routine is for.";
  if (!form.steps.length) return "A routine needs at least one step.";
  return null;
}

/** Only a confirmed bulk action is sent. Without the confirm, nothing goes to the server. */
export type BulkAction = "allow" | "reject" | "dismiss";

export function bulkBody(action: BulkAction, confirmed: boolean): { action: BulkAction; confirm: true } | null {
  return confirmed ? { action, confirm: true } : null;
}

/** Allow all skips always-ask items, so they are counted apart in the confirm step. */
export function splitForAllow(approvals: Approval[]): { willAllow: Approval[]; kept: Approval[] } {
  const pending = approvals.filter((a) => a.status === "pending");
  return {
    willAllow: pending.filter((a) => a.policy !== "always-ask"),
    kept: pending.filter((a) => a.policy === "always-ask"),
  };
}

export function bulkResultText(action: BulkAction, changed: number, kept: number): string {
  const verb = action === "allow" ? "Allowed" : action === "reject" ? "Rejected" : "Dismissed";
  const count = `${changed} ${changed === 1 ? "item" : "items"}`;
  if (kept > 0)
    return `${verb} ${count}. ${kept} always-ask ${kept === 1 ? "item stays" : "items stay"} for you to decide.`;
  return `${verb} ${count}.`;
}

export const INTEGRATION_FILTERS = ["all", "popular", "connected"] as const;
export type IntegrationFilter = (typeof INTEGRATION_FILTERS)[number];

export const FILTER_LABELS: Record<IntegrationFilter, string> = {
  all: "All",
  popular: "Popular",
  connected: "Connected",
};

export function integrationStatusText(status: IntegrationStatus): string {
  switch (status) {
    case "connected":
      return "Connected";
    case "available":
      return "Available";
    case "needs-app-registration":
      return "Not available yet";
    case "unavailable":
      return "Not available yet";
  }
}

/**
 * The one control a row shows: Disconnect, Connect, Paste a key, a greyed Connect for an app that will
 * connect once Split can sign in to it ("soon"), or none (a plain line instead).
 */
export type IntegrationAction = "disconnect" | "connect" | "paste" | "soon" | "none";

export function integrationAction(item: Pick<Integration, "status" | "apiKey">): IntegrationAction {
  if (item.status === "connected") return "disconnect";
  if (item.status === "available") return item.apiKey ? "paste" : "connect";
  if (item.status === "needs-app-registration") return "soon";
  return "none";
}

/** The plain line for an app that can't connect yet, or null when there is nothing extra to say. */
export function integrationNote(item: Pick<Integration, "status">): string | null {
  return item.status === "needs-app-registration" || item.status === "unavailable" ? "Not available yet" : null;
}

/**
 * The integrations on screen: filtered by chip and name, connected first, with the coming-soon
 * ones set apart at the bottom.
 */
export function arrangeIntegrations(
  items: Integration[],
  filter: IntegrationFilter,
  query: string,
): { ready: Integration[]; unavailable: Integration[] } {
  const text = query.trim().toLowerCase();
  const matched = items.filter((item) => {
    if (filter === "popular" && !item.popular) return false;
    if (filter === "connected" && item.status !== "connected") return false;
    return !text || item.name.toLowerCase().includes(text);
  });
  const byName = (a: Integration, b: Integration) => a.name.localeCompare(b.name);
  const ready = matched.filter((i) => i.status !== "unavailable");
  ready.sort((a, b) => Number(b.status === "connected") - Number(a.status === "connected") || byName(a, b));
  return { ready, unavailable: matched.filter((i) => i.status === "unavailable").sort(byName) };
}

/** The paste form's heading: "Paste your API key from Cal.com's settings". */
export function pasteHeading(item: Pick<Integration, "name" | "apiKey">): string {
  return `Paste your ${item.apiKey?.label ?? "key"} from ${item.name}'s settings`;
}

/** A paste is sent only when every field has text. */
export function pasteFieldsReady(fields: { name: string }[], values: Record<string, string>): boolean {
  return fields.length > 0 && fields.every((f) => (values[f.name] ?? "").trim().length > 0);
}

/** The body of POST /v1/assistant/connectors/paste: the app and its trimmed field values. */
export function pasteBody(
  app: string,
  fields: { name: string }[],
  values: Record<string, string>,
): { app: string; fields: Record<string, string> } {
  const out: Record<string, string> = {};
  for (const f of fields) out[f.name] = (values[f.name] ?? "").trim();
  return { app, fields: out };
}

/** A library install sends the owner's time zone and a time. The default is 07:30. */
export const DEFAULT_TIME = "07:30";

export function validTime(value: string): boolean {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  return !!match && Number(match[1]) < 24 && Number(match[2]) < 60;
}

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** An MCP server address: https only, with a real host. */
export function isHttpsUrl(text: string): boolean {
  try {
    const url = new URL(text.trim());
    return url.protocol === "https:" && url.hostname.includes(".");
  } catch {
    return false;
  }
}

/** Skill names: lower-case letters, digits and hyphens. */
export function validSkillName(name: string): boolean {
  return /^[a-z0-9-]{1,64}$/.test(name);
}

export const SKILL_FILE_TYPES = [".md", ".txt", ".json", ".csv", ".yaml", ".yml", ".zip"];

export function skillFileAccepted(name: string): boolean {
  const lower = name.toLowerCase();
  return SKILL_FILE_TYPES.some((ext) => lower.endsWith(ext));
}

// --- Bundles ---------------------------------------------------------------------------------

export interface BundleForm {
  name: string;
  description: string;
  routines: string[];
  skills: string[];
}

/** What the form needs before it can save. Null when it's ready. */
export function bundleFormProblem(form: BundleForm): string | null {
  const name = form.name.trim();
  if (name.length === 0) return "Give the bundle a name.";
  if (name.length > 80) return "Keep the name to 80 letters or fewer.";
  if (form.routines.length + form.skills.length === 0) return "Pick at least one routine or skill for the bundle.";
  return null;
}

export function bundleBody(form: BundleForm) {
  return { name: form.name.trim(), description: form.description.trim(), routines: form.routines, skills: form.skills };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "2 routines · 1 skill", for a row in the list. */
export function bundleCountText(routines: number, skills: number): string {
  const parts = [];
  if (routines > 0) parts.push(plural(routines, "routine", "routines"));
  if (skills > 0) parts.push(plural(skills, "skill", "skills"));
  return parts.join(" · ") || "Empty";
}

/** What installing a shared bundle adds, named, before the owner confirms. */
export function bundleAddsText(contents: { routines: string[]; skills: string[] }): string {
  const parts: string[] = [];
  if (contents.routines.length > 0)
    parts.push(`${plural(contents.routines.length, "routine", "routines")} (${contents.routines.join(", ")})`);
  if (contents.skills.length > 0)
    parts.push(`${plural(contents.skills.length, "skill", "skills")} (${contents.skills.join(", ")})`);
  if (parts.length === 0) return "It adds nothing.";
  return `It adds ${parts.length === 2 ? `${parts[0]} and ${parts[1]}` : parts[0]}.`;
}

export const BUNDLE_ADDS_HELP = "Routines start off. Nothing runs until you turn it on.";
