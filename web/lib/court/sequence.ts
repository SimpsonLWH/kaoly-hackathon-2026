// Presenter state machine. One key advances. Skip marks the step as skipped and moves on.
// Reduced motion replaces the time-lapse animation with a static frame.

import type { Store } from "../contract";
import { COURT_STEPS, type CourtStep } from "./beats";

export interface PresenterState {
  index: number; // current step
  visited: string[]; // step ids shown
  skipped: string[]; // step ids skipped
  reduced_motion: boolean;
  finished: boolean;
}

export type PresenterAction =
  | { type: "next" }
  | { type: "back" }
  | { type: "skip" }
  | { type: "goto"; id: string }
  | { type: "reset" }
  | { type: "set_reduced_motion"; value: boolean };

export function initialState(reduced_motion = false, steps: CourtStep[] = COURT_STEPS): PresenterState {
  return { index: 0, visited: [steps[0].id], skipped: [], reduced_motion, finished: false };
}

function add(list: string[], id: string): string[] {
  return list.includes(id) ? list : [...list, id];
}

export function reduce(s: PresenterState, a: PresenterAction, steps: CourtStep[] = COURT_STEPS): PresenterState {
  const last = steps.length - 1;
  const moveTo = (i: number, extra: Partial<PresenterState> = {}): PresenterState => {
    const index = Math.max(0, Math.min(last, i));
    return { ...s, ...extra, index, visited: add(extra.visited ?? s.visited, steps[index].id) };
  };
  switch (a.type) {
    case "next":
      if (s.index >= last) return { ...s, finished: true };
      return moveTo(s.index + 1);
    case "back":
      return moveTo(s.index - 1, { finished: false });
    case "skip": {
      const skipped = add(s.skipped, steps[s.index].id);
      if (s.index >= last) return { ...s, skipped, finished: true };
      return moveTo(s.index + 1, { skipped });
    }
    case "goto": {
      const i = steps.findIndex((x) => x.id === a.id);
      if (i < 0) return s;
      return moveTo(i, { finished: false });
    }
    case "reset":
      return initialState(s.reduced_motion, steps);
    case "set_reduced_motion":
      return { ...s, reduced_motion: a.value };
  }
}

/** Map a key press to an action. One key (Space, Enter, ArrowRight, PageDown) advances. */
export function keyToAction(key: string, s: PresenterState): PresenterAction | null {
  switch (key) {
    case " ": case "Enter": case "ArrowRight": case "PageDown": return { type: "next" };
    case "ArrowLeft": case "PageUp": return { type: "back" };
    case "s": case "S": return { type: "skip" };
    case "m": case "M": return { type: "set_reduced_motion", value: !s.reduced_motion };
    case "Home": return { type: "reset" };
    default: return null;
  }
}

/** Whether the current step plays motion. Time-lapse is static under reduced motion. */
export function motionFor(step: CourtStep, s: PresenterState): "animated" | "static" {
  if (s.reduced_motion) return "static";
  return step.kind === "time_lapse" ? "animated" : "static";
}

// ---- Optional persistence so a second screen can follow the presenter ----

export const stateKey = (deck: string) => `court:presenter:${deck}`;

export async function loadState(store: Store, deck = "main"): Promise<PresenterState> {
  return (await store.get<PresenterState>(stateKey(deck))) ?? initialState();
}

export async function applyAction(store: Store, a: PresenterAction, deck = "main"): Promise<PresenterState> {
  const next = reduce(await loadState(store, deck), a);
  await store.set(stateKey(deck), next);
  return next;
}
