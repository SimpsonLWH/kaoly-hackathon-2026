// The content routes' shapes (CONTENT-CONTRACT.md). Times are epoch milliseconds.

export interface CommentReply {
  id: string;
  author: string;
  text: string;
  at: number;
  // Written by the owner's agent. Only the owner sees a draft, until they post it.
  agent: boolean;
  draft: boolean;
}

export interface Comment {
  id: string;
  author: string;
  text: string;
  at: number;
  resolved: boolean;
  replies?: CommentReply[];
}

export interface Doc {
  id: string;
  kind: "doc";
  title: string;
  owner: string;
  mine: boolean;
  sharedWith: string[];
  body: string;
  version: number;
  comments: Comment[];
  createdAt: number;
  updatedAt: number;
}

export type DeckStyle = "plain" | "dark" | "warm" | "mono";
export type SlideLayout = "title" | "text" | "bullets" | "quote";
export interface Slide {
  id: string;
  layout: SlideLayout;
  title: string;
  body: string;
}

export interface Deck {
  id: string;
  kind: "deck";
  title: string;
  style: DeckStyle;
  slides: Slide[];
  version: number;
  owner: string;
  mine: boolean;
  sharedWith: string[];
  createdAt: number;
  updatedAt: number;
}

export type RecordingStatus = "recording" | "transcribing" | "ready" | "failed";
export interface Recording {
  id: string;
  kind: "recording";
  title: string;
  status: RecordingStatus;
  transcript: string;
  summary: string;
  actions: string[];
  notesDocId: string | null;
  durationSec: number;
  startedAt: number;
  error: string | null;
  owner: string;
  mine: boolean;
  sharedWith: string[];
  createdAt: number;
  updatedAt: number;
}

export type ItemKindName = "doc" | "deck" | "recording";
export interface ItemRow {
  id: string;
  kind: ItemKindName;
  title: string;
  owner: string;
  mine: boolean;
  updatedAt: number;
  status?: RecordingStatus;
}

export type LibraryKind = "doc" | "deck" | "recording" | "file" | "page";
export interface LibraryRow {
  id: string;
  kind: LibraryKind;
  title: string;
  at: number;
  source: "mine" | "shared" | "thread";
  ownerName?: string;
  routine?: string;
  threadId?: string;
  // The person's own collection this file is in, or null.
  collection?: string | null;
  // A Google Doc, Sheet or Slides file kept from the person's Drive, and Google's own link to open it.
  google?: "docs" | "sheets" | "slides";
  openUrl?: string;
  // A file's type, for the badge.
  mime?: string;
}
export interface LibraryView {
  rows: LibraryRow[];
  // custom: one the person made (it can be renamed and deleted); the others fill themselves.
  collections: { id: string; name: string; count: number; custom?: boolean }[];
  suggested: LibraryRow[];
  // A Google file opens in a panel beside the list (switched on per person); otherwise it opens in a new tab.
  embed?: boolean;
}

export interface PersonRow {
  name: string;
  slug: string;
  /** A teammate's handle: what adding them to a thread sends, so it reaches exactly them. */
  handle?: string;
  /** The address on file, shown in the Contact column. */
  email?: string;
  /** One plain line from memory (role and company), or empty. */
  description: string;
  sources: ("team" | "trusted" | "wiki")[];
}
export interface PersonView {
  name: string;
  slug: string;
  /** The address of a person the sweep found; absent for a teammate or a trusted address with no page. */
  email?: string;
  sources: string[];
  page: { title: string; summary: string; sections: { heading: string; markdown: string }[] } | null;
  threads: { id: string; title: string; status: string; updatedAt: number }[];
}
export interface SearchResults {
  /** `key` tells two hits in the same thread apart. */
  threads: { key?: string; id: string; title: string; snippet: string; archived?: boolean }[];
  items: { id: string; kind: LibraryKind; title: string; snippet: string; threadId?: string }[];
  people: { name: string; slug: string; detail?: string }[];
  pages: { slug: string; title: string; snippet: string }[];
  /** What Pemblo noted about you that matches: the Content tab, next to the files. */
  notes: { id: string; snippet: string }[];
  routines: { id: string; name: string }[];
  settings: { title: string }[];
  actions: { title: string }[];
}

// The tabs above search results. "all" shows every group.
export type SearchScope = "all" | "threads" | "actions" | "pages" | "people" | "content" | "routines" | "settings";

export interface LogRow {
  id: string;
  at: number;
  action: string;
  target: string;
  source: "vault" | "wiki" | "thread";
  who: string;
  outcome: string;
}

/** An address proposed or confirmed as the same person as the one on the page ("Same person?"). */
export interface AliasLink {
  slug: string;
  email: string;
  state: "proposed" | "confirmed";
}
