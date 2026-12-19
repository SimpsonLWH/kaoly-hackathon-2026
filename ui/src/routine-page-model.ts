// The routine page in plain words: its triggers, its delivery, what it cost and how a run is named.
// Pure, so the wording is checked without drawing anything.

export type TriggerView = { kind: string; config?: unknown };
export type DeliveryView = {
  channels: ("inbox" | "email" | "text")[];
  timing: "on_finish" | "at_time";
  atTime?: string;
  onlyIfSomething: boolean;
};

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const rec = (x: unknown): Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : {};

/** "16:30" as "4:30 pm". Anything else comes back as it was. */
export function clock(text: unknown): string {
  const m = typeof text === "string" ? /^(\d{1,2}):(\d{2})$/.exec(text) : null;
  if (!m) return typeof text === "string" ? text : "";
  const h = Number(m[1]);
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${h < 12 ? "am" : "pm"}`;
}

function list(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function daysText(days: unknown): string {
  const set = new Set(Array.isArray(days) ? (days as number[]) : []);
  if (set.size === 0 || set.size === 7) return "every day";
  const weekdays = [1, 2, 3, 4, 5];
  if (set.size === 5 && weekdays.every((d) => set.has(d))) return "on weekdays";
  if (set.size === 2 && set.has(0) && set.has(6)) return "on weekends";
  return `on ${list([...set].sort((a, b) => a - b).map((d) => DAY_NAMES[d] ?? ""))}`;
}

function minutesText(minutes: unknown): string {
  const n = typeof minutes === "number" ? minutes : 0;
  const a = Math.abs(n);
  if (a === 0) return "";
  const span = a % 60 === 0 ? `${a / 60} hour${a === 60 ? "" : "s"}` : `${a} minutes`;
  return `${span} ${n < 0 ? "before" : "after"}`;
}

/** " (London time)" from a zone id like Europe/London; nothing when the schedule has no zone. */
function zoneWords(zone: unknown): string {
  if (typeof zone !== "string" || zone === "") return "";
  if (zone === "UTC") return " (UTC)";
  const city = (zone.split("/").pop() ?? zone).replace(/_/g, " ");
  return ` (${city} time)`;
}

/** One trigger as a line: "Every day at 8:00 am", "15 minutes before an event starts". */
export function triggerWords(trigger: TriggerView): string {
  const c = rec(trigger.config);
  switch (trigger.kind) {
    case "manual":
      return "When you run it";
    case "schedule": {
      if (c.mode === "every_hours") {
        const n = typeof c.everyHours === "number" ? c.everyHours : 1;
        return `Every ${n === 1 ? "hour" : `${n} hours`} from ${clock(c.from)} to ${clock(c.to)}, ${daysText(c.days)}${zoneWords(c.zone)}`;
      }
      const times = (Array.isArray(c.times) ? (c.times as string[]) : []).map(clock);
      return `At ${list(times) || "a set time"}, ${daysText(c.days)}${zoneWords(c.zone)}`;
    }
    case "calendar_start":
    case "calendar_end": {
      const when = minutesText(c.offsetMinutes);
      const event = trigger.kind === "calendar_start" ? "an event starts" : "an event ends";
      return when ? `${when[0]?.toUpperCase()}${when.slice(1)} ${event}` : `When ${event}`;
    }
    case "incoming_email":
      return "When an email arrives";
    case "conditional_incoming_email":
      return "When an email arrives that fits what you described";
    case "outgoing_email":
      return "When you send an email";
    case "calendar_changed":
      return "When an event changes";
    case "calendar_rsvp":
      return "When someone answers an invite";
    case "session_timer":
      return "After a set time";
    case "presence_schedule":
      return "At set times, when you're around";
    case "webhook":
      return "When another app sends it a message";
    case "email_to_agent":
      return "When you email your AI employee";
    default:
      return "When it is started";
  }
}

const CHANNEL_WORDS = { inbox: "your Inbox", email: "email", text: "text" } as const;

/** Texting isn't live yet (Settings says so), so no routine page offers or claims it. Turn on when texting is. */
export const TEXT_AVAILABLE = false;

/** Where the result goes: "Your Inbox and email, when it finishes, only if there is something to say". */
export function deliveryWords(d: DeliveryView): string {
  const where = list(d.channels.filter((c) => TEXT_AVAILABLE || c !== "text").map((c) => CHANNEL_WORDS[c]));
  const place = where ? where[0]?.toUpperCase() + where.slice(1) : "Nowhere";
  const when = d.timing === "at_time" && d.atTime ? `at ${clock(d.atTime)}` : "when it finishes";
  return `${place}, ${when}${d.onlyIfSomething ? ", only if there is something to say" : ""}`;
}

/** 0.0312 as "$0.03", and a cent or less as "Under $0.01". */
export function dollars(usd: number): string {
  if (usd <= 0) return "$0.00";
  return usd < 0.005 ? "Under $0.01" : `$${usd.toFixed(2)}`;
}

/** The 30-day line: "12 runs, $0.41 in the last 30 days". */
export function spendWords(spend: { days: number; runs: number; usd: number; capped: boolean }): string {
  const runs = `${spend.capped ? "At least " : ""}${spend.runs} run${spend.runs === 1 ? "" : "s"}`;
  return `${runs}, ${dollars(spend.usd)} in the last ${spend.days} days`;
}

/** How a run started, in the owner's words. */
export function startedBy(kind: string, test: boolean): string {
  const base = kind === "manual" ? "Run by you" : kind === "schedule" ? "On schedule" : triggerWords({ kind });
  return test ? `${base} (test)` : base;
}

const STATUS: Record<string, string> = {
  queued: "Waiting to start",
  running: "Running",
  waiting_approval: "Waiting for your Go",
  waiting_user_input: "Waiting for your answer",
  needs_attention: "Needs you",
  succeeded: "Done",
  completed: "Done",
  failed: "Did not finish",
  canceled: "Stopped",
  timed_out: "Ran out of time",
};

export function runStatus(status: string, unsent?: string | null): string {
  if (unsent === "waiting") return "Waiting for your Go";
  if (unsent === "expired") return "Expired, not sent";
  if (unsent === "refused") return "Not sent";
  return STATUS[status] ?? `${status[0]?.toUpperCase() ?? ""}${status.slice(1).replace(/_/g, " ")}`;
}

/** 90000 as "1 min 30 s"; null (still going) as an empty string. */
export function durationWords(ms: number | null): string {
  if (ms === null) return "";
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m} min${s % 60 ? ` ${s % 60} s` : ""}` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** The "Edit" form's settings object: only what changed from what was saved, merged over the saved values. */
export function settingsToSave(
  settings: { id: string; value: unknown; visible: boolean }[],
  edits: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const s of settings) {
    if (s.id in edits) out[s.id] = edits[s.id];
    else if (s.visible && s.value !== null && s.value !== undefined) out[s.id] = s.value;
  }
  return out;
}

