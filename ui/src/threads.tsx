import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { mascotUrl } from "./agent-accent";
import { AgentCard } from "./agent-card";
import { AgentFace, StillFace } from "./agent-face";
import { openEmployee } from "./employee-link";
import { openCall } from "./voice-call";
import { useAgentLook } from "./agent-look";
import { useArchivedThreads } from "./data/archived";
import { api as convexApi, convexClient } from "./data/backend";
import { useNeedToKnow, useResolveNeed } from "./data/need-to-know";
import { type ThreadDataSource, useThreadData } from "./data/thread-source";
import { archiveWithUndo, askConfirm, askText, confirmDeleteThread } from "./dialogs";
import { useDismiss } from "./dismiss";
import { enabled } from "./features";
import { type GlyphName, TIcon } from "./glyphs";
import { BellSource } from "./inbox-source";
import { Job } from "./job";
import { when } from "./model";
import { FADE, usePop } from "./motion";
import { NewSplitButton } from "./new-menu";
import { Home } from "./pages";
import { plainError } from "./request";
import { go } from "./router";
import { archive, deleteJob, rename as renameThread, showProblem, useStore } from "./store";
import { ThreadBoundary } from "./thread-boundary";
import { threadsApi } from "./threads-api";
import { collectionNameProblem, needLabel, unreadLabel } from "./threads-helpers";
import {
  clampSidebar,
  readCollapsed,
  readSidebarWidth,
  SIDEBAR_MAX,
  SIDEBAR_MIN,
  writeCollapsed,
  writeSidebarWidth,
} from "./threads-resize";
import { PREVIEW_DELAY_MS, previewLines } from "./threads-row";
import type { NeedItem, ThreadCollection, ThreadRow } from "./threads-types";
import { Avatar, Button } from "./ui";
import "./threads.css";
import "./threads-sidebar.css";
import { GroupInvites } from "./group-chat";
import "./threads-job.css";
import "./threads-message.css";
import "./threads-web-mock.css";

// Threads, the home: the threads sidebar (the agent card, New, Talk, the icon row, Tasks, Recents,
// your collections) beside the thread. `/` is your main thread; a row opens its thread. Need to know
// and the Square sit under the bell and at the foot of the sidebar.

/** The agent's name in small caps on the agent card and in its messages. */
export const AGENT_NAME = "AI employee";

// The four AI employees, each opening their own page.
const SIDEBAR_EMPLOYEES = [
  { id: "emp_tom_01", face: "tom", name: "Tom", role: "Repair quotes" },
  { id: "emp_billing_01", face: "billing", name: "Billing chaser", role: "Billing" },
  { id: "emp_dispatch_01", face: "dispatch", name: "Dispatch", role: "Scheduling" },
  { id: "emp_parts_01", face: "parts", name: "Parts coordinator", role: "Parts" },
] as const;

/** Home (/): your main thread. /job/<id>: that thread. /new: a blank composer. All keep the sidebar. */
export function Threads({ id, blank, inbox }: { id?: string; blank?: boolean; inbox?: ReactNode }) {
  const me = useStore((s) => s.dashboard?.me);
  const [width, setWidth] = useState(() => readSidebarWidth(me));
  const [collapsed, setCollapsed] = useState(() => readCollapsed(me));
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ live: number; frame: number } | null>(null);
  // The width and collapse are each person's; they come in once the dashboard names them.
  useEffect(() => {
    setWidth(readSidebarWidth(me));
    setCollapsed(readCollapsed(me));
  }, [me]);
  const setCollapsedFor = (on: boolean) => {
    setCollapsed(on);
    writeCollapsed(me, on);
  };
  // Drag: the column tracks the pointer 1:1 (no transition while dragging), one write per frame.
  const onResizeDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { live: width, frame: 0 };
    root.current?.classList.add("resizing");
  };
  const onResizeMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || !root.current) return;
    d.live = clampSidebar(e.clientX - root.current.getBoundingClientRect().left);
    if (!d.frame) {
      d.frame = requestAnimationFrame(() => {
        d.frame = 0;
        root.current?.style.setProperty("--side-w", `${d.live}px`);
        root.current?.style.setProperty("--side-open-w", `${d.live}px`);
      });
    }
  };
  const onResizeUp = () => {
    const d = drag.current;
    drag.current = null;
    root.current?.classList.remove("resizing");
    if (!d) return;
    if (d.frame) cancelAnimationFrame(d.frame);
    setWidth(d.live);
    writeSidebarWidth(me, d.live);
  };
  const onResizeKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = clampSidebar(width + (e.key === "ArrowRight" ? 8 : -8));
    setWidth(next);
    writeSidebarWidth(me, next);
  };
  // Split v2 has no main thread: `/` and `/new` both show the greeting and a blank composer.
  const open = id ?? null;
  return (
    // Phone: an open thread (has-thread) fills the screen, with no thread open (no-thread) the list does, and a new thread (new-thread-open) is the composer alone.
    <div
      ref={root}
      className={`threads${collapsed ? " collapsed" : ""}${id ? " has-thread" : ""}${!id && !blank ? " no-thread" : ""}${blank && !id ? " new-thread-open" : ""}`}
      style={{ "--side-w": `${collapsed ? 0 : width}px`, "--side-open-w": `${width}px` } as CSSProperties}
    >
      <ThreadsSidebar activeId={open ?? undefined} onProblem={showProblem} collapsed={collapsed} panel={inbox} />
      {!collapsed && (
        <div
          className="t-resize"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize the threads column"
          aria-valuemin={SIDEBAR_MIN}
          aria-valuemax={SIDEBAR_MAX}
          aria-valuenow={width}
          tabIndex={0}
          onPointerDown={onResizeDown}
          onPointerMove={onResizeMove}
          onPointerUp={onResizeUp}
          onPointerCancel={onResizeUp}
          onKeyDown={onResizeKey}
        >
          <span className="t-resize-line" />
          <span className="t-resize-grip" />
        </div>
      )}
      {collapsed && (blank || !open) && (
        <button
          type="button"
          className="t-expand"
          aria-label="Expand sidebar"
          data-tip="Expand sidebar"
          onClick={() => setCollapsedFor(false)}
        >
          <TIcon name="sidebar" size={16} />
        </button>
      )}
      <div className="threads-main">
        {blank || !open ? (
          <Home />
        ) : (
          <ThreadBoundary key={open}>
            <Job id={open} sidebar={{ collapsed, toggle: () => setCollapsedFor(!collapsed) }} />
          </ThreadBoundary>
        )}
      </div>
    </div>
  );
}

