import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAgentLook } from "./agent-look";
import { BrowserPrompts } from "./browser-prompts";
import { AGENT, FAILED_REPLY, QUEUED_NOTE, STEER_NOTE, STOPPED_REPLY } from "./data/adapt";
import { useOpenAttachment } from "./data/attachments";
import { handBrowserBack, takeBrowserControl } from "./data/browser-control";
import { useKnownPeople } from "./data/people";
import { useMentionRoutines } from "./data/routines";
import { useThreadData } from "./data/thread-source";
import { enabled, extrasHidden } from "./features";
import { Prose } from "./markdown";
import { browserThread, canTakeControl, clockTime, DEFAULT_SETTINGS, needsYouFor, statusLine, stepLine } from "./model";
import { NeedsGo } from "./needs-go";
import { useOnline } from "./online";
import { ThreadQuestions } from "./question-cards";
import { ThreadReconnects } from "./reconnect-card";
import { go, takePrefill } from "./router";
import {
  answer,
  askToSend,
  decide,
  handBack,
  rename,
  saveSettings,
  say,
  snapshot,
  takeControl,
  useBusy,
  useStore,
} from "./store";
import type { Decision, Message, NeedsYou, Session } from "./types";
import { AttachmentChip, Avatar, Composer, SPRING } from "./ui";
import "./composer.css";
import { mascotUrl } from "./agent-accent";
import { AgentFace } from "./agent-face";
import { faceKeyOf, faceKeyOfText, faceKeyOfThread } from "./agent-mood";
import { openEmployee, pageFace } from "./employee-link";
import { useReveal } from "./use-reveal";
import { type MentionRoutine, routineIcon } from "./composer-mentions";
import { TIcon } from "./glyphs";
import { useGroup } from "./group-chat";
import { BrowserCard, ControlSheet, SignInCard, StatusStrip } from "./job-browser";
import { ReachDialog, ReachTrigger } from "./reach-dialog";
import { ThreadAudience } from "./thread-audience";
import { MODE_LABEL, ThreadDetails } from "./thread-panel";
import { approvalMenu, approvalWhy } from "./thread-panel-model";
import { ThreadPeople } from "./thread-people";
import { flashMessage, isSearchShortcut, ThreadSearchDialog } from "./thread-search";
import { MessageActions, useThreadMarks } from "./thread-tools";
import { dayLabel, groupDays } from "./threads-helpers";
import { TypingTab } from "./typing-tab";

/** The job's name: one click and you're typing over it, in a glass capsule (Enter saves, Esc
 * puts it back, clicking away saves), as on the Mac. */
function JobName({ id, name }: { id: string; name: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (draft !== null) field.current?.select();
  }, [draft !== null]);
  const end = (keep: boolean) => {
    const next = draft?.trim() ?? "";
    setDraft(null);
    if (keep && next && next !== name) void rename(id, next);
  };
  if (draft === null) {
    return (
      <h1>
        <button type="button" className="job-name" title={`${name} (click to rename)`} onClick={() => setDraft(name)}>
          {name}
        </button>
      </h1>
    );
  }
  return (
    <input
      ref={field}
      className="job-name-field glass"
      value={draft}
      maxLength={120}
      aria-label="Job name"
      size={Math.max(8, Math.min(60, draft.length + 1))}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => end(true)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          end(true);
        }
        if (e.key === "Escape") {
          e.preventDefault();
          end(false);
        }
      }}
    />
  );
}

const DECISION_LABEL: Record<Decision, string> = {
  start: "Make a plan",
  decline: "Decline",
  go: "Go",
  cancel: "Cancel",
  keep: "Keep",
  discard: "Discard",
};
const ASKED_LABEL: Partial<Record<Decision, string>> = { go: "Yes, this time", cancel: "No" };
const PRIMARY = new Set<Decision>(["start", "go", "keep"]);
const EMPTY: Message[] = [];
/** How close to the top of the thread scrolling has to come before older messages load. */
const LOAD_OLDER_PX = 200;
/** The text a For you tap left for this thread's composer: read once when the thread opens, never again, and nothing when none was left. */
export function useOpeningPrefill(id: string): string | undefined {
  return useMemo(() => takePrefill() || undefined, [id]);
}

