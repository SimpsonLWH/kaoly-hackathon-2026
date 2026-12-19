import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Id } from "./backend/data-model";
import { AccountDeletePage } from "./account-delete-page";
import { useAgentLook } from "./agent-look";
import { YourAgent } from "./agent-settings";
import { YourPembleLive } from "./agent-settings-live";
import { api } from "./api";
import { BillingPage } from "./billing-page";
import { BrandIcon } from "./brand-icon";
import { CanDoPage } from "./can-do-page";
import { ClearData } from "./clear-data";
import { ConsentChoices } from "./consent-choices";
import { contactsOn, useContactsOn } from "./contacts-flag";
import { ContactsSettings } from "./contacts-page";
import { useInviteOn } from "./data/referrals";
import { EmailPage } from "./email-page";
import { EXTRA_SETTINGS, enabled, extrasHidden } from "./features";
import { BriefingSettings } from "./foryou";
import { type GlyphName, TIcon } from "./glyphs";
import { GoogleConnections } from "./google-connections";
import { InvitePage } from "./invite-page";
import { SavedLogins } from "./logins";
import { NotificationsPage } from "./notifications-page";
import { PrivacyFacts } from "./privacy-facts";
import { PrivacyPage } from "./privacy-page";
import { go, type SettingsSection } from "./router";
import { SchedulingPage } from "./scheduling-page";
import {
  deviceZone,
  languageOptions,
  MODE_COPY,
  RELATIONSHIPS,
  trustedProblem,
  zoneCity,
  zoneOptions,
} from "./settings-model";
import { type ManageRow, SettingsOverview } from "./settings-overview";
import { errorText, Group, RemoveButton, Row, type SettingsState, Switch, useSettings } from "./settings-parts";
import { ReachSection } from "./settings-reach";
import { SettingsSelect } from "./settings-select";
import { SharingLogPage } from "./sharing-log";
import { SharingSettings } from "./team";
import { TeamAccountAccess } from "./team-access";
import { TeamActivityPage } from "./team-joining";
import { AppearanceSettings, TeamSettings, UsageSettings } from "./team-settings";
import { onThemeChange, savedTheme, type Theme } from "./team-settings-model";
import { useTeams } from "./teams-context";
import { ToolPermissionsPage } from "./tool-permissions-page";
import { TrustedPage } from "./trusted-page";
import type { Mode, TrustedContact } from "./types";
import { Button } from "./ui";
import { YouPage } from "./you-page";
import "./settings-modal.css";
import { useFocusTrap } from "./focus-trap";

// Settings: a dialog over the app. A column of pages on the left (the first group with
// icons, a hairline, then the pages that open full screen), Apps and Theme pinned at the bottom,
// and the chosen page on the right. Esc, the dimmed backdrop and × close it. Each page has an
// address (/settings/<page>), so a link opens straight to it.

type SectionId =
  | "general"
  | "you"
  | "connected-accounts"
  | "email"
  | "notifications"
  | "privacy"
  | "trusted-contacts"
  | "scheduling"
  | "credentials"
  | "plan"
  | "delete-account"
  | "invite"
  | "agent"
  | "reach"
  | "appearance"
  | "team"
  | "contacts"
  | "shared"
  | "permissions";
type Item = { id: SectionId; label: string; icon: GlyphName };

const TOP: Item[] = [
  { id: "general", label: "General", icon: "settings" },
  { id: "connected-accounts", label: "Connected accounts", icon: "link" },
  { id: "permissions", label: "Permissions", icon: "check" },
  { id: "email", label: "Email", icon: "mail" },
  { id: "you", label: "You", icon: "user" },
  { id: "notifications", label: "Notifications", icon: "bell" },
  { id: "privacy", label: "Privacy", icon: "shield" },
  { id: "team", label: "Team", icon: "briefcase" },
  { id: "invite", label: "Invite", icon: "user" },
  { id: "shared", label: "What Pemble shared", icon: "lock" },
];
const MORE: Item[] = [
  { id: "contacts", label: "Contacts", icon: "link" },
  { id: "trusted-contacts", label: "People you trust", icon: "user" },
  { id: "scheduling", label: "Scheduling", icon: "calendar" },
  { id: "credentials", label: "Credentials", icon: "doc" },
  { id: "plan", label: "Your plan", icon: "chart" },
  { id: "agent", label: "Your Pemble", icon: "bulb" },
  { id: "delete-account", label: "Delete account", icon: "trash" },
];

