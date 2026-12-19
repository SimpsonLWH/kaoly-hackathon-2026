import { useMutation, useQueries } from "./backend/react";
import { AnimatePresence, motion } from "motion/react";
import {
  type FormEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { api } from "./backend/api";
import { actions } from "./data/backend";
import { EmojiPicker } from "./emoji-picker";
import { enabled, extrasHidden } from "./features";
import { type GlyphName, TIcon } from "./glyphs";
import { useTeammates } from "./group-chat";
import { usePop } from "./motion";
import { plainError } from "./request";
import { go } from "./router";
import { threadsApi } from "./threads-api";
import type { ReactionSummary } from "./threads-types";
import { Button } from "./ui";
import { useLater } from "./use-later";
import "./threads.css";

// The job page's thread tools: a message's hover bar (reactions, the emoji picker, More actions), its
// reaction counts, Branch, Share and Copy under an answer, and adding people. Each one is a small
// piece the job page places; none of them change how the conversation itself works.

/** Quick reactions, in order. The picker offers every other emoji. */
export const QUICK = ["👍", "✅", "🎉"] as const;

function errorText(err: unknown): string {
  return plainError(err);
}

export interface ThreadMarks {
  reactions: Map<string, ReactionSummary[]>;
  /** True once this person's reactions have loaded, which the server allows only where reactions are on for them. */
  reactionsOn: boolean;
  refresh: () => void;
}

const NO_QUERIES: Record<string, never> = {};
type ReactionRow = { messageId: string; reactions: ReactionSummary[] };

// What the job page doesn't get from the session: each message's reactions. Also marks the thread read when it's opened and when new messages arrive.
export function useThreadMarks(id: string, messageCount: number | null): ThreadMarks {
  // Opening a thread, and a new message arriving in it, marks it read. Only once the thread has loaded (`messageCount` is null until
  // then): a mistyped link or a thread that is gone is not marked, so it raises no error toast.
  useEffect(() => {
    if (!enabled("unread") || messageCount === null) return;
    void actions.markRead(id);
  }, [id, messageCount]);

  // Reactions are a live query (convex/reactions.ts), so another person's reaction shows up as it happens, not on the next message. The
  // server refuses unless reactions are on for this person; a refusal, like loading, leaves the buttons hidden and the counts empty.
  const queries = useMemo(
    () =>
      enabled("reactions") ? { r: { query: api.reactions.forThread, args: { threadId: id as never } } } : NO_QUERIES,
    [id],
  );
  const found = useQueries(queries) as Record<string, ReactionRow[] | Error | undefined>;
  const rows = Array.isArray(found.r) ? found.r : undefined;
  const reactions = useMemo(() => new Map((rows ?? []).map((r) => [String(r.messageId), r.reactions])), [rows]);
  // Reactions change on the server and come back by themselves, so there is nothing to refresh.
  const refresh = useCallback(() => undefined, []);
  return { reactions, reactionsOn: rows !== undefined, refresh };
}

// Reactions are kept per visitor in this browser: the live API has no reactions, so a click must still do what it shows.
const LOCAL_KEY = "kaoly-reactions";
type LocalMap = Record<string, string[]>;
let localMap: LocalMap = (() => {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "{}") as LocalMap;
  } catch {
    return {};
  }
})();
const localListeners = new Set<() => void>();
function toggleLocal(key: string, emoji: string) {
  const now = localMap[key] ?? [];
  localMap = { ...localMap, [key]: now.includes(emoji) ? now.filter((e) => e !== emoji) : [...now, emoji] };
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(localMap));
  } catch {
    // Storage refused: the reaction still shows until the page reloads.
  }
  for (const l of localListeners) l();
}
function useLocalReactions(key: string): string[] {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    localListeners.add(l);
    return () => {
      localListeners.delete(l);
    };
  }, []);
  return localMap[key] ?? [];
}

