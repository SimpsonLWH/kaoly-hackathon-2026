// Pure helpers for the Scheduling page: the owner's preferences as the server keeps them (days are 1 Monday to 7 Sunday),
// the words for each choice, the plain "what will be offered" line and the checks made before anything is saved.
// No React here, so these are tested on their own (scheduling-model.test.ts).

import type { Id } from "./backend/data-model";
import { daysLabel, listJoin } from "./settings-model";
import { WEEKDAYS, type Weekday } from "./types";

export type Strength = "prefer" | "avoid" | "never";
export type RuleKind = "lunch" | "no_meetings" | "focus" | "preferred_window" | "commute" | "other";
export type DayShaping = "consolidate" | "spread" | "none";
export type Provider = "video" | "phone" | "none";

export interface Rule {
  kind: RuleKind;
  strength: Strength;
  days: number[];
  start: string;
  end: string;
  label?: string;
}

export interface Prefs {
  workingHours: { day: number; start: string; end: string }[];
  hardLimit: boolean;
  bufferMinutes: number;
  minNoticeHours: number;
  maxMeetingHours?: number;
  maxBackToBack?: number;
  breakMinutes: number;
  dayShaping: DayShaping;
  rules: Rule[];
  proposalCount: number;
  proposalDays: number;
  conferencing: { provider: Provider; phone?: string; when: "always" | "with_guests" };
  other: string;
  // Which calendars count as busy (none listed: every calendar that is on), where new meetings are booked, whether your AI employee is
  // copied on scheduling emails, when proposed times start, and the gap in minutes between proposed options.
  busyCalendars?: CalendarRef[];
  bookOn?: CalendarRef;
  copyAssistant?: boolean;
  startStyle?: StartStyle;
  optionGapMinutes?: number;
}

export type Area = "work" | "personal";
export type StartStyle = "on_the_hour" | "half_hour" | "any";
export interface CalendarRef {
  connection: Id<"connections">;
  calendarId: string;
}
export interface CalendarInfo extends CalendarRef {
  name: string;
  primary: boolean;
  on: boolean;
}

export const AREA_LABEL: Record<Area, string> = { work: "Work", personal: "Personal" };
export const START_STYLE_LABEL: Record<StartStyle, string> = {
  on_the_hour: "On the hour",
  half_hour: "On the hour or half past",
  any: "Any time",
};

export interface Trip {
  label: string;
  zone: string;
  start: string;
  end: string;
}

export const RULE_KIND_LABEL: Record<RuleKind, string> = {
  lunch: "Lunch",
  no_meetings: "No meetings",
  focus: "Focus time",
  preferred_window: "Preferred times",
  commute: "Commute",
  other: "Something else",
};

export const STRENGTH_LABEL: Record<Strength, string> = { prefer: "Prefer", avoid: "Avoid", never: "Never" };

export const NEW_RULE: Rule = { kind: "lunch", strength: "avoid", days: [1, 2, 3, 4, 5], start: "12:00", end: "13:00" };

/** The day numbers a picker's letters stand for, and back. */
export const dayOf = (d: Weekday): number => WEEKDAYS.indexOf(d) + 1;
export const weekdaysOf = (days: readonly number[]): Weekday[] => WEEKDAYS.filter((d) => days.includes(dayOf(d)));
export const numbersOf = (days: readonly Weekday[]): number[] => days.map(dayOf).sort((a, b) => a - b);

/** One working day's hours, or null when that day isn't worked. */
export function hoursFor(p: Prefs, day: number): { start: string; end: string } | null {
  const h = p.workingHours.find((x) => x.day === day);
  return h ? { start: h.start, end: h.end } : null;
}

/** The working hours with one day switched on (9 to 5 unless given), changed or off. Kept in week order. */
export function withDay(p: Prefs, day: number, hours: { start: string; end: string } | null): Prefs {
  const rest = p.workingHours.filter((h) => h.day !== day);
  const next = hours ? [...rest, { day, ...hours }] : rest;
  return { ...p, workingHours: next.sort((a, b) => a.day - b.day) };
}

export const DEFAULT_HOURS = { start: "09:00", end: "17:00" };

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** Whether a start and end make a real stretch of time. */
export function stretchOk(start: string, end: string): boolean {
  return TIME.test(start) && TIME.test(end) && minutes(start) < minutes(end);
}

/** A plain reason a change can't be kept, found before it is sent, or null. */
export function prefsProblem(p: Prefs): string | null {
  if (p.workingHours.some((h) => !stretchOk(h.start, h.end))) return "Working hours need a start before the end.";
  if (p.rules.some((r) => !stretchOk(r.start, r.end))) return "Each rule needs a start before the end.";
  if (p.rules.some((r) => r.days.length === 0)) return "Each rule needs at least one day.";
  if (p.conferencing.provider === "phone" && !phoneOk(p.conferencing.phone ?? "")) {
    return "Add a phone number for phone meetings.";
  }
  return null;
}

/** A number the server will keep: digits with the usual marks, at least seven digits. */
export function phoneOk(phone: string): boolean {
  return /^[+()\d\s.-]{3,30}$/.test(phone) && (phone.match(/\d/g) ?? []).length >= 7;
}

/** Trips can't overlap and each needs real dates, start before end. Returns what's wrong, or null. */
export function tripsProblem(trips: readonly Trip[]): string | null {
  if (trips.some((t) => !t.start || !t.end || t.start > t.end))
    return "A trip needs dates, with the start before the end.";
  const sorted = [...trips].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  for (let i = 1; i < sorted.length; i++) {
    if ((sorted[i]?.start ?? "") <= (sorted[i - 1]?.end ?? "")) return "Trips can't overlap.";
  }
  return null;
}