/** A run's start as "Nov 3, 8:15 am". */
export function whenText(ms: number): string {
  return new Date(ms).toLocaleString("en-GB", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/** Which settings the edit form draws right now: a field with a condition shows as soon as the field it waits on holds that value, saved or not. */
export function shownNow(
  settings: { id: string; value: unknown; hidden: boolean; showWhen: { field: string; value: unknown } | null }[],
  edits: Record<string, unknown>,
): Set<string> {
  const byId = new Map(settings.map((s) => [s.id, s]));
  const held = (id: string) => (id in edits ? edits[id] : byId.get(id)?.value);
  // A field is shown when it is not hidden and its gate is itself shown and holds the value: a chain (A gates B gates C) works at every step.
  const shown = (id: string, seen: Set<string>): boolean => {
    const s = byId.get(id);
    if (!s || s.hidden || seen.has(id)) return false;
    if (!s.showWhen) return true;
    if (JSON.stringify(held(s.showWhen.field)) !== JSON.stringify(s.showWhen.value)) return false;
    return shown(s.showWhen.field, new Set(seen).add(id));
  };
  return new Set(settings.filter((s) => shown(s.id, new Set())).map((s) => s.id));
}

/** The "What it does" line: when it starts and what it works with, in plain words. The routine's own instructions stay behind Edit. */
export function whatItDoes(
  triggers: TriggerView[],
  tools: { title: string; builtIn: boolean }[],
  description?: string | null,
): string {
  const first = triggers[0] ? triggerWords(triggers[0]) : "";
  const when = first ? `Starts ${first[0]?.toLowerCase()}${first.slice(1)}.` : "";
  const names = tools.filter((t) => !t.builtIn).map((t) => t.title);
  const works =
    names.length === 0
      ? ""
      : names.length > 3
        ? `Can ${names.slice(0, 3).join(", ")} and more.`
        : `Can ${list(names)}.`;
  return (
    [when, works].filter(Boolean).join(" ") || description || "Follows the steps you gave it. Press Edit to read them."
  );
}

/** A call's output as the owner reads it: the wrapper lines that mark outside text (`<untrusted ...>`) and bare id lines are dropped. */
export function plainOutput(text: string): string {
  return text
    .split("\n")
    .filter(
      (line) =>
        !/^\s*<\/?untrusted\b[^>]*>\s*$/.test(line) && !/^\s*(id|event_?id|thread_?id|message_?id)\s*[:=]/i.test(line),
    )
    .join("\n")
    .replace(/<\/?untrusted\b[^>]*>/g, "")
    .trim();
}