/** The server's reactions with this visitor's own added: one chip per emoji, with its count. */
function withLocal(server: ReactionSummary[], mine: string[]): ReactionSummary[] {
  const out = server.map((r) => ({ ...r }));
  for (const emoji of mine) {
    const r = out.find((x) => x.emoji === emoji);
    if (r) {
      if (!r.mine) {
        r.mine = true;
        r.count += 1;
      }
    } else out.push({ emoji, count: 1, mine: true } as ReactionSummary);
  }
  return out;
}

type Open = "picker" | "more" | null;
const PICKER_W = 296;
const PICKER_H = 340;

/** Where a popover from the hover bar goes: under the bar, its right edge on the button's, flipped
 *  above when there's no room below, kept 8px inside the window. */
function placeUnder(bar: DOMRect, button: DOMRect, w: number, h: number) {
  const below = bar.bottom + 4;
  const top = below + h <= window.innerHeight - 8 ? below : Math.max(8, bar.top - 4 - h);
  const left = Math.min(Math.max(8, button.right - w), window.innerWidth - w - 8);
  return { top, left };
}

/**
 * Message actions. Hovering a message lifts it onto a card and shows a bar at its top right:
 * 👍 ✅ 🎉, Add reaction (the emoji picker) and More actions (Share response, Copy text, Copy link to
 * message). Reactions anyone has made sit under the message as counts. Under an answer, Branch,
 * Share and Copy stay in view, beside Branch. The Delete response is left out:
 * Split can't delete a single message.
 */