function errorText(err: unknown): string {
  return plainError(err);
}

type Pane = "threads" | "need";

// The filter chips, one picked at a time. All, Unread and Archived ask the server for that list;
// the agent and Email narrow it by where each thread came from. Scheduled and
// Recordings chips are left out: Split has no scheduled threads and recordings aren't threads.
type Chip = "all" | "unread" | "agent" | "email" | "archived";
const CHIP_SOURCE: Partial<Record<Chip, Source>> = { agent: "agent", email: "email" };

// Where a thread came from: the apps (your agent), a channel, or work a routine started on its own.
type Source = "agent" | "email" | "routine";
export function sourceOf(r: ThreadRow): Source {
  if (r.channel === "email") return r.channel;
  // Older servers send no channel at all (undefined): those are the apps'. Null is a routine's.
  return r.channel === null ? "routine" : "agent";
}
// Recents' "Show in" menu, in order. iMessage and Recordings aren't sources
// Split has, so they're left out.
const SOURCES: { id: Source; label: string; icon: GlyphName | "face" }[] = [
  { id: "agent", label: "", icon: "face" },
  { id: "email", label: "Email", icon: "mail" },
  { id: "routine", label: "Routines", icon: "bolt" },
];
const HIDDEN_KEY = "split:recents-hidden";
function readHidden(): Source[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is Source => SOURCES.some((s) => s.id === x)) : [];
  } catch {
    return [];
  }
}
function writeHidden(v: Source[]) {
  try {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(v));
  } catch {
    /* the choice just isn't remembered */
  }
}

