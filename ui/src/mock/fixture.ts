// Mirror fixtures for side-by-sides (dev only, mock routes only). A mock screen can show the exact content of a reference shot,
// so a pixel diff compares like with like. The content is never in the repo: it is read from this browser only.
//   ?fixture=local      the JSON blob pasted into localStorage under FIXTURE_KEY (a capture script sets it from a local file)
//   ?fixture=<json>     the JSON itself, URL-encoded
// Anything that does not parse is ignored and the screen keeps its committed sample data.

export const FIXTURE_KEY = "pemblo.mock-fixture";

export function mockFixture(
  params: URLSearchParams,
  storage: Pick<Storage, "getItem"> | null = safeStorage(),
): unknown {
  const raw = params.get("fixture");
  if (!raw) return null;
  const text = raw === "local" ? (storage?.getItem(FIXTURE_KEY) ?? null) : raw;
  if (!text) return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** A day as the fixture writes it ("2026-10-25"), as a time; anything else is null. */
export function fixtureDay(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  const at = Date.parse(value.length === 10 ? `${value}T12:00:00Z` : value);
  return Number.isNaN(at) ? null : at;
}

/** A string field, or the fallback. */
export function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}