// Older and shorter addresses that land on the page they now belong to.
const ALIAS: Record<string, SectionId> = {
  sharing: "general",
  briefings: "general",
  "group-texting": "notifications",
  trusted: "trusted-contacts",
  logins: "credentials",
  keys: "credentials",
  billing: "plan",
  apps: "reach",
  join: "team",
};
const PAGE_IDS = new Set<string>([...TOP, ...MORE].map((i) => i.id).concat(["reach", "appearance", "team", "shared"]));

// The pages with something real behind them. The rest still call the old server, so they stay out of the list and
// unreachable until their own step lands (docs/product/DECISIONS.md: hidden until backed).
function live(id: SectionId): boolean {
  // Pages the reference has no page for stay hidden with the extra screens (features.ts EXTRA_SETTINGS). A team invite link
  // (/settings#join=...) still opens Team, so joining keeps working.
  if (extrasHidden() && EXTRA_SETTINGS.has(id) && !(id === "team" && location.hash.startsWith("#join="))) return false;
  switch (id) {
    case "connected-accounts":
      return enabled("google-connections");
    case "permissions":
      return enabled("tool-permissions") && !enabled("can-do");
    case "notifications":
      return enabled("notification-settings");
    case "contacts":
      return enabled("contacts") && contactsOn();
    case "trusted-contacts":
      // Your Pemble holds the same table once that page is on.
      return enabled("trusted-lists") && !enabled("can-do");
    case "privacy":
      return enabled("account-export") || enabled("consent-choices") || enabled("clear-data");
    case "email":
      return enabled("email-settings");
    case "you":
      return enabled("profile");
    case "scheduling":
      return enabled("scheduling");
    // Your Pemble: its name and picture, with what it can do under them. Hidden until that page is on.
    case "agent":
      return enabled("can-do");
    case "credentials":
      return enabled("credentials");
    case "delete-account":
      return enabled("delete-account");
    case "plan":
      return enabled("billing");
    case "invite":
      return enabled("invite");
    case "team":
    case "shared":
      return enabled("team");
    case "appearance":
      return true;
    default:
      return false;
  }
}

function firstLive(): SectionId {
  return [...TOP, ...MORE].find((i) => live(i.id))?.id ?? (live("appearance") ? "appearance" : "general");
}

function resolve(name: string | undefined): SectionId {
  const id = name && PAGE_IDS.has(name) ? (name as SectionId) : name ? ALIAS[name] : undefined;
  // The old Permissions and trusted addresses open Your Pemble when that page has taken their place.
  if ((id === "permissions" || id === "trusted-contacts") && !live(id) && live("agent")) return "agent";
  return id && live(id) ? id : firstLive();
}

function sectionFromHash(): SectionId {
  const h = location.hash.slice(1);
  if (h.startsWith("join=")) return resolve("team");
  return resolve(h);
}

// A section named by the route wins; the hash is used otherwise.
function sectionFor(route?: SettingsSection): SectionId {
  return route ? resolve(route) : sectionFromHash();
}

const THEME_LABEL: Record<Theme, string> = { system: "System", light: "Light", dark: "Dark" };

