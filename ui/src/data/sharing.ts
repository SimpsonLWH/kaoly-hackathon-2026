import { useMutation, useQuery } from "../backend/react";
import { makeFunctionReference } from "../backend/server";
import { useContext, useMemo } from "react";
import { TeamsOnContext } from "./teams";

// What your AI employee told teammates' AI employees (convex/sharing.ts, #1845 and #1855, not on main yet: called by name until they merge).

export interface ShareRow {
  id: string;
  at: number;
  /** The teammate who asked, or "A former teammate". */
  asker: string;
  via: "a2a" | "team_memory" | "capped";
  question: string;
  shared: string;
  sources: { kind: string; ref: string }[];
  /** On a held-back row: how many questions it stands for. */
  count?: number;
}

const logRef = makeFunctionReference<
  "query",
  { cursor?: string | null },
  { rows: ShareRow[]; continueCursor: string; more: boolean }
>("sharing:log");
/** A memory item is a claim: its kind says so, or its ref is `claim:<id>` (automatic shares store the bare id). Anything else is a source key. */
export function isClaim(s: { kind: string; ref: string }): boolean {
  return s.kind === "claim" || s.ref.startsWith("claim:");
}
export function targetOf(s: { kind: string; ref: string }): Target {
  return isClaim(s)
    ? { kind: "claim", claimId: s.ref.replace(/^claim:/, "") }
    : { kind: "source", key: s.ref.replace(/^source:/, "") };
}
type Target = { kind: "source"; key: string } | { kind: "claim"; claimId: string };
const markRef = makeFunctionReference<"mutation", { target: Target }, { marked: boolean }>("sharing:markPrivate");

/** One page of the log, newest first. Pass the previous page's `continueCursor` for the next one. Undefined while loading. */
export function useSharingLog(cursor: string | undefined) {
  const on = useContext(TeamsOnContext) !== false;
  return useQuery(logRef, on ? (cursor === undefined ? {} : { cursor }) : "skip");
}

export function useSharingActions() {
  const mark = useMutation(markRef);
  // A log row is private once each thing it came from is marked, so nothing from those sources is shared again.
  return useMemo(
    () => ({
      markPrivate: async (sources: ShareRow["sources"]) => {
        for (const s of sources) await mark({ target: targetOf(s) });
      },
    }),
    [mark],
  );
}
