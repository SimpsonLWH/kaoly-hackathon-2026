import { AnimatePresence, motion } from "motion/react";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useAgentLook } from "./agent-look";
import { call } from "./api";
import { useAuthActions } from "./auth-actions";
import { BrandIcon } from "./brand-icon";
import { enabled, extrasHidden, routeEnabled } from "./features";
import { openFeedback } from "./feedback-dialog";
import { type GlyphName, TIcon } from "./glyphs";
import { type SpendToday, spendMeter } from "./more-menu-model";
import { FADE, POP_TRANSITION, usePop } from "./motion";
import { ReachDialog } from "./reach-dialog";
import { goIfNew, type Route } from "./router";
import { startJob, useStore } from "./store";
import "./shell-menus.css";
import { useFocusTrap } from "./focus-trap";
import { useTeamTab } from "./team-tab";
import { useTeams } from "./teams-context";

// The rail's two menus, as measured (28 Oct 2026): the account menu
// under More (288px, 8px padding, 33px rows, Teams › and Help › submenus) and the Help menu under ?
// (208px, 4px padding). Both open beside the rail with their bottom edge on the button's, enter in
// 150ms from 95% and 8px above, and close on Escape, a press outside, or choosing an item. Get help
// opens the Get help dialog: the question goes to your agent as a new thread.

const SUB_OVERLAP = 8; // a submenu overlaps its menu's right edge by 8px, as Radix places submenus

/** Arrow keys move between a menu's own items (not a submenu's); Home and End jump to the ends. */
function onMenuKeys(e: ReactKeyboardEvent<HTMLElement>) {
  const menu = e.currentTarget;
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
  const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)')].filter(
    (el) => el.closest('[role="menu"]') === menu,
  );
  if (!items.length) return;
  e.preventDefault();
  e.stopPropagation();
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next =
    e.key === "Home"
      ? 0
      : e.key === "End"
        ? items.length - 1
        : e.key === "ArrowDown"
          ? (at + 1) % items.length
          : (at - 1 + items.length) % items.length;
  items[next]?.focus();
}

/** Where a rail menu sits: beside the rail, its bottom edge level with the button's. On a phone the
 *  rail is a bar along the bottom, so the menu sits 8px above the bar instead. */
function useRailPlace(anchor: RefObject<HTMLElement | null>) {
  const [bottom, setBottom] = useState<number | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const r = anchor.current?.getBoundingClientRect();
      const bar = anchor.current?.closest(".rail")?.getBoundingClientRect();
      if (!r) return setBottom(8);
      const phone = !!bar && bar.width > bar.height;
      setBottom(phone ? window.innerHeight - bar.top + 8 : Math.max(8, window.innerHeight - r.bottom));
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [anchor]);
  return bottom;
}

/** A rail menu: fixed beside the rail, closed by a press outside (a clear scrim takes it, as Radix
 *  does), Escape, or choosing an item. The first item takes focus so the arrow keys work at once. */
export function RailMenu(props: {
  anchor: RefObject<HTMLElement | null>;
  label: string;
  className: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const pop = usePop("bottom left");
  const bottom = useRailPlace(props.anchor);
  const box = useRef<HTMLDivElement>(null);
  const { onClose, anchor } = props;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      onClose();
      anchor.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, anchor]);
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true });
  }, []);
  return (
    <>
      <motion.div className="pop-scrim" onClick={onClose} {...FADE} />
      <motion.div
        ref={box}
        role="menu"
        aria-label={props.label}
        className={`rail-menu ${props.className}`}
        onKeyDown={onMenuKeys}
        {...pop}
        style={{ ...pop.style, ...(bottom === null ? { visibility: "hidden" } : { bottom }) }}
      >
        {props.children}
      </motion.div>
    </>
  );
}

type SubControl = { open: boolean; onOpen: () => void; onClose: () => void };