const HEAD: Record<SectionId, { title: string; lede?: string }> = {
  general: { title: "General", lede: "General preferences for your Pemble." },
  "connected-accounts": {
    title: "Connected accounts",
    lede: "Choose what Pemblo can use from each Google account.",
  },
  you: { title: "You", lede: "What your Pemble knows about you." },
  email: { title: "Email", lede: "How your Pemble drafts emails for you, and how it signs them." },
  notifications: { title: "Notifications", lede: "Choose what you hear about, and where it's delivered." },
  privacy: { title: "Privacy", lede: "Your data, your choices, and a fresh start." },
  "trusted-contacts": {
    title: "People you trust",
    lede: "People here are trusted in group threads. Add the people you work with most.",
  },
  scheduling: { title: "Scheduling", lede: "Set how your Pemble reads your calendar and books time for you." },
  credentials: {
    title: "Credentials",
    lede: "Saved sign-ins and API keys your Pemble can use. Keys are never shown back to it.",
  },
  plan: { title: "Your plan" },
  invite: { title: "Invite", lede: "Bring a friend to Pemblo." },
  "delete-account": {
    title: "Delete account",
    lede: "Erase your account and everything your Pemble holds about you.",
  },
  agent: { title: "Your Pemble" },
  reach: { title: "Apps", lede: "Other ways to reach your Pemble." },
  appearance: { title: "Theme", lede: "How Pemblo looks on this browser." },
  team: { title: "Team" },
  contacts: {
    title: "Contacts",
    lede: "The people whose Pembles can ask yours, and the ones yours can ask.",
  },
  shared: { title: "What your Pemble shared" },
  permissions: {
    title: "Permissions",
    lede: "Anything that sends or posts waits for your Go, unless you allow it here. Revoke puts it back to asking.",
  },
};

// The pages behind a › in the dialog leave it for a page of their own
// (a centred card on the page). People you trust and Scheduling stay in the dialog with the page list beside them.
const FULL_PAGES = new Set<SectionId>(["credentials", "plan", "agent", "delete-account", "scheduling"]);

export function Settings(props: {
  section?: SettingsSection;
  accountId?: string;
  activityTeamId?: string;
  /** The Team page itself, before you are on a team: it always shows Team, even while that Settings page is hidden. */
  teamHome?: boolean;
}) {
  const section = props.teamHome ? "team" : sectionFor(props.section);
  // An address that names a page this one doesn't show (switched off, or an older name) takes the address of the page it does show, so
  // reload, Back and a shared link all agree with the screen.
  useEffect(() => {
    if (props.section && props.section !== section) history.replaceState(null, "", `/settings/${section}`);
  }, [props.section, section]);
  // /settings on its own is one page of cards; every address with a page name keeps that page.
  if (!props.section && !location.hash) return <SettingsOverviewPage />;
  return FULL_PAGES.has(section) ? (
    <SettingsFullPage section={section} />
  ) : (
    <SettingsDialog
      section={section}
      named={props.section !== undefined}
      accountId={props.accountId}
      activityTeamId={props.activityTeamId}
    />
  );
}

const MANAGE: { id: SectionId; title: string; detail: string }[] = [
  { id: "you", title: "Profile", detail: "What your Pemble knows about you." },
  { id: "agent", title: "Your Pemble", detail: "Its name, picture, and what it can do." },
  { id: "trusted-contacts", title: "People you trust", detail: "Trusted in group threads." },
  { id: "scheduling", title: "Scheduling", detail: "How your Pemble reads your calendar and books time." },
  { id: "credentials", title: "Credentials", detail: "Saved sign-ins and API keys." },
  { id: "plan", title: "Your plan", detail: "Plan and billing." },
];

function SettingsOverviewPage() {
  // Only the older approval default (Your Pemble's page off) still reads the old settings document; every other card is live.
  const state = useSettings(!enabled("can-do"));
  const manage: ManageRow[] = MANAGE.filter((m) => live(m.id)).map((m) => ({
    ...m,
    id: m.id as SettingsSection,
  }));
  return (
    <SettingsOverview
      state={state}
      manage={manage}
      showDelete={live("delete-account")}
      showEmail={live("email")}
      showNotifications={live("notifications")}
      accounts={live("connected-accounts") ? <GoogleConnections /> : null}
    />
  );
}

