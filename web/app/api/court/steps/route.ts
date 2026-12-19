import { NextResponse } from "next/server";
import { COURT_STEPS, VERDICT_LINE, CLOSING_LINE } from "../../../../lib/court/beats";
import { FACTS } from "../../../../lib/court/evidence";

// GET /api/court/steps: the full court sequence with quotes (file + lines) and fact specs.
export async function GET() {
  return NextResponse.json({
    steps: COURT_STEPS,
    facts: FACTS,
    verdict: VERDICT_LINE,
    closing: CLOSING_LINE,
    staging: "Theatrical staging of the observation period. Not real production history.",
  });
}
