import type { CSSProperties, ReactNode } from "react";
import { mascotUrl } from "../agent-accent";
import { AgentCard } from "../agent-card";
import { AppMark } from "../brand-icon";
import { TIcon } from "../glyphs";
import { InboxNavRow } from "../inbox-nav";
import { NewSplitButton } from "../new-menu";
import type { MenuGroup } from "../popup-menu";
import { Rail } from "../shell";
import { Composer } from "../ui";

// The agent the first landing shows before the owner has named it: the product's default (the same as agent-accent's fallback).
const AGENT = "Pemblo";
const AGENT_SLUG = "owl";
const AGENT_HEX = "#A199BD";

/** The rows a thread column lists. The first landing has none; the mock-ups pass their sample rows. */
export type ThreadRows = {
  needs?: boolean;
  tasks: { title: string; preview: string; unread?: boolean }[];
  recents: { title: string; preview: string; unread?: boolean }[];
};
const NO_ROWS: ThreadRows = { tasks: [], recents: [] };

// The frame for the first landing, and the shell the mock-ups share: the live app's rail (Rail, from shell.tsx) on the left,
// then the Threads column (the same classes and markup as threads.tsx: agent card on top, the toolbar, collections of rows)
// and the thread (job.tsx's header, messages and composer). Nothing here calls the server. Rows come in as a prop, so the
// production first landing shows none of the mock-ups' sample threads.

export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <div className="frame">
      <Rail />
      <div className="stage">{children}</div>
    </div>
  );
}

function ThreadRow({ title, preview, on, unread }: { title: string; preview: string; on?: boolean; unread?: boolean }) {
  return (
    <li>
      <div className={`t-row-wrap${on ? " on" : ""}`}>
        <button type="button" className={`t-row${on ? " on" : ""}`} aria-current={on ? "page" : undefined}>
          <span className="t-row-text">
            <span className="t-row-title">{title}</span>
            <span className="t-row-preview">{preview}</span>
          </span>
          {unread && <span className="t-unread" aria-hidden="true" />}
        </button>
        <span className="t-row-actions">
          <button type="button" className="t-icon-btn quiet" aria-label="Done">
            <TIcon name="check" size={16} />
          </button>
          <button type="button" className="t-icon-btn quiet" aria-label="More actions">
            <TIcon name="more" size={16} />
          </button>
        </span>
      </div>
    </li>
  );
}

function Collection({
  title,
  rows,
}: {
  title: string;
  rows: { title: string; preview: string; on?: boolean; unread?: boolean }[];
}) {
  return (
    <section className="t-collection" aria-label={`${title} collection`}>
      <div className="t-sec-head">
        <button type="button" className="t-sec-title" aria-expanded="true">
          <span className="t-sec-chev" aria-hidden="true">
            <TIcon name="chevronRight" size={12} />
          </span>
          <span className="t-sec-label">{title}</span>
        </button>
        <span className="t-icon-btn quiet" aria-hidden="true">
          <TIcon name="more" size={16} />
        </span>
      </div>
      <div className="t-sec-body">
        <ul className="t-rows">
          {rows.map((r) => (
            <ThreadRow key={r.title} {...r} />
          ))}
        </ul>
      </div>
    </section>
  );
}

