import { useEffect, useState } from "react";
import { contentApi } from "./content-api";
import { recordingStateLabel, timeAgo } from "./content-helpers";
import type { ItemKindName, ItemRow, LibraryKind, LibraryRow, LibraryView } from "./content-types";
import { useOpenAttachment } from "./data/attachments";
import { askConfirm, askText } from "./dialogs";
import { enabled } from "./features";
import { TIcon } from "./glyphs";
import { orLeave } from "./gone";
import { GoogleViewer } from "./google-viewer";
import { PopupMenu } from "./popup-menu";
import { plainError } from "./request";
import { type ContentSection, go } from "./router";
import { Section, type SubNavItem } from "./shell";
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

const SOURCE_FILTERS = [
  { value: "", label: "All sources" },
  { value: "mine", label: "Mine" },
  { value: "shared", label: "Shared with you" },
  { value: "thread", label: "From jobs" },
];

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

// The file types, as the menu names them.
const TYPE_MENU: { value: LibraryKind | ""; label: string }[] = [
  { value: "", label: "All types" },
  { value: "doc", label: "Documents" },
  { value: "deck", label: "Decks" },
  { value: "recording", label: "Recordings" },
  { value: "file", label: "Files" },
  { value: "page", label: "Pages" },
];

function shortDate(at: number): string {
  return new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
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

/** The library. /library/<id> opens with that collection chosen, and choosing one keeps the address. */
export function Library({ collectionId }: { collectionId?: string } = {}) {
  const [q, setQ] = useState("");
  const [type, setType] = useState<LibraryKind | "">("");
  const [source, setSource] = useState("");
  const [collection, setCollectionState] = useState(collectionId ?? "");
  const setCollection = (id: string) => {
    setCollectionState(id);
    const next = id ? `/library/${encodeURIComponent(id)}` : "/library";
    if (location.pathname !== next) history.replaceState(null, "", next);
  };
  const [view, setView] = useState<LibraryView | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [grid, setGrid] = useState(false);
  // The Google file open in the panel beside the list (only when the view says Google files open there).
  const [viewing, setViewing] = useState<LibraryRow | null>(null);
  const viewUrl = viewing ? googleUrl(viewing) : null;
  const openInPanel = view?.embed === true ? setViewing : undefined;
  // Bumped after a collection changes, so the list loads again.
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((v) => v + 1);
  const selectedCustom = view?.collections.find((c) => c.id === collection && c.custom) ?? null;
  const filtered = Boolean(q || type || source || collection);
  // The collections stay in view while one is chosen, so it can be renamed or deleted from its tile.
  const searching = Boolean(q || type || source);
  // One collection open: its name is the heading and the search moves up beside New.
  const inCollection = Boolean(collection);
  const openName = view?.collections.find((c) => c.id === collection)?.name ?? "Files";

  // Google files are read again when the Library opens; what was kept shows meanwhile, and the list loads again after.
  useEffect(() => {
    let live = true;
    contentApi
      .refreshDrive()
      .then((n) => live && n > 0 && reload())
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      const listing = contentApi.library({ q, type, source, collection });
      // A collection deleted elsewhere: its line, then the whole library.
      (collection ? orLeave(listing, "collection") : listing)
        .then((v) => live && setView(v))
        .catch((err: unknown) => live && setProblem(errorText(err)));
    }, 150);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, type, source, collection, version]);

  async function renameCollection(id: string, current: string) {
    const name = (await askText({ title: "Rename folder", value: current }))?.trim();
    if (!name || name === current) return;
    try {
      await contentApi.renameLibraryCollection(id, name);
      reload();
    } catch (err) {
      setProblem(errorText(err));
    }
  }

  // Deleting a collection takes it away; its files stay in the library.
  async function deleteCollection(id: string) {
    if (
      !(await askConfirm({
        title: "Delete this collection?",
        body: "Its files stay in your library.",
        confirmLabel: "Delete",
        danger: true,
      }))
    )
      return;
    try {
      await contentApi.deleteLibraryCollection(id);
      setCollection("");
      reload();
    } catch (err) {
      setProblem(errorText(err));
    }
  }

  async function moveRow(row: LibraryRow, next: string | null) {
    try {
      await contentApi.placeLibraryRow(row.id, next);
      reload();
    } catch (err) {
      setProblem(errorText(err));
    }
  }

  const customCollections = view?.collections.filter((c) => c.custom) ?? [];
  const nav: SubNavItem[] = [
    {
      label: "My files",
      on: !collection && source !== "shared",
      onClick: () => {
        setCollection("");
        setSource("");
      },
    },
    {
      heading: "Collections",
    },
    ...(view?.collections ?? []).map(
      (c): SubNavItem => ({
        label: c.name,
        indent: true,
        icon: "folder",
        on: collection === c.id,
        onClick: () => {
          setSource("");
          setType("");
          setCollection(c.id);
        },
      }),
    ),
    {
      label: "Shared with me",
      on: source === "shared",
      onClick: () => {
        setCollection("");
        setSource("shared");
      },
    },
  ];

  return (
    <Section
      title="Library"
      subClass="sub-library"
      nav={nav}
      right={
        <>
          {inCollection && (
            <label className="lib-search lib-search-top">
              <TIcon name="search" size={16} />
              <input
                type="search"
                placeholder="Search files"
                aria-label="Search files"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
          )}
          {/* Docs, decks and recordings are not served yet (content-items switch), so nothing here offers to start one. */}
          {enabled("content-items") && (
            <PopupMenu
              label="New"
              triggerClass="t-pill lib-new-btn"
              width={180}
              trigger={
                <>
                  <TIcon name="plus" size={14} /> New
                </>
              }
              groups={[
                {
                  rows: [
                    { label: "New document", icon: "doc", onSelect: () => void startItem("doc", setProblem) },
                    { label: "New deck", icon: "monitor", onSelect: () => void startItem("deck", setProblem) },
                    { label: "Record", icon: "mic", onSelect: () => void startItem("recording", setProblem) },
                  ],
                },
              ]}
            />
          )}
          {/* Creating a collection (the sidebar +, a More menu) returns with a server route for it. */}
        </>
      }
    >
      <div className={`lib-page${viewing && viewUrl ? " lib-split" : ""}`}>
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        {!inCollection && (
          <label className="lib-search">
            <TIcon name="search" size={16} />
            <input
              type="search"
              placeholder="Search files"
              aria-label="Search files"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
        )}

        {inCollection && (
          <div className="lib-head lib-collection-head">
            <h1>{openName}</h1>
            {selectedCustom && (
              <PopupMenu
                label="Collection actions"
                triggerClass="lib-icon-btn lib-more-btn"
                width={180}
                trigger={<TIcon name="more" size={18} />}
                groups={[
                  {
                    rows: [
                      {
                        label: "Edit",
                        icon: "pencil",
                        onSelect: () => void renameCollection(selectedCustom.id, selectedCustom.name),
                      },
                      {
                        label: "Delete",
                        icon: "trash",
                        danger: true,
                        onSelect: () => void deleteCollection(selectedCustom.id),
                      },
                    ],
                  },
                ]}
              />
            )}
          </div>
        )}

        {view && !searching && !inCollection && view.collections.length > 0 && (
          <section className="lib-collections" aria-label="Collections">
            <div className="lib-head">
              <div>
                <h2>Collections</h2>
                <p>Your files.</p>
              </div>
              {/* The "..." menu (New folder) returns when the server can create a collection; today it cannot. */}
            </div>
            <div className="lib-tiles">
              {view.collections.map((c) => (
                <div key={c.id} className={`lib-tile${collection === c.id ? " on" : ""}`}>
                  <button
                    type="button"
                    className="lib-tile-main"
                    aria-pressed={collection === c.id}
                    onClick={() => setCollection(collection === c.id ? "" : c.id)}
                  >
                    <span className="lib-tile-icon" aria-hidden="true">
                      <TIcon name="folder" size={18} />
                    </span>
                    <span className="lib-tile-text">
                      <span className="lib-tile-name">{c.name}</span>
                      <span className="lib-tile-count">{c.count === 1 ? "1 item" : `${c.count} items`}</span>
                    </span>
                  </button>
                  {/* The per-collection menu: Edit, Lock, Delete. Only the person's own collections
                      can change (the others fill themselves), and Pemblo has no lock, so Edit renames. */}
                  {c.custom && (
                    <PopupMenu
                      label={`Actions for ${c.name}`}
                      triggerClass="lib-tile-more"
                      className="lib-tile-menu"
                      width={180}
                      trigger={<TIcon name="more" size={16} />}
                      groups={[
                        {
                          rows: [
                            { label: "Edit", icon: "pencil", onSelect: () => void renameCollection(c.id, c.name) },
                            {
                              label: "Delete",
                              icon: "trash",
                              danger: true,
                              onSelect: () => void deleteCollection(c.id),
                            },
                          ],
                        },
                      ]}
                    />
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="lib-head lib-files-head">
          <h2 className={inCollection ? "lib-content-label" : undefined}>
            {inCollection ? "Content" : filtered ? "Files" : "Suggested files"}
          </h2>
          <div className="lib-controls">
            {!inCollection && (
              <select
                className="lib-select"
                aria-label="File type"
                value={type}
                onChange={(e) => setType(e.target.value as LibraryKind | "")}
              >
                {TYPE_MENU.map((f) => (
                  <option key={f.label} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            )}
            {!inCollection && (
              <select
                className="lib-select"
                aria-label="Source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              >
                {SOURCE_FILTERS.map((f) => (
                  <option key={f.label} value={f.value}>
                    {f.value === "" ? "All sources" : f.label}
                  </option>
                ))}
              </select>
            )}
            <div className="lib-views" role="group" aria-label="View">
              <button
                type="button"
                className={`lib-icon-btn${grid ? "" : " on"}`}
                aria-pressed={!grid}
                aria-label="List view"
                onClick={() => setGrid(false)}
              >
                <TIcon name="sidebar" size={16} />
              </button>
              <button
                type="button"
                className={`lib-icon-btn${grid ? " on" : ""}`}
                aria-pressed={grid}
                aria-label="Grid view"
                onClick={() => setGrid(true)}
              >
                <TIcon name="details" size={16} />
              </button>
            </div>
          </div>
        </div>

        {!view && !problem && <p className="t-empty">Loading…</p>}
        {view && view.rows.length === 0 && (
          <p className="t-empty">
            {filtered ? "Nothing matches that." : "Nothing here yet. Ask your Pemble to make a file, or add one."}
          </p>
        )}
        {view && !filtered && view.suggested.length > 0 && (
          <FileList
            rows={view.suggested}
            grid={grid}
            collections={customCollections}
            onMove={moveRow}
            onView={openInPanel}
          />
        )}
        {view && view.rows.length > 0 && (filtered || view.suggested.length === 0) && (
          <FileList
            rows={view.rows}
            grid={grid}
            collections={customCollections}
            onMove={moveRow}
            onView={openInPanel}
          />
        )}
        {viewing && viewUrl && <GoogleViewer row={viewing} url={viewUrl} onClose={() => setViewing(null)} />}
      </div>
    </Section>
  );
}

// The file table: icon, title with a line under it, the type pill and the date. Grid view shows the
// same rows as cards. A select at the end moves a file into one of the person's collections.
function FileList({
  rows,
  grid,
  collections,
  onMove,
  onView,
}: {
  rows: LibraryRow[];
  grid: boolean;
  collections: { id: string; name: string }[];
  onMove: (row: LibraryRow, next: string | null) => void;
  /** Opens a Google file in the panel beside the list; unset, a Google file opens in a new tab. */
  onView?: (row: LibraryRow) => void;
}) {
  const openFile = useOpenAttachment();
  return (
    <ul className={`lib-rows${grid ? " grid" : ""}`}>
      {rows.map((r) => {
        const placed = collections.find((c) => c.id === r.collection);
        const sub = placed
          ? `Moved to “${placed.name}” collection`
          : [r.source === "shared" && r.ownerName ? `From ${r.ownerName}` : "", r.routine ?? ""]
              .filter((x) => Boolean(x) && x !== r.title)
              .join(" · ");
        return (
          <li key={r.id} className="lib-row">
            <button
              type="button"
              className="lib-row-main"
              disabled={!canOpen(r) && !googleUrl(r)}
              onClick={() => (onView && googleUrl(r) ? onView(r) : openRow(r, openFile))}
            >
              <span className="lib-row-icon" aria-hidden="true">
                <TIcon name={r.kind === "deck" ? "monitor" : r.kind === "recording" ? "mic" : "doc"} size={18} />
              </span>
              <span className="lib-row-text">
                <span className="lib-row-title">{r.title}</span>
                {sub && <span className="lib-row-sub">{sub}</span>}
              </span>
              <span className="lib-type">{r.google ? GOOGLE_LABEL[r.google] : typeLabel(r)}</span>
              <span className="lib-date">{shortDate(r.at)}</span>
            </button>
            {googleUrl(r) && (
              <a className="lib-google" href={googleUrl(r) ?? undefined} target="_blank" rel="noopener noreferrer">
                Open in Google
              </a>
            )}
            {collections.length > 0 && !r.google && (
              <select
                className="lib-move"
                aria-label={`Collection for ${r.title}`}
                value={r.collection ?? ""}
                onChange={(e) => onMove(r, e.target.value || null)}
              >
                <option value="">No collection</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// The three ways to start something new. Each opens the new item's own page.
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