/** One row of a menu: a 16px icon, the label, and anything at the right edge (or a › for a submenu). */
export function Item(props: {
  icon: GlyphName;
  label: string;
  onSelect?: () => void;
  danger?: boolean;
  disabled?: boolean;
  right?: ReactNode;
  onEnter?: () => void;
  sub?: SubControl;
  btnRef?: (el: HTMLButtonElement | null) => void;
  /** Shown only on a phone (the desktop rail already has this place). */
  phoneOnly?: boolean;
}) {
  const keys = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (!props.sub) return;
    if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      props.sub.onOpen();
      // The submenu's first live item takes focus once it is drawn.
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('.sub-menu [role="menuitem"]:not(:disabled)')?.focus(),
      );
    }
  };
  return (
    <button
      ref={props.btnRef}
      type="button"
      role="menuitem"
      className={`menu-row${props.danger ? " danger" : ""}${props.sub?.open ? " open" : ""}${props.phoneOnly ? " phone-only" : ""}`}
      disabled={props.disabled}
      aria-haspopup={props.sub ? "menu" : undefined}
      aria-expanded={props.sub ? props.sub.open : undefined}
      onPointerEnter={() => (props.sub ? props.sub.onOpen() : props.onEnter?.())}
      onFocus={() => !props.sub && props.onEnter?.()}
      onKeyDown={keys}
      onClick={() => (props.sub ? props.sub.onOpen() : props.onSelect?.())}
    >
      <TIcon name={props.icon} size={16} />
      <span className="menu-label">{props.label}</span>
      {props.right}
      {props.sub && <TIcon name="chevronRight" size={16} className="menu-chev" />}
    </button>
  );
}

/** A submenu beside its row: 4px padding, its top 4px above the row, kept on screen. It renders into
 *  the body, since the menu it hangs off is transformed while it animates (that would trap it). */
function SubMenu(props: { from: HTMLElement | null; label: string; onClose: () => void; children: ReactNode }) {
  const pop = usePop("top left");
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const { from } = props;
  useLayoutEffect(() => {
    const row = from?.getBoundingClientRect();
    const menu = from?.closest('[role="menu"]')?.getBoundingClientRect();
    const h = box.current?.offsetHeight ?? 0;
    const w = box.current?.offsetWidth ?? 0;
    if (!row || !menu) return;
    setAt({
      top: Math.max(8, Math.min(row.top - 4, window.innerHeight - h)),
      left: Math.min(menu.right - SUB_OVERLAP, window.innerWidth - w - 8),
    });
  }, [from]);
  const keys = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      e.stopPropagation();
      props.onClose();
      from?.focus();
      return;
    }
    onMenuKeys(e);
  };
  return createPortal(
    <motion.div
      ref={box}
      role="menu"
      aria-label={props.label}
      className="sub-menu"
      onKeyDown={keys}
      {...pop}
      style={{ ...pop.style, ...(at ? { top: at.top, left: at.left } : { visibility: "hidden", top: 0, left: 0 }) }}
    >
      {props.children}
    </motion.div>,
    document.body,
  );
}

type Sub = "help" | "teams" | null;

/** The account menu: who you are and today's spend, then Install Apps, Teams ›, Settings,
 *  Help › and Sign out. There are no Upgrade or Share rows: Split has no plan to buy and
 *  no referral scheme, so there is nothing for them to open. */
