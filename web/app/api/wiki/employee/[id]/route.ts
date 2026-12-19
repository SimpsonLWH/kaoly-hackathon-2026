import { NextResponse } from "next/server";
import { employeeKnowledge } from "@/lib/wiki";

export const runtime = "nodejs";

/** GET /api/wiki/employee/[id] — what this AI employee knows. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const k = employeeKnowledge(decodeURIComponent(id));
  if (!k) return NextResponse.json({ error: "unknown_employee", id }, { status: 404 });
  return NextResponse.json(k);
}
