// Powers > Explore: the ready-made routines (convex/stockRoutines.ts list) under the reference's six task chips, by the backend's
// `category` for each routine.

export type ExploreRoutine = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  family?: string;
  category?: string;
  onByDefault: boolean;
  routineId?: string;
  enabled: boolean;
};

export const EXPLORE_CHIPS = [
  "All",
  "Manage Your Inbox",
  "Manage Your Calendar",
  "Prepare for Meetings",
  "Stay Informed",
  "Nurture Relationships",
  "Streamline Operations",
] as const;
export type ExploreChip = (typeof EXPLORE_CHIPS)[number];
export type ExploreCategory = Exclude<ExploreChip, "All">;

// The backend's task category for each ready-made routine (convex/engine/routines/exploreCategory.ts), as the chip it shows under.
const CHIP_OF: Record<string, ExploreCategory> = {
  inbox: "Manage Your Inbox",
  calendar: "Manage Your Calendar",
  meetings: "Prepare for Meetings",
  informed: "Stay Informed",
  relationships: "Nurture Relationships",
  operations: "Streamline Operations",
};

/** The chip a routine is listed under. */
export function categoryOf(r: Pick<ExploreRoutine, "category">): ExploreCategory {
  return CHIP_OF[r.category ?? ""] ?? "Streamline Operations";
}

/** The tile colour for a chip, from the reference's measured tile palette (ui-map/powers-tabs, both themes the same). */
export const TILE: Record<ExploreCategory, string> = {
  "Manage Your Inbox": "inbox",
  "Manage Your Calendar": "calendar",
  "Prepare for Meetings": "meetings",
  "Stay Informed": "informed",
  "Nurture Relationships": "people",
  "Streamline Operations": "ops",
};

/** Installed once the owner has their own copy, on or off. */
export const installed = (r: ExploreRoutine) => r.routineId !== undefined;

/** The carousel at the top: ready-made routines not installed yet, the ones on by default first, at most eight. */
export function featured(list: readonly ExploreRoutine[]): ExploreRoutine[] {
  return list
    .filter((r) => !installed(r))
    .sort((a, b) => Number(b.onByDefault) - Number(a.onByDefault))
    .slice(0, 8);
}

/** The grid under a chip, in the catalogue's order; chips with nothing under them are left out of the row. */
export function underChip(list: readonly ExploreRoutine[], chip: ExploreChip): ExploreRoutine[] {
  return chip === "All" ? [...list] : list.filter((r) => categoryOf(r) === chip);
}

export function chipsWithRoutines(list: readonly ExploreRoutine[]): ExploreChip[] {
  return EXPLORE_CHIPS.filter((c) => c === "All" || list.some((r) => categoryOf(r) === c));
}
