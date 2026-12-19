// Stage state for the court scene (/court) and the clerk console (/clerk). One state per room code.
// The state is only what the presenter screen shows. Changing it never writes or deletes business data.

import type { Store } from "@/lib/contract";

export const LAST_PIECE = 5;
/** piece 0 = bench only, 1..5 = pieces shown, 6 = plan accepted. */
export const ACCEPTED = LAST_PIECE + 1;

export interface StageState {
  piece: number;
  mode: "scene" | "live";
  lapse: number; // start time (ms) of the latest time-lapse, 0 = none
  hire: number; // time (ms) the clerk asked to show the hire card, 0 = none
  rev: number;
}

export type StageAction = "next" | "toggle" | "lapse" | "hire" | "reset";
export const ACTIONS: readonly StageAction[] = ["next", "toggle", "lapse", "hire", "reset"];

export const EMPTY: StageState = { piece: 0, mode: "scene", lapse: 0, hire: 0, rev: 0 };

const CODE = /^[0-9]{4}$/;
export function validCode(code: unknown): code is string {
  return typeof code === "string" && CODE.test(code);
}

export const stageKey = (code: string) => `court:stage:${code}`;

export function applyStage(s: StageState, action: StageAction, now: number): StageState {
  const rev = s.rev + 1;
  switch (action) {
    case "next":
      return { ...s, piece: Math.min(ACCEPTED, s.piece + 1), mode: "scene", rev };
    case "toggle":
      return { ...s, mode: s.mode === "scene" ? "live" : "scene", rev };
    case "lapse":
      return { ...s, lapse: now, mode: "scene", rev };
    case "hire":
      return { ...s, hire: now, mode: "scene", rev };
    case "reset":
      return { ...EMPTY, rev };
  }
}

export async function readStage(store: Store, code: string): Promise<StageState> {
  return (await store.get<StageState>(stageKey(code))) ?? EMPTY;
}

export async function writeStage(store: Store, code: string, action: StageAction, now = Date.now()): Promise<StageState> {
  const next = applyStage(await readStage(store, code), action, now);
  await store.set(stageKey(code), next);
  return next;
}
