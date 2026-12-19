// Pure helpers for Settings: the words, the live "what will be offered" line, and the checks on
// what people type. No React here, so these are tested on their own (settings-model.test.ts).

import {
  type Channel,
  type Kind,
  type Scheduling,
  type Settings,
  type SettingsPatch,
  type StandingRule,
  WEEKDAYS,
  type Weekday,
} from "./types";

export const DAY_NAME: Record<Weekday, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

export const DAY_INITIAL: Record<Weekday, string> = {
  mon: "M",
  tue: "T",
  wed: "W",
  thu: "T",
  fri: "F",
  sat: "S",
  sun: "S",
};

/** "a", "a and b", "a, b and c". */
export function listJoin(parts: readonly string[]): string {
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** The days, in week order, as a phrase: "Monday to Friday", "the weekend", "Monday and Wednesday". */
export function daysLabel(days: readonly Weekday[]): string {
  const ordered = WEEKDAYS.filter((d) => days.includes(d));
  if (ordered.length === 0) return "no days";
  if (ordered.length === 7) return "every day";
  if (ordered.join() === WEEKDAYS.slice(0, 5).join()) return "Monday to Friday";
  if (ordered.join() === "sat,sun") return "the weekend";
  return listJoin(ordered.map((d) => DAY_NAME[d]));
}

function noticeText(hours: number): string {
  if (hours === 0) return "Can be booked straight away";
  return `${hours} ${hours === 1 ? "hour" : "hours"} notice`;
}

/** The line that says what the settings will offer, in plain words. */
export function schedulingSummary(s: Scheduling): string {
  const { choices, minNoticeHours, preferDifferentDays, startStyle, gapMin } = s.proposals;
  const windows = s.hours.windows.map((w) => `${daysLabel(w.days)}, ${w.start} to ${w.end}`);
  const offers = `Offers ${choices} ${choices === 1 ? "time" : "times"}${windows.length ? ` on ${listJoin(windows)}` : ", but there are no working hours"}.`;

  const proposal = [noticeText(minNoticeHours)];
  if (preferDifferentDays) proposal.push("one per day where it can");
  if (gapMin > 0) proposal.push(`at least ${gapMin} minutes apart`);
  if (startStyle === "ranges") proposal.push("shown as ranges");
  const proposalLine = `${proposal.join(", ")}.`;

  const dayLine =
    s.dayShape === "consolidate" ? "Groups meetings onto fewer days." : "Spreads meetings across the week.";

  const limits: string[] = [];
  limits.push(s.bufferMin > 0 ? `${s.bufferMin} minutes between meetings` : "meetings can touch");
  if (s.maxMeetingHours !== null) limits.push(`no more than ${s.maxMeetingHours} hours of meetings a day`);
  else limits.push("no daily limit");
  limits.push(
    s.breakMin > 0
      ? `a ${s.breakMin}-minute break after ${s.maxBackToBackHours} hours back to back`
      : `no break needed after ${s.maxBackToBackHours} hours back to back`,
  );
  limits.push(`never before ${s.hours.hardLimit.start} or after ${s.hours.hardLimit.end}`);
  if (s.rules.length) limits.push(`${s.rules.length} standing ${s.rules.length === 1 ? "rule" : "rules"}`);
  const limitLine = `Keeps ${listJoin(limits)}.`;

  return [offers, proposalLine, dayLine, limitLine].join(" ");
}

/** "Avoid Friday 16:00 to 18:00: Family time", as the rules list shows it. */
export function ruleSummary(r: StandingRule): string {
  const verb = r.kind === "avoid" ? "Avoid" : r.kind === "prefer" ? "Prefer" : "Never";
  const when = r.days.length ? daysLabel(r.days) : "Every day";
  const clock = `${r.from} to ${r.to}`;
  return `${verb} ${when}, ${clock}${r.note ? `: ${r.note}` : ""}`;
}

/** Sets patch values over the base, key by key, at any depth. Lists and plain values replace. */
export function mergeDeep<T>(base: T, patch: unknown): T {
  if (!isObject(base) || !isObject(patch)) return (patch === undefined ? base : patch) as T;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(patch)) out[k] = k in out ? mergeDeep(out[k], v) : v;
  return out as T;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** The settings as they'll be once a patch is saved, shown before the server answers. */
export function applyPatch(doc: Settings, patch: SettingsPatch): Settings {
  return mergeDeep(doc, patch);
}

const FALLBACK_ZONES = [
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

/** Every time zone the browser knows, with the current one kept in the list even if it's unusual. */
export function zoneOptions(current: string): string[] {
  const known = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  const base = ["UTC", ...(known.length ? known : FALLBACK_ZONES).filter((z) => z !== "UTC")];
  return base.includes(current) ? base : [current, ...base];
}

/** This device's time zone, or UTC when the browser won't say. */
export function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** A number typed into a field, or null when it's empty, not a number, out of range or (if asked) not whole. */
export function numberIn(raw: string, min: number, max: number, whole = false): number | null {
  const t = raw.trim();
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  if (whole && !Number.isInteger(n)) return null;
  return n;
}

/** Whether a "HH:MM" time is one a window can start or end at. */
export function clockOk(hhmm: string, allowEndOfDay = false): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(hhmm) || (allowEndOfDay && hhmm === "24:00");
}

/** What's wrong with a trusted contact as typed, or null when it's ready to save. */
export function trustedProblem(name: string, email: string): string | null {
  if (!name.trim()) return "Add their name.";
  const e = email.trim();
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return "That email doesn't look right.";
  return null;
}

export const RELATIONSHIPS = ["Colleague", "Manager", "Client", "Vendor", "Friend", "Family"];

export const KINDS: Kind[] = ["approvals", "briefings", "failures", "mentions"];
export const CHANNELS: Channel[] = ["inApp", "email", "push"];
export const KIND_LABEL: Record<Kind, string> = {
  approvals: "Approvals",
  briefings: "Briefings",
  failures: "Routine failures",
  mentions: "Mentions",
};
export const CHANNEL_LABEL: Record<Channel, string> = { inApp: "In app", email: "Email", push: "Push" };
export const THREAD_LABEL = { mute: "Mute", mentions: "Mentions", all: "All" } as const;

export const MODE_COPY = {
  auto: { label: "Auto", detail: "Anyone in the thread can ask. Sends wait for you." },
  balanced: { label: "Balanced", detail: "Only you can make requests. Sends and changes wait for your OK." },
  strict: { label: "Strict", detail: "Only you can make requests. Changes, sends and shares wait for your OK." },
} as const;

export const LANGUAGES: [string, string][] = [
  ["auto", "Automatic"],
  ["en-GB", "English (UK)"],
  ["en-US", "English (US)"],
  ["fr", "Français"],
  ["de", "Deutsch"],
  ["es", "Español"],
];

export const CONFERENCING: [Scheduling["conferencing"]["provider"], string][] = [
  ["none", "None"],
  ["google-meet", "Google Meet"],
  ["zoom", "Zoom"],
  ["teams", "Microsoft Teams"],
  ["custom", "Your own link"],
];

/** A time zone, shown by its city ("Europe/London" is London, "America/New_York" New York). */
export function zoneCity(zone: string): string {
  const last = zone.split("/").pop() ?? zone;
  return last.replace(/_/g, " ") || zone;
}

/** "auto" is Automatic; a listed tag has its label; any other tag is named in English ("en" is English). */
export function languageName(tag: string): string {
  const listed = LANGUAGES.find(([value]) => value === tag);
  if (listed) return listed[1];
  try {
    const name = new Intl.DisplayNames(["en"], { type: "language" }).of(tag);
    if (name && name !== tag) return name;
  } catch {
    // Not a tag Intl knows; the tag itself is shown.
  }
  return tag;
}

/** The language options, with the saved one added by its name when it isn't listed, so the dropdown
 *  never shows a raw tag like "en". */
export function languageOptions(current: string): { value: string; label: string }[] {
  const listed = LANGUAGES.map(([value, label]) => ({ value, label }));
  if (listed.some((o) => o.value === current)) return listed;
  return [...listed, { value: current, label: languageName(current) }];
}
