import { useQuery } from "../backend/react";
import type { Id } from "../backend/data-model";
import { api } from "./backend";

// The newest picture of the page the agent is on, from the gateway's uploads (convex/browserScreenshots.ts latest, docs/specs/magic-browser.md
// sections 3 and 9). A short-lived link to the owner's own file; null until the first picture, after 7 days, or when the run id is unknown.
export function useLatestShot(runId: string | null | undefined): { url: string; takenAt: number } | null {
  // runId is the id of a run in the owner's own thread (job.tsx passes it from the run row), and the server checks the owner again.
  const shot = useQuery(api.browserScreenshots.latest, runId ? { runId: runId as Id<"runs"> } : "skip");
  return shot ?? null;
}
