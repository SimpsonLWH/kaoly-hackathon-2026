import { AnimatePresence } from "motion/react";
import { useRef, useState } from "react";
import { TIcon } from "./glyphs";
import { inboxLabel, waitingTotal } from "./inbox-model";
import { type BellModel, BellSource, badgeText } from "./inbox-source";
import { useOneOverlay } from "./overlay";
import { goIfNew, useRoute } from "./router";
import { Item, RailMenu } from "./shell-menus";
import "./inbox.css";

// The rail's bell: a count of what waits on you (approvals) plus what you haven't read, and a small menu with Approve all and
// a way into the Inbox. A screen with no live connection (the mock-ups) hands the counts in through this context instead.

function BellWithMenu({ model, onOpen }: { model: BellModel; onOpen?: () => void }) {
  const on = useRoute().name === "inbox";
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const count = waitingTotal(model.waiting, model.unread);
  const close = () => setOpen(false);
  useOneOverlay(open, close);
  return (
    <div className="rail-pop-wrap">
      <button
        ref={button}
        type="button"
        className={`rail-icon${on || open ? " on" : ""}`}
        aria-label={inboxLabel(model.waiting, model.unread)}
        aria-haspopup="menu"
        aria-expanded={open}
        data-tip="Inbox"
        onClick={() => {
          onOpen?.();
          setOpen((o) => !o);
        }}
      >
        <TIcon name="bell" />
        <span className="rail-label" aria-hidden="true">
          Inbox
        </span>
        {count > 0 && (
          <span className="rail-count" aria-hidden="true">
            {badgeText(count)}
          </span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <RailMenu key="bell" anchor={button} label="Inbox" className="bell-menu" onClose={close}>
            <p className="menu-caption bell-caption">
              {count === 0
                ? "You're all caught up."
                : [
                    model.waiting > 0 && `${model.waiting} waiting for your Go`,
                    model.unread > 0 && `${model.unread} unread`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
            </p>
            <Item
              icon="check"
              label={model.answerable > 0 ? `Approve all (${model.answerable})` : "Approve all"}
              disabled={model.answerable === 0}
              onSelect={() => {
                close();
                model.onApproveAll();
              }}
            />
            <Item
              icon="bell"
              label="Open inbox"
              onSelect={() => {
                close();
                goIfNew({ name: "inbox" });
              }}
            />
          </RailMenu>
        )}
      </AnimatePresence>
    </div>
  );
}

export function InboxBell({ onOpen }: { onOpen?: () => void }) {
  return <BellSource>{(model) => <BellWithMenu model={model} onOpen={onOpen} />}</BellSource>;
}
