import { useQuery } from "../backend/react";
import { useMemo } from "react";
import { api } from "./backend";

export interface BrowserPromptRow {
  id: string;
  kind: "sign_in" | "use_saved_login" | "check" | "code" | "card";
  origin: string;
  expiresAt: number;
}

/** The cards the browser is waiting on in this thread (convex/browserPrompts.ts `pending`), live. */
export function useThreadBrowserPrompts(threadId: string): BrowserPromptRow[] {
  const rows = useQuery(api.browserPrompts.pending, {});
  return useMemo(
    () =>
      (rows ?? [])
        .filter((r: any) => r.threadId === threadId)
        .map((r: any) => ({ id: r.id, kind: r.kind, origin: r.origin, expiresAt: r.expiresAt })),
    [rows, threadId],
  );
}
