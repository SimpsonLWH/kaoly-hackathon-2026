import { NextResponse } from "next/server";
import { getPage } from "@/lib/wiki";

export const runtime = "nodejs";

/** GET /api/wiki/[slug] — one page with facts and SourceRefs. */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const page = getPage(decodeURIComponent(slug));
  if (!page) return NextResponse.json({ error: "not_found", slug }, { status: 404 });
  return NextResponse.json(page);
}
