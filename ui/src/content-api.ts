import { ApiError, call, fetchBlob } from "./api";
import type {
  AliasLink,
  Comment,
  Deck,
  DeckStyle,
  Doc,
  ItemRow,
  LibraryView,
  LogRow,
  PersonRow,
  PersonView,
  Recording,
  SearchResults,
  SearchScope,
  Slide,
} from "./content-types";
import { api as convexApi, convexClient } from "./data/backend";
import { goneLine } from "./gone";

// The content routes (CONTENT-CONTRACT.md). Every call is for the signed-in person. The Library list, the People list and a
// person's page read from Convex (convex/library.ts, convex/peoplePage.ts); the rest still refuse until they have a producer.

const enc = encodeURIComponent;
const base = "/v1/assistant";

export const contentApi = {
  library: (q: { type?: string; source?: string; q?: string; collection?: string } = {}): Promise<LibraryView> =>
    convexClient().query(convexApi.library.list, {
      ...(q.type ? { type: q.type } : {}),
      ...(q.source ? { source: q.source } : {}),
      ...(q.q ? { q: q.q } : {}),
      ...(q.collection ? { collection: q.collection } : {}),
    }),

  // Reads the person's Google Docs, Sheets and Slides again (at most every few minutes per account); the list is read after it.
  refreshDrive: (): Promise<number> => convexClient().action(convexApi.driveFiles.refresh, {}),

  renameLibraryCollection: (id: string, name: string) =>
    call<unknown>("PATCH", `${base}/library/collections/${enc(id)}`, { name }),
  deleteLibraryCollection: (id: string) => call<unknown>("DELETE", `${base}/library/collections/${enc(id)}`),
  // Moves a file into a collection, or out of one with null.
  placeLibraryRow: (row: string, collection: string | null) =>
    call<unknown>("POST", `${base}/library/placements`, { row, collection }),

  // Docs, decks and recordings have nothing that makes them yet, so their lists are empty and say so plainly.
  docs: async (): Promise<{ docs: ItemRow[] }> => ({ docs: [] }),
  doc: (id: string) => call<Doc>("GET", `${base}/docs/${enc(id)}`),
  createDoc: (title: string, body = "") => call<Doc>("POST", `${base}/docs`, { title, body }),
  saveDoc: (id: string, baseVersion: number, change: { title?: string; body?: string }) =>
    call<Doc>("PATCH", `${base}/docs/${enc(id)}`, { baseVersion, ...change }),
  deleteDoc: (id: string) => call<{ removed: true }>("DELETE", `${base}/docs/${enc(id)}`),
  versions: (id: string) =>
    call<{ versions: { id: string; at: number; title: string; by: string }[] }>(
      "GET",
      `${base}/docs/${enc(id)}/versions`,
    ),
  restore: (id: string, versionId: string, baseVersion: number) =>
    call<Doc>("POST", `${base}/docs/${enc(id)}/versions/${enc(versionId)}/restore`, { baseVersion }),
  comment: (id: string, text: string) => call<Comment>("POST", `${base}/docs/${enc(id)}/comments`, { text }),
  resolveComment: (id: string, commentId: string, resolved: boolean) =>
    call<Comment>("PATCH", `${base}/docs/${enc(id)}/comments/${enc(commentId)}`, { resolved }),
  reply: (id: string, commentId: string, text: string) =>
    call<Comment>("POST", `${base}/docs/${enc(id)}/comments/${enc(commentId)}/replies`, { text }),
  decideDraft: (id: string, commentId: string, replyId: string, action: "post" | "discard") =>
    call<Comment | { removed: true }>(
      "POST",
      `${base}/docs/${enc(id)}/comments/${enc(commentId)}/replies/${enc(replyId)}/${action}`,
    ),

  decks: async (): Promise<{ decks: ItemRow[] }> => ({ decks: [] }),
  deck: (id: string) => call<Deck>("GET", `${base}/decks/${enc(id)}`),
  createDeck: (title: string, style: DeckStyle = "plain") => call<Deck>("POST", `${base}/decks`, { title, style }),
  saveDeck: (
    id: string,
    baseVersion: number,
    change: { title?: string; style?: DeckStyle; slides?: Omit<Slide, "id">[] },
  ) => call<Deck>("PATCH", `${base}/decks/${enc(id)}`, { baseVersion, ...change }),
  deleteDeck: (id: string) => call<{ removed: true }>("DELETE", `${base}/decks/${enc(id)}`),

  recordings: async (): Promise<{ recordings: ItemRow[] }> => ({ recordings: [] }),
  recording: (id: string) => call<Recording>("GET", `${base}/recordings/${enc(id)}`),
  startRecording: (title: string) => call<Recording>("POST", `${base}/recordings`, { title }),
  saveTranscript: (id: string, transcript: string, durationSec: number) =>
    call<Recording>("PUT", `${base}/recordings/${enc(id)}/transcript`, { transcript, durationSec }),
  finishRecording: (id: string, transcript: string, durationSec: number) =>
    call<Recording>("POST", `${base}/recordings/${enc(id)}/finish`, { transcript, durationSec }),
  deleteRecording: (id: string) => call<{ removed: true }>("DELETE", `${base}/recordings/${enc(id)}`),

  share: (kind: "docs" | "decks" | "recordings", id: string, name: string) =>
    call<unknown>("POST", `${base}/${kind}/${enc(id)}/share`, { name }),
  unshare: (kind: "docs" | "decks", id: string, name: string) =>
    call<unknown>("DELETE", `${base}/${kind}/${enc(id)}/share/${enc(name)}`),

  people: (): Promise<{ people: PersonRow[] }> => convexClient().query(convexApi.peoplePage.list, {}),
  // A person who is not there (or was removed) is a 404, so the page leaves with its one line (gone.ts).
  person: async (slug: string): Promise<PersonView> => {
    const view = await convexClient().query(convexApi.peoplePage.profile, { slug });
    if (!view) throw new ApiError(404, goneLine("person"));
    return view;
  },
  // "Same person?": the addresses proposed or confirmed as this person, and the owner's answer.
  aliases: (slug: string): Promise<AliasLink[]> => convexClient().query(convexApi.peopleAlias.forPerson, { slug }),
  decideAlias: (slug: string, otherSlug: string, answer: "same" | "different" | "undo"): Promise<unknown> =>
    convexClient().mutation(convexApi.peopleAlias.decide, { slug, otherSlug, answer }),

  search: (q: string, scope: SearchScope = "all") =>
    call<SearchResults>("GET", `${base}/search?q=${enc(q)}&scope=${enc(scope)}`),

  logs: (action?: string) =>
    call<{ entries: LogRow[]; actions: string[] }>("GET", `${base}/logs${action ? `?action=${enc(action)}` : ""}`),

  // A file to save: Markdown or HTML for docs, HTML for decks (print that for PDF).
  exportFile: (kind: "docs" | "decks", id: string, format: "md" | "html") =>
    fetchBlob(`${base}/${kind}/${enc(id)}/export?format=${format}`),
};
