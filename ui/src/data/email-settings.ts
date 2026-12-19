import { useMutation, useQuery } from "../backend/react";
import { useCallback, useState } from "react";
import type { EmailSettings } from "../email-settings-model";
import { plainError } from "../request";
import { api } from "./backend";

// The owner's Email settings (convex/emailSettings.ts), live. One control saves at a time, shown at once; a refusal is put in
// plain words and the live value comes back.

export function useEmailSettings() {
  const settings = useQuery(api.emailSettings.get, {}) as EmailSettings | undefined;
  const save = useMutation(api.emailSettings.save).withOptimisticUpdate((store, patch) => {
    const now = store.getQuery(api.emailSettings.get, {});
    if (now) store.setQuery(api.emailSettings.get, {}, { ...now, ...patch });
  });
  const [problem, setProblem] = useState<string | null>(null);
  const change = useCallback(
    /** Saves one change; false when it did not go through (the reason is in `problem`). */
    async (patch: Partial<EmailSettings>): Promise<boolean> => {
      setProblem(null);
      try {
        await save(patch);
        return true;
      } catch (err) {
        setProblem(plainError(err));
        return false;
      }
    },
    [save],
  );
  return { settings, problem, change };
}
