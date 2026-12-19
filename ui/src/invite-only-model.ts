// Pemblo can be invite-only: an email that is not on the list is refused. A signed-in call then fails with the fixed code
// "InviteOnly", and a sign-in for an unlisted email just does not come back signed in. These are the words and the check.

/** Whether an error is the invite-only refusal (a Convex error whose data is the fixed code). */
export function isInviteOnly(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const data = (err as { data?: unknown }).data;
  if (data === "InviteOnly") return true;
  if (typeof data === "object" && data !== null && (data as { code?: unknown }).code === "InviteOnly") return true;
  return typeof (err as { message?: unknown }).message === "string" && (err as Error).message.includes("InviteOnly");
}

/** Whether an error is the backend saying the session is gone (signed out elsewhere, or the account removed) while this browser still holds its token. */
export function isSessionGone(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const data = (err as { data?: unknown }).data;
  if (data === "Please sign in again.") return true;
  return (
    typeof (err as { message?: unknown }).message === "string" &&
    (err as Error).message.includes("Please sign in again.")
  );
}

/** The line shown, naming the email when it is known. */
export function inviteOnlyLine(email?: string | null): string {
  const who = email?.trim();
  return `Pemblo is invite-only right now. Ask the person who invited you to add ${who ? who : "you"}.`;
}

/** The line shown on the sign-in page when sign-in comes back without signing you in. */
export const INVITE_HINT =
  "That sign-in didn't go through. If your email isn't on the list, Pemblo is invite-only right now: ask the person who invited you to add it.";

// An unlisted email signing in with Google or Apple comes back from the provider without being signed in, with nothing to say why.
// A note left just before leaving for the provider lets the sign-in page, on return, say what is likely wrong.
const KEY = "pemblo:signing-in";
const FRESH_MS = 10 * 60 * 1000;

/** Notes that the browser is about to go to a provider to sign in. */
export function markSigningIn(now = Date.now()): void {
  try {
    window.sessionStorage.setItem(KEY, String(now));
  } catch {
    // No storage: the page just shows no hint.
  }
}

/** True once if a provider sign-in was started a moment ago and the person is back and still signed out. */
export function takeSigningIn(now = Date.now()): boolean {
  try {
    const at = Number(window.sessionStorage.getItem(KEY));
    window.sessionStorage.removeItem(KEY);
    return Number.isFinite(at) && at > 0 && now - at < FRESH_MS;
  } catch {
    return false;
  }
}
