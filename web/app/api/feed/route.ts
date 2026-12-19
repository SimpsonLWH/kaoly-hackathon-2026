import type { NextRequest } from "next/server";
import { jsonWithSession, sessionFrom } from "@/lib/store/http";
import { getStore } from "@/lib/store";
import { readFeed } from "@/lib/store/events";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const s = sessionFrom(req);
  const limit = Math.min(Number(req.nextUrl.searchParams.get("limit")) || 200, 500);
  const events = await readFeed(getStore(), s.sid, limit);
  return jsonWithSession({ events }, s);
}
