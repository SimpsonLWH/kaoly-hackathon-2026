import { AnimatePresence } from "motion/react";
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { enabled, extrasHidden, routeEnabled } from "./features";
import { type GlyphName, TIcon } from "./glyphs";
import { InboxBell } from "./inbox-bell";
import { useOneOverlay } from "./overlay";
import { usePowersBadge } from "./rail-badges";
import { goIfNew, type Route, useRoute } from "./router";
import { AccountMenu, HelpMenu, ShellDialogs } from "./shell-menus";
import { useStore } from "./store";
import { useTeamTab } from "./team-tab";

// The frame around every page: a 56px icon rail down the left, and the page beside
// it. Section pages add a sub-nav column (230px) under their title. Narrow screens turn the rail into
// a bar along the bottom and let the sub-nav wrap, so nothing scrolls sideways.
// The rail has no gift (Invite: refer a friend for credits). Split has no referral scheme or
// credits, so it is left out rather than pointing somewhere that doesn't exist.

const OPEN_PALETTE = "split:palette";

/** Opens the ⌘K search from anywhere (the rail's Search button). Palette listens for this. */
export function openPalette() {
  window.dispatchEvent(new Event(OPEN_PALETTE));
}
export const PALETTE_EVENT = OPEN_PALETTE;

// On a phone the bar along the bottom keeps four places and More; the rest (`more: true`) move into the More menu.
const TOP: { route: Route; label: string; icon: GlyphName; match: Route["name"]; more?: boolean }[] = [
  { route: { name: "home" }, label: "Threads", icon: "house", match: "home" },
  { route: { name: "foryou" }, label: "For you", icon: "bulb", match: "foryou" },
  { route: { name: "powers", tab: "routines" }, label: "Powers", icon: "bolt", match: "powers" },
  { route: { name: "wiki" }, label: "Your story", icon: "book", match: "wiki", more: true },
  { route: { name: "team" }, label: "Team", icon: "briefcase", match: "team", more: true },
  { route: { name: "content", section: "library" }, label: "Library", icon: "books", match: "content", more: true },
];

/** The icon rail. `preview` (the landing's hero window only) shows every page and the search button, whatever is switched on. */
export function Rail({ preview = false }: { preview?: boolean } = {}) {
  const route = useRoute();
  const powers = usePowersBadge();
  // The Team tab shows where teams are on for you: always while you are on a team, and before that unless you turned it off
  // (Settings > General > Show Team tab).
  const teamTab = useTeamTab();
  const needs = useStore((s) => (s.dashboard?.needsYou?.length ?? 0) > 0);
  const [open, setOpen] = useState<"help" | "more" | null>(null);
  const helpBtn = useRef<HTMLButtonElement>(null);
  const moreBtn = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(null);
  useOneOverlay(open !== null, close);
  return (
    <nav className="rail" aria-label="Pages">
      <div className="rail-top">
        {TOP.filter((t) => preview || (routeEnabled(t.route) && (t.route.name !== "team" || teamTab))).map((t) => {
          // People is part of Your story, so it lights that icon, not Library's.
          const onPeople = route.name === "content" && route.section === "people";
          // Threads stays lit on a new thread and on a thread's own page, as the reference's does.
          const onThread = route.name === "new" || route.name === "job";
          const on =
            t.label === "Your story"
              ? route.name === "wiki" || onPeople
              : (route.name === t.match || (t.match === "home" && onThread)) && !(onPeople && t.label === "Library");
          return (
            <button
              key={t.label}
              type="button"
              className={`rail-icon${on ? " on" : ""}${t.more ? " rail-more" : ""}`}
              aria-label={t.label === "Powers" && powers.label ? `Powers, ${powers.label}` : t.label}
              aria-current={on ? "page" : undefined}
              data-tip={t.label}
              onClick={() => {
                close();
                goIfNew(t.route);
              }}
            >
              <TIcon name={t.icon} />
              <span className="rail-label" aria-hidden="true">
                {t.label}
              </span>
              {t.label === "Powers" && powers.text && (
                <span className="rail-count" aria-hidden="true">
                  {powers.text}
                </span>
              )}
              {t.label === "Powers" && powers.running && <span className="rail-running" aria-hidden="true" />}
              {t.label === "For you" && needs && <span className="rail-dot" role="img" aria-label="Something new" />}
            </button>
          );
        })}
      </div>
      <div className="rail-bottom">
        {/* The reference rail has no bell: its bell sits in the thread list's header. Ours stays only with the extra screens. */}
        {enabled("inbox") && !extrasHidden() && <InboxBell onOpen={close} />}
        {(preview || enabled("search")) && (
          <button
            type="button"
            className="rail-icon rail-more"
            aria-label="Search"
            data-tip="Search (⌘K)"
            onClick={() => {
              close();
              openPalette();
            }}
          >
            <TIcon name="search" />
          </button>
        )}
        {enabled("help") && (
          <div className="rail-pop-wrap rail-more">
            <button
              ref={helpBtn}
              type="button"
              className={`rail-icon${open === "help" ? " on" : ""}`}
              aria-label="Help"
              aria-haspopup="menu"
              aria-expanded={open === "help"}
              data-tip="Help"
              onClick={() => setOpen((o) => (o === "help" ? null : "help"))}
            >
              <TIcon name="help" />
            </button>
            <AnimatePresence>
              {open === "help" && <HelpMenu key="help" anchor={helpBtn} onClose={close} />}
            </AnimatePresence>
          </div>
        )}
        <div className="rail-pop-wrap">
          <button
            ref={moreBtn}
            type="button"
            className={`rail-icon${open === "more" ? " on" : ""}`}
            aria-label="More"
            aria-haspopup="menu"
            aria-expanded={open === "more"}
            data-tip="More"
            onClick={() => setOpen((o) => (o === "more" ? null : "more"))}
          >
            <TIcon name="more" />
            <span className="rail-label" aria-hidden="true">
              More
            </span>
          </button>
          <AnimatePresence>
            {open === "more" && <AccountMenu key="more" anchor={moreBtn} onClose={close} onSearch={openPalette} />}
          </AnimatePresence>
        </div>
      </div>
      <ShellDialogs />
    </nav>
  );
}

