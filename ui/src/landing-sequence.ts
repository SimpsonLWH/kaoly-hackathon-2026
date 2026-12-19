// The shared scroll sequence for the landing's timed scenes. A timed sequence (typing, a cursor glide, a wink) belongs to its
// section: it starts when the section's pin is 15% in view, plays at its own speed, and is never left half-done.
//
//  - Start: the section's top has come up into the lower 85% of the screen and its bottom is still under the top 15%.
//  - Hold: the sequence runs while the visitor scrolls the pin. Within the last quarter screen of the pin it hurries, so it
//    finishes before the stage releases; the wheel is never blocked.
//  - Flick: scrolling past the whole section at once (or landing below it) sets the end state with no frames in between.
//  - Replay: scrolling back above the start resets the sequence, so it plays again on the next pass.
//  - Reduced motion: the end state only, from the first render.
//
// Scroll-scrubbed beats (colour, karaoke, a row's slide) do not use this: they are already tied to scroll and need no gate.

import { animate, type MotionValue, useMotionValue, useScroll } from "motion/react";
import { type RefObject, useEffect, useRef, useState } from "react";

// On a phone the page scrolls like a phone page: no section pins, and each scene plays by itself once it is on screen, at its
// own pace. Desktop keeps the pinned, scroll-driven scenes. The line is the same 600px the phone sheet (landing-phone.css) uses.
export const PHONE_QUERY = "(max-width: 600px)";

export function isPhone(): boolean {
  return (
    typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(PHONE_QUERY).matches
  );
}

/** True on a phone-width screen, and kept up to date if the window is resized across the line. */
export function usePhone(): boolean {
  const [phone, setPhone] = useState(isPhone);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const m = window.matchMedia(PHONE_QUERY);
    const on = () => setPhone(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return phone;
}

/**
 * A scene's 0-to-1 progress. On desktop it is the section's scroll progress through its pin. On a phone it is a clock: it runs
 * from 0 to 1 over `seconds` once the section is a third on screen, and goes back to 0 when the section leaves below, so the
 * scene plays again on the next pass. Reduced motion holds it at 1 on a phone (the scenes show their end state).
 */
export function useSceneProgress(
  ref: RefObject<HTMLElement | null>,
  seconds: number,
  options: { reduce?: boolean; offset?: ["start start", "end end"] | ["start end", "end start"] } = {},
): MotionValue<number> {
  const phone = usePhone();
  const { scrollYProgress } = useScroll({ target: ref, offset: options.offset ?? ["start start", "end end"] });
  const clock = useMotionValue(0);
  const reduce = options.reduce ?? false;
  useEffect(() => {
    const el = ref.current;
    if (!phone || !el) return;
    if (reduce) {
      clock.set(1);
      return;
    }
    let run: { stop: () => void } | undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.33) {
          if (!run && clock.get() < 1)
            run = animate(clock, 1, { duration: seconds * (1 - clock.get()), ease: "linear" });
        } else if (!entry.isIntersecting && entry.boundingClientRect.top > 0) {
          // Left below (scrolled back up past it): reset, so it plays again.
          run?.stop();
          run = undefined;
          clock.set(0);
        }
      },
      { threshold: [0, 0.33] },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      run?.stop();
    };
  }, [phone, reduce, ref, clock, seconds]);
  return phone ? clock : scrollYProgress;
}

export type SequenceState = "idle" | "playing" | "done";

export type SequenceControls = {
  /** Resolves true once `ms` has passed. Resolves false as soon as the sequence is reset, flicked past or unmounted. */
  wait: (ms: number) => Promise<boolean>;
  /** True once the section is in its last quarter screen, so the sequence should move on quickly. */
  hurry: () => boolean;
  /** False once the sequence has been reset, flicked past or unmounted. Check it after any await that is not a wait. */
  alive: () => boolean;
};

export const START_LINE = 0.85;
export const END_LINE = 0.15;
export const HURRY_LINE = 1.25;
export const HURRY_SPEED = 0.2;

