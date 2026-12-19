// The record shapes the screens read. There is no server behind this app, so a table name is a label and
// an id is a branded string. Only the three tables the adapters read (data/adapt.ts) have written-out
// fields; every other table is an open record, which is all the screens ask of it.

export type TableNames = string;

/** A record id. It is a string at run time; the brand keeps one table's ids out of another's slot. */
export type Id<TableName extends string> = string & { readonly __table?: TableName };

type SystemFields<T extends string> = { _id: Id<T>; _creationTime: number };

export type ThreadDoc = SystemFields<"threads"> & {
  title: string;
  archived: boolean;
  pinned: boolean;
  updatedAt: number;
  lastReadAt?: number;
  dueDate?: number;
  createdBy?: Id<"users">;
  assistant?: true;
  titleState?: "owner" | "tried" | "auto";
  approvalMode?: string;
  approvalModeByHand?: boolean;
  queued?: { messageId: Id<"messages">; initiatedBy: Id<"users"> };
  branchedFrom?: { threadId: Id<"threads">; messageId: Id<"messages"> };
  groupMode?: "strict" | "balanced" | "auto";
  role?: "main";
  system?: "mail";
  readers?: string[];
  routineId?: Id<"routines">;
  fromInbox?: Id<"inboxItems">;
  fromForYou?: Id<"foryouItems">;
};

export type MessageDoc = SystemFields<"messages"> & {
  threadId: Id<"threads">;
  role: "user" | "assistant";
  status: "streaming" | "final" | "failed";
  text: string;
  createdAt: number;
  finalAt?: number;
  authorUserId?: Id<"users">;
  clientMessageId?: string;
  redacted?: boolean;
  mentions?: unknown;
  cardApprovalId?: Id<"approvals">;
  cardAnswer?: unknown;
  replyBinding?: unknown;
  reactorBinding?: unknown;
  routineRunId?: Id<"runs">;
};

export type RunDoc = SystemFields<"runs"> & {
  status:
    | "running"
    | "waiting_approval"
    | "waiting_user_input"
    | "needs_attention"
    | "succeeded"
    | "done"
    | "failed"
    | "canceled";
  threadId?: Id<"threads">;
  userMessageId?: Id<"messages">;
  replyMessageId?: Id<"messages">;
  replySavedAt?: number;
  stopOutcome?: string;
  step?: string;
  error?: string;
  startedAt?: number;
  endedAt?: number;
  createdAt: number;
  updatedAt: number;
  toolCall?: unknown;
  attention?: unknown;
  failure?: unknown;
  routineId?: Id<"routines">;
};

/** A stored record. The three tables the adapters read are written out; the rest stay open records. */
export type Doc<TableName extends string> = TableName extends "threads"
  ? ThreadDoc
  : TableName extends "messages"
    ? MessageDoc
    : TableName extends "runs"
      ? RunDoc
      : // biome-ignore lint/suspicious/noExplicitAny: an unlisted table is whatever its fixture holds.
        SystemFields<TableName> & Record<string, any>;