// A › page on its own: the agent page is its own layout; the others are one centred card.
function SettingsFullPage({ section }: { section: SectionId }) {
  const state = useSettings(false);
  const head = HEAD[section];
  return (
    <div className={`settings-page${section === "agent" ? " settings-page-agent" : ""}`}>
      {section === "agent" ? (
        <YourPembleLive>{enabled("can-do") && <CanDoPage />}</YourPembleLive>
      ) : (
        <section
          className={`settings-sheet${section === "scheduling" ? " settings-sheet-cards" : ""}`}
          aria-labelledby="settings-sheet-title"
        >
          <header className="settings-head">
            <h1 id="settings-sheet-title" className="settings-title">
              {head.title}
            </h1>
            {head.lede && <p className="settings-lede">{head.lede}</p>}
          </header>
          <SectionContent section={section} state={state} />
        </section>
      )}
    </div>
  );
}

function SettingsDialog(props: { section: SectionId; named: boolean; accountId?: string; activityTeamId?: string }) {
  useFocusTrap();
  const reduce = useReducedMotion();
  // The Team row shows once teams are switched on for this person (the teams read answers instead of refusing).
  const teamsOn = useTeams() !== null;
  const inviteOn = useInviteOn();
  const dialog = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<SectionId>(props.section);
  // On a phone Settings is a list first; picking a row drills into it and Back returns to the list.
  const [drilled, setDrilled] = useState(props.named);
  // True while the list's history entry sits just behind this section, so Back can step onto it.
  const pushed = useRef(false);
  useContactsOn();
  const state = useSettings(false);
  // The row shows the theme as it is now: the Theme page changes it while this menu stays open.
  const theme: Theme = useSyncExternalStore(onThemeChange, savedTheme);
  const close = () => go({ name: "home" });
  // A page that stays in the dialog swaps in place; a › page leaves the dialog for its own address, so
  // Back comes back to the dialog.
  const choose = (id: SectionId) => {
    // Team again, from one account's access screen, goes back to the Team page.
    if (id === "team" && (props.accountId || props.activityTeamId)) return go({ name: "team" });
    if (FULL_PAGES.has(id)) return go({ name: "settings", section: id });
    setSection(id);
    // The first step in from the list is a history entry, so the browser's Back returns to the list.
    if (drilled) history.replaceState(null, "", `/settings/${id}`);
    else {
      history.pushState(null, "", `/settings/${id}`);
      pushed.current = true;
    }
    setDrilled(true);
    dialog.current?.querySelector<HTMLElement>(".settings-body")?.scrollTo({ top: 0 });
  };
  // The in-app Back does what the browser's Back does when the list is one step behind; otherwise (a link
  // straight into a section) it swaps the address for the list, so a refresh doesn't drill in again.
  const backToList = () => {
    if (pushed.current) return history.back();
    history.replaceState(null, "", "/settings");
    setDrilled(false);
  };
  // A new address while the dialog is open (the account menu's Apps, say) shows that page.
  useEffect(() => {
    setSection(props.section);
    setDrilled(props.named);
  }, [props.section, props.named]);
  // Back from a section to the bare address is the list again.
  useEffect(() => {
    const onPop = () => {
      const m = /^\/settings\/([a-z-]+)/.exec(location.pathname);
      setDrilled(m !== null);
      if (!m) pushed.current = false;
      if (m) setSection(sectionFor(m[1] as SettingsSection));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    // Closing returns focus to the control that opened Settings, if it is still on the page.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.current?.focus();
    return () => {
      requestAnimationFrame(() => {
        const now = document.activeElement;
        if (opener?.isConnected && (!now || now === document.body)) opener.focus();
      });
    };
  }, []);

  // Escape closes the dialog, but only when no menu is open over it: a menu closes itself on the same key, and one press
  // should take away only the top layer.
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && !document.querySelector('[role="menu"]')) {
      e.preventDefault();
      close();
    }
  };
  const head = HEAD[section];
  const fade = reduce ? { duration: 0 } : { duration: 0.18, ease: [0.23, 1, 0.32, 1] as const };

  return (
    <div className="settings-root">
      <motion.div
        className="settings-scrim"
        aria-hidden="true"
        onClick={close}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={fade}
      />
      <motion.div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        tabIndex={-1}
        className="settings-modal"
        data-drill={drilled ? "section" : "list"}
        onKeyDown={onKey}
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={fade}
      >
        <button type="button" className="settings-close" aria-label="Close settings" onClick={close}>
          <TIcon name="close" size={18} />
        </button>
        <nav className="settings-nav" aria-label="Settings">
          <p className="settings-nav-caps">Settings</p>
          {TOP.filter(
            (i) => live(i.id) && ((i.id !== "team" && i.id !== "shared") || teamsOn) && (i.id !== "invite" || inviteOn),
          ).map((i) => (
            <NavItem key={i.id} item={i} on={section === i.id} onPick={choose} />
          ))}
          {MORE.some((i) => live(i.id)) && <div className="settings-nav-rule" role="presentation" />}
          {MORE.filter((i) => live(i.id)).map((i) => (
            <NavItem key={i.id} item={i} on={section === i.id} onPick={choose} chevron={FULL_PAGES.has(i.id)} />
          ))}
          <div className="settings-nav-pins">
            {live("reach") && (
              <button
                type="button"
                className={`settings-pin${section === "reach" ? " on" : ""}`}
                onClick={() => choose("reach")}
              >
                <span className="settings-pin-label">
                  <TIcon name="download" size={16} />
                  Apps
                </span>
                <span className="settings-pin-glyphs" aria-hidden="true">
                  <BrandIcon name="apple" size={14} mode="mono" />
                </span>
              </button>
            )}
            {live("appearance") && (
              <button
                type="button"
                className={`settings-pin${section === "appearance" ? " on" : ""}`}
                onClick={() => choose("appearance")}
              >
                <span className="settings-pin-label">
                  <TIcon name="monitor" size={16} />
                  Theme
                </span>
                <span className="settings-pin-value">{THEME_LABEL[theme]}</span>
              </button>
            )}
          </div>
        </nav>
        <div className="settings-body">
          <button type="button" className="settings-back" onClick={backToList}>
            <TIcon name="chevronRight" size={16} className="settings-back-icon" />
            Settings
          </button>
          <header className="settings-head">
            <h2 className="settings-title">{head.title}</h2>
            {head.lede && <p className="settings-lede">{head.lede}</p>}
          </header>
          <SectionContent
            section={section}
            state={state}
            accountId={props.accountId}
            activityTeamId={props.activityTeamId}
          />
        </div>
      </motion.div>
    </div>
  );
}

