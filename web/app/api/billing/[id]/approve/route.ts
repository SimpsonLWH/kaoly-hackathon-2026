import { NextResponse } from "next/server";
import { getBillingAnalysis } from "@/lib/billing/load";
import { getBillingStore } from "@/lib/billing/storeProvider";
import { approve, ledgerTotals } from "@/lib/billing/service";
import { sessionIdFrom } from "@/lib/billing/http";

export const runtime = "nodejs";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const store = getBillingStore();
  const r = await approve(store, getBillingAnalysis(), decodeURIComponent(id), { session_id: sessionIdFrom(req) });
  return NextResponse.json({ ...r, ledger: await ledgerTotals(store) }, { status: r.status });
}
