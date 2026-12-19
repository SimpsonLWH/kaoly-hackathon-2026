import { useEffect, useRef, useState } from "react";
import { NeedsAction, type NeedsActionProps } from "./approvals-view";
import { timeAgo } from "./content-helpers";
import { TIcon } from "./glyphs";
import { historyRows, type InboxRow, type InboxTab, KIND_LABEL, notificationRows, unreadCount } from "./inbox-model";
import "./content.css";
import "./inbox.css";

// The Inbox: one page, three tabs. Needs action is everything waiting on your Go (with Allow all, Reject all and bulk
// choices). Notifications is what your assistant wanted you to know (calendar and mail nudges, your brief, reminders),
// unread marked. History is what you have already read or answered. Opening a notification marks it read; Dismiss
// removes it; Talk about it carries it into a thread.

export type InboxViewProps = {
  tab: InboxTab;
  onTab: (tab: InboxTab) => void;
  /** Notification rows, null while loading. */
  rows: InboxRow[] | null;
  /** More items wait on the server: a Show more button loads the next page. */
  more?: boolean;
  onMore?: () => void;
  problem?: string | null;
  now: number;
  onRead: (id: string) => void;
  onReadAll: () => void;
  onDismiss: (id: string) => void;
  onDismissAll: () => void;
  /** The nudge controls: the kinds muted now, and what each tap does. A control is shown only when its handler is given. */
  muted?: ReadonlySet<string>;
  /** Rows with a nudge control call in flight; their controls are disabled so a double tap makes one call. */
  busy?: ReadonlySet<string>;
  onSnooze?: (id: string, days: 1 | 7) => void;
  onLessLikeThis?: (id: string) => void;
  onMute?: (kind: "mail" | "calendar", muted: boolean, rowId: string) => void;
  /** Opens the setting for the nudge's kind. */
  onChange?: () => void;
  onContinue?: (id: string) => void;
  onOpenMail?: (mailId: string) => void;
  onOpenThread?: (threadId: string) => void;
  /** Contact requests and tasks waiting on you: listed under Needs action with a way to Contacts, where they are answered. */
  contactsWaiting?: number;
  onOpenContacts?: () => void;
  /** Decided approvals, as lines for History; null while they load. */
  decided: InboxRow[] | null;
  decidedMore?: boolean;
  onDecidedMore?: () => void;
  /** Takes every waiting approval off the Needs action list (after a confirm). */
  onDismissAllCards: () => void;
  /** The approvals half: the cards, the bulk bar and the header's Allow all and Reject all. */
  needs: NeedsActionProps;
  onAllowAll: () => void;
  /** On a phone, the way back to the thread list. */
  onBack?: () => void;
  onRejectAll: () => void;
  /** Notification settings, from the panel's menu; greyed when there is no such page. */
  onSettings?: () => void;
  /** Exit activity view: closes the panel, back to the thread list. */
  onExit?: () => void;
};

/** "Oct 25": the day a notification came in. */
const dayLabel = (at: number) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function Row({
  row,
  now,
  open,
  onToggle,
  actions,
  tools,
  history,
}: {
  row: InboxRow;
  now: number;
  open: boolean;
  onToggle: () => void;
  actions?: React.ReactNode;
  tools?: React.ReactNode;
  history?: boolean;
}) {
  const unread = row.status === "unread";
  return (
    <li className={`inbox-card${open ? " open" : ""}${unread ? " unread" : ""}${history ? " past" : ""}`}>
      {history && (
        <p className="inbox-card-when">
          {row.label ?? KIND_LABEL[row.kind]} · {timeAgo(row.at, now)}
        </p>
      )}
      <div className="inbox-card-head">
        <button type="button" className="inbox-card-title" aria-expanded={open} onClick={onToggle}>
          {unread && <span className="unread-dot" role="img" aria-label="Unread" />}
          {row.title}
        </button>
        {!history &&
          (row.question ? (
            <span className="inbox-card-ask" role="img" aria-label="Question">
              <TIcon name="chatRound" size={16} />
            </span>
          ) : (
            <span className="inbox-card-date">{dayLabel(row.at)}</span>
          ))}
        {tools && <span className="inbox-card-tools">{tools}</span>}
      </div>
      {row.body && <p className={`inbox-card-body${open ? " full" : ""}${row.quoted ? " quoted" : ""}`}>{row.body}</p>}
      {open && row.trigger && <p className="inbox-card-when">{row.trigger}</p>}
      {actions}
    </li>
  );
}

