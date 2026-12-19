// The search result shapes the screens read. The server that produced them is gone; these are the
// types the mock search answers with.
import type { Id } from "../backend/data-model";

export type SearchHit = {
  kind: "thread" | "message";
  threadId: Id<"threads">;
  threadTitle: string;
  archived: boolean;
  // A message hit only.
  messageId?: string;
  role?: "user" | "assistant";
  snippet: string;
  // When the message was written, or the thread last changed.
  at: number;
};

export type ThreadMatch = { messageId: string; role: "user" | "assistant"; snippet: string; at: number };
