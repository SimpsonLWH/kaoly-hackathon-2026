import { NextResponse } from "next/server";
import { getBillingAnalysis } from "@/lib/billing/load";
import { getBillingStore } from "@/lib/billing/storeProvider";
import { reject } from "@/lib/billing/service";
import { sessionIdFrom } from "@/lib/billing/http";

export const runtime = "nodejs";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let reason: string | undefined;
  try {
    const body = (await req.json()) as { reason?: unknown };
    if (typeof body?.reason === "string") reason = body.reason;
  } catch { /* empty body is fine */ }
  const r = await reject(getBillingStore(), getBillingAnalysis(), decodeURIComponent(id), { session_id: sessionIdFrom(req), reason });
  return NextResponse.json(r, { status: r.status });
}