function Groups({
  rows,
  now,
  open,
  setOpen,
  actionsFor,
  toolsFor,
  onOpened,
  onActivate,
  history,
}: {
  /** A click on the row's title that does the row's job at once (open its thread); true when it did. */
  onActivate?: (row: InboxRow) => boolean;
  rows: InboxRow[];
  now: number;
  open: string | null;
  setOpen: (id: string | null) => void;
  actionsFor?: (row: InboxRow) => React.ReactNode;
  toolsFor?: (row: InboxRow) => React.ReactNode;
  onOpened?: (row: InboxRow) => void;
  history?: boolean;
}) {
  return (
    <ul className="inbox-cards">
      {rows.map((row) => (
        <Row
          key={row.id}
          row={row}
          now={now}
          history={history}
          open={open === row.id}
          onToggle={() => {
            onOpened?.(row);
            if (onActivate?.(row)) return;
            setOpen(open === row.id ? null : row.id);
          }}
          actions={actionsFor?.(row)}
          tools={toolsFor?.(row)}
        />
      ))}
    </ul>
  );
}

export function InboxView(props: InboxViewProps) {
  const {
    tab,
    onTab,
    rows,
    more,
    onMore,
    problem,
    now,
    onRead,
    onReadAll,
    onDismiss,
    onDismissAll,
    onSnooze,
    onLessLikeThis,
    onMute,
    onChange,
    onContinue,
    onOpenMail,
    onOpenThread,
    onOpenContacts,
    needs,
  } = props;
  const contactsWaiting = props.contactsWaiting ?? 0;
  const [open, setOpen] = useState<string | null>(null);
  // What you opened this visit stays under Notifications until you leave, so it doesn't vanish as you read it.
  const [stay, setStay] = useState<ReadonlySet<string>>(new Set());
  const waiting = needs.groups?.length ?? 0;
  const unread = rows ? unreadCount(rows) : 0;
  const notes = rows ? notificationRows(rows, stay) : [];
  const history = rows ? [...historyRows(rows, stay), ...(props.decided ?? [])].sort((a, b) => b.at - a.at) : [];

  const opened = (row: InboxRow) => {
    if (row.status !== "unread") return;
    setStay((cur) => new Set(cur).add(row.id));
    onRead(row.id);
  };

  const inHistory = tab === "history";
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!moreOpen) return;
    const away = (e: MouseEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMoreOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [moreOpen]);
  const count = waiting + contactsWaiting + notes.length;

  return (
    <section className="inbox-panel" aria-label="Notifications">
      <h1 className="sr-only">Notifications</h1>
      <header className="inbox-ph">
        {inHistory ? (
          <>
            <button
              type="button"
              className="inbox-icon-btn"
              aria-label="Back to Notifications"
              onClick={() => onTab("needs")}
            >
              <TIcon name="chevronDown" size={16} className="inbox-back-chevron" />
            </button>
            <span className="inbox-ph-title">History</span>
          </>
        ) : (
          <span className="inbox-ph-title">{count === 1 ? "1 activity" : `${count} activities`}</span>
        )}
        {!inHistory && (
          <span className="inbox-more-menu" ref={moreRef}>
            <button
              type="button"
              className="inbox-icon-btn"
              aria-label="More actions"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((o) => !o)}
            >
              <TIcon name="more" size={16} />
            </button>
            {moreOpen && (
              // The reference's menu, in its order: every row always there, greyed while it has nothing to act on.
              <div className="inbox-menu" role="menu">
                {(
                  [
                    ["Mark all as read", unread > 0 ? onReadAll : undefined],
                    ["Dismiss all notifications", notes.length > 0 ? onDismissAll : undefined],
                    ["Approve all", waiting > 0 ? props.onAllowAll : undefined],
                    ["Reject all", waiting > 0 ? props.onRejectAll : undefined],
                    ["View all requests", () => onTab("history")],
                    ["Notification settings", props.onSettings],
                    "rule",
                    ["Exit activity view", props.onExit],
                  ] as ([string, (() => void) | undefined] | "rule")[]
                ).map((item) =>
                  item === "rule" ? (
                    <hr key="rule" className="inbox-menu-rule" />
                  ) : (
                    <button
                      key={item[0]}
                      type="button"
                      role="menuitem"
                      disabled={!item[1]}
                      onClick={() => {
                        setMoreOpen(false);
                        item[1]?.();
                      }}
                    >
                      {item[0]}
                    </button>
                  ),
                )}
              </div>
            )}
          </span>
        )}
      </header>
      <div className="inbox-wrap" id="inbox-panel">
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        {inHistory && (
          <>
            <h1 className="inbox-history-title">History</h1>
            <p className="inbox-history-sub">What you have read or answered.</p>
            {(!rows || !props.decided) && !problem && <p className="empty">Loading…</p>}
            {rows && props.decided && history.length === 0 && (
              <p className="empty">Nothing here yet. What you have read or answered shows up here.</p>
            )}
            <Groups rows={history} now={now} open={open} setOpen={setOpen} history />
            {(more || props.decidedMore) && (
              <button
                type="button"
                className="button button-secondary inbox-more"
                onClick={() => {
                  if (more) onMore?.();
                  if (props.decidedMore) props.onDecidedMore?.();
                }}
              >
                Show more
              </button>
            )}
          </>
        )}
        {!inHistory && (
          <>
            <div className="inbox-section-head">
              <h2>Activity</h2>
            </div>
            {contactsWaiting > 0 && onOpenContacts && (
              <div className="inbox-card inbox-contacts-waiting">
                <p className="inbox-card-title-static">
                  {contactsWaiting === 1
                    ? "1 request from your contacts is waiting for you."
                    : `${contactsWaiting} requests from your contacts are waiting for you.`}
                </p>
                <button type="button" className="inbox-chip" onClick={onOpenContacts}>
                  Open Contacts
                </button>
              </div>
            )}
            <NeedsAction {...needs} />
            {!rows && !problem && <p className="empty">Loading…</p>}
            {rows && notes.length === 0 && waiting === 0 && contactsWaiting === 0 && (
              <p className="empty">Nothing new. Heads-ups from your AI employee show up here.</p>
            )}
            <Groups
              rows={notes}
              now={now}
              open={open}
              setOpen={setOpen}
              onOpened={opened}
              onActivate={(row) => {
                if (!onOpenThread || !row.threadId) return false;
                onOpenThread(row.threadId);
                return true;
              }}
              toolsFor={(row) => (
                <>
                  {onContinue && (
                    <button
                      type="button"
                      className="inbox-icon-btn"
                      aria-label="Talk about it"
                      title="Talk about it"
                      onClick={() => onContinue(row.id)}
                    >
                      <TIcon name="arrowUpRight" size={14} />
                    </button>
                  )}
                  {onSnooze && (
                    <button
                      type="button"
                      className="inbox-icon-btn"
                      aria-label="Snooze for a day"
                      title="Snooze for a day"
                      disabled={props.busy?.has(row.id)}
                      onClick={() => onSnooze(row.id, 1)}
                    >
                      <TIcon name="clock" size={14} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="inbox-icon-btn"
                    aria-label="Dismiss"
                    title="Dismiss"
                    onClick={() => onDismiss(row.id)}
                  >
                    <TIcon name="close" size={14} />
                  </button>
                </>
              )}
              actionsFor={(row) => {
                const mailNudge = row.kind === "mail" || row.kind === "calendar";
                const hasMore =
                  (onContinue && row.question) ||
                  (onOpenContacts && row.page === "contacts") ||
                  (onOpenMail && row.mailId) ||
                  (onOpenThread && row.threadId) ||
                  (open === row.id && (onSnooze || mailNudge));
                if (!hasMore) return null;
                return (
                  <div className="inbox-actions">
                    {onContinue && row.question && (
                      <button type="button" className="inbox-chip" onClick={() => onContinue(row.id)}>
                        Answer question
                      </button>
                    )}
                    {onOpenContacts && row.page === "contacts" && (
                      <button type="button" className="inbox-chip" onClick={onOpenContacts}>
                        Open Contacts
                      </button>
                    )}
                    {onOpenThread && row.threadId && (
                      <button type="button" className="inbox-chip" onClick={() => row.threadId && onOpenThread(row.threadId)}>
                        Open thread
                      </button>
                    )}
                    {onOpenMail && row.mailId && (
                      <button type="button" className="inbox-chip" onClick={() => row.mailId && onOpenMail(row.mailId)}>
                        Open in mail
                      </button>
                    )}
                    {open === row.id && onSnooze && (
                      <button
                        type="button"
                        className="inbox-dismiss"
                        disabled={props.busy?.has(row.id)}
                        onClick={() => onSnooze(row.id, 7)}
                      >
                        Snooze for a week
                      </button>
                    )}
                    {open === row.id && mailNudge && (
                      <>
                        {onLessLikeThis && (
                          <button
                            type="button"
                            className="inbox-dismiss"
                            disabled={props.busy?.has(row.id)}
                            onClick={() => onLessLikeThis(row.id)}
                          >
                            Less like this
                          </button>
                        )}
                        {onMute && (
                          <button
                            type="button"
                            className="inbox-dismiss"
                            disabled={props.busy?.has(row.id)}
                            onClick={() => onMute(row.kind as "mail" | "calendar", !props.muted?.has(row.kind), row.id)}
                          >
                            {props.muted?.has(row.kind) ? "Unmute" : "Mute"} {row.kind} nudges
                          </button>
                        )}
                        {onChange && (
                          <button
                            type="button"
                            className="inbox-dismiss"
                            disabled={props.busy?.has(row.id)}
                            onClick={onChange}
                          >
                            Change
                          </button>
                        )}
                      </>
                    )}
                  </div>
                );
              }}
            />
            {more && (
              <button type="button" className="button button-secondary inbox-more" onClick={onMore}>
                Show more
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
