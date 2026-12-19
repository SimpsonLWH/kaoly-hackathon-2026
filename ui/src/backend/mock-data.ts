// What every screen reads. A backend function is answered here by its name ("threads:list"), from the
// fixtures in ./fixtures. Nothing reaches a network and nothing is saved.
//
// A name no fixture covers falls back to an empty answer shaped by the name, so a screen draws its own
// empty state instead of a loading spinner that never ends. The dev console lists those names
// (`window.__unanswered`), which is how a missing fixture is found.

import { LISTS, QUERIES, WRITES } from "./fixtures";

type Args = Record<string, unknown>;
// biome-ignore lint/suspicious/noExplicitAny: an answer is whatever its fixture holds.
type Any = any;

// Names that read a list of records. Anything else is taken to read one record, or nothing.
const LISTISH = /(^|[A-Za-z])(list|all|recent|history|search|options|suggestions|members|items)$/i;

/** Whether a fixture answers this name. */
export function hasFixture(name: string): boolean {
  return name in QUERIES || name in LISTS;
}

/** One query's answer: its fixture, or an empty answer shaped by its name. */
export function answer(name: string, args: Args): Any {
  const fixture = QUERIES[name];
  if (fixture) return fixture(args);
  const list = LISTS[name];
  if (list) return list(args);
  return LISTISH.test(name.split(":")[1] ?? "") ? [] : null;
}

/** The whole list behind a paged query. */
export function listFor(name: string, args: Args): Any[] | undefined {
  const list = LISTS[name];
  if (list) return list(args);
  const fixture = QUERIES[name];
  const value = fixture?.(args);
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object" && Array.isArray((value as { page?: unknown[] }).page)) {
    return (value as { page: unknown[] }).page;
  }
  return undefined;
}

/** A write. It answers the way the real one does, so the screen that called it carries on. */
export function run(name: string, args: Args): Any {
  const write = WRITES[name];
  if (write) return write(args);
  // A write nothing covers is accepted and forgotten. Many screens read a field off the answer, so the
  // shapes the screens check for are all here.
  return { ok: true, id: `mock_${Math.random().toString(36).slice(2, 10)}`, ...args };
}