/** The Threads column: the agent card and the toolbar at the top, then the collections. */
export function ThreadsColumn({
  activeTitle,
  inbox,
  rows = NO_ROWS,
}: {
  activeTitle?: string;
  /** Shows the named Inbox row, with its count and whether the Inbox is the page open. */
  inbox?: { count: number; on: boolean };
  rows?: ThreadRows;
}) {
  const agentLine = "Welcome to Pemblo. Pick an idea to start.";
  return (
    <aside className="t-side" aria-label="Threads">
      <div className="t-side-top">
        <AgentCard accent={AGENT_HEX} onOpen={() => undefined} onEdit={() => undefined}>
          <span className="agent-avatar" aria-hidden="true">
            <img src={mascotUrl(AGENT_SLUG)} alt="" width={40} height={40} />
          </span>
          <span className="agent-viewport">
            <span className="agent-content">
              <span className="t-caps agent-name">{AGENT}</span>
              <span className="agent-line">{agentLine}</span>
            </span>
          </span>
        </AgentCard>
        <div className="t-side-bar">
          <NewSplitButton collections={[]} onProblem={() => undefined} onChanged={() => undefined} />
          <button type="button" className="t-talk" disabled aria-label="Talk">
            <TIcon name="wave" size={14} /> Talk
          </button>
          <span className="t-spacer" />
          <button type="button" className="t-icon-btn" aria-label="Filter threads">
            <TIcon name="filter" size={18} />
          </button>
          <button type="button" className="t-icon-btn" aria-label="Search threads">
            <TIcon name="search" size={18} />
          </button>
          <button type="button" className="t-icon-btn" aria-label="Need to know">
            <TIcon name="bell" size={18} />
            {rows.needs && <span className="t-unread" aria-hidden="true" />}
          </button>
        </div>
      </div>
      {inbox && <InboxNavRow count={inbox.count} on={inbox.on} onOpen={() => undefined} />}
      <Collection title="In progress" rows={rows.tasks.map((t) => ({ ...t, on: t.title === activeTitle }))} />
      <Collection title="Recent" rows={rows.recents.map((t) => ({ ...t, on: t.title === activeTitle }))} />
    </aside>
  );
}

/** One thread, as job.tsx draws it: the header, the messages and the composer. */
export function ThreadView({
  title,
  children,
  composerPlaceholder,
  privacy,
}: {
  title: string;
  children: ReactNode;
  composerPlaceholder: string;
  /** The composer's approval-level menu, when the screen shows it. */
  privacy?: { label: string; menu: MenuGroup[] };
}) {
  return (
    <div className="job">
      <section className="conversation">
        <header className="job-header t-thread-head">
          <button type="button" className="head-icon sidebar-toggle" aria-label="Collapse sidebar" aria-expanded="true">
            <TIcon name="collapseSidebar" size={14} stroke={2} />
          </button>
          <div className="t-thread-title">
            <button type="button" className="job-name" title="Rename">
              {title}
            </button>
          </div>
          <button type="button" className="head-icon head-end" aria-label="Search in thread">
            <TIcon name="threadSearch" size={14} stroke={2} />
          </button>
        </header>
        <div className="messages">
          <div className="messages-inner">{children}</div>
        </div>
        <div className="job-composer">
          <Composer
            modes
            privacy={privacy ?? { label: "Auto", onOpen: () => undefined }}
            placeholder={composerPlaceholder}
            accent={AGENT_HEX}
            onSend={() => undefined}
          />
        </div>
      </section>
    </div>
  );
}

/** An agent's message, as job.tsx's Bubble draws it: the mascot, the name in caps, the text. */
export function AgentMessage({ at, children }: { at: string; children: ReactNode }) {
  return (
    <div className="bubble-row agent-row">
      <span className="agent-mark">
        <img src={mascotUrl(AGENT_SLUG)} alt="" width={28} height={28} />
      </span>
      <div className="bubble-stack">
        <div className="host">
          <span className="bubble-head">
            <span className="bubble-author agent-tag">{AGENT}</span>
            <span className="bubble-time">{at}</span>
          </span>
          {children}
        </div>
      </div>
    </div>
  );
}

/** A sample reply chip, as a thread's suggestions show above the composer. */
export function Chip({ icon, children }: { icon?: "send" | "activity" | "search" | "newJob"; children: ReactNode }) {
  return (
    <button type="button" className="mock-chip">
      {icon && (
        <TIcon
          name={icon === "activity" ? "loop" : icon === "search" ? "search" : icon === "newJob" ? "plus" : "send"}
          size={16}
        />
      )}
      <span>{children}</span>
    </button>
  );
}

/** A line of sample apps for the Connect step, drawn with the live app's own brand marks. */
export function Brand({ name, size = 20 }: { name: string; size?: number }) {
  return <AppMark name={name} size={size} />;
}

export function agentStyle(): CSSProperties {
  return { "--agent": AGENT_HEX } as CSSProperties;
}
