// The problem line's inbox. The data layer (data/backend.ts) reports a failed action here, and the store,
// which draws the line, listens. This way the data layer never imports the store, so neither module
// loads the other half-made at start-up.

type Listener = (message: string) => void;

let listener: Listener | null = null;

/** Shows a plain problem line ("You're not allowed to do that."). */
export function reportProblem(message: string) {
  listener?.(message);
}

/** The store's hook-up: one listener, the line on screen. */
export function onProblem(next: Listener) {
  listener = next;
}