export function AccountMenu({
  anchor,
  onClose,
  onSearch,
}: {
  anchor: RefObject<HTMLElement | null>;
  onClose: () => void;
  /** Opens the search; shown in this menu on a phone, where the bottom bar has no room for it. */
  onSearch?: () => void;
}) {
  const board = useStore((s) => s.dashboard);
  const { signOut } = useAuthActions();
  const { spend, team } = useAccount();
  const teamsNow = useTeams();
  const teamTab = useTeamTab();
  const [sub, setSub] = useState<Sub>(null);
  const rows = useRef<{ teams: HTMLButtonElement | null; help: HTMLButtonElement | null }>({ teams: null, help: null });
  const pick = (r: Route) => {
    onClose();
    goIfNew(r);
  };
  const meter = spend ? spendMeter(spend) : null;
  const subFor = (key: Exclude<Sub, null>): SubControl => ({
    open: sub === key,
    onOpen: () => setSub(key),
    onClose: () => setSub(null),
  });
  const closeSub = useCallback(() => setSub(null), []);
  return (
    <RailMenu anchor={anchor} label="Account" className="acct-menu" onClose={onClose}>
      <button
        type="button"
        role="menuitem"
        className="acct-card"
        onPointerEnter={closeSub}
        onFocus={closeSub}
        onClick={onClose}
      >
        {/* Until your account has loaded the name stays empty (its line keeps its height): "You" here read as the You page, which
            the reference doesn't have, and the "me" handle isn't a name. */}
        <span className="acct-name" aria-busy={board ? undefined : true}>
          {board?.myName || board?.myEmail || ""}
        </span>
        {board?.myEmail && <span className="acct-email">{board.myEmail}</span>}
        {meter && (
          <span className="acct-meter">
            <span className="acct-meter-row">
              <span>Spent today</span>
              <span>{meter.right}</span>
            </span>
            {meter.pct !== null && (
              <span
                className="acct-bar"
                role="progressbar"
                aria-label="Share of your daily limit used"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={meter.pct}
              >
                <span style={{ width: `${meter.pct}%` }} />
              </span>
            )}
          </span>
        )}
      </button>
      {/* On a phone the bottom bar keeps four places; the others are reached from here. Hidden from the desktop menu by CSS. */}
      {routeEnabled({ name: "wiki" }) && (
        <Item phoneOnly icon="book" label="Your story" onEnter={closeSub} onSelect={() => pick({ name: "wiki" })} />
      )}
      {routeEnabled({ name: "team" }) && teamTab && (
        <Item phoneOnly icon="briefcase" label="Team" onEnter={closeSub} onSelect={() => pick({ name: "team" })} />
      )}
      {routeEnabled({ name: "content", section: "library" }) && (
        <Item
          phoneOnly
          icon="books"
          label="Library"
          onEnter={closeSub}
          onSelect={() => pick({ name: "content", section: "library" })}
        />
      )}
      {onSearch && enabled("search") && (
        <Item
          phoneOnly
          icon="search"
          label="Search"
          onEnter={closeSub}
          onSelect={() => {
            onClose();
            onSearch();
          }}
        />
      )}
      {/* The reference keeps Send feedback under Help only; You and Logs have no place in its menu. */}
      {enabled("feedback") && !extrasHidden() && (
        <Item
          icon="chat"
          label="Send feedback"
          onEnter={closeSub}
          onSelect={() => {
            onClose();
            openFeedback();
          }}
        />
      )}
      {/* biome-ignore lint/a11y/useFocusableInteractive: a decorative menu divider; a separator is not a focus target, so it needs no tab stop */}
      {/* biome-ignore lint/a11y/useAriaPropsForRole: a decorative menu divider; a separator is not a focus target, so it needs no tab stop */}
      {enabled("reach") && <div className="menu-rule" role="separator" />}
      {enabled("reach") && (
        <Item
          icon="download"
          label="Email and text"
          onEnter={closeSub}
          onSelect={() => {
            // The menu closes and the reach dialog opens in its place (Install Apps).
            onClose();
            openInstallApps();
          }}
          right={
            <span className="acct-apps" aria-hidden="true">
              <BrandIcon name="apple" size={14} mode="mono" />
            </span>
          }
        />
      )}
      {enabled("team") && teamsNow !== null && (
        <Item
          icon="team"
          label="Teams"
          sub={subFor("teams")}
          btnRef={(el) => {
            rows.current.teams = el;
          }}
        />
      )}
      {enabled("profile") && !extrasHidden() && (
        <Item icon="user" label="You" onEnter={closeSub} onSelect={() => pick({ name: "you" })} />
      )}
      {enabled("settings") && (
        <Item icon="settings" label="Settings" onEnter={closeSub} onSelect={() => pick({ name: "settings" })} />
      )}
      {/* Until Settings is on, its Connected accounts page (the Connect buttons, behind the Google switch) is reached from here. */}
      {enabled("google-connections") && !enabled("settings") && (
        <Item
          icon="link"
          label="Connected accounts"
          onEnter={closeSub}
          onSelect={() => pick({ name: "settings", section: "connected-accounts" })}
        />
      )}
      {enabled("tool-permissions") && !enabled("settings") && (
        <Item
          icon="check"
          label="Permissions"
          onEnter={closeSub}
          onSelect={() => pick({ name: "settings", section: "permissions" })}
        />
      )}
      {/* Until Settings is on, Logs (which Settings links to) is reached from here. */}
      {routeEnabled({ name: "content", section: "logs" }) && (
        <Item
          icon="activity"
          label="Logs"
          onEnter={closeSub}
          onSelect={() => pick({ name: "content", section: "logs" })}
        />
      )}
      {enabled("help") && (
        <Item
          icon="help"
          label="Help"
          sub={subFor("help")}
          btnRef={(el) => {
            rows.current.help = el;
          }}
        />
      )}
      {/* biome-ignore lint/a11y/useFocusableInteractive: a decorative menu divider; a separator is not a focus target, so it needs no tab stop */}
      {/* biome-ignore lint/a11y/useAriaPropsForRole: a decorative menu divider; a separator is not a focus target, so it needs no tab stop */}
      <div className="menu-rule" role="separator" />
      <Item
        icon="logout"
        label="Sign out"
        danger
        onEnter={closeSub}
        onSelect={() => {
          onClose();
          void signOut();
        }}
      />
      <AnimatePresence>
        {sub === "teams" && (
          <SubMenu key="teams" from={rows.current.teams} label="Teams" onClose={closeSub}>
            {team ? (
              <Item icon="team" label={team} onSelect={() => pick({ name: "team" })} />
            ) : (
              <Item icon="plus" label="Start a team" onSelect={() => pick({ name: "team" })} />
            )}
          </SubMenu>
        )}
        {sub === "help" && (
          <SubMenu key="help" from={rows.current.help} label="Help" onClose={closeSub}>
            <Item
              icon="help"
              label="Ask for help"
              onSelect={() => {
                onClose();
                openGetHelp();
              }}
            />
            <Item icon="team" label="Community" disabled />
            <Item icon="bell" label="Updates" disabled />
            <Item icon="book" label="Docs" disabled />
            <Item icon="graduation" label="Guides" disabled />
            <Item icon="bug" label="Send Feedback" disabled />
            <Item icon="external" label="Terms of Service" disabled />
            <Item icon="external" label="Privacy Policy" disabled />
            <p className="menu-caption">These pages aren't published for Pemblo yet.</p>
          </SubMenu>
        )}
      </AnimatePresence>
    </RailMenu>
  );
}

