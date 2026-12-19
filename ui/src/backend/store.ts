// The app's data, in memory. A query is answered once from the fixtures (./mock-data) and the answer is
// kept, so every screen reading it sees the same records and a write moves them all at once. Nothing is
// saved: a reload brings the fixtures back as they were.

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
