/** Anonymous session cookie. No login; the id only scopes sandbox events to one visitor. */
export const SESSION_COOKIE = "kaoly_sid";
const SID_RE = /^[a-z0-9-]{16,64}$/;

export function isValidSessionId(v: string | undefined | null): v is string {
  return !!v && SID_RE.test(v);
}

export function newSessionId(): string {
  return crypto.randomUUID();
}

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
};
