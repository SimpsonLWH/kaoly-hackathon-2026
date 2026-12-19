// GET /api/docs/<id>/pdf: the document as a PDF.
import { getStore } from "@/lib/store";
import { getDoc } from "@/lib/askhire/service";
import { docPdf } from "@/lib/askhire/pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const doc = /^wd_[a-z0-9_]{1,60}$/.test(id) ? await getDoc(getStore(), id) : null;
  if (!doc) return new Response("not found", { status: 404 });
  return new Response(Buffer.from(docPdf(doc)), {
    headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${doc.id}.pdf"` },
  });
}
