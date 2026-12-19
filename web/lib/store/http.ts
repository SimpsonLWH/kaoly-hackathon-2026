/** Route-handler helpers: read or mint the anonymous session id and attach the cookie. */
import { NextResponse, type NextRequest } from "next/server";
import { isValidSessionId, newSessionId, SESSION_COOKIE, SESSION_COOKIE_OPTIONS } from "./session";

export function sessionFrom(req: NextRequest): { sid: string; fresh: boolean } {
  const v = req.cookies.get(SESSION_COOKIE)?.value;
  return isValidSessionId(v) ? { sid: v, fresh: false } : { sid: newSessionId(), fresh: true };
}

export function jsonWithSession(body: unknown, s: { sid: string; fresh: boolean }, init?: ResponseInit) {
  const res = NextResponse.json(body, init);
  res.headers.set("Cache-Control", "no-store");
  if (s.fresh) res.cookies.set(SESSION_COOKIE, s.sid, SESSION_COOKIE_OPTIONS);
  return res;
}
