import { useEffect, useRef } from "react";
import type { Id } from "../backend/data-model";
import type { PresenceItem } from "../types";
import { api, convexClient } from "./backend";

// Tells the backend the owner has the app open (convex/presence.ts `heartbeat`, `disconnect`): a beat every 10 seconds while the tab is
// in front, and once when it goes away. Routines that run "often while I'm around" use it. Nothing on screen changes, and a failed beat is
// just missed: the next one tries again.

export const BEAT_MS = 10_000;

// The beat also says which thread is open, and leaving a thread (switching, closing it, closing the tab) says so at once: that is what
// keeps a thread's waiting cards showing while it is open and parks them when it is not (convex/cardPresence.ts).
export interface PresenceCalls {
  beat: (threadId?: string) => Promise<unknown>;
  leave: () => Promise<unknown>;
  leaveThread: (threadId: string) => Promise<unknown>;
  /** Says which app version this is, once when the app opens (convex/presence.ts reportVersion). */
  version?: (version: string) => Promise<unknown>;
}

/** The version this build was made as (apps/web/package.json), or empty in a build that doesn't know it. */
const appVersion = (): string => import.meta.env.VITE_APP_VERSION ?? "";

const live: PresenceCalls = {
  beat: (threadId) =>
    convexClient().mutation(api.presence.heartbeat, threadId ? { threadId: threadId as Id<"threads"> } : {}),
  leave: () => convexClient().mutation(api.presence.disconnect, {}),
  leaveThread: (threadId) => convexClient().mutation(api.presence.leaveThread, { threadId: threadId as Id<"threads"> }),
  version: (version) => convexClient().mutation(api.presence.reportVersion, { version }),
};

/** Runs a call that may fail at once (no connection set up) or later (refused, offline): either way it is only missed. */
const quietly = (run: () => Promise<unknown>) => {
  try {
    void run().catch(() => undefined);
  } catch {
    /* missed */
  }
};

export function usePresenceBeat(on = true, calls: PresenceCalls = live, threadId?: string): void {
  // The beat reads the open thread from here, so a switch does not restart the timer.
  const open = useRef<string | undefined>(threadId);
  open.current = threadId;
  // The version goes once per open app; a build without one says nothing.
  useEffect(() => {
    const version = appVersion();
    if (on && version && calls.version) quietly(() => (calls.version as (v: string) => Promise<unknown>)(version));
  }, [on, calls]);
  // A switch (or closing the thread) says so at once; the new thread's first beat goes out at the same time.
  useEffect(() => {
    if (!on || !threadId) return;
    if (document.visibilityState === "visible" && navigator.onLine !== false) quietly(() => calls.beat(threadId));
    return () => quietly(() => calls.leaveThread(threadId));
  }, [on, calls, threadId]);
  useEffect(() => {
    if (!on) return;
    let timer: number | undefined;
    // Beating now, and whether the backend has been told we are here (so leaving can say goodbye even after the tab went behind).
    let beating = false;
    let announced = false;
    const beat = () => {
      // Offline beats would queue up and arrive in a burst.
      if (navigator.onLine === false) return;
      announced = true;
      quietly(() => calls.beat(open.current));
    };
    const start = () => {
      if (beating) return;
      beating = true;
      beat();
      timer = window.setInterval(beat, BEAT_MS);
    };
    const pause = () => {
      beating = false;
      window.clearInterval(timer);
    };
    const leave = () => {
      pause();
      if (!announced) return;
      announced = false;
      // A closing tab: the thread parks now instead of after the sweep.
      if (open.current) {
        const left = open.current;
        quietly(() => calls.leaveThread(left));
      }
      quietly(calls.leave);
    };
    const onVisible = () => (document.visibilityState === "visible" ? start() : pause());
    // A page restored from the back/forward cache is not told by a visibility change.
    const onShow = () => {
      if (document.visibilityState === "visible") start();
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", onShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", onShow);
      leave();
    };
  }, [on, calls]);
}

// The teammate's-agent cards for the pop-up (convex/teammatePresence.ts): a teammate's AI employee asking this person's, one fixed line each.
export async function teammateCards(): Promise<{ items: PresenceItem[] }> {
  const cards = await convexClient().query(api.teammatePresence.feed, {});
  return { items: cards.map((c: any) => ({ ...c, actor: { ...c.actor, id: String(c.actor.id) } })) };
}
