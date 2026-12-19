import type { RoutineRun } from "./data/routine-runs";
import "./settings-modal.css";
import "./routine-tools.css";

// A routine's permissions page, laid out like the Settings pages: your AI employee's face with one plain line about what is set, a box to
// talk to the page, a row for each action or draft the routine uses (with an icon, what it means and a dropdown for whether it asks
// every time, follows your usual settings, or just does it), and what happened the last few times it ran. Shown when the
// "routine-tools" feature is on.

const DAY = 86_400_000;

/** "Today, 8:00 AM", "Yesterday, 8:00 AM" or "Mon 27 Oct, 8:00 AM". */
export function whenRan(at: number, now = Date.now()): string {
  const d = new Date(at);
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const start = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((start(now) - start(at)) / DAY);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
}

/** How a run ended, in words. */
export function outcome(run: RoutineRun): string {
  if (run.live) return run.status === "running" ? "Running" : "Needed you";
  if (run.unsent === "expired") return "Expired, not sent";
  if (run.unsent === "refused") return "Not sent";
  if (run.unsent === "waiting") return "Waiting for your Go";
  if (run.status === "succeeded") return "Done";
  if (run.status === "canceled" || run.status === "cancelled") return "Stopped";
  if (run.status === "failed") return "Didn't finish";
  return "Needed you";
}
