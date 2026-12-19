import { createContext, type ReactNode, useContext, useState } from "react";
import type { Busy } from "./approvals-actions";
import { type ApprovalGroup, costUnchecked, groupLine, isRemoval, recipientsLine } from "./approvals-model";
import type { ApprovalCardData } from "./data/approvals";
import { TIcon } from "./glyphs";
import { ApprovalCard, BundleCard, flagTexts, Inert, sentence } from "./needs-go";
import { fieldLabel, sectionLabel } from "./profile-labels";
import "./approvals.css";

// The Needs action tab: everything waiting on your Go, across all your threads, oldest first. Each card is the same card a
// thread shows (needs-go.tsx), so what you read here is exactly what you would read there. Tick several to answer them
// together. Under each card: View work, Snooze for 1 hour and Dismiss.

export type NeedsActionProps = {
  /** Ids of cards that start open (the rest start closed, one line each). */
  initiallyOpen?: string[];
  agent: string;
  /** Null while loading. */
  groups: ApprovalGroup[] | null;
  busy: Busy;
  selected: ReadonlySet<string>;
  onSelect: (id: string, on: boolean) => void;
  onSelectAll: (on: boolean) => void;
  onDecide: (group: ApprovalGroup, approve: boolean, cost?: string) => void;
  onAlwaysAllow: (card: ApprovalCardData) => void;
  onDecideSelected: (approve: boolean) => void;
  onOpenThread: (threadId: string) => void;
  onSnooze: (group: ApprovalGroup) => void;
  onDismissCard: (group: ApprovalGroup) => void;
};

function Proposal({
  card,
  removal,
  busy,
  onDecide,
}: {
  card: ApprovalCardData;
  removal?: boolean;
  busy: "approve" | "reject" | null;
  onDecide: (approve: boolean) => void;
}) {
  const proposal = "proposal" in card ? card.proposal : undefined;
  return (
    <section className="needs-go" aria-label="Add to your profile">
      <p className="needs-go-reason">Noticed in an email you sent</p>
      <div className="needs-go-field">
        <span className="needs-go-head-row">
          <span className="needs-go-label">
            {proposal ? (proposal.key ? fieldLabel(proposal.key) : sectionLabel(proposal.section)) : "Your profile"}
          </span>
        </span>
        <span className="needs-go-value bare">{proposal && <Inert text={proposal.value} newlines="plain" />}</span>
      </div>
      <div className="needs-go-options" role="group" aria-label="Choose one">
        <button
          type="button"
          className="needs-go-option primary"
          disabled={busy !== null}
          onClick={() => onDecide(true)}
        >
          {busy === "approve" ? "…" : removal ? "Remove" : "Add it"}
        </button>
        <button type="button" className="needs-go-option" disabled={busy !== null} onClick={() => onDecide(false)}>
          {busy === "reject" ? "…" : removal ? "Keep" : "Don't add"}
        </button>
      </div>
    </section>
  );
}

// An optional mark drawn at the start of each row (the landing page's app tile). Null in the app, so nothing changes there.
export const ApprovalRowMarkContext = createContext<((group: ApprovalGroup) => ReactNode) | null>(null);

