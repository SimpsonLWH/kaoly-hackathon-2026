import { useEffect, useState } from "react";
import { teammateCards } from "./data/presence";
import type { PresenceItem } from "./types";
import "./presence-overlay.css";

// The teammate's-agent pop-up: while a teammate's agent reads this owner's things, asks their agent,
// or works on their Mac, a thin card sits at the top right under the header. The card shows the
// teammate's agent figure typing and one plain line. Nothing else. Cards come from the server's
// presence feed; this polls it while the tab is visible (the same way the rest of the app refreshes).

const POLL_MS = 4_000;

const same = (a: PresenceItem[], b: PresenceItem[]): boolean =>
  a.length === b.length && a.every((x, i) => x.id === b[i]?.id && x.line === b[i]?.line);

export function PresenceOverlay() {
  const [items, setItems] = useState<PresenceItem[]>([]);

  useEffect(() => {
    let alive = true;
    let timer: number | undefined;
    const tick = async () => {
      if (document.visibilityState === "visible") {
        try {
          const { items: next } = await teammateCards();
          if (alive) setItems((prev) => (same(prev, next) ? prev : next));
        } catch {
          /* keep what's on screen; the next poll tries again */
        }
      }
      if (alive) timer = window.setTimeout(() => void tick(), POLL_MS);
    };
    void tick();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, []);

  if (items.length === 0) return null;
  return (
    <div className="pov-slot">
      <div className="pov-stack">
        {items.map((item) => (
          <PresenceCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}

function PresenceCard({ item }: { item: PresenceItem }) {
  const slug = item.actor.character || "bean";
  return (
    <div className="pov-card" role="status">
      <div className="pov-figure">
        <img className="pov-typist" src={`/mascots/typing/${slug}.png`} alt="" />
      </div>
      {/* Keyed by the text, so each change cross-fades in. */}
      <div className="pov-line" key={item.line}>
        {item.line}
      </div>
    </div>
  );
}
