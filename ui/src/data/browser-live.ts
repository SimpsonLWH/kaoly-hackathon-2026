import { type RefObject, useEffect, useState } from "react";
import { api, convexClient } from "./backend";

// The live picture of your AI employee's own browser (docs/specs/magic-browser.md, "The live picture"): Convex gives a one-minute ticket and the
// gateway's address (convex/browserLive.ts open), the socket takes the ticket as its first message, and from then on each binary message is
// one picture of the page. A text message {"paused":true} says the picture is held back (a private page, a hold or an open card); the next
// picture ends the pause. This step is view-only: nothing is ever sent but the ticket. open answers null when the live picture is off for
// this person or the session is not one it can show, and then nothing is drawn.

export type LiveState = "off" | "connecting" | "live" | "held" | "reconnecting" | "ended";

export const RETRY_MS = [1_000, 2_000, 4_000];

/** The pictures of session `sessionId`, drawn onto `canvas`. Reconnects (with a fresh ticket) when the socket drops without the gateway
 * saying the session is over, and closes on unmount or when the session changes. */
export function useLivePicture(
  sessionId: string | null | undefined,
  canvas: RefObject<HTMLCanvasElement | null>,
): LiveState {
  const [state, setState] = useState<LiveState>("off");
  useEffect(() => {
    setState("off");
    if (!sessionId) return;
    let alive = true;
    let socket: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;

    const retry = () => {
      if (!alive) return;
      const wait = RETRY_MS[failures];
      failures += 1;
      if (wait === undefined) return setState("off");
      // The last picture is stale now: it is hidden, not shown as if it were live.
      setState("reconnecting");
      timer = setTimeout(() => void connect(), wait);
    };

    const connect = async () => {
      let client: ReturnType<typeof convexClient>;
      try {
        client = convexClient();
      } catch {
        // No backend (the demo): there is no live picture.
        return setState("off");
      }
      let opened: { url: string; ticket: string } | null = null;
      try {
        opened = await client.action(api.browserLive.open, { sessionId });
      } catch {
        // No answer: treated like a dropped socket.
        return retry();
      }
      if (!alive) return;
      if (opened === null) return setState("off");
      const { url, ticket } = opened;
      const ws = new WebSocket(url);
      socket = ws;
      ws.binaryType = "arraybuffer";
      // Each message is numbered as it arrives. A picture is decoded later, so it draws only if nothing newer (a later picture, or a pause) has
      // been applied since, and only while this socket is still the current one.
      let arrived = 0;
      let applied = 0;
      const current = () => alive && socket === ws;
      ws.onopen = () => ws.send(ticket);
      ws.onmessage = (event: MessageEvent) => {
        if (!current()) return;
        arrived += 1;
        const n = arrived;
        if (typeof event.data === "string") {
          try {
            if ((JSON.parse(event.data) as { paused?: unknown }).paused === true) {
              applied = n;
              setState("held");
            }
          } catch {
            // Not a message this page knows: ignored.
          }
          return;
        }
        const data = event.data as ArrayBuffer | Blob;
        const blob = data instanceof Blob ? data : new Blob([data], { type: "image/jpeg" });
        void createImageBitmap(blob).then(
          (bitmap) => {
            const target = canvas.current;
            const context = target?.getContext("2d");
            if (!current() || n < applied || !target || !context) return bitmap.close();
            applied = n;
            if (target.width !== bitmap.width || target.height !== bitmap.height) {
              target.width = bitmap.width;
              target.height = bitmap.height;
            }
            context.drawImage(bitmap, 0, 0);
            bitmap.close();
            failures = 0;
            setState("live");
          },
          () => undefined,
        );
      };
      ws.onclose = (event: CloseEvent) => {
        if (!current()) return;
        socket = null;
        // The session is over, or a newer page took over: no reconnect (a reconnect would only push that page off).
        if (event.code === 1000) return setState("ended");
        // Refused (a bad, used or unwanted ticket): asking again would be refused again.
        if (event.code === 1008) return setState("off");
        // Busy, or the connection dropped: a fresh ticket is asked for, a few times.
        retry();
      };
      setState("connecting");
    };

    void connect();
    return () => {
      alive = false;
      if (timer !== undefined) clearTimeout(timer);
      const closing = socket;
      socket = null;
      closing?.close(1000, "closed");
    };
  }, [sessionId, canvas]);
  return state;
}
