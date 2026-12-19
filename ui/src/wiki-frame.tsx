import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { pageGroups } from "./agent-helpers";
import { AgentFace } from "./agent-face";
import { type FaceKey, faceKeyOf, setTalking, track } from "./agent-mood";
import { streamBrain, tidyAnswer } from "./data/answer-stream";
import { apiSlugOf, appSlugOf, type BrainAnswer, employeeOf, navIconOf, useWikiPages } from "./data/wiki";
import { useReveal } from "./use-reveal";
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
  /** A question to start the composer with. */
  question?: string;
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
      const groupIcon = navIconOf(p.slug, null);
      nav.push({
        id: p.slug,
        label: navLabel(p.title),
        on: p.slug === current,
        onClick: () => open(p.slug),
        ...(groupIcon ? { icon: groupIcon } : {}),
      });
      // Recent updates sits under Overview, indented.
      if (p.slug === "overview")
        nav.push({
          id: RECENT,
          label: "Recent updates",
          indent: true,
          icon: "clock",
          on: current === RECENT,
          onClick: () => open(RECENT),
        });
      // A group's pages sit under it, indented, while the group or one of its pages is open.
      const children = pages?.filter((q) => q.parent === p.slug) ?? [];
      const expanded = p.slug === current || children.some((q) => q.slug === current);
      if (expanded)
        for (const q of children) {
          const childIcon = navIconOf(q.slug, p.slug);
          nav.push({
            id: q.slug,
            label: q.title,
            indent: true,
            ...(childIcon ? { icon: childIcon } : {}),
            ...(p.slug === "ai-employees" ? { mark: personMark(q.title.replace(/^What\s+/, "")) } : {}),
            on: q.slug === current,
            onClick: () => open(q.slug),
          });
        }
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
        subClass="sub-wiki"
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
        <AnimatePresence>{chat && <WikiChat key={chat.scope?.question ?? "chat"} scope={chat.scope} current={current} onClose={closeChat} />}</AnimatePresence>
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
  const [text, setText] = useState(scope?.question ?? "");
  // answer: undefined while asking, null when the ask failed; live: the answer so far while it streams.
  const [sent, setSent] = useState<{ text: string; face: FaceKey; live: string; answer: BrainAnswer | null | undefined }[]>([]);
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
    // On an AI employee's page, the answer keeps to what that employee knows, in that employee's face; else Tom's.
    const employee = (await employeeOf(current).catch(() => null)) ?? undefined;
    // The open page goes first in what the brain reads, so "this team" means this page.
    const page = (await apiSlugOf(current).catch(() => null)) ?? undefined;
    const face = faceKeyOf(employee) ?? "tom";
    setSent((list) => [...list, { text: words, face, live: "", answer: undefined }]);
    const update = (change: (m: (typeof sent)[number]) => Partial<(typeof sent)[number]>) =>
      setSent((list) => list.map((m, i) => (i === list.length - 1 ? { ...m, ...change(m) } : m)));
    let first: () => void = () => {};
    void track(face, new Promise<void>((done) => { first = done; }));
    const answer = await streamBrain(words, employee, (live) => {
      first();
      setTalking(face, true);
      update(() => ({ live }));
    }, page).catch(() => null);
    first();
    setTalking(face, false);
    update(() => ({ answer }));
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
            <ChatAnswer face={m.face} live={m.live} answer={m.answer} />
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

/** One answer in the panel: the employee's face in the avatar slot, "Thinking" until the first words, the words at a
 * reading pace as they stream, then the answer with small numbered citations and the pages it used by title (their
 * source files are the hover text). */
function ChatAnswer({ face, live, answer }: { face: FaceKey; live: string; answer: BrainAnswer | null | undefined }) {
  const done = answer !== undefined;
  const { pages } = useWikiPages();
  const tidy = answer ? tidyAnswer(answer.answer, answer.citations) : tidyAnswer(live);
  const text = tidy.text;
  // Every source shows a page title: a mark the answer did not name takes the page's own title, or is left out.
  const pageOf = (slug: string) => appSlugOf(slug.replace(/^live-/, ""));
  const sources = tidy.sources
    .map((s) => ({ ...s, title: s.title || pages?.find((p) => p.slug === pageOf(s.slug))?.title || "" }))
    .filter((s) => s.title);
  const shown = useReveal(text, !done);
  const thinking = !done && !live;
  return (
    <div className="bubble-row agent-row wiki-chat-answer">
      <span className="agent-mark">
        <AgentFace face={face} size={32} fallback={<img src={`/faces/${face}.png`} alt="" width={32} height={32} />} />
      </span>
      <div className="bubble-stack">
        {answer === null ? (
          <p className="wiki-chat-fail">The company brain did not answer. Try again.</p>
        ) : thinking ? (
          <p className="shimmer-text" role="status">
            Thinking…
          </p>
        ) : (
          <div className={`wiki-prose${done ? "" : " wiki-stream"}`}>
            <Prose
              text={shown}
              wiki={{
                titles: new Map(),
                sources: sources.map((s) => ({ label: s.title, ref: s.slug, kind: "file", subject: s.title, sender: s.files.join(" · ") })),
                onOpen: (slug) => go(openRoute(slug)),
              }}
            />
          </div>
        )}
        {done &&
          sources.map((s) => (
            <button
              key={s.slug}
              type="button"
              className="wiki-chat-link"
              title={s.files.join(" · ")}
              onClick={() => go(openRoute(pageOf(s.slug)))}
            >
              {s.title} →
            </button>
          ))}
      </div>
    </div>
  );
}
