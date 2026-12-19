// How the Routines and Skills lists are shown: a Status menu (All, Enabled, Disabled) and a
// Display menu (Sort by, Layout). The choices are kept per browser; they are a viewer's convenience.

export type StatusFilter = "all" | "enabled" | "disabled";
export type RoutineSort = "updated" | "name" | "credits";
export type SkillSort = "name" | "updated";
export type Layout = "list" | "card";

export const STATUS_LABEL: Record<StatusFilter, string> = { all: "All", enabled: "Enabled", disabled: "Disabled" };

const time = (v: string | number) => (typeof v === "number" ? v : Date.parse(v) || 0);

/** Keeps the rows whose on/off state matches the filter. */
export function byStatus<T extends { enabled: boolean }>(list: readonly T[], status: StatusFilter): T[] {
  if (status === "all") return [...list];
  return list.filter((r) => r.enabled === (status === "enabled"));
}

/** Recently updated first, Name A to Z, or Credit usage (the last 30 days) highest first. Ties keep name order. */
export function sortRoutines<T extends { name: string; updatedAt: string | number; spend30?: number }>(
  list: readonly T[],
  by: RoutineSort,
): T[] {
  const name = (a: T, b: T) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  return [...list].sort((a, b) => {
    if (by === "name") return name(a, b);
    if (by === "credits") return (b.spend30 ?? 0) - (a.spend30 ?? 0) || name(a, b);
    return time(b.updatedAt) - time(a.updatedAt) || name(a, b);
  });
}

export function sortSkills<T extends { name: string; updatedAt: string | number }>(
  list: readonly T[],
  by: SkillSort,
): T[] {
  return sortRoutines(list, by === "name" ? "name" : "updated");
}

/** Reads a stored choice, falling back when storage is refused or holds something unknown. */
export function readChoice<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v !== null && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeChoice(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private windows can refuse storage; the choice then lasts for this visit only.
  }
}
