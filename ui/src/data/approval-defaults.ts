import { useMutation, useQuery } from "../backend/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { plainError } from "../request";
import { settingChanged } from "./analytics";
import { api } from "./backend";

// How a new chat starts (convex/approvalDefaults.ts, spec 16.2), live: the mode a chat gets when it is made. A chat that exists is never
// changed by this. The server saves all four settings together, so a change is merged into what is there before it is sent.

export type StartMode = "auto" | "balanced" | "strict";
export interface ApprovalDefaults {
  ownThreads: "auto" | "strict";
  createdThreads: StartMode;
  trustedContactsOnly: StartMode;
  someoneNotTrusted: StartMode;
}

export function useApprovalDefaults() {
  const server = useQuery(api.approvalDefaults.get, {}) as ApprovalDefaults | undefined;
  const save = useMutation(api.approvalDefaults.set);
  const [problem, setProblem] = useState<string | null>(null);
  // What the page shows: the chosen value at once, then the server's answer. `latest` is what the next save is merged into, so two quick
  // changes keep both; saves go one after another so an older one can never land after a newer one.
  const [shown, setShown] = useState<ApprovalDefaults | undefined>(undefined);
  const latest = useRef<ApprovalDefaults | undefined>(undefined);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    if (server) {
      latest.current = server;
      setShown(server);
    }
  }, [server]);
  /** Saves one setting; false when it did not go through (the reason is in `problem`). */
  const onChange = useCallback(
    (patch: Partial<ApprovalDefaults>): Promise<boolean> => {
      const before = latest.current;
      if (!before) return Promise.resolve(false);
      const next = { ...before, ...patch };
      latest.current = next;
      setShown(next);
      setProblem(null);
      const run = queue.current.then(async () => {
        try {
          await save(next);
          settingChanged("permissions");
          return true;
        } catch (err) {
          // Back to what the server has, and say why.
          latest.current = server ?? before;
          setShown(server ?? before);
          setProblem(plainError(err));
          return false;
        }
      });
      queue.current = run;
      return run;
    },
    [save, server],
  );
  return { value: shown, problem, onChange };
}