/** A message arriving: DESIGN.md §8, response 0.42, no bounce. */
const ARRIVE = { type: "spring", duration: 0.42, bounce: 0 } as const;
const RISE_FROM = { opacity: 0, y: 14, scale: 0.985 } as const;
const RISE = { ...ARRIVE, opacity: { duration: 0.24, ease: [0.23, 1, 0.32, 1] } } as const;
// A whole reply lands as the reference's does (measured 11 Nov): its first line shows at once, the rest of its height
// opens over 150ms, then the text comes up from 53% to full over 270ms. 53.4px is a one-line message row.
// The row is clipped only while it opens: the hover bar sits above it.
const LAND_FROM = { height: 53.4, opacity: 0.53, overflow: "hidden" } as const;
const LAND_TO = { height: "auto", opacity: 1, transitionEnd: { overflow: "visible" } } as const;
const LAND = {
  height: { duration: 0.15, ease: "easeOut" },
  opacity: { duration: 0.27, delay: 0.217, ease: "easeOut" },
} as const;

/** `sidebar`: the threads sidebar's collapse (the header button). A thread always sits beside it. */
export function Job({
  id,
  sidebar,
  me: meOverride,
}: {
  id: string;
  sidebar: { collapsed: boolean; toggle: () => void };
  /** Who the owner is, when the page is not the signed-in app (the landing scene pins Ash). */
  me?: string;
}) {
  // Live from Convex: the messages (with what you just sent), the reply streaming in, and the latest run.
  const { useThreadSession, useServerDraft, useThreadHome, useFollowUps, actions } = useThreadData();
  // The owner's other threads, for pointing a message at one with @.
  const home = useThreadHome();
  // A For you tap on a quick card opens this thread with its prompt in the box, to change before sending.
  const jobPrefill = useOpeningPrefill(id);
  const otherThreads = useMemo(
    () => (home?.threads ?? []).filter((t) => t.id !== id).map((t) => ({ id: t.id, title: t.title })),
    [home, id],
  );
  const { session, runId, browserRunId, locked, approvalWaiting, busy: runBusy, loadOlder } = useThreadSession(id);
  const queued = useFollowUps(id);
  const serverDraft = useServerDraft(id);
  const online = useOnline();
  const board = useStore((s) => s.dashboard);
  const me = meOverride ?? board?.me ?? session?.me;
  const item = needsYouFor(board, session);
  // The name you gave your AI employee and the character you picked: the header, the message labels and the Go card use them.
  const look = useAgentLook();
  const agentName = look.name;
  const group = useGroup(id);
  const sharedChat = (group?.members.length ?? 0) > 0;
  const agentSlug = look.slug;
  const agentColour = look.accent;
  // The owner's routines, for the @ menu's Routines group.
  const mentionRoutines = useMentionRoutines();
  const routines = useMemo<MentionRoutine[]>(
    () => mentionRoutines.map((r) => ({ ...r, icon: routineIcon([]) })),
    [mentionRoutines],
  );

  // Something here waits on you: the ⓘ button shows a dot, and the blocks sit in the thread.
  const waiting = Boolean(item) || (session?.decision?.status === "open" && session.decision.person === me);

  const messages = session?.messages ?? EMPTY;
  // Reactions and the thread's own settings, read from the threads routes; search sits in the header.
  const marks = useThreadMarks(id, session ? messages.length : null);
  const [searching, setSearching] = useState(false);
  const [reaching, setReaching] = useState(false);
  const reachTrigger = useRef<HTMLButtonElement>(null);
  const closeReach = useCallback(() => setReaching(false), []);
  const closeSearch = useCallback(() => setSearching(false), []);
  // A picked search result that is older than what is loaded: load older messages until it is on the page, then flash it.
  const [jumpTo, setJumpTo] = useState<string | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: it runs again when more messages arrive or the loader changes
  useEffect(() => {
    if (!jumpTo) return;
    if (flashMessage(jumpTo)) {
      setJumpTo(null);
      return;
    }
    if (loadOlder) {
      loadOlder();
      return;
    }
    // Older messages may still be on their way; give up when none arrive.
    const t = window.setTimeout(() => setJumpTo(null), 3000);
    return () => window.clearTimeout(t);
  }, [jumpTo, messages.length, loadOlder]);
  // ⌘F opens search in this thread; the header button toggles it.
  useEffect(() => {
    if (!enabled("thread-search")) return;
    const key = (e: KeyboardEvent) => {
      if (isSearchShortcut(e)) {
        e.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  // Cmd/Ctrl+Return sends the waiting message now from anywhere on the page. The composer handles its own box (it also sends what is
  // typed); this covers focus on the bubble's buttons or the page itself.
  useEffect(() => {
    if (!runBusy || queued.every((q) => q.steer)) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || !(e.metaKey || e.ctrlKey) || e.isComposing || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT" || t.isContentEditable)) return;
      e.preventDefault();
      const waiting = queued.filter((q) => !q.steer);
      const next = waiting.find((q) => q.first) ?? waiting[0];
      if (next) void actions.sendQueuedNow(next.id);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [runBusy, queued]);
  const busy = session?.status === "planning" || session?.status === "working" || session?.status === "merging";

  // The page the agent is on, its sign-in requests and the status line: the caller's own, only.
  const { earlier, live, signIn } = session
    ? browserThread(session, me)
    : { earlier: [], live: undefined, signIn: undefined };
  const status = session ? statusLine(session, me) : null;
  // The working strip: what the agent is doing in its browser, else the plain status line of the job.
  // Both read as "Sage · Waiting for you to sign in to zapier.com": the agent's own name, then plain words.
  const working = status
    ? `${agentName} · ${status}`
    : busy
      ? progress(session, me ?? "", agentName)
      : session?.status === "waiting"
        ? `${agentName} · Waiting for your approval`
        : null;
  // As the reference's (extra screens hidden): while the agent works on a reply, the typing tab stands in for the strip,
  // the reply is held back until it is whole, and the box keeps its own button (no Stop). A browser step or an
  // approval wait keeps the strip, since those say what the agent needs.
  const exact = extrasHidden();
  // A reply still being written counts only while its run is going, so a draft left behind never holds the tab up.
  const writing = !!runBusy && messages.some((m) => m.draft && !m.unfinished);
  const typing = exact && !status && session?.status !== "waiting" && (busy || writing);
  // The tab is still on screen for its exit slide after typing ends; Stop waits until it has gone, so the box never shows a
  // Stop square while the tab shows.
  const [tabOut, setTabOut] = useState(true);
  if (typing && tabOut) setTabOut(false);
  const shown = typing ? messages.filter((m) => !(m.draft && !m.unfinished)) : messages;
  // Only the agent's newest reply that lands while you watch opens up: never the history, an older page or a person's.
  // Each row's answer is fixed the first time it is drawn, so a render mid-way never stops it half open.
  const known = useRef<Set<string> | null>(null);
  const landing = useRef(new Map<string, boolean>());
  // The same view shows the next thread you open: that thread's messages are all history.
  const knownFor = useRef(id);
  if (knownFor.current !== id) {
    knownFor.current = id;
    known.current = null;
    landing.current = new Map();
  }
  const newestId = shown.at(-1)?.id;
  // Only the newest agent message carries the live face (the employee is present there).
  const newestAgent = [...shown]
    .reverse()
    .find((m) => !(m.kind === "said" && m.author !== AGENT && m.author.toLowerCase() !== agentName.toLowerCase()))?.id;
  const lands = (m: Message): boolean => {
    let v = landing.current.get(m.id);
    if (v === undefined) {
      v =
        exact &&
        m.author === AGENT &&
        !m.unfinished &&
        m.id === newestId &&
        !!known.current &&
        !known.current.has(m.id);
      landing.current.set(m.id, v);
    }
    return v;
  };
  useEffect(() => {
    if (!session) return;
    known.current ??= new Set();
    for (const m of shown) known.current.add(m.id);
  });

  // The take-control window: one at a time, for the page the agent is on or a sign-in.
  const [control, setControl] = useState<{ partId: string; liveUrl: string } | null>(null);
  const openControl = async (partId: string) => {
    const fromBackend = session?.parts?.find((p) => p.id === partId)?.viewOnly;
    const liveUrl = fromBackend ? await takeBrowserControl(partId) : await takeControl(id, partId);
    if (liveUrl) setControl({ partId, liveUrl });
  };
  // Closing the window hands the page back; the agent reads it again from where it is.
  const closeControl = useCallback(() => {
    if (!control) return;
    setControl(null);
    const fromBackend = session?.parts?.find((p) => p.id === control.partId)?.viewOnly;
    void (fromBackend ? handBrowserBack(control.partId) : handBack(id, control.partId));
  }, [id, control, session]);
  const controlUrl = session?.parts?.find((p) => p.id === control?.partId)?.browser?.url ?? "";

  // Follows new messages down, unless you've scrolled up to read. Only scrolling up unpins: a reply that grows as it
  // streams, or the smooth follow itself, never does, so the newest line stays in view.
  const scroller = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const lastTop = useRef(0);
  // Scrolled up away from the newest message: a "Jump to latest" pill floats over the bottom of the thread.
  const [away, setAway] = useState(false);
  const jumpToLatest = useCallback(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, []);
  useEffect(() => {
    const el = scroller.current;
    if (el && pinned.current) el.scrollTo({ top: el.scrollHeight, behavior: shown.length > 1 ? "smooth" : "auto" });
  }, [shown.length, busy]);
  // A streaming reply, a card or an image that grows the thread while you're at the bottom keeps you at the bottom.
  useEffect(() => {
    const el = scroller.current;
    const inner = el?.firstElementChild;
    if (!el || !inner) return;
    const follow = new ResizeObserver(() => {
      if (pinned.current) el.scrollTop = el.scrollHeight;
    });
    follow.observe(inner);
    return () => follow.disconnect();
  }, []);

  // Older messages: near the top, the page before the oldest one shown is asked for. When it arrives above,
  // the view keeps its place instead of jumping.
  const keepPlace = useRef<{ height: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const el = scroller.current;
    const before = keepPlace.current;
    if (!el || !before) return;
    keepPlace.current = null;
    el.scrollTop = el.scrollHeight - before.height + before.top;
  }, [messages.length]);

  return (
    <div className="job">
      <section className="conversation">
        <div className="job-top">
          <header className="job-header t-thread-head">
            {/* Phone: a round chevron back to the thread list (the list is hidden while a thread is open). */}
            <button
              type="button"
              className="icon-button back"
              aria-label="Back to threads"
              data-tip="Threads"
              onClick={() => go({ name: "home" })}
            >
              <TIcon name="chevronDown" size={16} className="back-chevron" />
            </button>
            <button
              type="button"
              className="head-icon sidebar-toggle"
              aria-label={sidebar.collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!sidebar.collapsed}
              data-tip={sidebar.collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={sidebar.toggle}
            >
              <TIcon name="collapseSidebar" size={14} stroke={2} />
            </button>
            {enabled("thread-people") && <ThreadPeople threadId={id} agentName={agentName} agentSlug={agentSlug} face={faceKeyOfThread(id)} />}
            {/* Email and text has no place in the reference's header: it comes back with our extra screens. */}
            {enabled("reach") && enabled("extra-screens") && (
              <ReachTrigger ref={reachTrigger} agentName={agentName} onOpen={() => setReaching(true)} />
            )}
            {/* The thread's name, centred and plain: one click to rename it. */}
            <div className="t-thread-title">
              <JobName id={id} name={session?.text?.trim() || "Job"} />
            </div>
            {enabled("thread-search") && (
              <button
                type="button"
                className={`head-icon head-end${searching ? " on" : ""}`}
                aria-label="Search in thread"
                aria-expanded={searching}
                data-tip="Search in thread"
                onClick={() => setSearching((s) => !s)}
              >
                <TIcon name="threadSearch" size={14} stroke={2} />
              </button>
            )}
            {enabled("thread-details") && <ThreadDetails id={id} session={session} waiting={waiting} />}
          </header>
          {/* Not on the reference (who is in the chat is the header's people): kept behind ui.extraScreens. */}
          {enabled("team") && enabled("extra-screens") && <ThreadAudience threadId={id} />}
        </div>
        <AnimatePresence>
          {searching && (
            <ThreadSearchDialog key="thread-search" threadId={id} onClose={closeSearch} onPick={setJumpTo} />
          )}
        </AnimatePresence>
        {reaching && (
          <ReachDialog
            agentName={agentName}
            agentSlug={agentSlug}
            accent={agentColour}
            onClose={closeReach}
            returnFocus={reachTrigger.current}
          />
        )}
        <div
          className="messages"
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.scrollHeight - el.scrollTop - el.clientHeight < 80) pinned.current = true;
            else if (el.scrollTop < lastTop.current - 1) pinned.current = false;
            lastTop.current = el.scrollTop;
            setAway(!pinned.current);
            if (el.scrollTop < LOAD_OLDER_PX && loadOlder && !keepPlace.current) {
              keepPlace.current = { height: el.scrollHeight, top: el.scrollTop };
              loadOlder();
            }
          }}
        >
          <div className="messages-inner">
            {!session && <Skeleton />}
            {groupDays(shown).map((day, d) => (
              // A day is one run: its label sticks at the top while its messages scroll under it, over a hairline.
              <section key={day.key || `day-${d}`} className="t-day-run">
                {day.at !== undefined && (
                  <div className="t-day">
                    <time dateTime={new Date(day.at).toISOString()}>{dayLabel(day.at)}</time>
                  </div>
                )}
                <AnimatePresence initial={false}>
                  {day.items.map((m) => (
                    // A reply rises 14px from 98.5% as its blur clears; your own message appears at once
                    // (DESIGN.md §8). Everything above glides up on the same spring.
                    <motion.div
                      key={m.id}
                      id={`msg-${m.id}`}
                      layout="position"
                      initial={m.pending || m.author === me ? false : lands(m) ? LAND_FROM : RISE_FROM}
                      animate={lands(m) ? LAND_TO : { opacity: m.pending ? 0.6 : 1, y: 0, scale: 1 }}
                      transition={lands(m) ? LAND : RISE}
                    >
                      <Bubble
                        message={m}
                        live={m.id === newestAgent}
                        name={m.authorName ?? shownName(session, board, m.author)}
                        me={me}
                        agent={agentName}
                        mascot={mascotUrl(agentSlug)}
                        note={m.pending && !online ? "Waiting for connection" : undefined}
                        actions={
                          m.pending || m.draft ? undefined : (
                            <MessageActions
                              threadId={id}
                              messageId={m.id}
                              reactions={marks.reactions.get(m.id) ?? []}
                              reactionsOn={marks.reactionsOn}
                              onChanged={marks.refresh}
                              text={m.text}
                              answer={m.kind !== "said" && !m.unfinished}
                            />
                          )
                        }
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </section>
            ))}
            {/* Typed while the reply runs: shown as your own message under it, with Send now (Cmd+Return), as Claude does. */}
            {queued.map((q) => (
              <div key={q.id} className="queued-bubble">
                <Bubble
                  message={{ id: q.id, author: me as string, kind: "said", text: q.text }}
                  name={shownName(session, board, me as string)}
                  me={me}
                  agent={agentName}
                  mascot={mascotUrl(agentSlug)}
                  actions={
                    <span className="queued-actions">
                      {q.steer ? (
                        <span className="queued-chip">{STEER_NOTE}</span>
                      ) : (
                        <button type="button" className="queued-now" onClick={() => void actions.sendQueuedNow(q.id)}>
                          Send now <kbd>{SEND_NOW_KEYS}</kbd>
                        </button>
                      )}
                      <button
                        type="button"
                        className="queued-x"
                        aria-label={`Remove: ${q.text}`}
                        onClick={() => void actions.removeQueued(q.id)}
                      >
                        Remove
                      </button>
                    </span>
                  }
                />
              </div>
            ))}
            {/* The agent's browser in its own box: as a loose sibling of the animated message list, React
                left a copy of the card behind each time a message arrived. */}
            <div className="job-browser">
              {earlier.map((line, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: earlier transcript lines are append-only and can repeat, so position is the identity
                <div key={`earlier-${i}`} className="host muted">
                  <p>{line}</p>
                </div>
              ))}
              {live?.browser && (
                <BrowserCard
                  key={live.id}
                  id={id}
                  partId={live.id}
                  browser={live.browser}
                  viewOnly={live.viewOnly}
                  runId={browserRunId ?? runId}
                  onTakeControl={canTakeControl(live) ? () => void openControl(live.id) : undefined}
                />
              )}
              {signIn?.signIn && (
                <SignInCard
                  key={signIn.id}
                  id={id}
                  partId={signIn.id}
                  signIn={signIn.signIn}
                  onTakeControl={() => void openControl(signIn.id)}
                />
              )}
            </div>
          </div>
        </div>
        <div className="job-composer">
          {away && (
            <div className="t-jump">
              <button type="button" className="t-jump-btn" onClick={jumpToLatest}>
                <TIcon name="arrowDown" size={12} stroke={2} />
                Jump to latest
              </button>
            </div>
          )}
          <AnimatePresence initial={false}>
            {!typing && working && <StatusStrip key="status" text={working} agent={agentName} />}
          </AnimatePresence>
          {enabled("approvals") && session && <JobGo session={session} me={me} item={item} agent={agentName} />}
          {enabled("approvals") && session && <NeedsGo agent={agentName} threadId={id} />}
          {enabled("questions") && session && <ThreadQuestions agent={agentName} threadId={id} />}
          {session && <ThreadReconnects agent={agentName} threadId={id} />}
          {session && <BrowserPrompts agent={agentName} threadId={id} />}
          {!online && (
            <p className="composer-offline" role="status">
              You're offline. Messages wait here and send when you're back.
            </p>
          )}
          {/* The tab sits right on the box: the box covers its lower edge. */}
          <AnimatePresence initial={false} onExitComplete={() => setTabOut(true)}>
            {typing && <TypingTab key="typing" agent={agentName} slug={agentSlug} />}
          </AnimatePresence>
          <Composer
            key={id}
            draftKey={id}
            {...(jobPrefill ? { initial: jobPrefill } : {})}
            serverDraft={serverDraft}
            modes
            {...(enabled("permissions")
              ? {
                  privacy: {
                    label: MODE_LABEL[(session?.settings ?? DEFAULT_SETTINGS).mode],
                    // Choosing saves at once; the next message in this thread is checked at the new level.
                    menu: approvalMenu(
                      (session?.settings ?? DEFAULT_SETTINGS).mode,
                      (mode) => {
                        void actions.setApprovalMode(id, mode);
                      },
                      approvalWhy((session?.settings ?? DEFAULT_SETTINGS).mode, sharedChat),
                    ),
                  },
                }
              : {})}
            placeholder={`Message ${session?.text?.trim() || agentName}`}
            mentions={{
              ...(enabled("people-search") && enabled("mention-people") ? { useKnown: useKnownPeople } : {}),
              people: (session?.members ?? [])
                .filter((handle) => handle !== me)
                .map((handle) => ({ name: shownName(session, board, handle) })),
              routines: routines,
              threads: otherThreads,
              agent: { name: agentName, owner: board?.myName ?? shownName(session, board, me ?? ""), slug: agentSlug },
            }}
            suggestions={session?.suggestedReplies}
            onSuggest={(text) => void say(id, text, false)}
            accent={agentColour}
            onSend={(text, mode, files, mentioned) => say(id, text, mode === "private", files, mentioned)}
            failureReason={() => snapshot().problem}
            locked={locked}
            approvalWaiting={approvalWaiting}
            queueing={!!runBusy}
            onQueue={(text, mentions) => actions.queue(id, text, mentions)}
            onInterrupt={(text, mentions) => actions.interrupt(id, text, mentions)}
            onSendFirstQueuedNow={() => {
              const waiting = queued.filter((q) => !q.steer);
              const next = waiting.find((q) => q.first) ?? waiting[0];
              if (next) void actions.sendQueuedNow(next.id);
            }}
            {...(enabled("stop") && runId && !typing && tabOut ? { onStop: () => void actions.stop(runId) } : {})}
            {...(enabled("stop") && runId && (typing || !tabOut)
              ? { onEscapeStop: () => void actions.stop(runId) }
              : {})}
          />
        </div>
      </section>
      <AnimatePresence>
        {control && session && (
          <ControlSheet
            key={control.liveUrl}
            liveUrl={control.liveUrl}
            url={controlUrl}
            onHandBack={closeControl}
            onAgain={() => void openControl(control.partId)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

const VIA = { phone: "From iPhone", mac: "From the Mac app", web: "From the website" } as const;

/** A message: a 28px avatar, then the name and time, then the body under the name. The
 * agent's name is the small caps accent; a person's is plain. No bubbles. */
/** The name to show for a handle: the thread's, else the dashboard's, else the handle itself. */
export function shownName(
  session: Session | null | undefined,
  board: { names?: Record<string, string> } | null | undefined,
  handle: string,
): string {
  return session?.names?.[handle] ?? board?.names?.[handle] ?? handle;
}

const SEND_NOW_KEYS =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "\u2318\u21b5" : "Ctrl \u21b5";

/** A file in a sent message: its chip opens the file. */
function OpenableChip({ file }: { file: { id: string; name: string; size: number; type: string } }) {
  const openFile = useOpenAttachment();
  return <AttachmentChip name={file.name} size={file.size} type={file.type} onOpen={() => openFile(file.id)} />;
}

export function Bubble({
  message,
  name,
  me,
  agent,
  mascot,
  actions,
  note,
  live = true,
}: {
  message: Message;
  /** The newest agent message shows the live face; older ones show the still face. */
  live?: boolean;
  name: string;
  me: string | undefined;
  agent: string;
  mascot: string;
  actions?: ReactNode;
  /** A line under the message, e.g. that it is waiting for the connection. */
  note?: string;
}) {
  // A message the agent wrote is the agent's, even when it arrives as a plain "said" (its handle is the author).
  if (message.kind === "said" && message.author !== AGENT && message.author.toLowerCase() !== agent.toLowerCase()) {
    const mine = message.author === me;
    return (
      <div className={`bubble-row${mine ? " mine" : ""}`}>
        {/* A person's turn carries their initial, yours or a teammate's; only the agent's carries its mascot, so a
            teammate never looks like the AI employee wrote it. */}
        <Avatar name={name} size={32} />
        <div className="bubble-stack">
          <div className="bubble">
            <span className="bubble-head">
              <span className="bubble-author">{name}</span>
              {message.at && <span className="bubble-time">{clockTime(message.at)}</span>}
            </span>
            {message.text && <Prose text={message.text} />}
            {message.attachments?.length ? (
              <div className="attach-list">
                {message.attachments.map((a) => (
                  <OpenableChip key={a.id} file={a} />
                ))}
              </div>
            ) : null}
          </div>
          {/* Where it was sent from, when that wasn't the website. */}
          {message.via && message.via !== "web" && <span className="bubble-from">{VIA[message.via]}</span>}
          {/* Sent while the last reply was being saved: it waits for that run to end. */}
          {message.queued && <span className="bubble-from">{QUEUED_NOTE}</span>}
          {note && <span className="bubble-from">{note}</span>}
          {actions}
        </div>
      </div>
    );
  }
  // The agent's answer: its name in small caps, then the time. A finished answer carries Branch, Share
  // and Copy under it (`actions`, from thread-tools); a draft is still being written, so it has none.
  return <AgentBubble message={message} agent={agent} mascot={mascot} actions={actions} live={live} />;
}

/** The agent's answer. While it is written it shows at a reading pace; before its first words, the employee's face
 * thinks beside a "Thinking" line. */
function AgentBubble({
  message,
  agent,
  mascot,
  actions,
  live,
}: { message: Message; agent: string; mascot: string; actions?: ReactNode; live: boolean }) {
  const text = useReveal(message.text, !!message.draft);
  const thinking = !!message.draft && !message.text && !message.unfinished;
  const face = faceKeyOf(message.agentLabel) ?? faceKeyOfText(message.text);
  const still = face ? <img src={`/faces/${face}.png`} alt="" width={32} height={32} /> : <img src={mascot} alt="" width={32} height={32} />;
  return (
    <div className="bubble-row agent-row">
      <span className="agent-mark">{live || message.draft ? <AgentFace face={face} size={44} fallback={still} /> : still}</span>
      <div className="bubble-stack">
        <div className={`host${message.kind === "result" ? " result" : ""}${message.draft ? " draft" : ""}`}>
          <span className="bubble-head">
            {pageFace(message.agentLabel) ? (
              <button type="button" className="bubble-author agent-tag emp-author" onClick={() => openEmployee(pageFace(message.agentLabel)!)}>
                {message.agentLabel}
              </button>
            ) : (
              <span className="bubble-author agent-tag">{message.agentLabel ?? agent}</span>
            )}
            {message.at && <span className="bubble-time">{clockTime(message.at)}</span>}
          </span>
          {thinking && (
            <p className="shimmer-text" role="status">
              Thinking…
            </p>
          )}
          {text && <Prose text={text} pictures={message.draft ? undefined : { messageId: message.id }} />}
        </div>
        {/* A reply that stopped or failed keeps what it got to; this line says it isn't the whole answer. */}
        {message.unfinished && (
          <span className="bubble-from">
            {message.stopped ? STOPPED_REPLY : FAILED_REPLY}
            {message.stopped && message.stopOutcome ? ` ${message.stopOutcome}` : ""}
          </span>
        )}
        {!message.draft && workedLabel(message) && <span className="worked-chip">{workedLabel(message)}</span>}
        {actions}
      </div>
    </div>
  );
}

/** "Took 41s · 3 sources" under an answer: only the parts the server sent (workedMs, sources). */
export function workedLabel(message: Message): string | null {
  const parts: string[] = [];
  if (message.workedMs) {
    const s = Math.max(1, Math.round(message.workedMs / 1000));
    parts.push(s >= 60 ? `Took ${Math.floor(s / 60)}m ${s % 60}s` : `Took ${s}s`);
  }
  const n = message.sources?.length ?? 0;
  if (n) parts.push(`${n} ${n === 1 ? "source" : "sources"}`);
  return parts.length ? parts.join(" · ") : null;
}

/** What waits on you, as the Go card above the composer: the decision, then the question, then a send to approve. */
function JobGo({
  session,
  me,
  item,
  agent,
}: {
  session: Session;
  me: string | undefined;
  item: NeedsYou | undefined;
  agent: string;
}) {
  const prompt = session.decision;
  if (item) return <DecisionGo item={item} agent={agent} />;
  if (prompt?.status === "open" && prompt.person === me)
    return <AnswerGo session={session} question={prompt.question} agent={agent} />;
  if (session.send?.status === "proposed") return <SendGo session={session} />;
  return null;
}

/** A Go card: a kicker, the question, then its options (the first one off-white, the primary). */
function GoCard({
  kicker,
  question,
  detail,
  preview,
  children,
}: {
  kicker: string;
  question: string;
  detail?: string;
  preview?: string;
  children: ReactNode;
}) {
  return (
    <motion.section
      className="needs-go"
      aria-label={kicker}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING}
    >
      <header className="needs-go-head">
        <span className="needs-go-kicker">
          <TIcon name="chevronDown" size={14} />
          {kicker}
        </span>
      </header>
      <p className="needs-go-question">{question}</p>
      {detail && <p className="needs-go-reason">{detail}</p>}
      {preview && <pre className="needs-go-preview">{preview}</pre>}
      {children}
    </motion.section>
  );
}

function DecisionGo({ item, agent }: { item: NeedsYou; agent: string }) {
  const [busy, setBusy] = useState<Decision | null>(null);
  const stage = item.waiting?.stage;
  // Someone else asking your agent: Allow once / Reject / Stop asking here.
  const asked = Boolean(item.from) && (stage === undefined || stage === "request");
  const kicker =
    stage === "result" ? `${agent} needs your Keep` : item.from ? `${item.from} asks` : `${agent} needs your Go`;
  const choose = async (d: Decision, extra?: () => Promise<void>) => {
    setBusy(d);
    if (extra) await extra();
    await decide(item.jobId, d);
    setBusy(null);
  };
  const label = (d: Decision) => (asked ? (ASKED_LABEL[d] ?? DECISION_LABEL[d]) : DECISION_LABEL[d]);
  const detail = item.needs?.length
    ? `Uses your ${item.needs.join(", ")}${item.changes ? " and changes things there" : ""}.`
    : undefined;
  return (
    <GoCard
      kicker={kicker}
      question={item.waiting?.summary ?? item.text ?? ""}
      preview={item.waiting?.preview}
      detail={detail}
    >
      <div className="needs-go-options" role="group" aria-label="Choose one">
        {(item.decisions ?? []).map((d) => (
          <button
            key={d}
            type="button"
            className={`needs-go-option${PRIMARY.has(d) ? " primary" : ""}`}
            disabled={busy !== null}
            onClick={() => void choose(d)}
          >
            {busy === d ? "…" : label(d)}
          </button>
        ))}
        {asked && !item.changes && item.sessionId && item.decisions?.includes("go") && (
          // From now on anyone in this job can ask your agent to look things up; this one goes ahead.
          <button
            type="button"
            className="needs-go-option"
            disabled={busy !== null}
            onClick={() =>
              void choose("go", () =>
                item.sessionId ? saveSettings(item.sessionId, { mode: "auto" }) : Promise.resolve(),
              )
            }
          >
            Stop asking here
          </button>
        )}
      </div>
    </GoCard>
  );
}

function AnswerGo({ session, question, agent }: { session: Session; question: string; agent: string }) {
  const [text, setText] = useState("");
  return (
    <GoCard kicker={`${agent} has a question`} question={question}>
      <form
        className="needs-go-answer"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          void answer(session.id, text.trim());
          setText("");
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Your answer"
          aria-label="Your answer"
        />
        <button type="submit" className="needs-go-option primary" disabled={!text.trim()}>
          Answer
        </button>
      </form>
    </GoCard>
  );
}

/** A send the agent drafted, waiting for the owner's Go before their Mac sends it. */
function SendGo({ session }: { session: Session }) {
  const sending = useBusy("send", session.id);
  return (
    <GoCard kicker="Ready to send" question={session.send?.summary || "Send this?"} preview={session.send?.text}>
      <div className="needs-go-options">
        <button
          type="button"
          className="needs-go-option primary"
          disabled={sending}
          onClick={() => void askToSend(session.id)}
        >
          {sending ? "…" : "Send"}
        </button>
      </div>
    </GoCard>
  );
}

/** The shape of a conversation while it loads: your message on the right, then the lead's reply. */
export function Skeleton() {
  return (
    <div className="skeleton" role="status" aria-label="Loading">
      <span className="skeleton-bubble" />
      <span style={{ width: "36%" }} />
      <span style={{ width: "84%" }} />
      <span style={{ width: "72%" }} />
      <span style={{ width: "48%" }} />
    </div>
  );
}

/** One plain line for what's happening now: the step running, or who or what it waits for. */
export function progress(session: Session | null | undefined, me: string, agent = "Your AI employee"): string | null {
  if (!session) return null;
  if (session.status === "planning") return "Making a plan";
  if (session.status === "merging") return "Putting the answers together";
  if (session.status !== "working") return null;
  const parts = (session.parts ?? []).filter((p) => !p.superseded);
  const running = [...parts].reverse().find((p) => p.status === "working");
  // Your own agent goes by its name (Sage); someone else's by theirs.
  const whose = (person: string) => (person === me ? agent : `${shownName(session, null, person)}’s AI employee`);
  if (running) {
    const who = whose(running.person);
    const step = session.activity?.find((a) => a.partId === running.id)?.steps?.at(-1);
    const line = step ? stepLine(step, running.person === me) : null;
    return line ? `${who} · ${line}` : `${who} is working on it`;
  }
  // Not started: the server's line says why (only work that needs a Mac's own files waits for one).
  const notStarted = [...parts].reverse().find((p) => p.status === "waiting");
  if (notStarted) return notStarted.message ?? `${whose(notStarted.person)} is starting`;
  const toStart = [...parts].reverse().find((p) => p.status === "on-mac" && p.person !== me);
  if (toStart) return `Waiting for ${shownName(session, null, toStart.person)} to start their part`;
  // The run's own step, in the server's fixed words (ACK-2): "still working", never a time or a result.
  if (session.step) return `${agent} · Still working: ${session.step}`;
  return `${agent} is working on it`;
}
