import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { pageGroups } from "./agent-helpers";
import { appSlugOf, askBrain, type BrainAnswer, employeeOf, useWikiPages } from "./data/wiki";
import { TIcon } from "./glyphs";
import { Prose } from "./markdown";
import { POP_TRANSITION } from "./motion";
import { go, type Route } from "./router";
import { Section, type SubNavItem } from "./shell";
import type { WikiPageSummary, WikiSource } from "./types";
import { navLabel, personMark } from "./wiki-markup";
import { WikiSearchButton, WikiSearchPanel } from "./wiki-search";
import "./wiki.css";

// The Wiki frame: the page tree in the sub-nav column (Overview with Recent updates under
// it, the main pages, Profile and its pages, Notes, then People with the Map and each person under
// it), and the "Ask the company brain" button at the top right, which opens the shared chat panel over the
// page's right side. A section's "Edit by asking" opens the same panel with that page as its scope.

export const RECENT = "recent-updates";
export const NOTES = "notes";
export const PEOPLE = "people";
// The map of the team's people and projects, under People.
export const MAP = "map";

// The overview is the wiki's front page, so it has the plain /wiki address.
export function openRoute(slug: string): Route {
  return slug === "overview" ? { name: "wiki" } : { name: "wiki", slug };
}

/** What the shared chat is about: the page a section belongs to, shown as the composer's chip. */
export interface WikiChatScope {
  label: string;
}

const WikiChatContext = createContext<((scope: WikiChatScope) => void) | null>(null);

/** Opens the shared wiki chat with a scope. Outside the frame it does nothing. */
export function useOpenWikiChat(): (scope: WikiChatScope) => void {
  return useContext(WikiChatContext) ?? (() => undefined);
}

export function WikiFrame({
  current,
  bare = false,
  children,
}: {
  current: string;
  /** The People list: the frame and Chat button, with an empty pane under "Your story" (the approved shot). */
  bare?: boolean;
  children: (pages: WikiPageSummary[] | null, problem: string | null) => ReactNode;
}) {
  const { pages, problem } = useWikiPages();
  // The shared chat: null when closed, else the scope it opened with (null scope = the whole wiki).
  const [chat, setChat] = useState<{ scope: WikiChatScope | null } | null>(null);
  // Stable callbacks: the panels' Escape listeners are set up once, from them.
  const closeChat = useCallback(() => setChat(null), []);
  const openChat = useCallback((scope: WikiChatScope) => setChat({ scope }), []);
  const [searching, setSearching] = useState(false);
  const closeSearch = useCallback(() => setSearching(false), []);

  const groups = pages ? pageGroups(pages) : null;
  const open = (slug: string) => go(openRoute(slug));
  const nav: SubNavItem[] = [];
  if (groups && !bare) {
    for (const p of groups.main.filter((q) => q.slug !== PEOPLE)) {
      nav.push({ id: p.slug, label: navLabel(p.title), on: p.slug === current, onClick: () => open(p.slug) });
      // Recent updates sits under Overview, indented.
      if (p.slug === "overview")
        nav.push({
          id: RECENT,
          label: "Recent updates",
          indent: true,
          on: current === RECENT,
          onClick: () => open(RECENT),
        });
      // A group's pages sit under it, indented, while the group or one of its pages is open.
      const children = pages?.filter((q) => q.parent === p.slug) ?? [];
      const expanded = p.slug === current || children.some((q) => q.slug === current);
      if (expanded)
        for (const q of children)
          nav.push({
            id: q.slug,
            label: q.title,
            indent: true,
            ...(p.slug === "ai-employees" ? { mark: personMark(q.title.replace(/^What\s+/, "")) } : {}),
            on: q.slug === current,
            onClick: () => open(q.slug),
          });
    }
    for (const p of groups.profile)
      nav.push({
        id: p.slug,
        label: navLabel(p.title),
        indent: p.slug !== "profile" && groups.profile.some((q) => q.slug === "profile"),
        on: p.slug === current,
        onClick: () => open(p.slug),
      });
    // Notes is a stored page like the others; it sits after Profile. The Map comes back with the team's pages.
    const notes = pages?.find((p) => p.slug === NOTES);
    if (notes) nav.push({ id: NOTES, label: notes.title, on: current === NOTES, onClick: () => open(NOTES) });
    // People comes last, with each person's own page under it behind a coloured initial.
    for (const p of groups.people)
      nav.push({
        id: p.slug,
        label: p.title,
        indent: true,
        mark: personMark(p.title),
        on: p.slug === current,
        onClick: () => open(p.slug),
      });
  }

  return (
    <WikiChatContext.Provider value={openChat}>
      <Section
        title="Company brain"
        nav={nav}
        right={
          <>
          <WikiSearchButton
            open={searching}
            onClick={() => {
              setChat(null);
              setSearching((s) => !s);
            }}
          />
          <button
            type="button"
            className="wiki-chat-btn"
            aria-label="Ask the company brain"
            aria-expanded={chat !== null}
            onClick={() => {
              setSearching(false);
              setChat((c) => (c ? null : { scope: null }));
            }}
          >
            <TIcon name="chat" size={16} />
            Chat
          </button>
          </>
        }
      >
        {children(pages, problem)}
        <AnimatePresence>{chat && <WikiChat key="chat" scope={chat.scope} current={current} onClose={closeChat} />}</AnimatePresence>
        <AnimatePresence>
          {searching && <WikiSearchPanel key="search" onClose={closeSearch} onOpen={(slug) => go(openRoute(slug))} />}
        </AnimatePresence>
      </Section>
    </WikiChatContext.Provider>
  );
}

