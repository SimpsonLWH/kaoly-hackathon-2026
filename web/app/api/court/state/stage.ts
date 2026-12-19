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
  demo: number; // 0 = none, 1..5 = the case whose flow is on the stage
  step: number; // index in that case's flow
  at: number; // ms of the last demo command; the stage re-runs when it changes
  url: string;
  op: "" | "back" | "reload" | "prompt" | "approve";
  opAt: number;
  text: string;
}

export const ACTIONS = ["next", "toggle", "lapse", "hire", "reset", "case", "step", "again", "open", "back", "reload", "prompt", "approve"] as const;
export type StageAction = typeof ACTIONS[number];
type Args = { n?: unknown; path?: unknown; text?: unknown };

export const EMPTY: StageState = { piece: 0, mode: "scene", lapse: 0, hire: 0, rev: 0, demo: 0, step: 0, at: 0, url: "", op: "", opAt: 0, text: "" };

/** Steps in each case's flow. Kept equal to ui/src/court-cases.ts by web/app/api/court/state/cases.test.ts. */
export const CASE_STEPS: Record<number, number> = { 1: 4, 2: 3, 3: 2, 4: 2, 5: 3 };

export function validCase(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n in CASE_STEPS;
}

const CODE = /^[0-9]{4}$/;
export function validCode(code: unknown): code is string {
  return typeof code === "string" && CODE.test(code);
}

export const stageKey = (code: string) => `court:stage:${code}`;

export function applyStage(s: StageState, action: StageAction, now: number, { n, path, text }: Args = {}): StageState {
  const rev = s.rev + 1;
  switch (action) {
    case "open":
      if (typeof path !== "string" || path.length > 120 || !path.startsWith("/") || path.startsWith("//") || /[\\\r\n\t]/.test(path)) return s;
      return { ...s, mode: "live", demo: 0, step: 0, url: path, op: "", rev };
    case "prompt":
      if (typeof text !== "string" || !text.trim()) return s;
      return { ...s, op: action, opAt: now, text: text.trim().slice(0, 500), rev };
    case "back":
    case "reload":
    case "approve":
      return { ...s, op: action, opAt: now, rev };
    case "case":
      return validCase(n) ? { ...s, piece: Math.max(s.piece, n), mode: "live", demo: n, step: 0, at: now, rev } : s;
    case "step": {
      const steps = CASE_STEPS[s.demo];
      return steps ? { ...s, step: Math.min(s.step + 1, steps - 1), at: now, rev } : s;
    }
    case "again":
      return { ...s, at: now, rev };
    case "next":
      return { ...s, piece: Math.min(ACCEPTED, s.piece + 1), mode: "scene", demo: 0, step: 0, rev };
    case "toggle":
      return { ...s, mode: s.mode === "scene" ? "live" : "scene", rev };
    case "lapse":
    case "hire":
      return { ...s, [action]: now, mode: "scene", demo: 0, step: 0, rev };
    case "reset":
      return { ...EMPTY, rev };
  }
}

export async function readStage(store: Store, code: string): Promise<StageState> {
  return { ...EMPTY, ...await store.get<StageState>(stageKey(code)) };
}

export async function writeStage(store: Store, code: string, action: StageAction, now = Date.now(), args?: Args): Promise<StageState> {
  const next = applyStage(await readStage(store, code), action, now, args);
  await store.set(stageKey(code), next);
  return next;
}