function noticeText(hours: number): string {
  if (hours === 0) return "can be booked straight away";
  return `needs ${hours} ${hours === 1 ? "hour" : "hours"} notice`;
}

/** The line that says what the preferences will offer, in plain words. */
export function schedulingSummary(p: Prefs): string {
  const week = weekdaysOf(p.workingHours.map((h) => h.day));
  const worked = p.workingHours.length
    ? `on ${daysLabel(week)}${sameHours(p) ? `, ${p.workingHours[0]?.start} to ${p.workingHours[0]?.end}` : ", at the hours you set"}`
    : "but there are no working hours";
  const offers = `Offers ${p.proposalCount} ${p.proposalCount === 1 ? "time" : "times"} over the next ${p.proposalDays} ${p.proposalDays === 1 ? "day" : "days"}, ${worked}.`;
  const notice = `A meeting ${noticeText(p.minNoticeHours)}.`;
  const shape =
    p.dayShaping === "consolidate"
      ? "Groups meetings onto fewer days."
      : p.dayShaping === "spread"
        ? "Spreads meetings across the week."
        : "";
  const limits = [p.bufferMinutes > 0 ? `${p.bufferMinutes} minutes between meetings` : "meetings can touch"];
  limits.push(
    p.maxMeetingHours === undefined
      ? "no daily limit"
      : `no more than ${p.maxMeetingHours} ${p.maxMeetingHours === 1 ? "hour" : "hours"} of meetings a day`,
  );
  if (p.hardLimit) limits.push("never outside working hours");
  if (p.rules.length) limits.push(`${p.rules.length} standing ${p.rules.length === 1 ? "rule" : "rules"}`);
  return [offers, notice, shape, `Keeps ${listJoin(limits)}.`].filter(Boolean).join(" ");
}

function sameHours(p: Prefs): boolean {
  const first = p.workingHours[0];
  return !!first && p.workingHours.every((h) => h.start === first.start && h.end === first.end);
}

/** "Avoid: lunch, Friday, 12:00 to 13:00 (Family time)", as the rules list shows it. */
export function ruleSummary(r: Rule): string {
  const when = r.days.length ? daysLabel(weekdaysOf(r.days)) : "no days";
  const name = r.label ? ` (${r.label})` : "";
  return `${STRENGTH_LABEL[r.strength]}: ${RULE_KIND_LABEL[r.kind].toLowerCase()}, ${when}, ${r.start} to ${r.end}${name}`;
}

export const PROVIDER_LABEL: Record<Provider, string> = {
  video: "A video link",
  phone: "A phone call",
  none: "Nothing",
};

const sameCal = (a: CalendarRef, b: CalendarRef) => a.connection === b.connection && a.calendarId === b.calendarId;
const keyOf = (c: CalendarRef) => `${c.connection}/${c.calendarId}`;

/** Whether a calendar counts as busy: none listed means every calendar that is on. */
export function countsAsBusy(p: Prefs, c: CalendarRef): boolean {
  return !p.busyCalendars || p.busyCalendars.length === 0 || p.busyCalendars.some((b) => sameCal(b, c));
}

/** The busy list after one calendar is switched on or off. Everything on is stored as no list. Null when nothing would be left. */
export function busyAfter(
  p: Prefs,
  calendars: readonly CalendarInfo[],
  c: CalendarRef,
  on: boolean,
): CalendarRef[] | undefined | null {
  const live = calendars.filter((x) => x.on);
  const next = live
    .filter((x) => (sameCal(x, c) ? on : countsAsBusy(p, x)))
    .map(({ connection, calendarId }) => ({ connection, calendarId }));
  if (next.length === 0) return null;
  return next.length === live.length ? undefined : next;
}

/** The calendar to book on, as a select value ("" is the main one). */
export const bookKey = (p: Prefs): string => (p.bookOn ? keyOf(p.bookOn) : "");
export const calendarKey = keyOf;

// The week view: the hours of a day the grid shows, the step an edge moves in, and the blocks as minutes.
export const GRID_START = 6 * 60;
export const GRID_END = 24 * 60;
export const STEP = 30;
export const MIN_BLOCK = 60;

export const toMinutes = (t: string): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const fromMinutes = (m: number): string =>
  `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** A time snapped to the step and kept inside the grid. */
export const snapMinutes = (m: number): number => Math.min(GRID_END, Math.max(GRID_START, Math.round(m / STEP) * STEP));

/** One edge of a day's block moved to a time: snapped, kept inside the grid, and never closer to the other edge than the shortest block. */
export function moveEdge(
  block: { start: string; end: string },
  edge: "start" | "end",
  minutes: number,
): { start: string; end: string } {
  const start = toMinutes(block.start);
  const end = toMinutes(block.end);
  if (edge === "start") return { start: fromMinutes(Math.min(snapMinutes(minutes), end - MIN_BLOCK)), end: block.end };
  return { start: block.start, end: fromMinutes(Math.max(snapMinutes(minutes), start + MIN_BLOCK)) };
}

/** Hours worked in a day, as "8 h" or "7.5 h". */
export function blockLength(block: { start: string; end: string }): string {
  const hours = (toMinutes(block.end) - toMinutes(block.start)) / 60;
  return `${hours} h`;
}
