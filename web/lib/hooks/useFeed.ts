"use client";
// Data hook for the activity feed (public events plus this visitor's events). Polls every 3 s.
import { useEffect, useState } from "react";
import type { FeedEvent } from "../contract";

export function useFeed(limit = 100, pollMs = 3000) {
  const [events, setEvents] = useState<FeedEvent[]>([]);
  useEffect(() => {
    let live = true;
    const tick = async () => {
      try {
        const r = await fetch(`/api/feed?limit=${limit}`, { cache: "no-store" });
        const d = await r.json();
        if (live) setEvents(d.events ?? d.items ?? []);
      } catch { /* keep last events */ }
    };
    void tick();
    const t = setInterval(tick, pollMs);
    return () => { live = false; clearInterval(t); };
  }, [limit, pollMs]);
  return events;
}
