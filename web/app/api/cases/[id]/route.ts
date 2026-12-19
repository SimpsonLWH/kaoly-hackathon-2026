import { NextResponse } from "next/server";
import { getCaseView } from "@/lib/tom/machine";
import { canRead, getTomStore } from "@/lib/tom/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const view = await getCaseView(getTomStore(), id);
  if (!view || !canRead(view, req)) return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
  return NextResponse.json({ ok: true, view });
}