export function MessageActions({
  threadId,
  messageId,
  reactions,
  onChanged,
  text,
  answer,
}: {
  threadId: string;
  messageId: string;
  reactions: ReactionSummary[];
  /** Whether reactions work for this person (ThreadMarks.reactionsOn). */
  reactionsOn?: boolean;
  onChanged: () => void;
  text?: string;
  answer?: boolean;
}) {
  const [sharing, setSharing] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const addBtn = useRef<HTMLButtonElement>(null);
  const moreBtn = useRef<HTMLButtonElement>(null);
  const localKey = `${threadId}:${messageId}`;
  const mineLocal = useLocalReactions(localKey);
  const shown = withLocal(reactions, mineLocal);
  const showReactions = true;
  const byEmoji = new Map(shown.map((r) => [r.emoji, r]));
  // A quote PDF named in the message opens from the menu.
  const pdf = /\((\/api\/cases\/[^)\s]+\/pdf[^)\s]*)\)/.exec(text ?? "")?.[1] ?? null;
  const close = useCallback(() => setOpen(null), []);
  const later = useLater();

  const flash = (message: string) => {
    setNote(message);
    later(() => setNote(null), 1600);
  };
  const toggle = async (emoji: string) => {
    setOpen(null);
    setProblem(null);
    toggleLocal(localKey, emoji);
    onChanged();
  };
  const branch = async () => {
    try {
      const made = await threadsApi.branch(threadId, messageId);
      go({ name: "job", id: made.id });
    } catch (err) {
      setProblem(errorText(err));
    }
  };
  const copyText = async (from: "menu" | "button") => {
    setOpen(null);
    try {
      await navigator.clipboard.writeText(text ?? "");
      if (from === "button") {
        setCopied(true);
        later(() => setCopied(false), 1600);
      } else flash("Message copied.");
    } catch {
      setProblem("Couldn't copy. Select the text and copy it.");
    }
  };

  return (
    <div className={`thr-actions${open ? " open" : ""}`}>
      <div ref={bar} className="thr-bar" role="toolbar" aria-label="Message actions">
        {showReactions &&
          QUICK.map((emoji) => {
            const r = byEmoji.get(emoji);
            return (
              <button
                key={emoji}
                type="button"
                className={`thr-react${r?.mine ? " on" : ""}`}
                aria-pressed={!!r?.mine}
                aria-label={`React with ${emoji}`}
                data-tip={`React with ${emoji}`}
                onClick={() => void toggle(emoji)}
              >
                <span aria-hidden="true">{emoji}</span>
              </button>
            );
          })}
        {showReactions && (
          <button
            ref={addBtn}
            type="button"
            className={`thr-react${open === "picker" ? " on" : ""}`}
            aria-label="Add reaction"
            aria-haspopup="dialog"
            aria-expanded={open === "picker"}
            data-tip="Add reaction"
            onClick={() => setOpen((o) => (o === "picker" ? null : "picker"))}
          >
            <TIcon name="smile" size={14} />
          </button>
        )}
        <button
          ref={moreBtn}
          type="button"
          className={`thr-react${open === "more" ? " on" : ""}`}
          aria-label="More actions"
          aria-haspopup="menu"
          aria-expanded={open === "more"}
          data-tip="More actions"
          onClick={() => setOpen((o) => (o === "more" ? null : "more"))}
        >
          <TIcon name="more" size={14} />
        </button>
      </div>
      {shown.length > 0 && (
        <div className="thr-counts" role="group" aria-label="Reactions">
          {shown.map((r) => (
            <button
              key={r.emoji}
              type="button"
              className={`thr-count${r.mine ? " on" : ""}`}
              aria-pressed={r.mine}
              aria-label={`${r.emoji} ${r.count}${r.mine ? ", including you" : ""}`}
              onClick={() => void toggle(r.emoji)}
            >
              <span aria-hidden="true">{r.emoji}</span>
              <span>{r.count}</span>
            </button>
          ))}
        </div>
      )}
      {answer && (
        <div className="thr-under">
          {enabled("branch") && !extrasHidden() && (
            <button
              type="button"
              className="thr-icon"
              aria-label="New thread from here"
              data-tip="New thread from here"
              onClick={() => void branch()}
            >
              <TIcon name="branch" size={16} />
            </button>
          )}
          <button
            type="button"
            className="thr-icon"
            aria-label={copied ? "Copied" : "Copy"}
            data-tip={copied ? "Copied" : "Copy"}
            onClick={() => void copyText("button")}
          >
            <TIcon name={copied ? "tick" : "copy"} size={16} />
          </button>
        </div>
      )}
      <AnimatePresence>
        {open === "picker" && (
          <BarPopover
            key="picker"
            bar={bar}
            button={addBtn}
            width={PICKER_W}
            height={PICKER_H}
            label="Add reaction"
            role="dialog"
            onClose={close}
          >
            <EmojiPicker onPick={(emoji) => void toggle(emoji)} />
          </BarPopover>
        )}
        {open === "more" && (
          <BarPopover
            key="more"
            bar={bar}
            button={moreBtn}
            width={183}
            height={4 + (pdf ? 2 : 1) * 33 + 4}
            label="More actions"
            role="menu"
            onClose={close}
          >
            <MenuRow icon="copy" label="Copy text" onSelect={() => void copyText("menu")} />
            {pdf && (
              <MenuRow
                icon="doc"
                label="Open quote PDF"
                onSelect={() => {
                  setOpen(null);
                  window.open(pdf, "_blank", "noopener");
                }}
              />
            )}
          </BarPopover>
        )}
      </AnimatePresence>
      {enabled("share") && sharing && <ShareSheet threadId={threadId} onProblem={setProblem} />}
      {note && (
        <p className="thr-note" role="status">
          {note}
        </p>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

function MenuRow({ icon, label, onSelect }: { icon: GlyphName; label: string; onSelect: () => void }) {
  return (
    <button type="button" role="menuitem" className="thr-menu-row" onClick={onSelect}>
      <TIcon name={icon} size={16} />
      {label}
    </button>
  );
}

/** A popover off the hover bar, drawn in the body (the message animates its layout, which would trap
 *  a fixed child), placed under the bar, and closed by a press outside or Escape. */
function BarPopover(props: {
  bar: RefObject<HTMLDivElement | null>;
  button: RefObject<HTMLButtonElement | null>;
  width: number;
  height: number;
  label: string;
  role: "dialog" | "menu";
  onClose: () => void;
  children: ReactNode;
}) {
  const pop = usePop("top right");
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const { bar, button, width, height, onClose } = props;
  useLayoutEffect(() => {
    const b = bar.current?.getBoundingClientRect();
    const r = button.current?.getBoundingClientRect();
    if (b && r) setAt(placeUnder(b, r, width, box.current?.offsetHeight || height));
  }, [bar, button, width, height]);
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || button.current?.contains(t)) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      onClose();
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, [button, onClose]);
  useEffect(() => {
    if (props.role === "menu")
      box.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
  }, [props.role]);
  return createPortal(
    <motion.div
      ref={box}
      role={props.role}
      aria-label={props.label}
      className={`thr-pop thr-pop-${props.role}`}
      {...pop}
      style={{
        ...pop.style,
        width,
        ...(at ? { top: at.top, left: at.left } : { top: 0, left: 0, visibility: "hidden" }),
      }}
    >
      {props.children}
    </motion.div>,
    document.body,
  );
}

// A link to the thread for its members, and a way to bring someone in.
function ShareSheet({ threadId, onProblem }: { threadId: string; onProblem: (message: string | null) => void }) {
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    threadsApi
      .share(threadId)
      .then((r) => setLink(r.link))
      .catch((err: unknown) => onProblem(errorText(err)));
  }, [threadId, onProblem]);
  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      onProblem("Couldn't copy the link. Select it and copy it yourself.");
    }
  };
  return (
    <div className="thr-share glass">
      <p className="thr-muted">Only people in this thread can open the link.</p>
      {link && (
        <div className="thr-inline">
          <input aria-label="Link to this thread" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
          <Button kind="secondary" onClick={() => void copy()}>
            {copied ? "Copied" : "Copy link"}
          </Button>
        </div>
      )}
      <AddPeople threadId={threadId} label="Add someone" onProblem={onProblem} />
    </div>
  );
}

