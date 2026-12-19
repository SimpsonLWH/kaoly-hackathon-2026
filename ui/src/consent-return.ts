import { type ConsentReturn, readConsentReturn } from "./google-connections-model";

// Google's answer to a Gmail or Calendar consent arrives at /connect, in the address fragment
// (convex/lib/googleOAuth.ts, connectReturnUrl). This module is imported before anything else in main.tsx, so
// it reads the answer and takes it out of the address before the router runs, which would otherwise replace
// the address and lose it. The answer waits for ConnectReturn to finish it. It is also kept for this tab in
// sessionStorage, so it outlasts signing in again when the sign-in lapsed while the owner was on Google's
// page, but never longer than Google's link lasts (convex/connections.ts, STATE_TTL_MS).

export const CONNECT_PATH = "/connect";
const KEY = "split-google-consent";
const KEEP_MS = 10 * 60_000;

type Kept = { answer: ConsentReturn; at: number };
let captured: Kept | null = null;

/** Reads and clears the answer, if this page is the return from Google. */
export function captureConsentReturn(
  location: Pick<Location, "pathname" | "hash">,
  history: Pick<History, "replaceState">,
) {
  if (location.pathname !== CONNECT_PATH) return;
  const answer = readConsentReturn(location.hash);
  history.replaceState(null, "", "/");
  if (!answer) return;
  captured = { answer, at: Date.now() };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(captured));
  } catch {
    // Private windows can refuse storage; the answer still waits in memory for this page.
  }
}

function kept(): Kept | null {
  if (captured) return captured;
  try {
    const stored = sessionStorage.getItem(KEY);
    return stored ? (JSON.parse(stored) as Kept) : null;
  } catch {
    return null;
  }
}

// Only a well-formed answer that is still within Google's link counts.
function usable(found: Kept | null): ConsentReturn {
  if (!found || typeof found.at !== "number" || Date.now() - found.at > KEEP_MS) return null;
  const { answer } = found;
  if (!answer || typeof answer !== "object") return null;
  if ("error" in answer && typeof answer.error === "string") return { error: answer.error };
  if ("state" in answer && typeof answer.state === "string" && typeof answer.code === "string") {
    return answer.purpose === "directory"
      ? { state: answer.state, code: answer.code, purpose: "directory" }
      : { state: answer.state, code: answer.code };
  }
  return null;
}

/** Whether an answer is waiting, without handing it out (signed out, it waits for the sign-in). */
export function hasConsentReturn(): boolean {
  return usable(kept()) !== null;
}

/** The captured answer, handed out once. */
export function takeConsentReturn(): ConsentReturn {
  const answer = usable(kept());
  captured = null;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing kept, or storage refused: either way nothing is handed out twice from memory.
  }
  return answer;
}

if (typeof window !== "undefined") captureConsentReturn(window.location, window.history);
