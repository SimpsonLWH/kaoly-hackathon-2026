// Stage state for the court scene (/court) and the clerk console (/clerk). One state per room code.
// Demo commands ask the presenter screen to operate the live app.

import type { Store } from "@/lib/contract";
import { CASES, EMPTY, type StageAction, type StageState } from "../../../../../ui/src/court-cases";
export { ACTIONS, EMPTY, type StageAction, type StageState } from "../../../../../ui/src/court-cases";

export const LAST_PIECE = CASES.length;
/** piece 0 = bench only, 1..5 = pieces shown, 6 = plan accepted. */
export const ACCEPTED = LAST_PIECE + 1;

export function validCase(n: unknown): n is number {
  return CASES.some((c) => c.n === n);
}

const CODE = /^[0-9]{4}$/;
export function validCode(code: unknown): code is string {
  return typeof code === "string" && CODE.test(code);
}

export const stageKey = (code: string) => `court:stage:${code}`;

export function applyStage(s: StageState, action: StageAction, now: number, n?: number): StageState {
  const rev = s.rev + 1;
  switch (action) {
    case "case":
      return validCase(n) ? { ...s, piece: Math.max(s.piece, n), mode: "live", demo: n, step: 0, at: now, rev } : s;
    case "step": {
      const flow = CASES.find((c) => c.n === s.demo);
      return flow ? { ...s, step: Math.min(s.step + 1, flow.steps.length - 1), at: now, rev } : s;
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

export async function writeStage(store: Store, code: string, action: StageAction, now = Date.now(), n?: number): Promise<StageState> {
  const next = applyStage(await readStage(store, code), action, now, n);
  await store.set(stageKey(code), next);
  return next;
}
