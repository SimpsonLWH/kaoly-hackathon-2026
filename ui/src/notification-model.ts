// Pure helpers for the Notifications page: the stored settings as plain choices, and the words each choice is saved with
// (convex/notificationSettings.ts takes the same words as the setup conversation: "07:30 weekdays", "23:00-07:00", "no").

import { DEFAULT_APPROVAL_WAYS, DEFAULT_SCHEDULING_WAYS } from "./shared/alerts";

export type Span = "weekdays" | "weekends" | "daily";
export type Source = "calendar" | "deadlines" | "open_loops" | "email";

export interface NotificationSettings {
  brief: { time: string; days: number[] } | null;
  briefContents: string[];
  importantKinds: string[];
  checkIns: { enabled: boolean; cadence: "weekly"; topics: string[] };
  quiet: { start: string; end: string } | null;
  email: boolean;
  /** Whether a routine using far more credits than usual is flagged (older data has no value: on). */
  costAlerts?: boolean;
  autowork: { mailReplies: boolean; meetingPrep: boolean; routineResults: boolean; followupDrafts: boolean };
  alerts: {
    threshold: Threshold;
    channels: Record<Level, Channel[]>;
    emailFallback: boolean;
    /** Where approval requests and scheduling messages reach you (older data has neither: the app, and the app plus email). */
    approvalChannel?: Channel[];
    schedulingChannel?: Channel[];
  };
  undo: { setting: string; at: number } | null;
}

export type Threshold = "all" | "important" | "urgent";
export type Level = "watch" | "important" | "urgent";
export type Channel = "app" | "email" | "text";

export const THRESHOLDS: { value: Threshold; label: string }[] = [
  { value: "all", label: "All of them" },
  { value: "important", label: "Important and urgent" },
  { value: "urgent", label: "Urgent only" },
];
export const LEVELS: { value: Level; label: string; detail: string }[] = [
  { value: "watch", label: "Early signals", detail: "Something to keep an eye on." },
  { value: "important", label: "Needs a reply soon", detail: "Worth knowing soon." },
  { value: "urgent", label: "Urgent", detail: "Can't wait." },
];
export const CHANNELS: { value: Channel; label: string }[] = [
  { value: "app", label: "In the app" },
  { value: "email", label: "Email" },
  { value: "text", label: "Text" },
];

export const SPANS: { value: Span; label: string; days: number[] }[] = [
  { value: "weekdays", label: "Weekdays", days: [1, 2, 3, 4, 5] },
  { value: "weekends", label: "Weekends", days: [0, 6] },
  { value: "daily", label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
];

export const SOURCES: { value: Source; label: string }[] = [
  { value: "calendar", label: "Your calendar" },
  { value: "deadlines", label: "Deadlines" },
  { value: "open_loops", label: "Things still waiting on someone" },
  { value: "email", label: "Important emails" },
];

export const IMPORTANT_LABEL: Record<string, string> = {
  security_alert: "Security alerts",
  deadline_moved: "A deadline that moves",
  bill_due: "A bill that's due",
};

export const DEFAULT_BRIEF = "07:30 weekdays";
export const DEFAULT_QUIET = "23:00-07:00";

/** Which of the three day choices a stored list of days is, or null for any other list. */
export function spanOf(days: readonly number[]): Span | null {
  const set = new Set(days);
  return SPANS.find((s) => s.days.length === set.size && s.days.every((d) => set.has(d)))?.value ?? null;
}

export const briefAnswer = (time: string, span: Span): string => `${time} ${span}`;

/** The days as words, for a list that isn't one of the three choices. */
export function daysWords(days: readonly number[]): string {
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return [...days]
    .sort((a, b) => a - b)
    .map((d) => names[d] ?? "")
    .join(", ");
}

/** The quiet hours as the answer they are saved with, or null when they make no stretch of time. */
export function quietAnswer(start: string, end: string): string | null {
  return start === end ? null : `${start}-${end}`;
}

/** The sources in the order the page lists them, with one switched on or off. Null if that would leave none. */
export function contentsWith(current: readonly string[], source: Source, on: boolean): string | null {
  const next = SOURCES.map((s) => s.value).filter((v) => (v === source ? on : current.includes(v)));
  return next.length === 0 ? null : next.join(",");
}

/** The topics typed in as one list, saved as the setup conversation does: "weekly" names none. A single topic that reads as one
 * of its own answers ("no", "none", "weekly") would be taken for that answer, so it is null and the page asks for another name. */
export function topicsAnswer(text: string): string | null {
  const list = text
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  if (list.length === 0) return "weekly";
  if (list.length === 1 && ["no", "none", "weekly"].includes((list[0] ?? "").toLowerCase())) return null;
  return list.join(",");
}

const SETTING_WORDS: Record<string, string> = {
  brief: "your morning brief",
  contents: "what the brief covers",
  important: "what counts as important",
  topics: "your check-ins",
  quiet: "your quiet hours",
  alerts: "your alerts",
  email: "your email setting",
  costAlerts: "your routine cost alerts",
  autowork: "what your AI employee prepares on its own",
};

/** What the last change was about, for the Undo line. */
export const settingWords = (setting: string): string => SETTING_WORDS[setting] ?? "your last change";

/** The channels stored for a level as a list: an older single value reads as a list of one. */
export function channelsOf(stored: Channel | readonly Channel[] | undefined): Channel[] {
  if (stored === undefined) return [];
  return typeof stored === "string" ? [stored] : [...stored];
}

/** The channels after one is switched on or off, kept in the order they are shown. */
export function toggleChannel(current: readonly Channel[], channel: Channel, on: boolean): Channel[] {
  return CHANNELS.map((c) => c.value).filter((c) => (c === channel ? on : current.includes(c)));
}

/** Where approval requests reach you when nothing is stored, and where scheduling messages do. */
export const DEFAULT_APPROVAL: Channel[] = DEFAULT_APPROVAL_WAYS;
export const DEFAULT_SCHEDULING: Channel[] = DEFAULT_SCHEDULING_WAYS;

/** The ways as words: "the app", "the app and email", "the app, email and text". */
export function waysWords(list: readonly Channel[]): string {
  const names = list.map((c) => (c === "app" ? "the app" : c === "email" ? "email" : "text"));
  if (names.length <= 1) return names[0] ?? "the app";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** One sample line: the app always has it; email and text are "also". Email only counts while the email switch is on; text waits until texting is set up. */
export function reachLine(noun: string, ways: readonly Channel[], emailOn: boolean): string {
  const also: string[] = [];
  if (ways.includes("email") && emailOn) also.push("email");
  if (ways.includes("text")) also.push("text, once texting is set up");
  let line = `${noun} always show in the app`;
  if (also.length > 0) line += `, and also reach you by ${also.join(" and ")}`;
  line += ".";
  if (ways.includes("email") && !emailOn) line += " Email is turned off, so they stay in the app.";
  return line;
}
