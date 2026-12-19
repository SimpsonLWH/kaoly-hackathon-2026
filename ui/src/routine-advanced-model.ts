// The routine's Advanced page in plain words and plain data: the trigger forms, the account scope and the webhook address.
// Pure, so what the page sends and says is checked without drawing anything. The backend checks every config again
// (convex/lib/routineTriggers/validate.ts), so these only build the shapes and catch the obvious slip early.

export type TriggerConfig = { kind: string; config: Record<string, unknown>; accountIds?: string[] };

/** The pieces the form edits for one trigger. Fields a kind doesn't use stay empty. */
export type TriggerForm = {
  kind: string;
  /** schedule: clock times like 08:00, one per line or comma. */
  times: string;
  /** schedule: 0 is Sunday. */
  days: number[];
  /** calendar_start and calendar_end: minutes, before is negative. */
  offsetMinutes: number;
  /** mail and calendar: addresses or domains, comma or line separated. */
  people: string;
  /** conditional_incoming_email: the owner's words. */
  criteria: string;
  /** schedule: kept from the saved trigger so editing doesn't move it; a new one uses this device's zone. */
  zone: string;
  /** Anything the form has no field for (every-N-hours schedules, calendar filters), carried through unchanged. */
  rest: Record<string, unknown>;
};

export const DAY_CHOICES = [
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
  { day: 0, label: "Sun" },
] as const;

export const OFFSET_CHOICES: Record<"calendar_start" | "calendar_end", { value: number; label: string }[]> = {
  calendar_start: [
    { value: -5, label: "5 minutes before" },
    { value: -10, label: "10 minutes before" },
    { value: -15, label: "15 minutes before" },
    { value: -30, label: "30 minutes before" },
    { value: -60, label: "1 hour before" },
    { value: -120, label: "2 hours before" },
    { value: -1440, label: "A day before" },
  ],
  calendar_end: [
    { value: 0, label: "When it ends" },
    { value: 5, label: "5 minutes after" },
    { value: 15, label: "15 minutes after" },
    { value: 30, label: "30 minutes after" },
    { value: 60, label: "1 hour after" },
  ],
};

/** The presets for a calendar kind, plus the saved value when it isn't one of them, so the select never shows a wrong choice. */
export function offsetOptions(
  kind: "calendar_start" | "calendar_end",
  current: number,
): { value: number; label: string }[] {
  const list = OFFSET_CHOICES[kind];
  if (list.some((o) => o.value === current)) return list;
  const n = Math.abs(current);
  const words = n % 1440 === 0 ? `${n / 1440} days` : n % 60 === 0 ? `${n / 60} hours` : `${n} minutes`;
  const label = current === 0 ? "When it ends" : `${words} ${current < 0 ? "before" : "after"}`;
  return [{ value: current, label }, ...list];
}

const rec = (x: unknown): Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : {};

/** Words the owner types for people: split on commas, spaces and new lines, lowercased, no repeats. */
export function peopleFromText(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/[\s,;]+/)
        .map((p) => p.trim().replace(/^@+/, "").toLowerCase())
        .filter(Boolean),
    ),
  ];
}

export function peopleToText(people: unknown): string {
  return Array.isArray(people) ? people.filter((p): p is string => typeof p === "string").join(", ") : "";
}

export function timesFromText(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/[\s,;]+/)
        .map(padTime)
        .filter(Boolean),
    ),
  ].sort();
}

/** "8:30" as "08:30"; anything that isn't a clock time comes back as typed so the backend names the problem. */
function padTime(t: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  return m ? `${(m[1] ?? "").padStart(2, "0")}:${m[2]}` : t.trim();
}

/** Kinds that take a form here. The rest of the list (session timers, presence) is never offered to the owner. */
export const FORM_KINDS: readonly string[] = [
  "schedule",
  "calendar_start",
  "calendar_end",
  "incoming_email",
  "conditional_incoming_email",
  "outgoing_email",
  "calendar_changed",
  "calendar_rsvp",
  "email_to_agent",
];

export function blankForm(kind: string, zone: string): TriggerForm {
  return {
    kind,
    times: kind === "schedule" ? "08:00" : "",
    days: [1, 2, 3, 4, 5],
    offsetMinutes: kind === "calendar_end" ? 5 : -15,
    people: "",
    criteria: "",
    zone,
    rest: {},
  };
}

const OWN_FIELDS = new Set(["times", "days", "zone", "mode", "offsetMinutes", "people", "attendees", "criteria"]);

