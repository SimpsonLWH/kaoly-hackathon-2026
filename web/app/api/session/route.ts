import type { NextRequest } from "next/server";
import { jsonWithSession, sessionFrom } from "@/lib/store/http";
import { getStoreInfo } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const s = sessionFrom(req);
  return jsonWithSession({ session_id: s.sid, new: s.fresh, store: getStoreInfo().kind }, s);
}
