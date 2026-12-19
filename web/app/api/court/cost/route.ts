import { NextResponse } from "next/server";
import { DEFAULT_COST, evaluateCost, type CostAssumption } from "../../../../lib/court/cost";
import { getCourtStore, getCostDecision, recordCostDecision, resetCostDecision } from "../../../../lib/court/store";

function costFor(term: unknown): CostAssumption {
  const t = Number(term);
  return Number.isInteger(t) && t >= 1 && t <= 60 ? { ...DEFAULT_COST, term_months: t } : DEFAULT_COST;
}

// GET /api/court/cost?term=12: estimates, total exposure, allowed actions, current decision.
export async function GET(req: Request) {
  const term = new URL(req.url).searchParams.get("term");
  const cost = costFor(term ?? DEFAULT_COST.term_months);
  return NextResponse.json({
    cost,
    evaluation: evaluateCost(cost),
    decision: await getCostDecision(getCourtStore()),
  });
}

// POST /api/court/cost { action: "approve" | "escalate" | "reset", term?: number }
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { action?: string; term?: number };
  const store = getCourtStore();
  if (body.action === "reset") {
    await resetCostDecision(store);
    return NextResponse.json({ decision: null });
  }
  if (body.action !== "approve" && body.action !== "escalate") {
    return NextResponse.json({ error: "action must be approve, escalate or reset" }, { status: 400 });
  }
  const cost = costFor(body.term ?? DEFAULT_COST.term_months);
  try {
    const { decision, first } = await recordCostDecision(store, cost, body.action);
    return NextResponse.json({ decision, first, evaluation: evaluateCost(cost) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message, evaluation: evaluateCost(cost) }, { status: 409 });
  }
}
