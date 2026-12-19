import { useQuery } from "../backend/react";
import { api, convexClient } from "./backend";

// An org admin's read-only look at their Google Workspace's people (convex/orgDirectory.ts).

export type WorkspacePerson = { email: string; name: string | null; inOrg: boolean };
export type WorkspacePeople = { syncedAt: number | null; people: WorkspacePerson[] };

/** The people last read. Skipped (no request) until the switch is on. Undefined while loading. */
export function useWorkspacePeople(on: boolean): WorkspacePeople | undefined {
  return useQuery(api.orgDirectory.list, on ? {} : "skip") as WorkspacePeople | undefined;
}

export interface DirectoryCalls {
  /** Google's consent page for the one read-only directory permission. */
  start(): Promise<string>;
  finish(state: string, code: string): Promise<{ count: number; truncated: boolean }>;
}

export const directoryCalls: DirectoryCalls = {
  async start() {
    const { url } = await convexClient().action(api.orgDirectory.start, { returnTo: window.location.origin });
    return url;
  },
  async finish(state, code) {
    return convexClient().action(api.orgDirectory.finish, { state, code });
  },
};