// Brings a teammate into the thread: type part of a name, pick the person. Their agent can read it from then on. Only people who share a
// team with you are listed, and the server refuses anyone else, so a typed name that matches nobody adds nobody.
export function AddPeople({
  threadId,
  label = "Add person",
  onProblem,
}: {
  threadId: string;
  label?: string;
  onProblem: (message: string | null) => void;
}) {
  const [name, setName] = useState("");
  const add = useMutation(api.threadMembers.add);
  const teammates = useTeammates(NOBODY);
  const needle = name.trim().toLowerCase();
  const matches = needle ? (teammates ?? []).filter((t) => (t.name ?? "").toLowerCase().includes(needle)) : [];
  const pick = async (userId: string) => {
    try {
      await add({ threadId: threadId as never, userId: userId as never });
      setName("");
      onProblem(null);
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!needle) return onProblem("Type their name first.");
    const exact = matches.filter((t) => (t.name ?? "").toLowerCase() === needle);
    const one = exact.length === 1 ? exact[0] : matches.length === 1 ? matches[0] : undefined;
    if (!one)
      return onProblem(matches.length > 1 ? "Pick who you mean from the list." : "Nobody on your teams has that name.");
    void pick(one.userId);
  };
  return (
    <form className="thr-inline" onSubmit={submit}>
      <input
        aria-label={label}
        placeholder={label}
        value={name}
        maxLength={60}
        onChange={(e) => setName(e.target.value)}
      />
      <Button kind="secondary" type="submit">
        Add
      </Button>
      {matches.length > 0 && (
        <ul className="thr-matches" aria-label="People you can add">
          {matches.slice(0, 5).map((t) => (
            <li key={t.userId}>
              <button type="button" onClick={() => void pick(t.userId)}>
                {t.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
const NOBODY = new Set<string>();
