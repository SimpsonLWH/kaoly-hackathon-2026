import { createContext, type ReactNode, useContext } from "react";
import { useApprovalActions, useApprovalGroups } from "../approvals-actions";
import { useApprovalHistory } from "./approvals";
import { useContactsWaiting } from "./contacts";
import { useInbox, useInboxActions, useMutedKinds } from "./inbox";

// Where the Inbox page reads its data: the rows, the approval cards and their actions, and the decided history.
// The default is the live app. Only a provider changes it, and only in mock mode (the landing demo's Inbox).

export interface InboxDataSource {
  useInbox: typeof useInbox;
  useInboxActions: typeof useInboxActions;
  useMutedKinds: typeof useMutedKinds;
  useApprovalGroups: typeof useApprovalGroups;
  useApprovalActions: typeof useApprovalActions;
  useApprovalHistory: typeof useApprovalHistory;
  /** Contact requests and tasks waiting on you; a source without contacts (the demos) leaves it out. */
  useContactsWaiting?: typeof useContactsWaiting;
}

export const LIVE_INBOX_DATA: InboxDataSource = {
  useInbox,
  useInboxActions,
  useMutedKinds,
  useApprovalGroups,
  useApprovalActions,
  useApprovalHistory,
  useContactsWaiting,
};

const InboxDataContext = createContext<InboxDataSource>(LIVE_INBOX_DATA);

export function InboxDataProvider({ value, children }: { value: InboxDataSource; children: ReactNode }) {
  return <InboxDataContext.Provider value={value}>{children}</InboxDataContext.Provider>;
}

export function useInboxData(): InboxDataSource {
  return useContext(InboxDataContext);
}
