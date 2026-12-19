import { NextResponse } from "next/server";
import { getBilling } from "@/lib/billing/load";
import { trace } from "@/lib/billing/service";

export const runtime = "nodejs";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { a, n } = getBilling();
  const t = trace(a, n, decodeURIComponent(id));
  return NextResponse.json(t, { status: t.status === "unknown" ? 404 : 200 });
}
