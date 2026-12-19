// Shared helpers for the billing route handlers.
export function sessionIdFrom(req: Request): string | null {
  const h = req.headers.get("x-session-id");
  const fromCookie = /(?:^|;\s*)kaoly_session=([^;]+)/.exec(req.headers.get("cookie") ?? "")?.[1];
  const s = h ?? fromCookie ?? null;
  return s && /^[A-Za-z0-9_-]{1,64}$/.test(s) ? s : null;
}
