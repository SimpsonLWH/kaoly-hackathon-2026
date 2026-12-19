import type { Message } from "./types";

// The threads routes' shapes (THREADS-CONTRACT.md). Kept apart from types.ts so the threads
// screens don't touch the shared types file.

export type ThreadFilter = "all" | "tasks" | "recents" | "unread" | "archived";
export type ActivityView = "inline" | "collapsed";

export interface ThreadRow {
  id: string;
  title: string;
  status: string;
  task: boolean;
  startedBy: string;
  members: string[];
  updatedAt: number;
  unread: number;
  /** The latest message, one line: what a row shows under its title. */
  preview?: string;
  /** Where the thread came from: "app", "slack" or "email", or null for work a routine started. */
  channel?: string | null;
  collections: string[];
  /** Pinned by this person: they sort to the top of the list. */
  pinned?: boolean;
  /** Done and put away: it shows in the Archived list, with Unarchive. */
  archived?: boolean;
}

export interface ThreadCollection {
  id: string;
  name: string;
  threadIds: string[];
  count?: number;
  createdAt?: number;
  updatedAt?: number;
}

export interface ThreadHome {
  main: string | null;
  filter: ThreadFilter | "collection";
  threads: ThreadRow[];
  collections: ThreadCollection[];
  /** Older threads wait on the server: present while there are more, and loads the next page. */
  more?: () => void;
  counts: { all: number; tasks: number; unread: number; unreadMessages: number; needYou: number };
}

export interface ReactionSummary {
  emoji: string;
  count: number;
  mine: boolean;
}

export type ThreadMessage = Message & { reactions?: ReactionSummary[] };

export interface ThreadView {
  id: string;
  text: string;
  request: string;
  status: string;
  startedBy: string;
  members: string[];
  messages: ThreadMessage[];
  activityView: ActivityView;
  main: boolean;
  result?: string;
  archived: boolean;
  parts: { id: string; person: string; status: string; ask: string }[];
}

export interface ThreadDetails {
  id: string;
  title: string;
  request: string;
  startedBy: string;
  members: string[];
  /** Handle to the name to show (Settings name, else sign-in first name, else email). */
  names?: Record<string, string>;
  status: string;
  archived: boolean;
  main: boolean;
  settings: { mode: "auto" | "strict"; instructions: string };
  library: { kind: "page" | "file"; title: string; url?: string; fileId?: string; at: number }[];
  collections: { id: string; name: string }[];
  activityView: ActivityView;
}

export type NeedKind = "decision" | "approval" | "finished" | "nudge";

export interface NeedItem {
  key: string;
  kind: NeedKind;
  threadId: string;
  title: string;
  detail: string;
  at: number;
  attention: boolean;
  /** Words that came from outside content; shown as quoted. */
  tainted?: boolean;
}

export interface SquareTalk {
  id: string;
  threadId: string;
  threadTitle: string;
  author: string;
  /** The name to show for the author. */
  authorName?: string;
  text: string;
  at: number;
}

export interface ScheduleWidget {
  connected: boolean;
  items: { title: string; start: number; end: number }[];
  from: number;
  to: number;
}

export interface SearchMatch {
  id: string;
  author: string;
  /** The name to show for the author. */
  authorName?: string;
  text: string;
  at: number;
  kind: string;
}
