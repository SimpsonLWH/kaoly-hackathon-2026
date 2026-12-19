import { useEffect, useState } from "react";
import { reportProblem } from "../problem-line";
import { plainError } from "../request";
import { api, convexClient } from "./backend";

// Take control of your AI employee's magic browser: the live page comes back for the window, and the AI employee waits until you hand it
// back (convex/browserControl.ts). The address is used for the window and held nowhere else.

/** The live page's address, or null when it can't be had (the problem line says why). */
export async function takeBrowserControl(sessionId: string): Promise<string | null> {
  try {
    const { liveUrl } = await convexClient().action(api.browserControl.take, { sessionId });
    return liveUrl;
  } catch (err) {
    reportProblem(plainError(err));
    return null;
  }
}

/** Gives the page back; your AI employee reads it again before it changes anything. */
export async function handBrowserBack(sessionId: string): Promise<void> {
  try {
    await convexClient().mutation(api.browserControl.handBack, { sessionId });
  } catch (err) {
    reportProblem(plainError(err));
  }
}

/** The live view of your AI employee's own open browser for the chat's card, watched while it works (convex/browserControl.ts watch). No
 * hold is made; null until the address comes back, or when there is none (the card keeps its picture). Asked once per session. */
export function useLiveView(sessionId: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    setUrl(null);
    if (!sessionId) return;
    let alive = true;
    try {
      convexClient()
        .action(api.browserControl.watch, { sessionId })
        .then(
          (answer) => {
            if (alive) setUrl(answer?.liveUrl ?? null);
          },
          () => undefined,
        );
    } catch {
      // No backend (the demo): the card keeps its picture.
    }
    return () => {
      alive = false;
    };
  }, [sessionId]);
  return url;
}
