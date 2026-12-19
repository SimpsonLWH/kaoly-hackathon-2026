import { NextResponse } from "next/server";
import { getFact } from "../../../../lib/evidence/manifest";

// GET /api/evidence/:id: one fact by id, 404 when unknown.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> | { id: string } }) {
  const { id } = await ctx.params;
  const fact = getFact(id);
  if (!fact) return NextResponse.json({ error: "unknown_fact", id }, { status: 404 });
  return NextResponse.json(fact, { headers: { "cache-control": "public, max-age=300" } });
}
