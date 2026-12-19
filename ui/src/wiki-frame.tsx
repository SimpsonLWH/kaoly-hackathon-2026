import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { pageGroups } from "./agent-helpers";
import { useAgentLook } from "./agent-look";
import { useWikiPages } from "./data/wiki";
import { routeEnabled } from "./features";
import { TIcon } from "./glyphs";
import { POP_TRANSITION } from "./motion";
import { go, type Route } from "./router";
import { Section, type SubNavItem } from "./shell";
import { startJob } from "./store";
import type { WikiPageSummary } from "./types";
import { navLabel, personMark } from "./wiki-markup";
import "./wiki.css";

// The Wiki frame: the page tree in the sub-nav column (Overview with Recent updates under
// it, the main pages, Profile and its pages, Notes, then People with the Map and each person under
// it), and the "Ask about your story" button at the top right, which opens the shared chat panel over the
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
    // The People entry always shows and opens the People list, whether or not a stored People page exists.
    const people = pages?.find((p) => p.slug === PEOPLE);
    if (routeEnabled({ name: "content", section: "people" }))
      nav.push({
        id: PEOPLE,
        label: people?.title ?? "People",
        on: current === PEOPLE,
        onClick: () => go({ name: "content", section: "people" }),
      });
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
        title="Your story"
        nav={nav}
        right={
          <button
            type="button"
            className="wiki-chat-btn"
            aria-label="Ask about your story"
            aria-expanded={chat !== null}
            onClick={() => setChat((c) => (c ? null : { scope: null }))}
          >
            <TIcon name="chat" size={16} />
            Chat
          </button>
        }
      >
        {children(pages, problem)}
        <AnimatePresence>{chat && <WikiChat key="chat" scope={chat.scope} onClose={closeChat} />}</AnimatePresence>
      </Section>
    </WikiChatContext.Provider>
  );
}

/** The Ask about your story panel (measured at 1440): a panel floating over the right of the page, 16px in from the
 * top, right and bottom edges, with "Ask about your story" and a close button over a hairline, and the composer
 * at the foot. With a scope, the composer starts with a chip naming the page. Split sends the request
 * to the agent as a new thread (its wiki tools make the change there), and links to that thread.
 * Escape closes it. */
function WikiChat({ scope, onClose }: { scope: WikiChatScope | null; onClose: () => void }) {
  const reduced = useReducedMotion();
  const [text, setText] = useState("");
  const [sent, setSent] = useState<{ text: string; id: string | null }[]>([]);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const agent = useAgentLook().name;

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
    const about = scope ? `About my story (${scope.label})` : "About my story";
    const id = await startJob(`${about}: ${words}`);
    setSent((list) => [...list, { text: words, id }]);
    setText("");
    setBusy(false);
  }

  return (
    <motion.aside
      className="wiki-chat-panel"
      role="dialog"
      aria-label="Ask about your story"
      initial={reduced ? { opacity: 0 } : { opacity: 0, x: 8 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: 8 }}
      transition={POP_TRANSITION}
    >
      <header className="wiki-chat-head">
        <h2>Ask about your story</h2>
        <button type="button" className="wiki-chat-close" aria-label="Close" onClick={onClose}>
          <TIcon name="close" size={16} />
        </button>
      </header>
      <div className="wiki-chat-body">
        {sent.map((m, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: chat sends are append-only; a new send's id is not set yet, so position is the identity
          <div key={i} className="wiki-chat-sent">
            <p className="wiki-chat-bubble">{m.text}</p>
            {m.id ? (
              <button type="button" className="wiki-chat-link" onClick={() => m.id && go({ name: "job", id: m.id })}>
                Open the thread →
              </button>
            ) : (
              <p className="wiki-chat-fail">That didn't send. Try again.</p>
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
          placeholder={`Tell your ${agent} what to change...`}
          aria-label={`Tell your ${agent} what to change`}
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
