import { NextResponse } from "next/server";
import { getBillingAnalysis } from "@/lib/billing/load";
import { cashRiskNote } from "@/lib/billing/service";

export const runtime = "nodejs";

/** Read-only cash-risk summary for one client ref (e.g. CLI-21562), for Tom's quote review. */
export async function GET(_req: Request, ctx: { params: Promise<{ client: string }> }) {
  const { client } = await ctx.params;
  return NextResponse.json(cashRiskNote(getBillingAnalysis(), decodeURIComponent(client)));
}