function NavItem(props: { item: Item; on: boolean; onPick: (id: SectionId) => void; chevron?: boolean }) {
  const { item } = props;
  return (
    <button
      type="button"
      className={`settings-nav-item${props.on ? " on" : ""}`}
      aria-current={props.on ? "page" : undefined}
      onClick={() => props.onPick(item.id)}
    >
      <TIcon name={item.icon} size={16} />
      <span className="settings-nav-label">{item.label}</span>
      {props.chevron && <TIcon name="chevronRight" size={14} className="settings-nav-chev" />}
    </button>
  );
}

// Pages that load and save on their own take no settings document.
function SectionContent(props: {
  section: SectionId;
  state: SettingsState;
  accountId?: string;
  activityTeamId?: string;
}) {
  const { section, state } = props;
  switch (section) {
    case "connected-accounts":
      return <GoogleConnections />;
    case "permissions":
      return <ToolPermissionsPage embedded />;
    case "trusted-contacts":
      return <TrustedPage />;
    case "credentials":
      return <SavedLogins />;
    case "plan":
      return enabled("billing") ? <BillingPage /> : <UsageSettings />;
    case "privacy":
      return (
        <>
          {enabled("account-export") && <PrivacyPage />}
          {enabled("consent-choices") && <ConsentChoices />}
          {enabled("consent-choices") && <PrivacyFacts />}
          {enabled("clear-data") && <ClearData />}
        </>
      );
    case "delete-account":
      return <AccountDeletePage />;
    case "invite":
      return <InvitePage />;
    case "agent":
      return <YourAgent />;
    case "appearance":
      return <AppearanceSettings />;
    case "team":
      if (props.activityTeamId) return <TeamActivityPage teamId={props.activityTeamId as Id<"teams">} />;
      return props.accountId ? <TeamAccountAccess id={props.accountId} /> : <TeamSettings />;
    case "contacts":
      return <ContactsSettings />;
    case "shared":
      return <SharingLogPage />;
    case "reach":
      return <ReachSection />;
    case "scheduling":
      return <SchedulingPage />;
    case "notifications":
      return <NotificationsPage />;
    case "email":
      return <EmailPage />;
    case "you":
      return <YouPage />;
  }
  if (!state.doc) {
    return state.problem ? (
      <p className="problem" role="alert">
        {state.problem}
      </p>
    ) : (
      <p className="empty">Loading…</p>
    );
  }
  return (
    <>
      <SettingsPage id={section} state={state} />
      {state.problem && (
        <p className="problem" role="alert">
          {state.problem}
        </p>
      )}
    </>
  );
}

