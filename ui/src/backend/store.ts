// The app's data, in memory. A query is answered once from the fixtures (./mock-data) and the answer is
// kept, so every screen reading it sees the same records and a write moves them all at once. Nothing is
// saved: a reload brings the fixtures back as they were.

import { LIVE_PREPEND, LIVE_QUERIES, forgetShared } from "./live";
import { onLocalChange } from "./live-threads";
import { answer, hasFixture, listFor } from "./mock-data";
import { type FunctionReference, getFunctionName } from "./server";

/** One query's slot: its name and the arguments it was asked with. */
function slot(name: string, args: unknown): string {
  return `${name}|${stable(args)}`;
}

// Arguments in a fixed key order, so two calls that pass the same arguments share one slot.
function stable(value: unknown): string {
  if (value === undefined) return "{}";
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined);
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(",")}}`;
}

const values = new Map<string, unknown>();
const listeners = new Set<() => void>();

/** The names of queries no fixture answers. Read `window.__unanswered` in the console to list them; a
 * screen that looks empty names its gap there. */
export const unanswered = new Set<string>();

if (typeof window !== "undefined") {
  (window as unknown as { __unanswered: () => string[] }).__unanswered = () => [...unanswered].sort();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function announce(): void {
  for (const listener of [...listeners]) listener();
}

// biome-ignore lint/suspicious/noExplicitAny: an answer is whatever its fixture holds.
type Any = any;

/** One query's answer, made from the fixtures the first time it is asked for and kept after that. */
export function read(ref: FunctionReference | string, args: unknown): Any {
  const name = getFunctionName(ref);
  const key = slot(name, args);
  if (values.has(key)) return values.get(key);
  if (startLive(key, name, args, false)) return values.get(key);
  const value = answer(name, (args ?? {}) as Record<string, unknown>);
  if (!hasFixture(name)) unanswered.add(name);
  values.set(key, value);
  return value;
}

/** The whole list behind a paged query, so a page is a slice of it and a write moves every page at once. */
export function readList(ref: FunctionReference | string, args: unknown): Any[] {
  const name = getFunctionName(ref);
  const key = `${slot(name, args)}|list`;
  const kept = values.get(key);
  if (Array.isArray(kept)) return kept;
  if (startLive(key, name, args, true)) return values.get(key) as Any[];
  const made = listFor(name, (args ?? {}) as Record<string, unknown>);
  if (!hasFixture(name)) unanswered.add(name);
  const list = made ?? [];
  values.set(key, list);
  return list;
}

/** Puts one query's answer back, and tells every screen reading it. */
export function write(ref: FunctionReference | string, args: unknown, value: unknown): void {
  values.set(slot(getFunctionName(ref), args), value);
  announce();
}

/** Puts a paged query's whole list back. */
export function writeList(ref: FunctionReference | string, args: unknown, list: unknown[]): void {
  values.set(`${slot(getFunctionName(ref), args)}|list`, list);
  announce();
}

/** Changes every slot of one query, whatever arguments it was asked with (a list and its pages). */
export function updateEvery(name: string, change: (value: unknown) => unknown): void {
  for (const [key, value] of [...values]) {
    if (key.startsWith(`${name}|`)) values.set(key, change(value));
  }
  announce();
}

// ---- Live queries (./live) ----

// Every slot a live query fills, so a refresh can ask again for each.
const liveSlots = new Map<string, { name: string; args: unknown; list: boolean }>();

/** A replaced live list that has not answered yet. usePaginatedQuery reads it as its first page still loading, so a thread
 * shows its skeleton, not an empty thread, until the API answers. */
export const LOADING_LIST: unknown[] = [];

const fixtureList = (name: string, args: unknown): unknown[] =>
  listFor(name, (args ?? {}) as Record<string, unknown>) ?? [];

/** Starts a live query for this slot. False when no live fetcher covers it, so the fixture answers. */
function startLive(key: string, name: string, args: unknown, list: boolean): boolean {
  const pending = fetchLive(name, args, list);
  if (!pending) return false;
  liveSlots.set(key, { name, args, list });
  // Until the API answers: a list starts as the fixture list (empty for a replaced list), a single record as undefined.
  values.set(key, list ? (name in LIVE_PREPEND ? fixtureList(name, args) : LOADING_LIST) : undefined);
  settle(key, pending, list);
  return true;
}

function fetchLive(name: string, args: unknown, list: boolean): Promise<unknown> | null {
  const given = (args ?? {}) as Record<string, unknown>;
  const prepend = LIVE_PREPEND[name];
  if (prepend) {
    const rest = list ? fixtureList(name, args) : answer(name, given);
    return prepend()
      .catch(() => [])
      .then((live) => (Array.isArray(rest) ? [...live, ...rest] : rest));
  }
  const fetcher = LIVE_QUERIES[name];
  return fetcher ? fetcher(given) : null;
}

function settle(key: string, pending: Promise<unknown>, list: boolean): void {
  pending.then(
    (value) => {
      values.set(key, list && !Array.isArray(value) ? [] : value);
      announce();
    },
    () => {
      // The API did not answer: an empty answer, never a fixture that would claim something ran.
      const now = values.get(key);
      if (now === undefined || now === LOADING_LIST) values.set(key, list ? [] : null);
      announce();
    },
  );
}

/** Asks the API again for every live slot. The old answer stays on screen until the new one arrives. */
export function refreshLive(): void {
  forgetShared();
  for (const [key, { name, args, list }] of liveSlots) {
    const pending = fetchLive(name, args, list);
    if (pending) settle(key, pending, list);
  }
}

// A reply growing in a thread typed in this browser: ask again for that thread's messages only, at most every 50ms.
const dirty = new Set<string>();
let flushing = 0;
onLocalChange((threadId) => {
  dirty.add(threadId);
  if (flushing) return;
  flushing = window.setTimeout(() => {
    flushing = 0;
    for (const [key, { name, args, list }] of liveSlots) {
      if (name !== "messages:list" || !dirty.has(String((args as { threadId?: unknown } | null)?.threadId ?? ""))) continue;
      const pending = fetchLive(name, args, list);
      if (pending) settle(key, pending, list);
    }
    dirty.clear();
  }, 50);
});

if (typeof window !== "undefined") {
  window.setInterval(() => {
    if (document.visibilityState === "visible") refreshLive();
  }, 8000);
}
