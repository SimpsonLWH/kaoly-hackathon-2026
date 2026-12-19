import { call } from "./api";
import { api as convexApi, convexClient } from "./data/backend";
import type {
  ActivityView,
  ScheduleWidget,
  SquareTalk,
  ThreadCollection,
  ThreadDetails,
  ThreadFilter,
  ThreadHome,
  ThreadView,
} from "./threads-types";

// The threads routes (THREADS-CONTRACT.md). Every call is for the signed-in person.

const enc = encodeURIComponent;
const base = "/v1/assistant/threads";

export interface HomeQuery {
  filter?: ThreadFilter;
  collection?: string;
  q?: string;
}

export const threadsApi = {
  home: (query: HomeQuery = {}) => {
    const params = new URLSearchParams();
    if (query.filter) params.set("filter", query.filter);
    if (query.collection) params.set("collection", query.collection);
    if (query.q) params.set("q", query.q);
    const qs = params.toString();
    return call<ThreadHome>("GET", `${base}${qs ? `?${qs}` : ""}`);
  },
  main: () => call<{ id: string }>("GET", `${base}/main`),
  thread: (id: string) => call<ThreadView>("GET", `${base}/${enc(id)}`),
  details: (id: string) => call<ThreadDetails>("GET", `${base}/${enc(id)}/details`),
  read: (id: string) => call<{ id: string; readAt: number }>("POST", `${base}/${enc(id)}/read`),
  unread: (id: string) => call<{ id: string; unread: boolean }>("POST", `${base}/${enc(id)}/unread`),
  pin: (id: string, pinned: boolean) =>
    call<{ id: string; pinned: boolean }>("POST", `${base}/${enc(id)}/pin`, { pinned }),
  // The conversation's own page (convex/threads.ts `shareLink`); it opens only for people who can already read it. A refusal comes back as a sentence.
  share: async (id: string): Promise<{ link: string }> => {
    const r = await convexClient().query(convexApi.threads.shareLink, { threadId: id as never });
    return { link: `${location.origin}${r.path}` };
  },
  addPerson: (id: string, name: string) =>
    call<{ id: string; members: string[] }>("POST", `${base}/${enc(id)}/people`, { name }),
  // Emoji on messages (convex/reactions.ts). A refusal comes back as a sentence the screens show as it is.
  react: (id: string, messageId: string, emoji: string) =>
    convexClient().mutation(convexApi.reactions.react, { threadId: id, messageId, emoji }),
  unreact: (id: string, messageId: string, emoji: string) =>
    convexClient().mutation(convexApi.reactions.unreact, { threadId: id, messageId, emoji }),
  // A new thread from one of the assistant's replies (convex/threads.ts `branch`). A refusal comes back as a sentence the screen shows as it is.
  branch: async (id: string, messageId: string): Promise<{ id: string; title: string; branchedFrom: string }> => {
    const made = await convexClient().mutation(convexApi.threads.branch, {
      threadId: id as never,
      messageId: messageId as never,
    });
    return { id: String(made.id), title: made.title, branchedFrom: String(made.branchedFrom) };
  },
  // Folders are the owner's own, kept by convex/threadCollections.ts. A refusal comes back as a sentence the screens show as it is.
  collections: async (): Promise<{ collections: ThreadCollection[] }> => {
    const r = await convexClient().query(convexApi.threadCollections.folders, {});
    return {
      collections: r.collections.map((c: any) => ({ id: String(c.id), name: c.name, threadIds: c.threadIds.map(String) })),
    };
  },
  createCollection: async (name: string): Promise<ThreadCollection> => {
    const { id } = await convexClient().mutation(convexApi.threadCollections.create, { name });
    return { id: String(id), name: name.trim(), threadIds: [] };
  },
  renameCollection: async (id: string, name: string): Promise<ThreadCollection> => {
    await convexClient().mutation(convexApi.threadCollections.rename, { collectionId: id as never, name });
    return { id, name: name.trim(), threadIds: [] };
  },
  deleteCollection: async (id: string): Promise<{ removed: true }> => {
    await convexClient().mutation(convexApi.threadCollections.remove, { collectionId: id as never });
    return { removed: true };
  },
  addToCollection: async (id: string, threadId: string): Promise<ThreadCollection> => {
    await convexClient().mutation(convexApi.threadCollections.move, {
      threadId: threadId as never,
      collectionId: id as never,
    });
    return { id, name: "", threadIds: [threadId] };
  },
  removeFromCollection: async (id: string, threadId: string): Promise<ThreadCollection> => {
    await convexClient().mutation(convexApi.threadCollections.move, {
      threadId: threadId as never,
      collectionId: null,
    });
    return { id, name: "", threadIds: [] };
  },
  prefs: () => call<{ activity: ActivityView }>("GET", `${base}/prefs`),
  setActivity: (activity: ActivityView) => call<{ activity: ActivityView }>("PATCH", `${base}/prefs`, { activity }),
  square: (limit = 20) => call<{ items: SquareTalk[] }>("GET", `${base}/square?limit=${limit}`),
  schedule: () => call<ScheduleWidget>("GET", `${base}/schedule`),
};