export function NeedsAction(props: NeedsActionProps) {
  const rowMark = useContext(ApprovalRowMarkContext);
  const { agent, groups, busy, onDecide, onAlwaysAllow } = props;
  // Cards start closed, one line each; opening one shows the whole card.
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set(props.initiallyOpen ?? []));
  const toggle = (id: string) =>
    setOpen((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <>
      {!groups && <p className="empty">Loading…</p>}
      {groups?.length === 0 && <p className="empty">Nothing is waiting on you.</p>}
      <ul className="approvals-list">
        {groups?.map((group) => {
          const first = group.cards[0];
          if (!first) return null;
          const mine = busy[group.id] ?? null;
          const threadId = first.threadId;
          const isOpen = open.has(group.id);
          const tags = [...new Set(group.cards.flatMap(flagTexts))];
          const removal = isRemoval(first);
          const yes = removal ? "Remove" : group.proposal ? "Add it" : "Approve";
          const no = removal ? "Keep" : group.proposal ? "Don't add" : "Reject";
          const { title: summary, detail } = groupLine(group, (c) => sentence(c.title));
          const to = recipientsLine(group);
          return (
            <li key={group.id} className={`approvals-item${isOpen ? " open" : ""}`}>
              <div className="approvals-card">
                <div className="approvals-line">
                  <div className="approvals-head">
                    <button
                      type="button"
                      className="approvals-line-main"
                      aria-expanded={isOpen}
                      onClick={() => toggle(group.id)}
                    >
                      {rowMark?.(group)}
                      <span className="approvals-line-title">{summary}</span>
                      {tags.map((t) => (
                        <span key={t} className="approvals-tag">
                          {t}
                        </span>
                      ))}
                    </button>
                    {!isOpen && (
                      <span className="approvals-tools">
                        {threadId && (
                          <button
                            type="button"
                            className="inbox-icon-btn"
                            aria-label="View work"
                            title="View work"
                            onClick={() => props.onOpenThread(threadId)}
                          >
                            <TIcon name="arrowUpRight" size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="inbox-icon-btn"
                          aria-label="Snooze for 1 hour"
                          title="Snooze for 1 hour"
                          onClick={() => props.onSnooze(group)}
                        >
                          <TIcon name="clock" size={14} />
                        </button>
                        <button
                          type="button"
                          className="inbox-icon-btn"
                          aria-label="Dismiss"
                          title="Dismiss"
                          onClick={() => props.onDismissCard(group)}
                        >
                          <TIcon name="close" size={14} />
                        </button>
                      </span>
                    )}
                  </div>
                  {!isOpen && (to || detail) && (
                    <p className="approvals-desc" dir="ltr">
                      {to && <span className="approvals-line-to">{to}</span>}
                      {to && detail && " · "}
                      {detail && <span className="approvals-line-detail">{detail}</span>}
                    </p>
                  )}
                  {!isOpen && !group.cards.some(costUnchecked) && (
                    <span className="approvals-line-actions">
                      <button
                        type="button"
                        className="inbox-chip"
                        disabled={mine !== null}
                        onClick={() => onDecide(group, true)}
                      >
                        {mine === "approve" ? "…" : yes}
                      </button>
                      <button
                        type="button"
                        className="inbox-chip"
                        disabled={mine !== null}
                        onClick={() => onDecide(group, false)}
                      >
                        {mine === "reject" ? "…" : no}
                      </button>
                    </span>
                  )}
                </div>
                {isOpen &&
                  (group.proposal ? (
                    <Proposal
                      card={first}
                      removal={removal}
                      busy={mine}
                      onDecide={(approve) => onDecide(group, approve)}
                    />
                  ) : group.cards.length === 1 ? (
                    <ApprovalCard
                      card={first}
                      agent={agent}
                      busy={mine}
                      onDecide={(approve, cost) => onDecide(group, approve, cost)}
                      onAlwaysAllow={() => onAlwaysAllow(first)}
                      compact
                    />
                  ) : (
                    <BundleCard
                      cards={group.cards}
                      agent={agent}
                      busy={mine}
                      onDecide={(approve) => onDecide(group, approve)}
                      compact
                    />
                  ))}
                {isOpen && (
                  <div className="approvals-card-actions">
                    {threadId && (
                      <button type="button" className="approvals-link" onClick={() => props.onOpenThread(threadId)}>
                        View work
                      </button>
                    )}
                    <button type="button" className="approvals-link" onClick={() => props.onSnooze(group)}>
                      Snooze for 1 hour
                    </button>
                    <button type="button" className="approvals-link" onClick={() => props.onDismissCard(group)}>
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
