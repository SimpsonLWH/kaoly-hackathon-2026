import { ConvexError } from "./backend/values";
import { inviteOnlyLine, isInviteOnly } from "./invite-only-model";

// Plain words for failures, so nothing technical ever reaches the screen.

export const BUSY = "Pemblo is busy. Try again in a moment.";
export const OFFLINE = "You're offline. Check your connection.";
export const PROBLEM = "That didn't work. Try again.";

export type Failure = "busy" | "offline" | "timeout" | "answer";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** "answer" is the server's own reply (a 4xx with its own words); the rest are the plain fallbacks. */
    readonly kind: Failure = "answer",
  ) {
    super(message);
  }
}

// What a browser or a library says when something technical broke; never shown to anyone.
const TECHNICAL =
  /json|unexpected token|<!doctype|fetch|network|undefined|null|is not a function|abort|timeout|status code|\bhttp\b|\bapi\b|server|econn|failed to/i;

/** Plain words for any thrown error: Split's own messages pass through, anything technical doesn't. */
export function plainError(err: unknown, fallback = PROBLEM): string {
  if (isInviteOnly(err)) return inviteOnlyLine();
  if (err instanceof ApiError) return err.message;
  // The backend's own refusals are written for people (ConvexError with a sentence); anything else it throws isn't.
  if (err instanceof ConvexError) return typeof err.data === "string" ? err.data : fallback;
  if (err instanceof TypeError) return OFFLINE;
  if (err instanceof Error && err.name === "AbortError") return BUSY;
  if (err instanceof Error && err.message && err.name === "Error" && !TECHNICAL.test(err.message)) return err.message;
  return fallback;
}
