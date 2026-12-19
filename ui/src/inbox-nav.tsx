import { TIcon } from "./glyphs";
import { inboxLabel, waitingTotal } from "./inbox-model";
import { BellSource, badgeText } from "./inbox-source";
import { goIfNew, useRoute } from "./router";
import "./inbox.css";

// "Inbox" as a named row near the top of the Threads column, with the same count as the rail's bell.

export function InboxNavRow({
  count,
  label,
  on,
  onOpen,
}: {
  count: number;
  label?: string;
  on: boolean;
  onOpen: () => void;
}) {
  return (
    <div className="t-nav">
      <button
        type="button"
        className={`t-nav-item${on ? " on" : ""}`}
        aria-current={on ? "page" : undefined}
        aria-label={label ?? "Inbox"}
        onClick={onOpen}
      >
        <TIcon name="inbox" size={16} />
        <span className="t-nav-label">Inbox</span>
        {count > 0 && (
          <span className="nav-count" aria-hidden="true">
            {badgeText(count)}
          </span>
        )}
      </button>
    </div>
  );
}

export function SidebarInbox() {
  const on = useRoute().name === "inbox";
  return (
    <BellSource>
      {(m) => (
        <InboxNavRow
          count={waitingTotal(m.waiting, m.unread)}
          label={inboxLabel(m.waiting, m.unread)}
          on={on}
          onOpen={() => goIfNew({ name: "inbox" })}
        />
      )}
    </BellSource>
  );
}