/** The Ask about your story panel (measured at 1440): a panel floating over the right of the page, 16px in from the
 * top, right and bottom edges, with "Ask the company brain" and a close button over a hairline, and the composer
 * at the foot. With a scope, the composer starts with a chip naming the page. Split sends the request
 * to the agent as a new thread (its wiki tools make the change there), and links to that thread.
 * Escape closes it. */
function WikiChat({
  scope,
  current,
  onClose,
}: { scope: WikiChatScope | null; current: string; onClose: () => void }) {
  const reduced = useReducedMotion();
  const [text, setText] = useState("");
  // answer: undefined while asking, null when the ask failed.
  const [sent, setSent] = useState<{ text: string; answer: BrainAnswer | null | undefined }[]>([]);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    field.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);

  async function send() {
    const words = text.trim();
    if (!words || busy) return;
    setBusy(true);
    setText("");
    // On an AI employee's page, the answer keeps to what that employee knows.
    const employee = (await employeeOf(current).catch(() => null)) ?? undefined;
    setSent((list) => [...list, { text: words, answer: undefined }]);
    const answer = await askBrain(words, employee).catch(() => null);
    setSent((list) => list.map((m, i) => (i === list.length - 1 ? { ...m, answer } : m)));
    setBusy(false);
  }

  return (
    <motion.aside
      className="wiki-chat-panel"
      role="dialog"
      aria-label="Ask the company brain"
      initial={reduced ? { opacity: 0 } : { opacity: 0, x: 8 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: 8 }}
      transition={POP_TRANSITION}
    >
      <header className="wiki-chat-head">
        <h2>Ask the company brain</h2>
        <button type="button" className="wiki-chat-close" aria-label="Close" onClick={onClose}>
          <TIcon name="close" size={16} />
        </button>
      </header>
      <div className="wiki-chat-body">
        {sent.map((m, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: chat sends are append-only; a new send's id is not set yet, so position is the identity
          <div key={i} className="wiki-chat-sent">
            <p className="wiki-chat-bubble">{m.text}</p>
            {m.answer ? (
              <>
                <div className="wiki-prose">
                  <Prose {...answerProse(m.answer)} />
                </div>
                {uniqueCitations(m.answer).map((c) => (
                  <div key={c.slug}>
                    <button type="button" className="wiki-chat-link" onClick={() => go(openRoute(appSlugOf(c.slug)))}>
                      {c.title} →
                    </button>
                    <p className="row-detail">{c.files.join(" · ")}</p>
                  </div>
                ))}
              </>
            ) : m.answer === undefined ? (
              <p className="t-empty">Looking it up…</p>
            ) : (
              <p className="wiki-chat-fail">The company brain did not answer. Try again.</p>
            )}
          </div>
        ))}
      </div>
      <form
        className="wiki-chat-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        {scope && (
          <span className="wiki-chat-scope">
            <TIcon name="pencil" size={14} />
            {scope.label}
          </span>
        )}
        <textarea
          ref={field}
          rows={2}
          value={text}
          maxLength={2000}
          placeholder="Ask about Brévane..."
          aria-label="Ask the company brain"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <div className="wiki-chat-tools">
          <button type="submit" className="wiki-chat-send" aria-label="Send" disabled={busy || !text.trim()}>
            <TIcon name="send" size={16} />
          </button>
        </div>
      </form>
    </motion.aside>
  );
}

/** The pages an answer cites, once each, with the source files and keys behind them. */
function uniqueCitations(a: BrainAnswer): { slug: string; title: string; files: string[] }[] {
  const out = new Map<string, { slug: string; title: string; files: string[] }>();
  for (const c of a.citations) {
    const row = out.get(c.slug) ?? { slug: c.slug, title: c.title, files: [] };
    for (const s of c.sources) {
      const f = `${s.file} (${s.key})`;
      if (!row.files.includes(f) && row.files.length < 4) row.files.push(f);
    }
    out.set(c.slug, row);
  }
  return [...out.values()].slice(0, 6);
}

const FACT_MARK = /\[([a-z0-9_-]+#\d+)\]/g;

/** An answer as wiki Markdown: each [page#fact] mark becomes a numbered citation whose card names the page and its
 * source files. */
function answerProse(a: BrainAnswer): { text: string; wiki: { titles: Map<string, string>; sources: WikiSource[]; onOpen: (slug: string) => void } } {
  const sources: WikiSource[] = [];
  const seen = new Map<string, number>();
  const text = a.answer.replace(FACT_MARK, (_whole, id: string) => {
    let n = seen.get(id);
    if (n === undefined) {
      const c = a.citations.find((x) => x.fact_id === id) ?? a.citations.find((x) => id.startsWith(`${x.slug}#`));
      const files = (c?.sources ?? []).map((s) => `${s.file} (${s.key})`).join(" · ");
      sources.push({ label: c?.title ?? id, ref: id, kind: "file", subject: c?.title ?? id, sender: files });
      n = sources.length;
      seen.set(id, n);
    }
    return `[${n}]`;
  });
  return { text, wiki: { titles: new Map(), sources, onOpen: (slug) => go(openRoute(slug)) } };
}