/** A section page: the sub-nav column (title, then items) beside the centred content. */
/** A sub-nav entry: a page link, or a group heading with an optional control at its right edge. */
export type SubNavItem =
  | {
      label: string;
      /** A stable key when two entries can share a label (pages with the same title). */
      id?: string;
      on: boolean;
      onClick: () => void;
      indent?: boolean;
      icon?: GlyphName;
      divider?: boolean;
      mark?: { letter: string; colour: string };
    }
  | { heading: string; action?: ReactNode };

export function Section(props: {
  title: string;
  nav?: SubNavItem[];
  right?: ReactNode;
  children: ReactNode;
  /** A page with no sub-nav column (Team, Settings). */
  bare?: boolean;
  /** Extra class on the sub-nav column, for a page whose nav is set differently (Powers). */
  subClass?: string;
  /** Replaces the sub-nav title (a team's name with its switcher). The title still names the column for screen readers. */
  header?: ReactNode;
}) {
  const list = useRef<HTMLDivElement>(null);
  // Which tab is lit, as a string the effect below can depend on.
  const activeKey = props.nav?.map((n, i) => ("heading" in n ? "" : n.on ? String(i) : "")).join("") ?? "";
  // On a phone the sub-nav is a row that scrolls sideways: bring the active tab into view.
  useEffect(() => {
    const row = list.current;
    const on = row?.querySelector<HTMLElement>(".sub-item.on");
    if (!row || !on || row.scrollWidth <= row.clientWidth) return;
    const max = row.scrollWidth - row.clientWidth;
    const centred = Math.min(on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2 - row.offsetLeft, max);
    // Start on a tab's edge, so no tab is cut in half at the left; the active one stays whole on screen.
    const edges = Array.from(row.querySelectorAll<HTMLElement>(".sub-item")).map((t) => t.offsetLeft - row.offsetLeft);
    const snapped = edges.find((e) => e >= centred && e <= max) ?? edges.filter((e) => e <= centred).pop() ?? centred;
    const fits = on.offsetLeft - row.offsetLeft + on.offsetWidth <= snapped + row.clientWidth;
    row.scrollTo({ left: centred <= 0 ? 0 : fits ? snapped : centred, behavior: "auto" });
    // Only when the page or its active tab changes, so it never fights the person scrolling the row.
  }, [props.title, activeKey]);
  // Between a phone and 1024 wide the column folds into a bar: a button opens the page list as a small panel under it,
  // and Escape, a click outside or choosing a page closes it.
  const [open, setOpen] = useState(false);
  const aside = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!aside.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  // A new page closes the panel.
  useEffect(() => setOpen(false), [props.title, activeKey]);
  return (
    <div className={`section${props.bare ? " bare" : ""}`}>
      {!props.bare && (
        <aside
          ref={aside}
          className={`sub${props.subClass ? ` ${props.subClass}` : ""}${open ? " open" : ""}`}
          aria-label={props.title}
        >
          <button
            type="button"
            className="sub-menu-button"
            aria-label={`Open ${props.title} navigation`}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <TIcon name="pageList" size={16} />
          </button>
          {props.header ?? <h2 className="sub-title">{props.title}</h2>}
          <div className="sub-list" ref={list}>
            {props.nav?.map((n) =>
              "heading" in n ? (
                <div key={`h-${n.heading}`} className="sub-group">
                  <span className="sub-group-label">{n.heading}</span>
                  {n.action}
                </div>
              ) : (
                <Fragment key={n.id ?? n.label}>
                  {n.divider && <hr className="sub-divider" />}
                  <button
                    type="button"
                    className={`sub-item${n.on ? " on" : ""}${n.indent ? " indent" : ""}`}
                    aria-current={n.on ? "page" : undefined}
                    title={n.label}
                    onClick={() => {
                      setOpen(false);
                      n.onClick();
                    }}
                  >
                    {n.mark ? (
                      <span className="sub-mark" style={{ background: n.mark.colour }} aria-hidden="true">
                        {n.mark.letter}
                      </span>
                    ) : (
                      n.icon && <TIcon name={n.icon} size={16} />
                    )}
                    {n.label}
                  </button>
                </Fragment>
              ),
            )}
          </div>
        </aside>
      )}
      <div className="section-main">
        {props.right && <div className="section-right">{props.right}</div>}
        {props.children}
      </div>
    </div>
  );
}
