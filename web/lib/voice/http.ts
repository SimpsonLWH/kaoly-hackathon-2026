import type { NextRequest } from "next/server";
import { sessionFrom } from "../store/http";
import { readSession } from "../tom/server";

/** Same session as Tom's case routes: x-session-id header or kaoly_sid cookie; mint a cookie when absent. */
export function voiceSession(req: NextRequest): { sid: string; fresh: boolean } {
  const sid = readSession(req);
  return sid ? { sid, fresh: false } : sessionFrom(req);
}
