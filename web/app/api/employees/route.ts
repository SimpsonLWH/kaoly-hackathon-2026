import type { NextRequest } from "next/server";
import { jsonWithSession, sessionFrom } from "@/lib/store/http";
import { getStore } from "@/lib/store";
import { loadIndex } from "@/lib/data";
import { listEmployees } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const s = sessionFrom(req);
  const kind = req.nextUrl.searchParams.get("kind");
  let employees = await listEmployees(getStore(), loadIndex("staff"));
  if (kind === "ai" || kind === "human") employees = employees.filter((e) => e.kind === kind);
  return jsonWithSession({ employees }, s);
}