function SettingsPage({ id, state }: { id: "general" | "trusted-contacts" | "scheduling"; state: SettingsState }) {
  switch (id) {
    case "general":
      return (
        <>
          <GeneralSettings state={state} />
          <PermissionSettings state={state} />
          <BriefingSettings />
          <SharingSettings />
        </>
      );
    case "trusted-contacts":
      return <TrustedSettings />;
  }
}

function GeneralSettings({ state }: { state: SettingsState }) {
  const g = (state.doc as NonNullable<SettingsState["doc"]>).general;
  const device = deviceZone();
  return (
    <section className="settings-group" aria-label="Time, language and tabs">
      <div className="settings-card">
        <Row label="Time zone" detail="Used for time references.">
          <SettingsSelect
            label="Time zone"
            value={g.timeZone}
            options={zoneOptions(g.timeZone).map((z) => ({ value: z, label: zoneCity(z) }))}
            onChange={(timeZone) => state.save({ general: { timeZone } })}
          />
        </Row>
        {device !== g.timeZone && (
          <Row label="This device's time zone" detail={zoneCity(device)}>
            <Button kind="text" onClick={() => state.save({ general: { timeZone: device } })}>
              Use it
            </Button>
          </Row>
        )}
        <Row label="Language" detail="Automatic follows the language of your device.">
          <SettingsSelect
            label="Language"
            value={g.language}
            options={languageOptions(g.language)}
            onChange={(language) => state.save({ general: { language } })}
          />
        </Row>
        <Row label="Show Team in the sidebar" detail="Show the Team tab in your sidebar.">
          <Switch
            label="Show Team in the sidebar"
            on={g.showTeamTab}
            onChange={(showTeamTab) => state.save({ general: { showTeamTab } })}
          />
        </Row>
      </div>
    </section>
  );
}

// The agent's name for the copy that names it; "your agent" until it loads (or if it can't).
function useAgentName(): string {
  const look = useAgentLook();
  return look.named ? look.name : "your Pemble";
}