/** An existing trigger as a form. A schedule that repeats every few hours has no field here, so it is kept whole. */
export function formFromTrigger(trigger: { kind: string; config?: unknown }, zone: string): TriggerForm {
  const c = rec(trigger.config);
  const base = blankForm(trigger.kind, typeof c.zone === "string" ? c.zone : zone);
  const rest = Object.fromEntries(Object.entries(c).filter(([k]) => !OWN_FIELDS.has(k)));
  if (trigger.kind === "schedule" && c.mode === "every_hours") return { ...base, rest: c };
  return {
    ...base,
    times: Array.isArray(c.times) ? (c.times as string[]).join(", ") : base.times,
    days: Array.isArray(c.days) ? (c.days as number[]) : base.days,
    offsetMinutes: typeof c.offsetMinutes === "number" ? c.offsetMinutes : base.offsetMinutes,
    people: peopleToText(c.people ?? c.attendees),
    criteria: typeof c.criteria === "string" ? c.criteria : "",
    rest,
  };
}

/** True for a schedule the form can't edit (it repeats every few hours). */
export const isWholeKept = (form: TriggerForm): boolean => form.kind === "schedule" && form.rest.mode === "every_hours";

/** What the form says is wrong, in plain words, or null. */
export function formProblem(form: TriggerForm): string | null {
  if (isWholeKept(form)) return null;
  if (form.kind === "schedule") {
    if (timesFromText(form.times).length === 0) return "Add at least one time, like 08:00.";
    if (form.days.length === 0) return "Pick at least one day.";
  }
  if (form.kind === "conditional_incoming_email" && !form.criteria.trim()) return "Say which emails should start it.";
  return null;
}

/** The form as the trigger the backend saves. */
export function configFromForm(form: TriggerForm): TriggerConfig {
  const kind = form.kind;
  if (isWholeKept(form)) return { kind, config: form.rest };
  const people = peopleFromText(form.people);
  switch (kind) {
    case "schedule":
      return {
        kind,
        config: { mode: "times", times: timesFromText(form.times), days: [...form.days].sort(), zone: form.zone },
      };
    case "calendar_start":
    case "calendar_end":
      return {
        kind,
        config: { ...form.rest, offsetMinutes: form.offsetMinutes, ...(people.length ? { attendees: people } : {}) },
      };
    case "calendar_changed":
    case "calendar_rsvp":
      return { kind, config: { ...form.rest, ...(people.length ? { attendees: people } : {}) } };
    case "incoming_email":
    case "outgoing_email":
      return { kind, config: { ...form.rest, ...(people.length ? { people } : {}) } };
    case "conditional_incoming_email":
      return {
        kind,
        config: { ...form.rest, criteria: form.criteria.trim(), ...(people.length ? { people } : {}) },
      };
    default:
      return { kind, config: {} };
  }
}

/** Whether a kind has any field to fill in. */
export const hasFields = (kind: string): boolean => kind !== "email_to_agent";

/** The list with one trigger swapped (index) or added (index null) or removed (config null). Triggers carry their saved account ids along. */
export function withTrigger<T extends TriggerConfig>(
  list: readonly T[],
  index: number | null,
  next: TriggerConfig | null,
): TriggerConfig[] {
  const out: TriggerConfig[] = list.map((t) => ({
    kind: t.kind,
    config: rec(t.config),
    ...(t.accountIds ? { accountIds: t.accountIds } : {}),
  }));
  if (index === null) return next ? [...out, next] : out;
  if (next === null) return out.filter((_, i) => i !== index);
  out[index] = { ...next, ...(out[index]?.accountIds ? { accountIds: out[index]?.accountIds } : {}) };
  return out;
}

/** The webhook's whole address. The site address is the deployment's with .convex.cloud swapped for .convex.site. */
export function webhookUrl(path: string, convexUrl: string | undefined): string {
  const site = convexUrl?.replace(/\.convex\.cloud\/?$/, ".convex.site").replace(/\/$/, "") ?? "";
  return `${site}${path}`;
}

export const SCOPE_CHOICES = [
  { value: "all", label: "All accounts" },
  { value: "trigger", label: "The one that started it" },
  { value: "selected", label: "Chosen accounts" },
] as const;

export const SCOPE_HELP: Record<string, string> = {
  all: "It can use every account you have connected.",
  trigger: "A run uses only the account whose mail or calendar started it.",
  selected: "It uses only the accounts you tick below.",
};
