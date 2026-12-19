import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { actions } from "./data/backend";
import { askText } from "./dialogs";
import { enabled } from "./features";
import { TIcon } from "./glyphs";
import { NewGroupChatDialog, useGroupInvites } from "./group-chat";
import { FADE, usePop } from "./motion";
import { plainError } from "./request";
import { go } from "./router";
import { threadsApi } from "./threads-api";
import { collectionNameProblem } from "./threads-helpers";
import type { ThreadCollection } from "./threads-types";

// The "New ⌄" split button. New starts a thread; the chevron opens "New thread destination":
// Pinned, each of your collections, and New folder, with a tip card about the composer's +.
// The pick is kept for the next thread you start, which is pinned or filed there once it exists.
// Split's Tasks list follows each thread's status rather than being a collection, so it isn't offered.

const DEST_KEY = "split:new-destination";
const TIP_KEY = "split:composer-tip-dismissed";

export type Destination = { kind: "pinned" } | { kind: "collection"; id: string };

function writeDestination(d: Destination) {
  try {
    sessionStorage.setItem(DEST_KEY, JSON.stringify(d));
  } catch {
    /* the thread just starts in Recents */
  }
}

/** The destination picked for the next new thread, read once. */
export function takeDestination(): Destination | null {
  try {
    const raw = sessionStorage.getItem(DEST_KEY);
    sessionStorage.removeItem(DEST_KEY);
    const d = raw ? (JSON.parse(raw) as Destination) : null;
    if (d?.kind === "pinned" || (d?.kind === "collection" && typeof d.id === "string")) return d;
  } catch {
    /* nothing picked */
  }
  return null;
}

/** Files a just-started thread where the New menu said. */
export async function applyDestination(threadId: string, d: Destination | null) {
  if (!d) return;
  if (d.kind === "collection" && !enabled("collections")) return;
  if (d.kind === "pinned") await actions.pin(threadId, true);
  else await threadsApi.addToCollection(d.id, threadId);
}

function tipDismissed(): boolean {
  try {
    return localStorage.getItem(TIP_KEY) === "1";
  } catch {
    return false;
  }
}

export function NewSplitButton({
  collections,
  onProblem,
  onChanged,
}: {
  collections: ThreadCollection[];
  onProblem: (m: string | null) => void;
  onChanged: () => void;
}) {
  const chev = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const [tip, setTip] = useState(() => !tipDismissed());
  const [groupOpen, setGroupOpen] = useState(false);
  // Group chats have their own switch; with it off the people calls are refused, so the row is not offered.
  const groupsOn = Array.isArray(useGroupInvites());
  const pop = usePop("top left");
  const close = () => setAt(null);

  useEffect(() => {
    if (!at) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", esc);
    requestAnimationFrame(() => menu.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus());
    return () => window.removeEventListener("keydown", esc);
  }, [at]);

  const open = () => {
    const r = chev.current?.getBoundingClientRect();
    // 8px under the button (measured), its left edge under the chevron.
    if (r) setAt({ top: r.bottom + 8, left: Math.max(8, r.left) });
  };
  const startIn = (d: Destination) => {
    close();
    writeDestination(d);
    go({ name: "new" });
  };
  const newCollection = async () => {
    close();
    const name = (await askText({ title: "New folder", label: "Name", confirmLabel: "Create" }))?.trim();
    if (!name) return;
    const problem = collectionNameProblem(name);
    if (problem) return onProblem(problem);
    try {
      const made = await threadsApi.createCollection(name);
      onChanged();
      startIn({ kind: "collection", id: made.id });
    } catch (err) {
      onProblem(plainError(err, "Couldn't make the folder."));
    }
  };
  const dismissTip = () => {
    setTip(false);
    try {
      localStorage.setItem(TIP_KEY, "1");
    } catch {
      /* it shows again next time */
    }
  };

  return (
    <span className={`t-new${at ? " on" : ""}`}>
      <button
        type="button"
        className="t-new-main"
        onClick={() => {
          takeDestination();
          go({ name: "new" });
        }}
        data-tip="Start a new thread"
      >
        <TIcon name="plus" size={14} /> New
      </button>
      {(enabled("pins") || enabled("collections")) && (
        <button
          ref={chev}
          type="button"
          className="t-new-chev"
          aria-label="New thread destination"
          data-tip="New thread destination"
          aria-haspopup="menu"
          aria-expanded={!!at}
          onClick={() => (at ? close() : open())}
        >
          <TIcon name="chevronDown" size={14} />
        </button>
      )}
      <AnimatePresence>
        {at && (
          <>
            <motion.div className="pop-scrim" onClick={close} {...FADE} />
            <motion.div
              ref={menu}
              className="new-menu"
              role="menu"
              aria-label="New thread destination"
              {...pop}
              style={{ ...pop.style, top: at.top, left: at.left }}
            >
              <button type="button" role="menuitem" className="new-row" onClick={() => startIn({ kind: "pinned" })}>
                <TIcon name="pin" size={16} /> Pinned
              </button>
              {collections.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="menuitem"
                  className="new-row"
                  onClick={() => startIn({ kind: "collection", id: c.id })}
                >
                  <TIcon name="folder" size={16} /> <span className="new-row-label">{c.name}</span>
                </button>
              ))}
              <button type="button" role="menuitem" className="new-row" onClick={() => void newCollection()}>
                <TIcon name="plus" size={16} /> New folder
              </button>
              {enabled("team") && groupsOn && (
                <button
                  type="button"
                  role="menuitem"
                  className="new-row"
                  onClick={() => {
                    close();
                    setGroupOpen(true);
                  }}
                >
                  <TIcon name="plus" size={16} /> Group chat
                </button>
              )}
              {tip && (
                <div className="new-tip">
                  <span className="new-tip-icons" aria-hidden="true">
                    <TIcon name="doc" size={16} />
                    <TIcon name="monitor" size={16} />
                    <TIcon name="mic" size={16} />
                  </span>
                  <p>Docs, decks &amp; recordings start from the + in threads.</p>
                  <button type="button" className="new-tip-x" aria-label="Dismiss composer tip" onClick={dismissTip}>
                    <TIcon name="close" size={12} />
                  </button>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
      {groupOpen && <NewGroupChatDialog onClose={() => setGroupOpen(false)} />}
    </span>
  );
}
