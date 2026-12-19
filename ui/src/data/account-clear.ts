import { useMutation, useQuery } from "../backend/react";
import { plainError } from "../request";
import { api } from "./backend";

// "Clear my data" (convex/accountClear.ts `request`, `status`, `rebuild`; docs/specs/account-data.md section 6). The owner types their own
// email; the server checks it again. From the moment it goes through the account is shut, so the caller signs out at once.

export type ClearView =
  | { state: "none" }
  | { state: "done"; finishedAt: number; erasedRows: number; gaveUp: number }
  | { state: "stuck"; startedAt: number };

export function useAccountClear() {
  // undefined while loading.
  const status = useQuery(api.accountClear.status, {}) as ClearView | undefined;
  const request = useMutation(api.accountClear.request);
  const rebuild = useMutation(api.accountClear.rebuild);
  const attempt = async (run: () => Promise<unknown>): Promise<string | null> => {
    try {
      await run();
      return null;
    } catch (err) {
      return plainError(err);
    }
  };
  return {
    status,
    /** Null when it went through, otherwise the line to show. */
    clear: (email: string) => attempt(() => request({ email })),
    rebuild: () => attempt(() => rebuild({})),
  };
}
