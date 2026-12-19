import { NextResponse } from "next/server";
import { applyAction, loadState, type PresenterAction } from "../../../../lib/court/sequence";
import { COURT_STEPS } from "../../../../lib/court/beats";
import { getCourtStore } from "../../../../lib/court/store";

const TYPES = new Set(["next", "back", "skip", "goto", "reset", "set_reduced_motion"]);

// GET /api/court/presenter: shared presenter state, so a second screen can follow.
export async function GET() {
  const state = await loadState(getCourtStore());
  return NextResponse.json({ state, step: COURT_STEPS[state.index] });
}

// POST /api/court/presenter { type: "next" | "back" | "skip" | "goto" | "reset" | "set_reduced_motion", ... }
export async function POST(req: Request) {
  const a = (await req.json().catch(() => ({}))) as PresenterAction;
  if (!a || !TYPES.has(a.type)) return NextResponse.json({ error: "bad action" }, { status: 400 });
  const state = await applyAction(getCourtStore(), a);
  return NextResponse.json({ state, step: COURT_STEPS[state.index] });
}