function PermissionSettings({ state }: { state: SettingsState }) {
  const p = (state.doc as NonNullable<SettingsState["doc"]>).permissions;
  const groups: { value: typeof p.group; title: string; detail: string }[] = [
    {
      value: "creator",
      title: "Threads you start",
      detail: "Anyone in a thread you started can ask. Other group threads are Balanced.",
    },
    {
      value: "trusted",
      title: "Only people you trust",
      detail: "A thread runs on Auto only when everyone in it is a trusted contact. Otherwise it's Strict.",
    },
    {
      value: "untrusted",
      title: "Anyone not on your trusted list",
      detail: "Balanced when someone in the thread isn't a trusted contact. Auto when everyone is.",
    },
  ];
  const agent = useAgentName();
  return (
    <>
      <header className="settings-subhead">
        <h2 className="settings-title">Permissions and access</h2>
        <p className="settings-lede">
          Set who can invoke {agent} in group threads and when {agent} asks for your approval. Group thread defaults
          apply when a thread is created, and you can change them in each thread.
        </p>
      </header>
      <Group title={`Threads with ${agent}`}>
        <Row
          label="Default for your own threads"
          detail={`Used for threads with just you and ${agent}. ${MODE_COPY[p.oneToOne].detail}`}
        >
          <SettingsSelect
            label="Default for your own threads"
            icon={<TIcon name="shield" size={16} />}
            value={p.oneToOne}
            options={(["auto", "balanced", "strict"] as Mode[]).map((m) => ({ value: m, label: MODE_COPY[m].label }))}
            onChange={(oneToOne) => state.save({ permissions: { oneToOne: oneToOne as Mode } })}
          />
        </Row>
      </Group>
      <Group title="Group threads">
        <div className="choice-list" role="radiogroup" aria-label="Group threads default">
          {groups.map((g) => (
            <button
              key={g.value}
              type="button"
              role="radio"
              aria-checked={p.group === g.value}
              className={`choice${p.group === g.value ? " on" : ""}`}
              onClick={() => state.save({ permissions: { group: g.value } })}
            >
              <span className="settings-label">{g.title}</span>
              <span className="row-detail">{g.detail}</span>
            </button>
          ))}
        </div>
      </Group>
    </>
  );
}

function TrustedSettings() {
  const [contacts, setContacts] = useState<TrustedContact[] | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [relationship, setRelationship] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    api
      .trusted()
      .then((r) => setContacts(r.contacts))
      .catch((err: unknown) => setProblem(errorText(err)));
  }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const wrong = trustedProblem(name, email);
    if (wrong) {
      setProblem(wrong);
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const c = await api.addTrusted({ name: name.trim(), email: email.trim(), relationship: relationship.trim() });
      setContacts((list) => [...(list ?? []), c]);
      setName("");
      setEmail("");
      setRelationship("");
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(c: TrustedContact) {
    const before = contacts;
    setContacts((list) => list?.filter((x) => x.id !== c.id) ?? list);
    setProblem(null);
    try {
      await api.removeTrusted(c.id);
    } catch (err) {
      setContacts(before);
      setProblem(errorText(err));
    }
  }

  return (
    <>
      <Group title="People">
        {contacts === null && !problem && <p className="empty">Loading…</p>}
        {contacts?.length === 0 && (
          <p className="empty">No trusted contacts yet. Add the people you work with most, below.</p>
        )}
        {contacts?.map((c) => (
          <div className="trusted-row" key={c.id}>
            <div className="settings-row-text">
              <span className="settings-label">{c.name}</span>
              <span className="row-detail">
                {c.email}
                {c.relationship ? ` · ${c.relationship}` : ""}
              </span>
            </div>
            <RemoveButton label={`Remove ${c.name}`} onClick={() => void remove(c)} />
          </div>
        ))}
      </Group>
      <form className="trusted-form email-form" onSubmit={add} aria-label="Add a trusted contact">
        <input
          aria-label="Name"
          placeholder="Name"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          aria-label="Email"
          placeholder="Email"
          type="email"
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          aria-label="Relationship"
          placeholder="Relationship, for example Client"
          maxLength={40}
          list="relationship-options"
          value={relationship}
          onChange={(e) => setRelationship(e.target.value)}
        />
        <datalist id="relationship-options">
          {RELATIONSHIPS.map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
        <Button kind="glass" type="submit" disabled={busy}>
          {busy ? "Adding…" : "Add trusted contact"}
        </Button>
      </form>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
