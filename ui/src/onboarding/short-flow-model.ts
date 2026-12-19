// The short setup: connect Google, confirm the time zone, wait while Pemblo reads, check what it learned. Terms come first, in their own screen
// (terms-gate.tsx). Which screen is shown comes only from what the server says is done, so a refresh or another device resumes in the same place.

export type Screen = "connect" | "zone" | "reading" | "check" | "finishing";

export interface Entry {
  id: string;
  status: "done" | "skipped";
}

export interface SetupState {
  enabled: boolean;
  version?: number;
  finished: boolean;
  /** The question "how did you hear about Pemblo" has been answered (kept on the server, per account). */
  surveyed?: boolean;
  steps: readonly Entry[];
  ready: { terms: boolean; google: boolean; timezone: boolean; building: "not_started" | "running" | "done" } | null;
}

const settled = (steps: readonly Entry[], id: string) => steps.some((s) => s.id === id);

/** The step that confirms name and time zone: "profile" in the short flow, "timezone" for an owner who began on the first one. */
export const zoneStep = (state: SetupState): "profile" | "timezone" => (state.version === 1 ? "timezone" : "profile");

/** Terms, Google and the name and time zone are all recorded, so setup can be finished. */
export const readyToFinish = (state: SetupState): boolean =>
  ["terms", "google", zoneStep(state)].every((id) => settled(state.steps, id));

/** The screen to show, or null when setup is over (or off) and the app should open. */
export function screenFor(state: SetupState, readingSeen: boolean): Screen | null {
  if (!state.enabled || state.finished) return null;
  if (!state.ready?.google) return "connect";
  if (!settled(state.steps, zoneStep(state))) return "zone";
  if (state.ready.building !== "done" && !readingSeen && !settled(state.steps, "profile_review")) return "reading";
  if (!settled(state.steps, "profile_review")) return "check";
  return "finishing";
}

/** Steps the server should be told are done because the world already says so, in order. */
export function stepsToMark(state: SetupState): ("terms" | "google")[] {
  if (!state.enabled || state.finished || !state.ready) return [];
  const out: ("terms" | "google")[] = [];
  if (state.ready.terms && !settled(state.steps, "terms")) out.push("terms");
  if (state.ready.google && !settled(state.steps, "google")) out.push("google");
  return out;
}

/** "3 of 4": the screens a person sees after the terms. */
export const SCREENS: readonly Screen[] = ["connect", "zone", "reading", "check"];
export function position(screen: Screen): string {
  const i = SCREENS.indexOf(screen);
  return `${(i < 0 ? SCREENS.length : i + 1).toString()} of ${SCREENS.length}`;
}
