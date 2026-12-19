import { useMutation, useQuery } from "../backend/react";
import { useCallback } from "react";
import { api } from "./backend";

// Auto-inbox settings (convex/autoInboxSettings.ts): how Pemblo labels new mail and drafts replies. A change is saved as it is made.

export type AutoInboxLabel = { id: string; name: string; color: string; rule?: string; archive: boolean };

export type AutoInbox = {
  on: boolean;
  labelNew: boolean;
  prefix: boolean;
  draftReplies: "important" | "all" | "off";
  onlyDraftFor: string;
  draftScheduling: boolean;
  notifyDraft: boolean;
  labels: AutoInboxLabel[];
};

export type AutoInboxPatch = Partial<AutoInbox>;

/** The owner's settings with the defaults filled in. Undefined while loading. */
export function useAutoInbox() {
  const settings = useQuery(api.autoInboxSettings.get, {}) as AutoInbox | undefined;
  const save = useMutation(api.autoInboxSettings.save);
  return {
    settings,
    /** Saves the fields given. Throws the server's plain sentence when it refuses. */
    save: useCallback((patch: AutoInboxPatch) => save(patch), [save]),
  };
}