/** The ? menu: Get help and Send feedback. Send feedback opens the same dialog as the account menu; where feedback
 *  is switched off, it stays greyed out with a caption. */
export function HelpMenu({ anchor, onClose }: { anchor: RefObject<HTMLElement | null>; onClose: () => void }) {
  return (
    <RailMenu anchor={anchor} label="Help" className="help-menu" onClose={onClose}>
      <Item
        icon="help"
        label="Ask for help"
        onSelect={() => {
          onClose();
          openGetHelp();
        }}
      />
      {enabled("feedback") ? (
        <Item
          icon="bug"
          label="Send feedback"
          onSelect={() => {
            onClose();
            openFeedback();
          }}
        />
      ) : (
        <>
          <Item icon="bug" label="Send feedback" disabled />
          <p className="menu-caption">Pemblo doesn't collect feedback yet.</p>
        </>
      )}
    </RailMenu>
  );
}

/** The person's spend today and their team's name, for the account menu. The spend has no backend yet, so the meter shows
 *  nothing made up; the team is the first one you are on (convex/teams.ts), none when teams are off or you are on none. */
function useAccount(): { spend: SpendToday | null; team: string | null } {
  const teams = useTeams()?.teams ?? [];
  return { spend: null, team: teams[0]?.name ?? null };
}

