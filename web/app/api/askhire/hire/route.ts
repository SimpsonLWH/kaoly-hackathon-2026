// POST /api/askhire/hire { role }: hire for one bottleneck (once) and run the first task (a document to review).
import { NextResponse } from "next/server";
import { keyFromRole } from "@/lib/askhire/service";
import { hireShared } from "@/lib/askhire/server";
import { jsonBody } from "@/lib/parts/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await jsonBody(req);
  const key = keyFromRole(body.role ?? body.key);
  if (!key) return NextResponse.json({ ok: false, error: "role needed: parts, warranty or renewals" }, { status: 400 });
  const r = await hireShared(key).catch((e: Error) => e);
  if (r instanceof Error) return NextResponse.json({ ok: false, error: r.message }, { status: 409 });
  return NextResponse.json({ ok: true, ...r }, { status: r.hired ? 201 : 200 });
}
