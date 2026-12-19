import { NextResponse } from "next/server";
import { getCaseView } from "@/lib/tom/machine";
import { renderQuotePdf } from "@/lib/tom/quotePdf";
import { canView, getTomStore } from "@/lib/tom/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const view = await getCaseView(getTomStore(), id);
  if (!view || !canView(view, req)) return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
  if (!view.quote.lines.length) return NextResponse.json({ ok: false, error: "no draft yet" }, { status: 409 });
  const pdf = renderQuotePdf(view);
  return new Response(pdf as unknown as BodyInit, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="demo-quote-${view.quote.id}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
