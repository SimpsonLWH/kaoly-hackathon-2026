import { NextResponse } from "next/server";
import { COURT_STEPS, VERDICT_LINE, CLOSING_LINE } from "../../../../lib/court/beats";
import { FACTS } from "../../../../lib/court/evidence";
import { allFactValues } from "../../../../lib/court/factValues";

// GET /api/court/steps: the full court sequence with quotes (file + lines) and fact specs.
export async function GET() {
  return NextResponse.json({
    steps: COURT_STEPS,
    facts: FACTS,
    // Values from the evidence manifest. resolved=null means not reproduced: do not show a number.
    values: Object.fromEntries(allFactValues().map((f) => [f.id, f.resolved])),
    verdict: VERDICT_LINE,
    closing: CLOSING_LINE,
    staging: "Theatrical staging of the observation period. Not real production history.",
  });
}
