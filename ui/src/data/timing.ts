// Marks one send's timeline (new thread, thread made, sent, send accepted, first text on screen, reply settled) so live QA can read it from the page with
// performance.getEntriesByType("mark"). Only on when the build sets VITE_TIMING_MARKS=1 (the preview and dev deploys).
// The marks hold names and times, never text or ids.
const on = () => import.meta.env.VITE_TIMING_MARKS === "1";
let open = false;
let fresh = false;

/** A new thread starts a timeline of its own: the thread is made, then the first message is sent (that send continues it). */
export function timingNewThread(): void {
  if (!on()) return;
  performance.clearMarks();
  performance.mark("split:new-thread");
  open = true;
  fresh = true;
}

/** A send starts a timeline; the marks of the one before it are cleared. */
export function timingStart(): void {
  if (!on()) return;
  // The first message of a new thread continues the timeline the thread began.
  if (!fresh) performance.clearMarks();
  fresh = false;
  performance.mark("split:sent");
  open = true;
}

/** Marks a point once per send, the first time it is reached. */
export function timingMark(name: "thread-created" | "send-done" | "first-text" | "settled"): void {
  if (!on() || !open || performance.getEntriesByName(`split:${name}`).length > 0) return;
  performance.mark(`split:${name}`);
  if (name === "settled") open = false;
}
