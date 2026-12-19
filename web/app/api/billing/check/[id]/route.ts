import { NextResponse } from "next/server";
import { wasBilled } from "@/lib/billing/check";

export const runtime = "nodejs";

// GET /api/billing/check/<job id>: "Was this billed?" in plain words, from the same trace as /api/billing/trace/<id>.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = wasBilled(decodeURIComponent(id).slice(0, 64));
  return NextResponse.json(r, { status: r.answer === "unknown" ? 404 : 200 });
}