// ---------- The dialogs the menus open: Get help and Install Apps ----------

let showDialog: ((d: "help" | "apps") => void) | null = null;
/** Opens the Get help dialog from anywhere (the ? menu and the account menu's Help ›). */
export function openGetHelp() {
  showDialog?.("help");
}
/** Opens the reach dialog (Other ways to reach your agent): the account menu's Install Apps. */
export function openInstallApps() {
  showDialog?.("apps");
}

/** Mounted once beside the rail. A menu closes first, then its dialog opens here. */
export function ShellDialogs() {
  const [open, setOpen] = useState<"help" | "apps" | null>(null);
  const look = useAgentLook();
  useEffect(() => {
    showDialog = (d) => {
      setOpen(d);
    };
    return () => {
      showDialog = null;
    };
  }, []);
  const close = useCallback(() => setOpen(null), []);
  return (
    <>
      <AnimatePresence>
        {open === "help" && <GetHelpDialog key="get-help" agent={look.name} onClose={close} />}
      </AnimatePresence>
      {open === "apps" && (
        <ReachDialog
          agentName={look.name}
          agentSlug={look.slug}
          accent={look.accent}
          onClose={close}
          returnFocus={document.querySelector<HTMLElement>('nav.rail button[aria-label="More"]')}
        />
      )}
    </>
  );
}

/** What the agent is told, ahead of the person's question, so it answers as Split's help. */
export const HELP_PREFIX = "I need help with Pemblo: ";
/** Dialogs enter over 200ms (menus take 150ms). */
const DIALOG_IN = { ...POP_TRANSITION, duration: 0.2 } as const;

/** The Get help dialog: ask a question and your agent answers it in a new thread. */
function GetHelpDialog({ agent, onClose }: { agent: string | null; onClose: () => void }) {
  useFocusTrap();
  const pop = usePop("center");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const returnTo = useRef<Element | null>(document.activeElement);
  useEffect(() => {
    field.current?.focus();
    const back = returnTo.current;
    return () => {
      if (back instanceof HTMLElement && back.isConnected) back.focus();
    };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const ask = async () => {
    const q = text.trim();
    if (!q || busy) return;
    setBusy(true);
    const id = await startJob(HELP_PREFIX + q);
    setBusy(false);
    if (!id) return;
    onClose();
    goIfNew({ name: "job", id });
  };
  return (
    <motion.div className="help-scrim" onClick={onClose} {...FADE}>
      <motion.form
        role="dialog"
        aria-modal="true"
        aria-labelledby="get-help-title"
        className="help-dialog"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          void ask();
        }}
        {...pop}
        transition={DIALOG_IN}
      >
        <button type="button" className="help-close" aria-label="Close" onClick={onClose}>
          <TIcon name="close" size={16} />
        </button>
        <h2 id="get-help-title" className="help-title">
          Ask for help
        </h2>
        <p className="help-lead">
          Ask your question below. {agent ?? "Your Pemble"} answers it in a new thread, and checks with you before
          anything is sent or changed.
        </p>
        <textarea
          ref={field}
          className="help-field"
          aria-label="Your question"
          placeholder="What do you need help with?"
          value={text}
          maxLength={2000}
          rows={5}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void ask();
            }
          }}
        />
        <div className="help-actions">
          <button type="submit" className="help-primary" disabled={!text.trim() || busy}>
            {busy ? "Asking…" : `Ask ${agent ?? "my Pemble"}`}
          </button>
        </div>
      </motion.form>
    </motion.div>
  );
}