export type SectionRect = { top: number; bottom: number };

/**
 * The next state for a sequence, given where its section sits on screen. Pure, so the rules are tested without a browser.
 * `current` is the state now; the result is what it should become (the caller starts or stops work on a change).
 */
export function nextSequenceState(current: SequenceState, rect: SectionRect, viewport: number): SequenceState {
  // Scrolled back above the start: reset, so the sequence replays on the next pass.
  if (rect.top > viewport * START_LINE) return "idle";
  // Past the whole section (a flick, or a jump below it): show the end state at once.
  if (rect.bottom < viewport * END_LINE) return "done";
  if (current === "idle") return rect.top <= viewport * START_LINE ? "playing" : "idle";
  return current;
}

/** Whether a playing sequence should hurry: the section is in its last quarter screen. */
export function shouldHurry(rect: SectionRect, viewport: number): boolean {
  return rect.bottom < viewport * HURRY_LINE;
}

/**
 * Runs `play` as a timed sequence for the section at `ref`. `play` gets `wait` and `hurry`; it should return when it is done or
 * when a wait resolves false. The hook returns the state, so the caller can show the end state with `done`.
 */
export function useSceneSequence(
  ref: RefObject<HTMLElement | null>,
  play: (controls: SequenceControls) => Promise<void> | void,
  options: { reduce?: boolean } = {},
): { state: SequenceState; run: number } {
  const reduce = options.reduce ?? false;
  const [state, setState] = useState<SequenceState>(reduce ? "done" : "idle");
  const [run, setRun] = useState(0);
  const playRef = useRef(play);
  useEffect(() => {
    playRef.current = play;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el || reduce || typeof window === "undefined") return;
    const live = { state: "idle" as SequenceState, run: 0, hurry: false, cancel: () => {} };

    const set = (next: SequenceState) => {
      if (live.state === next) return;
      live.state = next;
      setState(next);
    };
    const stop = () => {
      live.cancel();
      live.cancel = () => {};
    };
    const start = () => {
      live.run += 1;
      setRun(live.run);
      let cancelled = false;
      const pending = new Set<() => void>();
      const wait = (ms: number) =>
        new Promise<boolean>((resolve) => {
          if (cancelled) return resolve(false);
          const id = window.setTimeout(
            () => {
              pending.delete(drop);
              resolve(!cancelled);
            },
            Math.max(0, ms) * (live.hurry ? HURRY_SPEED : 1),
          );
          const drop = () => {
            window.clearTimeout(id);
            resolve(false);
          };
          pending.add(drop);
        });
      live.cancel = () => {
        cancelled = true;
        for (const drop of [...pending]) drop();
        pending.clear();
      };
      const controls: SequenceControls = { wait, hurry: () => live.hurry, alive: () => !cancelled };
      const done = Promise.resolve(playRef.current(controls));
      void done.then(() => {
        if (!cancelled) set("done");
      });
    };

    const update = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // A phone's sections do not pin, so there is no stage to finish before: a sequence plays at its own pace there.
      live.hurry = !isPhone() && shouldHurry(r, vh);
      const next = nextSequenceState(live.state, r, vh);
      if (next === live.state) return;
      if (next === "playing") {
        set("playing");
        start();
      } else if (next === "idle") {
        stop();
        set("idle");
      } else {
        // "done" from a flick: stop the work, then show the end state.
        stop();
        set("done");
      }
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      stop();
    };
  }, [ref, reduce]);

  return { state, run };
}

// The landing's typing speed, shared by every scene. Typed text still arrives one letter at a time; these set the gap between
// letters, in ms. A typed request is 25-35ms a letter, a streamed reply 12-18ms, and no pause at a full stop or comma is longer
// than 80ms.
export const LANDING_TYPE_MS: readonly [number, number] = [25, 35];
export const LANDING_REPLY_TYPE_MS: readonly [number, number] = [12, 18];
export const LANDING_PAUSE_MS = 80;
