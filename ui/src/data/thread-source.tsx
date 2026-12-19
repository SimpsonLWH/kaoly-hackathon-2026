import { createContext, type ReactNode, useContext } from "react";
import { useThreadApprovals, useWaitingElsewhere } from "./approvals";
import { actions } from "./backend";
import { useThreadBrowserPrompts } from "./browser-prompts";
import { useFollowUps } from "./follow-ups";
import { useThreadHelpers } from "./helpers";
import { useThreadHome, useThreadSession } from "./hooks";
import { useThreadQuestions } from "./questions";
import { useThreadReconnects } from "./reconnects";
import { useServerDraft } from "./server-draft";
import { useCanDeleteThread } from "./thread-delete";

// Where the thread screens (Job, Threads) read their data: the thread list, a thread's session and the actions on it.
// The default is the live app: the same Convex queries and actions the screens always used, so production behaves as before.
// Only a provider changes it, and only in mock mode (the landing page's demo, mock/thread-data.ts).

export interface ThreadDataSource {
  useThreadHome: typeof useThreadHome;
  useThreadSession: typeof useThreadSession;
  useServerDraft: typeof useServerDraft;
  useThreadApprovals: typeof useThreadApprovals;
  /** Optional: the demo scenes have no other threads, so they leave it out. */
  useWaitingElsewhere?: typeof useWaitingElsewhere;
  useThreadQuestions: typeof useThreadQuestions;
  useThreadReconnects: typeof useThreadReconnects;
  useThreadBrowserPrompts: typeof useThreadBrowserPrompts;
  useThreadHelpers: typeof useThreadHelpers;
  useFollowUps: typeof useFollowUps;
  useCanDeleteThread: typeof useCanDeleteThread;
  actions: typeof actions;
}

export const LIVE_THREAD_DATA: ThreadDataSource = {
  useThreadHome,
  useThreadSession,
  useServerDraft,
  useThreadApprovals,
  useWaitingElsewhere,
  useThreadQuestions,
  useThreadReconnects,
  useThreadBrowserPrompts,
  useThreadHelpers,
  useFollowUps,
  useCanDeleteThread,
  actions,
};

const ThreadDataContext = createContext<ThreadDataSource>(LIVE_THREAD_DATA);

export function ThreadDataProvider({ value, children }: { value: ThreadDataSource; children: ReactNode }) {
  return <ThreadDataContext.Provider value={value}>{children}</ThreadDataContext.Provider>;
}

export function useThreadData(): ThreadDataSource {
  return useContext(ThreadDataContext);
}
