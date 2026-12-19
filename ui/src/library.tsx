import { useEffect, useState } from "react";
import { contentApi } from "./content-api";
import { recordingStateLabel, timeAgo } from "./content-helpers";
import type { ItemKindName, ItemRow, LibraryKind, LibraryRow } from "./content-types";
import { plainError } from "./request";
import { type ContentSection, go } from "./router";
import "./library.css";

// The library (every file, document, deck and recording the person has or was given), and the
// three lists that start from it: Docs, Decks and Recordings. Each row opens its own page.

export function errorText(err: unknown): string {
  return plainError(err);
}

const TYPE_LABEL: Record<LibraryKind, string> = {
  doc: "Document",
  deck: "Deck",
  recording: "Recording",
  file: "File",
  page: "Page",
};
/** The badge on a row: a file shows its real type from the mime type, anything else its kind. */
export function typeLabel(row: LibraryRow): string {
  if (row.kind !== "file" || !row.mime) return TYPE_LABEL[row.kind];
  const m = row.mime.toLowerCase();
  if (m === "application/pdf") return "PDF";
  if (m.startsWith("image/")) return "Image";
  if (m.includes("word") || m.includes("opendocument.text") || m === "application/rtf") return "Doc";
  if (m.includes("spreadsheet") || m.includes("excel") || m === "text/csv") return "Sheet";
  if (m.startsWith("text/") || m === "application/json") return "Text";
  if (m.includes("presentation") || m.includes("powerpoint")) return "Deck";
  return TYPE_LABEL.file;
}
// What a Google file is called in the type pill.
export const GOOGLE_LABEL = { docs: "Google Docs", sheets: "Google Sheets", slides: "Google Slides" } as const;

/** Where a Google file opens: Google's own page, only ever an https docs.google.com address. */
export function googleUrl(row: LibraryRow): string | null {
  if (!row.google || !row.openUrl) return null;
  try {
    const url = new URL(row.openUrl);
    return url.protocol === "https:" && url.hostname === "docs.google.com" ? url.href : null;
  } catch {
    return null;
  }
}

/** Where a library row opens: a doc, deck or recording on its own page; a file as the file itself (a new tab);
 * a page a job produced in the thread it came from. Null when there is nowhere to go (a file is opened by `openRow`). */
export function rowPath(
  row: LibraryRow,
): { route: "content"; section: ContentSection; id: string } | { route: "job"; id: string } | null {
  if (row.kind === "doc") return { route: "content", section: "docs", id: row.id };
  if (row.kind === "deck") return { route: "content", section: "decks", id: row.id };
  if (row.kind === "recording") return { route: "content", section: "recordings", id: row.id };
  return row.threadId ? { route: "job", id: row.threadId } : null;
}

// Only a chat file ("file:<id>") is opened through the attachment route; any other file row (a Drive file, say) is not ours to fetch.
const isChatFile = (row: LibraryRow) => row.kind === "file" && row.id.startsWith("file:");
export const canOpen = (row: LibraryRow) => isChatFile(row) || rowPath(row) !== null;

/** A chat file row opens the file itself; every other row goes where `rowPath` says. */
export function openRow(row: LibraryRow, openFile?: (id: string) => void) {
  const google = googleUrl(row);
  if (google) {
    window.open(google, "_blank", "noopener,noreferrer");
    return;
  }
  if (isChatFile(row)) return openFile?.(row.id.slice("file:".length));
  const p = rowPath(row);
  if (!p) return;
  if (p.route === "job") go({ name: "job", id: p.id });
  else go({ name: "content", section: p.section, id: p.id });
}

// Start a new doc, deck or recording and open its page. Shared by the New menu and the Docs, Decks
// and Recordings lists.
export async function startItem(kind: ItemKindName, fail: (message: string) => void) {
  try {
    if (kind === "doc") go({ name: "content", section: "docs", id: (await contentApi.createDoc("Untitled doc")).id });
    else if (kind === "deck")
      go({ name: "content", section: "decks", id: (await contentApi.createDeck("Untitled deck")).id });
    else go({ name: "content", section: "recordings", id: (await contentApi.startRecording("Recording")).id });
  } catch (err) {
    fail(errorText(err));
  }
}

export function NewButtons({ only }: { only?: ItemKindName }) {
  const [problem, setProblem] = useState<string | null>(null);
  const start = async (kind: ItemKindName) => {
    try {
      if (kind === "doc") go({ name: "content", section: "docs", id: (await contentApi.createDoc("Untitled doc")).id });
      else if (kind === "deck")
        go({ name: "content", section: "decks", id: (await contentApi.createDeck("Untitled deck")).id });
      else go({ name: "content", section: "recordings", id: (await contentApi.startRecording("Recording")).id });
    } catch (err) {
      setProblem(errorText(err));
    }
  };
  const kinds: { kind: ItemKindName; label: string }[] = [
    { kind: "doc", label: "New doc" },
    { kind: "deck", label: "New deck" },
    { kind: "recording", label: "Record" },
  ];
  return (
    <>
      {problem && (
        <span className="problem" role="alert">
          {problem}
        </span>
      )}
      {kinds
        .filter((k) => !only || k.kind === only)
        .map((k) => (
          <button key={k.kind} type="button" className="button button-secondary" onClick={() => void start(k.kind)}>
            {k.label}
          </button>
        ))}
    </>
  );
}

// Docs, Decks and Recordings: the same list, filtered to one kind, with a button to start one.
export function ItemsPage({ kind }: { kind: ItemKindName }) {
  const [rows, setRows] = useState<ItemRow[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const title = kind === "doc" ? "Docs" : kind === "deck" ? "Decks" : "Recordings";
  useEffect(() => {
    const req =
      kind === "doc"
        ? contentApi.docs().then((r) => r.docs)
        : kind === "deck"
          ? contentApi.decks().then((r) => r.decks)
          : contentApi.recordings().then((r) => r.recordings);
    req.then(setRows).catch((err: unknown) => setProblem(errorText(err)));
  }, [kind]);

  const section: ContentSection = kind === "doc" ? "docs" : kind === "deck" ? "decks" : "recordings";
  return (
    <main className="page content-page">
      <header className="page-header">
        <h1>{title}</h1>
        <span className="content-actions">
          <NewButtons only={kind} />
        </span>
      </header>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {!rows && !problem && <p className="empty">Loading…</p>}
      {rows?.length === 0 && (
        <p className="empty">
          {kind === "recording"
            ? "Nothing here yet. Recordings from your meetings will show up here."
            : `No ${title.toLowerCase()} yet.`}
        </p>
      )}
      {rows && rows.length > 0 && (
        <ul className="content-rows">
          {rows.map((r) => (
            <li key={r.id}>
              <button type="button" className="content-row" onClick={() => go({ name: "content", section, id: r.id })}>
                <span className="content-row-title">{r.title}</span>
                <span className="content-row-meta">
                  {r.mine ? "Mine" : `From ${r.owner}`}
                  {r.status ? ` · ${recordingStateLabel(r.status)}` : ""} · {timeAgo(r.updatedAt, Date.now())}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
