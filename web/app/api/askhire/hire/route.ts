// POST /api/askhire/hire { role }: hire for one bottleneck (once) and run the first task (a document to review).
import { NextResponse } from "next/server";
import { hireForBottleneck, keyFromRole } from "@/lib/askhire/service";
import { hireParts } from "@/lib/parts/hire";
import { consumePending } from "@/lib/dispatch/consume";
import { jsonBody, loadTables, store } from "@/lib/parts/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await jsonBody(req);
  const key = keyFromRole(body.role ?? body.key);
  if (!key) return NextResponse.json({ ok: false, error: "role needed: parts, collections or renewals" }, { status: 400 });
  const s = store();
  const r = await hireForBottleneck(s, key, {
    hireParts: async () => {
      const t = loadTables();
      const now = new Date().toISOString();
      await hireParts(s, { tables: t, now, session_id: null });
      await consumePending(s, t, now);
    },
  });
  return NextResponse.json({ ok: true, ...r }, { status: r.hired ? 201 : 200 });
}
