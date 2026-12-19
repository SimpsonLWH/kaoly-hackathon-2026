import type { OptimisticLocalStore as Store } from "../backend/browser";
import { useMutation, useQuery } from "../backend/react";
import { useCallback, useMemo, useRef, useState } from "react";
import type { Channel, Level, NotificationSettings, Threshold } from "../notification-model";
import { plainError } from "../request";
import { settingChanged } from "./analytics";
import { api } from "./backend";

// The owner's notification settings (convex/notificationSettings.ts), live. A change is sent in the words the setup conversation
// uses; the page updates when the live value changes, and a refusal is shown in plain words.

const patchSettings = (store: Store, patch: Record<string, unknown>) => {
  const now = store.getQuery(api.notificationSettings.get, {});
  if (now) store.setQuery(api.notificationSettings.get, {}, { ...now, ...patch } as typeof now);
};
// The plain switches move at once; Convex undoes them if the backend refuses, and `problem` says why.
export const switchEmail = (store: Store, { on }: { on: boolean }) => patchSettings(store, { email: on });
export const switchCostAlerts = (store: Store, { on }: { on: boolean }) => patchSettings(store, { costAlerts: on });
export const switchAutowork = (store: Store, autowork: { mailReplies: boolean; meetingPrep: boolean }) =>
  patchSettings(store, { autowork });

export function useNotificationSettings() {
  const settings = useQuery(api.notificationSettings.get, {}) as NotificationSettings | undefined;
  const set = useMutation(api.notificationSettings.set);
  // The three plain switches move at once; a refusal puts them back and `problem` says why.
  const setEmailBase = useMutation(api.notificationSettings.setEmail);
  const setEmail = useMemo(() => setEmailBase.withOptimisticUpdate(switchEmail), [setEmailBase]);
  const setCostAlertsBase = useMutation(api.notificationSettings.setCostAlerts);
  const setCostAlerts = useMemo(() => setCostAlertsBase.withOptimisticUpdate(switchCostAlerts), [setCostAlertsBase]);
  const setAutoworkBase = useMutation(api.notificationSettings.setAutowork);
  const setAutowork = useMemo(() => setAutoworkBase.withOptimisticUpdate(switchAutowork), [setAutoworkBase]);
  const setAlerts = useMutation(api.notificationSettings.setAlerts);
  const undo = useMutation(api.notificationSettings.undo);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);

  // One change at a time: a second tap while one is being saved would be built from the old value and undo it.
  // It answers whether the change went through: false when it was refused, or dropped because another was being saved.
  const run = useCallback(async (go: () => Promise<unknown>): Promise<boolean> => {
    if (working.current) return false;
    working.current = true;
    setBusy(true);
    setProblem(null);
    try {
      await go();
      settingChanged("notifications");
      return true;
    } catch (err) {
      setProblem(plainError(err));
      return false;
    } finally {
      working.current = false;
      setBusy(false);
    }
  }, []);

  return {
    settings,
    problem,
    busy,
    setProblem,
    answer: (question: "brief" | "contents" | "topics" | "quiet", value: string) => run(() => set({ question, value })),
    email: (on: boolean) => run(() => setEmail({ on })),
    costAlerts: (on: boolean) => run(() => setCostAlerts({ on })),
    autowork: (next: {
      mailReplies: boolean;
      meetingPrep: boolean;
      routineResults: boolean;
      followupDrafts: boolean;
    }) => run(() => setAutowork(next)),
    alerts: (next: {
      threshold?: Threshold;
      channels?: Record<Level, Channel[]>;
      emailFallback?: boolean;
      approvalChannel?: Channel[];
      schedulingChannel?: Channel[];
    }) => run(() => setAlerts(next)),
    undo: () =>
      run(async () => {
        const result = await undo({});
        if (result !== "undone") setProblem("That change can't be undone any more.");
      }),
  };
}