function ThreadsSidebar({
  activeId,
  onProblem,
  collapsed,
  panel,
}: {
  activeId: string | undefined;
  onProblem: (m: string | null) => void;
  collapsed: boolean;
  /** The notifications panel: while it is given, it takes the place of the thread list under the toolbar. */
  panel?: ReactNode;
}) {
  const me = useStore((s) => s.dashboard?.me);
  const board = useStore((s) => s.dashboard);
  // The name you gave your AI employee and the character you picked.
  const look = useAgentLook();
  const agentName = look.name;
  const [brokenMascot, setBrokenMascot] = useState<string | null>(null);
  const accent = look.accent;
  const [chip, setChip] = useState<Chip>("all");
  const [query, setQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  // Opening the search puts the cursor in it, so typing goes straight in.
  const searchBox = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (showSearch) searchBox.current?.focus();
  }, [showSearch]);
  // The filter row stays hidden until the filter button is pressed.
  const [showPills, setShowPills] = useState(false);
  const [pane, setPane] = useState<Pane>("threads");
  // Live from Convex: the list redraws itself whenever a thread changes, so nothing reloads it.
  const { useThreadHome, actions } = useThreadData();
  const home = useThreadHome(query);
  const showArchived = enabled("archived-threads") && chip === "archived";
  const archived = useArchivedThreads(showArchived);
  const archivedShown = (archived.rows ?? []).filter(
    (r) => !query.trim() || r.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  // The agent and Email chips narrow every list to threads from that source.
  const inChannel = (rows: ThreadRow[]) => {
    if (chip === "unread" && enabled("unread")) return rows.filter((r) => r.unread > 0);
    const source = CHIP_SOURCE[chip];
    return source ? rows.filter((r) => sourceOf(r) === source) : rows;
  };

  const load = useCallback(() => undefined, []);

  const needs = board?.needsYou?.length ?? 0;
  // Recents' filter ("Show in Recents" checkboxes): every source shown at first, remembered.
  const [hidden, setHiddenState] = useState<Source[]>(readHidden);
  const toggleSource = (id: Source) =>
    setHiddenState((h) => {
      const next = h.includes(id) ? h.filter((x) => x !== id) : [...h, id];
      writeHidden(next);
      return next;
    });
  const face = <img className="t-chip-face" src={mascotUrl(look.slug)} alt="" width={16} height={16} />;
  const [addingCollection, setAddingCollection] = useState(false);
  const taskRows = inChannel((home?.threads ?? []).filter((r) => r.task));
  const recentRows = inChannel(home?.threads ?? []).filter((r) => !hidden.includes(sourceOf(r)));
  const archiveAll = async (rows: ThreadRow[]) => {
    if (rows.length === 0) return;
    const ok = await askConfirm({
      title: `Archive all ${agentName} threads?`,
      body: `${rows.length === 1 ? "1 thread moves" : `${rows.length} threads move`} to Archived. You can bring them back from there.`,
      confirmLabel: "Archive",
      danger: true,
    });
    if (!ok) return;
    try {
      for (const r of rows) await archive(r.id, true);
    } catch (err) {
      onProblem(errorText(err));
    }
    void load();
  };
  const newCollection = { label: "Folder", icon: "plus", onSelect: () => setAddingCollection(true) } as const;
  const main = home?.threads.find((t) => t.id === home.main);
  // The start line shows only while there is nothing yet; once threads exist the card shows the main thread's last line, or nothing.
  const agentLine = main?.preview || (home?.threads.length ? "" : "Ask anything to get started.");

  return (
    <aside className="t-side" aria-label="Threads" inert={collapsed || undefined}>
      {/* The agent card and the toolbar stay put while the list scrolls under them. */}
      <div className="t-side-top">
        <AgentCard
          accent={accent}
          onOpen={() => go({ name: "home" })}
          onEdit={() => go({ name: "settings", section: "agent" })}
        >
          <span className="agent-avatar" aria-hidden="true">
            {brokenMascot === look.slug ? (
              agentName[0]
            ) : (
              // The whole AI team, one small face each: no single employee is "the" assistant.
              <span style={{ display: "grid", gridTemplateColumns: "repeat(2, 28px)", gap: 0 }}>
                {(["tom", "billing", "dispatch", "parts"] as const).map((f) => (
                  // A face opens that employee's page; the rest of the card opens Threads.
                  <span
                    key={f}
                    style={{ display: "block", cursor: "pointer" }}
                    title="Open their page"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEmployee(f);
                    }}
                  >
                  <AgentFace
                    face={f}
                    size={28}
                    badge={false}
                    fallback={
                      <img
                        src={mascotUrl(look.slug)}
                        alt=""
                        width={20}
                        height={20}
                        onError={() => setBrokenMascot(look.slug)}
                      />
                    }
                  />
                  </span>
                ))}
              </span>
            )}
          </span>
          <span className="agent-viewport">
            <span className="agent-content">
              <span className="t-caps agent-name">{agentName}</span>
              {agentLine && <span className="agent-line">{agentLine}</span>}
            </span>
          </span>
        </AgentCard>

        <div className="t-side-bar">
          <NewSplitButton collections={home?.collections ?? []} onProblem={onProblem} onChanged={() => void load()} />
          {/* The voice button opens the call dialog with the AI team over this page (voice-call.tsx). */}
          <button
            type="button"
            className="t-talk"
            aria-label="Talk"
            data-tip="Talk to your AI team out loud"
            onClick={openCall}
          >
            <TIcon name="wave" size={16} />
          </button>
          <span className="t-spacer" />
          {(enabled("thread-filters") || enabled("archived-threads")) && !panel && (
            <button
              type="button"
              className={`t-icon-btn${showPills ? " on" : ""}`}
              aria-label="Filter threads"
              data-tip="Filter"
              aria-pressed={showPills}
              onClick={() => {
                if (showPills) setChip("all");
                setShowPills((v) => !v);
              }}
            >
              <TIcon name="filter" size={14} />
            </button>
          )}
          <button
            type="button"
            className={`t-icon-btn${showSearch ? " on" : ""}`}
            aria-label="Search threads"
            data-tip="Search threads"
            aria-pressed={showSearch}
            onClick={() => setShowSearch((v) => !v)}
          >
            <TIcon name="search" size={14} />
          </button>
          {enabled("inbox") ? (
            <BellSource>
              {(m) => {
                const count = m.waiting + m.unread;
                return (
                  <button
                    type="button"
                    className={`t-icon-btn t-bell${panel ? " on" : ""}`}
                    aria-label={
                      panel ? "Close notifications" : count > 0 ? `Notifications, ${count} new` : "Notifications"
                    }
                    data-tip="Notifications"
                    aria-pressed={!!panel}
                    onClick={() => go(panel ? { name: "home" } : { name: "inbox" })}
                  >
                    <TIcon name="bell" size={14} />
                    {count > 0 && <span className="t-unread" aria-hidden="true" />}
                  </button>
                );
              }}
            </BellSource>
          ) : (
            enabled("need-to-know") && (
              <button
                type="button"
                className={`t-icon-btn${pane === "need" ? " on" : ""}`}
                aria-label="Need to know"
                data-tip={needs ? `Need to know (${needLabel(needs)})` : "Need to know"}
                aria-pressed={pane === "need"}
                onClick={() => setPane((p) => (p === "need" ? "threads" : "need"))}
              >
                <TIcon name="bell" size={18} />
                {needs > 0 && <span className="t-unread" aria-hidden="true" />}
              </button>
            )
          )}
        </div>
      </div>

      {enabled("team") && <GroupInvites />}

      {showSearch && (
        <input
          ref={searchBox}
          className="t-side-search"
          type="search"
          placeholder="Search threads"
          aria-label="Search threads"
          value={query}
          maxLength={200}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      {/* The chip row: one picked at a time; it scrolls sideways when the column is narrow. */}
      {!panel && showPills && (
        <div className="t-chips" role="group" aria-label="Show">
          {(
            [
              ["all", "All", null],
              ["unread", "Unread", null],
              ["agent", agentName, face],
              ["email", "Email", <TIcon key="i" name="mail" size={14} />],
              ["archived", "Archived", null],
            ] as [Chip, string, ReactNode][]
          )
            // Each chip shows only when what it needs is on. Where a thread came from is not stored yet, so the
            // agent and Email chips wait for the thread-filters switch.
            .filter(([c]) =>
              c === "all"
                ? true
                : c === "unread"
                  ? enabled("unread")
                  : c === "archived"
                    ? enabled("archived-threads")
                    : enabled("thread-filters"),
            )
            .map(([c, label, icon]) => (
              <button
                key={c}
                type="button"
                className={`t-chip${chip === c ? " on" : ""}`}
                aria-pressed={chip === c}
                onClick={() => setChip(c)}
              >
                {icon}
                {label}
              </button>
            ))}
        </div>
      )}

      {panel ? (
        <div className="t-panel">{panel}</div>
      ) : pane === "need" ? (
        <NeedToKnow onProblem={onProblem} />
      ) : showArchived ? (
        <div className="t-archived" role="region" aria-label="Archived threads">
          <Rows
            rows={archivedShown}
            activeId={activeId}
            me={me}
            empty={archived.done ? (query.trim() ? "No archived threads match." : "Nothing is archived.") : "Loading…"}
            onChanged={load}
            onProblem={onProblem}
          />
          {archived.more && (
            <button type="button" className="t-more" onClick={archived.loadMore}>
              Show more
            </button>
          )}
        </div>
      ) : (
        <>
          {enabled("tasks") && (
            <Section
              title="Tasks"
              id="tasks"
              manage={[
                {
                  label: "Mark everything read",
                  icon: "chat",
                  onSelect: () => void markAllRead(actions, taskRows, load, onProblem),
                },
                "rule",
                newCollection,
              ]}
            >
              <Rows
                rows={taskRows}
                activeId={activeId}
                me={me}
                empty={home ? "Nothing is running right now." : "Loading…"}
                onChanged={load}
                onProblem={onProblem}
              />
            </Section>
          )}
          <Section
            title="Recents"
            id="recents"
            filterTitle="Show in Recents"
            filter={
              !enabled("thread-filters")
                ? undefined
                : SOURCES.map((s) => ({
                    label: s.id === "agent" ? agentName : s.label,
                    icon: s.icon === "face" ? face : <TIcon name={s.icon} size={16} />,
                    checked: !hidden.includes(s.id),
                    onToggle: () => toggleSource(s.id),
                  }))
            }
            manage={[
              {
                label: `Archive all ${agentName} threads`,
                icon: "archive",
                onSelect: () => void archiveAll(recentRows.filter((r) => sourceOf(r) === "agent")),
              },
              ...(enabled("unread")
                ? [
                    {
                      label: "Mark everything read",
                      icon: "chat",
                      onSelect: () => void markAllRead(actions, recentRows, load, onProblem),
                    } as const,
                  ]
                : []),
              ...(enabled("collections") ? ["rule" as const, newCollection] : []),
            ]}
          >
            <Rows
              rows={recentRows}
              activeId={activeId}
              me={me}
              empty={!home ? "Loading…" : chip === "all" ? "No conversations yet. Ask something below." : "Nothing here yet."}
              onChanged={load}
              onProblem={onProblem}
            />
            {home?.more && (
              <button type="button" className="t-more" onClick={home.more}>
                Show more
              </button>
            )}
          </Section>
          <Section title="AI employees" id="ai-employees">
            <ul className="t-rows">
              {SIDEBAR_EMPLOYEES.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    className="t-row t-emp-row"
                    onClick={() => go({ name: "team-employee", id: e.id })}
                  >
                    <StillFace face={e.face} size={28} badge={false} />
                    <span className="t-row-text">
                      <span className="t-row-title">{e.name}</span>
                      <span className="t-row-preview">{e.role}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Section>
          {home?.collections.map((c) => (
            <CollectionBlock
              key={c.id}
              c={c}
              activeId={activeId}
              me={me}
              rows={home.threads}
              onChanged={load}
              onProblem={onProblem}
              onNewCollection={() => setAddingCollection(true)}
            />
          ))}
          {enabled("collections") && enabled("extra-screens") && (
            <NewCollection
              open={addingCollection}
              setOpen={setAddingCollection}
              onMade={() => void load()}
              onProblem={onProblem}
            />
          )}
        </>
      )}
    </aside>
  );
}

// A sidebar section: a quiet heading that collapses its rows. On hover the heading brightens and
// slides right to show a chevron; the rows fold away with a height and opacity animation. Optional
// menus sit at the right of the heading (filter, manage). Collapsed sections are remembered.
type SectionMenuItem =
  | { label: string; onSelect: () => void; icon?: GlyphName; danger?: boolean }
  | { label: string; checked: boolean; onToggle: () => void; icon?: ReactNode }
  | "rule";

function Section(props: {
  title: string;
  id: string;
  filter?: SectionMenuItem[];
  filterTitle?: string;
  manage?: SectionMenuItem[];
  children: ReactNode;
}) {
  const key = `split:section-collapsed:${props.id}`;
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(key) !== "1";
    } catch {
      return true;
    }
  });
  const toggle = () => {
    setOpen((was) => {
      try {
        localStorage.setItem(key, was ? "1" : "0");
      } catch {
        /* the choice just isn't remembered */
      }
      return !was;
    });
  };
  const reduced = useReducedMotion();
  return (
    <section className="t-collection" aria-label={`${props.title} collection`}>
      <div className="t-sec-head">
        <button type="button" className={`t-sec-title${open ? "" : " closed"}`} aria-expanded={open} onClick={toggle}>
          <span className="t-sec-chev" aria-hidden="true">
            <TIcon name="chevronRight" size={12} />
          </span>
          <span className="t-sec-label">{props.title}</span>
        </button>
        {props.filter && (
          <SectionMenu
            label={`Filter ${props.title}`}
            icon="filterCircle"
            items={props.filter}
            title={props.filterTitle}
          />
        )}
        {props.manage && <SectionMenu label={`Manage ${props.title} collection`} icon="more" items={props.manage} />}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="rows"
            className="t-sec-body"
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={SECTION_FOLD}
          >
            {props.children}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

const SECTION_FOLD = { duration: 0.2, ease: [0.4, 0, 0.2, 1] } as const;

// A heading's menu (a Radix dropdown): a 24px icon button, the menu fixed under it so the
// sidebar's scroll never clips it, closed by a click outside, Escape or choosing an item.
export function SectionMenu({
  label,
  icon,
  items,
  title,
}: {
  label: string;
  icon: "filterCircle" | "more";
  items: SectionMenuItem[];
  title?: string;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const pop = usePop("top right");
  const show = () => {
    const r = btn.current?.getBoundingClientRect();
    // The menu's right edge lines up with the button's; it is as wide as its longest row.
    if (r) setAt({ top: r.bottom + 4, right: Math.max(8, window.innerWidth - r.right) });
  };
  useEffect(() => {
    if (!at) return;
    const esc = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setAt(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [at]);
  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`t-sec-btn${at ? " on" : ""}`}
        aria-label={label}
        data-tip={label}
        aria-haspopup="menu"
        aria-expanded={!!at}
        onClick={() => (at ? setAt(null) : show())}
      >
        <TIcon name={icon} size={14} />
      </button>
      <AnimatePresence>
        {at && (
          <>
            <motion.div className="pop-scrim" onClick={() => setAt(null)} {...FADE} />
            <motion.div
              className="sec-menu"
              role="menu"
              aria-label={label}
              {...pop}
              style={{ ...pop.style, top: at.top, right: at.right }}
            >
              {title && <p className="sec-title">{title}</p>}
              {items.map((it, i) =>
                it === "rule" ? (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a separator has no content to key on; a menu holds one or two, placed by position
                  // biome-ignore lint/a11y/useFocusableInteractive: a decorative menu divider; a separator is not a focus target, so it needs no tab stop
                  // biome-ignore lint/a11y/useAriaPropsForRole: a decorative menu divider; a separator is not a focus target, so it needs no tab stop
                  <div key={i} className="pop-rule" role="separator" />
                ) : "onToggle" in it ? (
                  // Checkbox rows: the source's icon, its name, and the tick at the right edge.
                  <button
                    key={it.label}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={it.checked}
                    className="pop-row with-icon sec-checkrow"
                    onClick={it.onToggle}
                  >
                    {it.icon && <span className="sec-icon">{it.icon}</span>}
                    <span className="sec-label">{it.label}</span>
                    <span className="sec-check">{it.checked && <TIcon name="tick" size={16} />}</span>
                  </button>
                ) : (
                  <button
                    key={it.label}
                    type="button"
                    role="menuitem"
                    className={`pop-row${it.icon ? " with-icon" : ""}${it.danger ? " danger" : ""}`}
                    onClick={() => {
                      setAt(null);
                      it.onSelect();
                    }}
                  >
                    {it.icon && <TIcon name={it.icon} size={16} />}
                    {it.label}
                  </button>
                ),
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

/** The rows of a section or a collection. */
function Rows(props: {
  rows: ThreadRow[];
  activeId: string | undefined;
  me: string | undefined;
  empty: string;
  onChanged: () => void;
  onProblem: (m: string | null) => void;
}) {
  if (props.rows.length === 0) return <p className="t-empty">{props.empty}</p>;
  return (
    <ul className="t-rows">
      {props.rows.map((r) => (
        <li key={r.id}>
          <ThreadRowItem
            row={r}
            active={props.activeId === r.id}
            me={props.me}
            onChanged={props.onChanged}
            onProblem={props.onProblem}
          />
        </li>
      ))}
    </ul>
  );
}

// A collection's Manage menu: Mark all as read, a new Collection, Rename, and the two
// deletes, each confirmed first. Deleting a collection keeps its threads unless you archive them too.
export function collectionMenu(
  actions: ThreadDataSource["actions"],
  c: ThreadCollection,
  inside: ThreadRow[],
  onChanged: () => void,
  onProblem: (m: string | null) => void,
  onNewCollection: () => void,
): SectionMenuItem[] {
  const rename = async () => {
    const name = (await askText({ title: "Rename folder", value: c.name, confirmLabel: "Rename" }))?.trim();
    if (!name || name === c.name) return;
    const problem = collectionNameProblem(name);
    if (problem) return onProblem(problem);
    try {
      await threadsApi.renameCollection(c.id, name);
      onChanged();
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  const remove = async (archiveThreads: boolean) => {
    const count = inside.length === 1 ? "its 1 thread" : `its ${inside.length} threads`;
    const ok = await askConfirm(
      archiveThreads
        ? {
            title: `Delete ${c.name} and archive its threads?`,
            body: `The folder goes and ${count} move to Archived.`,
            confirmLabel: "Delete and archive",
            danger: true,
          }
        : {
            title: `Delete ${c.name}?`,
            body: `The folder goes; ${count} stay in Recent.`,
            confirmLabel: "Delete",
            danger: true,
          },
    );
    if (!ok) return;
    try {
      if (archiveThreads) for (const r of inside) await archive(r.id, true);
      await threadsApi.deleteCollection(c.id);
      onChanged();
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  return [
    {
      label: "Mark everything read",
      icon: "chat",
      onSelect: () => void markAllRead(actions, inside, onChanged, onProblem),
    },
    "rule",
    { label: "Folder", icon: "plus", onSelect: onNewCollection },
    { label: "Rename folder", icon: "pencil", onSelect: () => void rename() },
    {
      label: "Delete folder and archive its threads",
      icon: "archive",
      danger: true,
      onSelect: () => void remove(true),
    },
    { label: "Delete folder", icon: "trash", danger: true, onSelect: () => void remove(false) },
  ];
}

function CollectionBlock(props: {
  c: ThreadCollection;
  activeId: string | undefined;
  me: string | undefined;
  rows: ThreadRow[];
  onChanged: () => void;
  onProblem: (m: string | null) => void;
  onNewCollection: () => void;
}) {
  const { actions } = useThreadData();
  const inside = props.rows.filter((r) => props.c.threadIds.includes(r.id));
  return (
    <Section
      title={props.c.name}
      id={`collection-${props.c.id}`}
      manage={collectionMenu(actions, props.c, inside, props.onChanged, props.onProblem, props.onNewCollection)}
    >
      <Rows
        rows={inside}
        activeId={props.activeId}
        me={props.me}
        empty="No threads in this folder yet."
        onChanged={props.onChanged}
        onProblem={props.onProblem}
      />
    </Section>
  );
}

async function markAllRead(
  actions: ThreadDataSource["actions"],
  rows: ThreadRow[],
  onChanged: () => void,
  onProblem: (m: string | null) => void,
) {
  try {
    await Promise.all(rows.filter((r) => r.unread).map((r) => actions.markRead(r.id)));
    onChanged();
  } catch (err) {
    onProblem(errorText(err));
  }
}

// The "+ Collection" control: an inline field in the sidebar. Enter makes it, Escape or leaving an empty
// field closes it; an empty name just closes, with no message.
function NewCollection({
  open,
  setOpen,
  onMade,
  onProblem,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  onMade: (c: ThreadCollection) => void;
  onProblem: (m: string | null) => void;
}) {
  const [name, setName] = useState("");
  const close = () => {
    setName("");
    setOpen(false);
  };
  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (collectionNameProblem(name)) return close();
    try {
      const made = await threadsApi.createCollection(name.trim());
      close();
      onMade(made);
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  if (!open) {
    return (
      <button type="button" className="t-add-collection" onClick={() => setOpen(true)}>
        <TIcon name="plus" size={14} /> Folder
      </button>
    );
  }
  return (
    <section className="t-add-form" aria-label="New folder">
      <form onSubmit={create}>
        <input
          aria-label="Folder name"
          placeholder="Folder name"
          value={name}
          maxLength={32}
          // biome-ignore lint/a11y/noAutofocus: moving focus into this field when the screen opens is the intended UX
          autoFocus
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && close()}
          onBlur={() => !name.trim() && close()}
        />
      </form>
    </section>
  );
}

/** Room for a preview: at least this many pixels (about ten characters at the row's size) after the
 * title, or the preview is left out rather than shown as a stub. */
const PREVIEW_MIN_PX = 70;

/** A row's text: the full title first, then the preview only when it has room for about ten characters. */
function RowText({ title, preview }: { title: string; preview?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const name = useRef<HTMLSpanElement>(null);
  const [showPreview, setShowPreview] = useState(true);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !preview) return;
    const measure = () => {
      const t = name.current;
      if (!t) return;
      // The title keeps its own width; what's left after it, less the gap, is the preview's room.
      const cs = getComputedStyle(el);
      const inner = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      setShowPreview(inner - t.offsetWidth - 8 >= PREVIEW_MIN_PX);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [title, preview]);
  return (
    <span className="t-row-text" ref={box}>
      <span className="t-row-title" ref={name}>
        {title}
      </span>
      {preview && showPreview && <span className="t-row-preview">{preview}</span>}
    </span>
  );
}

/** One row: title and preview on a line, the unread dot; on hover, ✓ and … at the right end, and after
 * a short rest a preview card beside the sidebar. */
export function ThreadRowItem({
  row,
  active,
  onChanged,
  onProblem,
}: {
  row: ThreadRow;
  active: boolean;
  me: string | undefined;
  onChanged: () => void;
  onProblem: (m: string | null) => void;
}) {
  const { actions, useCanDeleteThread } = useThreadData();
  const canDelete = useCanDeleteThread();
  // The preview card and the row menu are fixed to the viewport, beside the row, so the sidebar's
  // scroll never clips them. The card is opaque: text behind it never shows through.
  const wrap = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [card, setCard] = useState<{ top: number; left: number } | null>(null);
  const [menu, setMenu] = useState<{ top: number; left: number } | null>(null);
  const pop = usePop("top right");
  // The row's More menu closes on a press outside the row (its scrim also catches that) or on Escape.
  const closeMenu = useCallback(() => setMenu(null), []);
  useDismiss(menu !== null, wrap, closeMenu);
  const [moving, setMoving] = useState(false);
  const [collections, setCollections] = useState<ThreadCollection[]>([]);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  const place = (rect: DOMRect, width: number, height: number) => ({
    top: Math.min(Math.max(rect.top - 6, 12), window.innerHeight - height - 12),
    left: Math.min(rect.right + 8, window.innerWidth - width - 12),
  });
  const enter = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const rect = wrap.current?.getBoundingClientRect();
      if (rect) setCard(place(rect, 300, 180));
    }, PREVIEW_DELAY_MS);
  };
  const leave = () => {
    window.clearTimeout(timer.current);
    setCard(null);
  };
  const openMenu = () => {
    const rect = wrap.current?.getBoundingClientRect();
    setCard(null);
    setMoving(false);
    if (rect)
      setMenu({
        top: Math.min(rect.top + 28, window.innerHeight - 340),
        left: Math.min(rect.right - 200, window.innerWidth - 232),
      });
  };

  const act = async (fn: () => Promise<unknown>) => {
    setMenu(null);
    try {
      await fn();
      onChanged();
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  const rename = async () => {
    setMenu(null);
    // The list shows a masked title; the box starts from the stored one, so a rename never saves the hidden text back.
    // It never holds the box open: offline, or with no backend set, the list's title is used after 1.5 seconds.
    const stored = await Promise.race([
      Promise.resolve()
        .then(() => convexClient().query(convexApi.threads.get, { threadId: row.id as never }))
        .then((t) => (typeof t?.title === "string" ? t.title : row.title))
        .catch(() => row.title),
      new Promise<string>((resolve) => setTimeout(() => resolve(row.title), 1500)),
    ]);
    // A title cut for the list ends in an ellipsis; the box starts without it.
    const start = stored.replace(/\s*(…|\.\.\.)$/, "");
    const next = (await askText({ title: "Rename thread", value: start }))?.trim();
    if (!next || next === stored || next === start) return;
    void act(() => renameThread(row.id, next));
  };
  const remove = async () => {
    setMenu(null);
    if (!(await confirmDeleteThread())) return;
    try {
      const gone = await deleteJob(row.id);
      if (gone && active) go({ name: "home" });
      onChanged();
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  const archiveThread = async () => {
    if ((await archiveWithUndo(row.id)) && active) go({ name: "home" });
  };
  const toggleMove = () => {
    setMoving((m) => !m);
    if (!moving)
      threadsApi.collections().then(
        (r) => setCollections(r.collections),
        (err: unknown) => onProblem(errorText(err)),
      );
  };

  return (
    <div ref={wrap} className={`t-row-wrap${active ? " on" : ""}`} onPointerEnter={enter} onPointerLeave={leave}>
      <button
        type="button"
        className={`t-row${active ? " on" : ""}`}
        aria-current={active ? "page" : undefined}
        onClick={() => go({ name: "job", id: row.id })}
      >
        <span className="t-row-gutter">
          {row.unread > 0 && (
            <span
              role="img"
              className={`t-unread${row.status === "waiting" ? " attn" : ""}`}
              aria-label={unreadLabel(row.unread)}
            />
          )}
        </span>
        <RowText title={row.title} preview={row.preview} />
        {row.channel === null && (
          <span className="t-pin" role="img" aria-label="Routine results">
            <TIcon name="bolt" size={12} />
          </span>
        )}
        {row.pinned && (
          <span className="t-pin" role="img" aria-label="Pinned">
            <TIcon name="pin" size={12} />
          </span>
        )}
        {row.status === "working" && <span className="t-spin" role="status" aria-label="Working" />}
      </button>
      <span className="t-row-actions">
        {enabled("unread") && !row.archived && (
          <button
            type="button"
            className="t-icon-btn quiet"
            aria-label="Done"
            data-tip="Done"
            onClick={() => void act(() => actions.markRead(row.id))}
          >
            <TIcon name="check" size={14} />
          </button>
        )}
        <button
          type="button"
          className="t-icon-btn quiet"
          aria-label="More actions"
          data-tip="More"
          aria-expanded={menu !== null}
          onClick={openMenu}
        >
          <TIcon name="more" size={14} />
        </button>
      </span>
      <AnimatePresence>
        {menu && (
          <>
            <motion.div className="pop-scrim" onClick={() => setMenu(null)} {...FADE} />
            <motion.div
              className="row-menu"
              role="menu"
              {...pop}
              style={{ ...pop.style, top: menu.top, left: menu.left }}
            >
              {row.archived && (
                <button
                  type="button"
                  role="menuitem"
                  className="pop-row"
                  onClick={() => void act(() => actions.archive(row.id, false))}
                >
                  Unarchive
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className="pop-row"
                onClick={() => {
                  setMenu(null);
                  go({ name: "job", id: row.id });
                }}
              >
                Open
              </button>
              {enabled("collections") && !row.archived && (
                <>
                  <button type="button" role="menuitem" className="pop-row" aria-expanded={moving} onClick={toggleMove}>
                    Move to folder
                  </button>
                  {moving &&
                    collections.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        role="menuitem"
                        className="pop-row indent"
                        onClick={() => void act(() => threadsApi.addToCollection(c.id, row.id))}
                      >
                        {c.name}
                      </button>
                    ))}
                  {moving && collections.length === 0 && <p className="t-empty indent">No folders yet.</p>}
                </>
              )}
              <button type="button" role="menuitem" className="pop-row" onClick={rename}>
                Rename
              </button>
              {enabled("pins") && !row.archived && (
                <button
                  type="button"
                  role="menuitem"
                  className="pop-row"
                  onClick={() => {
                    setMenu(null);
                    void act(() => actions.pin(row.id, !row.pinned));
                  }}
                >
                  {row.pinned ? "Unpin" : "Pin"}
                </button>
              )}
              {enabled("unread") && !row.archived && (
                <button
                  type="button"
                  role="menuitem"
                  className="pop-row"
                  onClick={() => {
                    setMenu(null);
                    void act(() => actions.markUnread(row.id));
                  }}
                >
                  Mark as unread
                </button>
              )}
              {enabled("unread") && !row.archived && (
                <button
                  type="button"
                  role="menuitem"
                  className="pop-row"
                  onClick={() => void act(() => actions.markRead(row.id))}
                >
                  Done
                </button>
              )}
              {(!row.archived || canDelete) && <div className="pop-rule" />}
              {/* Archiving is what the backend has; deleting comes later. Archive leaves a toast with Undo. */}
              {row.archived ? null : (
                <button
                  type="button"
                  role="menuitem"
                  className="pop-row"
                  onClick={() => {
                    setMenu(null);
                    void archiveThread();
                  }}
                >
                  Archive
                </button>
              )}
              {canDelete && (
                <button type="button" role="menuitem" className="pop-row danger" onClick={() => void remove()}>
                  Delete thread
                </button>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
      {card && !menu && (
        <div className="row-card" role="tooltip" style={{ top: card.top, left: card.left }}>
          <p className="row-card-title">{row.title}</p>
          <p className="row-card-by">
            <Avatar name={AGENT_NAME} size={18} />
            <span className="t-caps">{AGENT_NAME}</span>
            <span className="t-time">{when(row.updatedAt)}</span>
          </p>
          {previewLines(row.preview ?? "", 3).map((l, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the three preview lines of one card are fixed and never reordered
            <p key={i} className="row-card-line">
              {l}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export function NeedToKnow({ onProblem }: { onProblem: (message: string | null) => void }) {
  const feed = useNeedToKnow();
  const resolveNeed = useResolveNeed();

  const resolve = async (item: NeedItem) => {
    try {
      await resolveNeed(item.key);
    } catch (err) {
      onProblem(errorText(err));
    }
  };

  if (!feed) return <p className="t-empty">Loading…</p>;
  return (
    <section className="t-need" aria-label="Need to know">
      <p className="t-empty">{needLabel(feed.attention)}</p>
      {feed.items.length === 0 && (
        <p className="t-empty">Nothing new. Finished jobs and anything that needs you show up here.</p>
      )}
      <ul className="t-feed">
        {feed.items.map((item) => (
          <li key={item.key} className={`t-feed-item${item.attention ? " attention" : ""}`}>
            <button
              type="button"
              className="t-feed-open"
              onClick={() => go(item.threadId ? { name: "job", id: item.threadId } : { name: "inbox" })}
            >
              <span className="t-caps">{kindLabel(item)}</span>
              <span className="t-row-title">{item.title}</span>
              {item.detail && <span className="t-row-preview">{item.tainted ? `“${item.detail}”` : item.detail}</span>}
            </button>
            {/* A question is cleared by answering it in its thread, so it has no Done. */}
            {item.kind !== "decision" && (
              <Button kind="text" onClick={() => void resolve(item)}>
                Done
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function kindLabel(item: NeedItem): string {
  if (item.kind === "decision") return "Needs a decision";
  if (item.kind === "approval") return "Needs your go";
  if (item.kind === "nudge") return "For you";
  return "Finished";
}
