import type { NextRequest } from "next/server";
import { jsonWithSession, sessionFrom } from "@/lib/store/http";
import { getStore } from "@/lib/store";
import { readApprovals } from "@/lib/store/events";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const s = sessionFrom(req);
  const state = req.nextUrl.searchParams.get("state");
  let items = await readApprovals(getStore(), s.sid);
  if (state) items = items.filter((i) => i.state === state);
  return jsonWithSession({ items }, s);
}
