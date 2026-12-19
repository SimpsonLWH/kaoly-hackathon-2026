import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useAgentLook } from "./agent-look";
import { searchThread } from "./data/thread-search";
import { TIcon } from "./glyphs";
import { plainError } from "./request";
import type { SearchMatch } from "./threads-types";
import "./thread-search.css";
import { useFocusTrap } from "./focus-trap";

// Find in this thread: a centred command-palette dialog over a dim scrim.
// Escape or a click outside closes it; arrow keys move through the results; Enter jumps to the
// message in the thread and flashes it. ⌘F (Ctrl F elsewhere) opens it from the job page.

const FADE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } };
const ZOOM = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.95 },
};
const FAST = { duration: 0.1, ease: "easeOut" } as const;

/** The ⌘F shortcut for search in a thread: Command F on a Mac, Ctrl F elsewhere. */
export function isSearchShortcut(
  e: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">,
): boolean {
  return (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "f";
}

/** A result's snippet around the first match: the text before the match, the match, and the text after. */
export function snippetParts(text: string, q: string): { before: string; hit: string; after: string } {
  const needle = q.trim();
  const idx = needle ? text.toLowerCase().indexOf(needle.toLowerCase()) : -1;
  if (idx < 0) {
    const cut = text.length > 160;
    return { before: cut ? `${text.slice(0, 160)}…` : text, hit: "", after: "" };
  }
  const start = Math.max(0, idx - 48);
  const hitEnd = idx + needle.length;
  const end = Math.min(text.length, hitEnd + 110);
  return {
    before: (start > 0 ? "…" : "") + text.slice(start, idx),
    hit: text.slice(idx, hitEnd),
    after: text.slice(hitEnd, end) + (end < text.length ? "…" : ""),
  };
}

/** A message's time, as the thread shows it: the clock only. */
export function matchClock(at: number): string {
  return new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** Scrolls a message into view and flashes it for a moment. Returns false when it is not in the thread. */
export function flashMessage(id: string): boolean {
  const el = document.getElementById(`msg-${id}`);
  if (!el) return false;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.remove("search-hit");
  // Restart the flash even when the same message is picked twice.
  void el.offsetWidth;
  el.classList.add("search-hit");
  window.setTimeout(() => el.classList.remove("search-hit"), 1400);
  return true;
}

export function ThreadSearchDialog({
  threadId,
  onClose,
  onPick,
}: {
  threadId: string;
  onClose: () => void;
  /** Called with the message picked, so the thread can load older messages until it is on the page. Without it, the message is flashed if it is already there. */
  onPick?: (id: string) => void;
}) {
  useFocusTrap();
  const [q, setQ] = useState("");
  const [matches, setMatches] = useState<SearchMatch[]>([]);
  const [searching, setSearching] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const reduced = useReducedMotion();
  const { name: agentName } = useAgentLook();
  const text = q.trim();
  const rows = text ? matches : [];

  useEffect(() => {
    input.current?.focus();
  }, []);

  // Escape closes from anywhere on the page while the dialog is open.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  // The in-thread search: the same endpoint the inline bar used, debounced so typing does not flood it.
  useEffect(() => {
    if (!text) {
      setMatches([]);
      setSearching(false);
      setProblem(null);
      return;
    }
    let live = true;
    setSearching(true);
    const t = window.setTimeout(() => {
      searchThread(threadId, text, agentName)
        .then((found) => {
          if (!live) return;
          setMatches(found);
          setProblem(null);
          setActive(0);
        })
        .catch((err: unknown) => {
          if (live) setProblem(plainError(err, "Search failed. Try again."));
        })
        .finally(() => {
          if (live) setSearching(false);
        });
    }, 200);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [text, threadId, agentName]);

  const jump = (m: SearchMatch) => {
    onClose();
    if (onPick) onPick(m.id);
    else flashMessage(m.id);
  };

  return (
    <motion.div className="tsd-scrim" onClick={onClose} {...FADE} transition={FAST}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Find in this thread"
        className="tsd-dialog"
        onClick={(e) => e.stopPropagation()}
        {...(reduced ? FADE : ZOOM)}
        transition={FAST}
      >
        <div className="tsd-field">
          <TIcon name="search" size={14} />
          <input
            ref={input}
            type="search"
            aria-label="Find in this thread"
            placeholder="Find in this thread…"
            value={q}
            maxLength={200}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(rows.length - 1, a + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === "Enter" && rows[active]) {
                e.preventDefault();
                jump(rows[active] as (typeof rows)[number]);
              }
            }}
          />
        </div>
        <div className="tsd-body">
          {!text && (
            <div className="tsd-empty">
              <span className="tsd-tile">
                <TIcon name="chat" size={16} />
              </span>
              <p className="tsd-empty-title">Find something in this thread</p>
            </div>
          )}
          {text && searching && rows.length === 0 && <p className="tsd-status">Searching</p>}
          {text && !searching && problem && (
            <p className="tsd-status tsd-problem" role="alert">
              {problem}
            </p>
          )}
          {text && !searching && !problem && rows.length === 0 && (
            <p className="tsd-status">Nothing here matches that.</p>
          )}
          {rows.length > 0 && (
            // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: the list keeps its native ul/li markup for the existing styles; the ARIA role is set on purpose
            <ul className="tsd-results" role="listbox" aria-label="Matching messages">
              {rows.map((m, i) => {
                const s = snippetParts(m.text, text);
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={i === active}
                      className={`tsd-row${i === active ? " on" : ""}`}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => jump(m)}
                    >
                      <span className="tsd-meta">
                        <span className="tsd-author">{m.authorName ?? m.author}</span>
                        <span className="tsd-time">{matchClock(m.at)}</span>
                      </span>
                      <span className="tsd-snippet">
                        {s.before}
                        {s.hit && <mark>{s.hit}</mark>}
                        {s.after}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
