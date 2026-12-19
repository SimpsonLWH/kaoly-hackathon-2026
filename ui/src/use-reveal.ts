import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

// A reply that arrives while you watch is shown at a reading pace, not in one block: the shown part grows a few
// characters a frame toward the text so far, faster when it falls behind. Text already on screen when the view
// opened is shown whole. With reduced motion, the text shows as it arrives.

/** The part of `text` to show now. `live` is true while the reply is being written; once a row was live, the rest
 * of its text (the final answer) keeps the same pace. */
export function useReveal(text: string, live: boolean): string {
  const reduced = useReducedMotion();
  const paced = useRef(live);
  if (live) paced.current = true;
  const [shown, setShown] = useState(live ? 0 : text.length);
  const target = useRef(text);
  target.current = text;
  const shownNow = useRef(shown);
  shownNow.current = shown;
  const liveNow = useRef(live);
  liveNow.current = live;

  useEffect(() => {
    if (!paced.current || reduced) return;
    let frame = 0;
    let n = shownNow.current;
    const step = () => {
      const goal = target.current.length;
      if (n >= goal && !liveNow.current) return;
      // About 90 characters a second, more a frame when far behind.
      if (n < goal) {
        n = Math.min(goal, n + Math.max(1.5, (goal - n) / 24));
        setShown(n);
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [reduced, live, text]);

  if (!paced.current || reduced) return text;
  const n = Math.floor(shown);
  if (n >= text.length) return text;
  // Never cut inside a Markdown link: stop before an unfinished "[".
  return text.slice(0, n).replace(/\[[^\]\n]*(?:\]\([^)\n]*)?$/, "");
}
