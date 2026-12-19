import type { ReactNode } from "react";
import { useAgentLook } from "./agent-look";
import { START_LABEL } from "./can-do-model";
import { type StartMode, useApprovalDefaults } from "./data/approval-defaults";
import { useEmailSettings } from "./data/email-settings";
import { useLanguageSetting, useShowTeamTabSetting } from "./data/general-settings";
import { useNotificationSettings } from "./data/notification-settings";
import { useTimeZoneSetting } from "./data/time-zone-setting";
import { SIGN_PATCH, type SignWhen, signWhen } from "./email-chat-model";
import { enabled } from "./features";
import { type GlyphName, TIcon } from "./glyphs";
import { DEFAULT_BRIEF, THRESHOLDS, type Threshold } from "./notification-model";
import { go, type SettingsSection } from "./router";
import { deviceZone, MODE_COPY, zoneCity, zoneOptions } from "./settings-model";
import { errorText, type SettingsState, Switch } from "./settings-parts";
import { SettingsSelect } from "./settings-select";
import { useTeams } from "./teams-context";
import type { Mode } from "./types";
import "./settings-overview.css";

// /settings: one page of cards, the way the approved reference lays it out. General, Permissions and access, Delete
// account, Connected accounts, then Manage: a row for each page that has its own address (/settings/<page>).
// Measured sizes live in settings-overview.css.

export type ManageRow = { id: SettingsSection; title: string; detail: string };

function Card(props: { title: string; lede?: string; children?: ReactNode; id?: string }) {
  return (
    <section className="so-card" aria-labelledby={props.id ? `so-${props.id}` : undefined}>
      <h3 className="so-card-title" id={props.id ? `so-${props.id}` : undefined}>
        {props.title}
      </h3>
      {props.lede && <p className="so-card-lede">{props.lede}</p>}
      {props.children && <div className="so-card-body">{props.children}</div>}
    </section>
  );
}

function Row(props: { label: string; detail?: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <div className="so-row">
      <div className="so-row-text">
        <span className="so-row-label">
          {props.icon && (
            <span className="so-row-icon" aria-hidden="true">
              {props.icon}
            </span>
          )}
          {props.label}
        </span>
        {props.detail && <span className="so-row-detail">{props.detail}</span>}
      </div>
      <div className="so-row-control">{props.children}</div>
    </div>
  );
}

const MODES: Mode[] = ["auto", "balanced", "strict"];

export function SettingsOverview(props: {
  state: SettingsState;
  manage: ManageRow[];
  showDelete: boolean;
  /** The Email card, when email settings are on. */
  showEmail?: boolean;
  /** The Notifications card, when notification settings are on. */
  showNotifications?: boolean;
  /** The Connected accounts page, when it is on. */
  accounts: ReactNode;
}) {
  const { state } = props;
  const look = useAgentLook();
  const agent = look.named ? look.name : "your AI employee";
  const doc = state.doc;
  return (
    <div className="so-page">
      <div className="so-col">
        <header className="so-head">
          <h1 className="so-title">Settings</h1>
          <p className="so-sub">Manage your account, preferences, and connected services.</p>
        </header>
        <GeneralCard agent={agent} />
        <PermissionsCard state={state} agent={agent} />
        {props.showDelete && (
          <Card title="Delete account" lede="Erase your account and everything your AI employee holds about you.">
            <button
              type="button"
              className="so-button so-button-danger"
              onClick={() => go({ name: "settings", section: "delete-account" })}
            >
              Delete account
            </button>
          </Card>
        )}
        {props.accounts && (
          <Card
            title="Connected accounts"
            lede="Connect your account to enable email, calendar, and drive features."
            id="accounts"
          >
            {props.accounts}
          </Card>
        )}
        {props.manage.length > 0 && (
          <Card title="Manage" lede="Profile, assistant, scheduling, credentials, and billing.">
            <ul className="so-manage">
              {props.manage.map((m) => (
                <li key={m.id}>
                  <a
                    className="so-manage-row"
                    href={`/settings/${m.id}`}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                      e.preventDefault();
                      go({ name: "settings", section: m.id });
                    }}
                  >
                    <span className="so-manage-text">
                      <span className="so-manage-title">{m.title}</span>
                      <span className="so-manage-detail">{m.detail}</span>
                    </span>
                    <TIcon name="chevronRight" size={16} className="so-manage-chev" />
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {props.showEmail && <EmailCard agent={agent} />}
        {props.showNotifications && <NotificationsCard agent={agent} />}
        {state.problem && doc && (
          <p className="so-problem" role="alert">
            {errorText(state.problem)}
          </p>
        )}
      </div>
    </div>
  );
}

// The reference's Language options, each in its own language. The codes are what users.setLanguage takes (convex/lib/replyLanguage.ts).
export const LANGUAGE_OPTIONS: { value: string; label: string }[] = [
  { value: "auto", label: "Automatic" },
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
  { value: "ja", label: "日本語" },
  { value: "es", label: "Español" },
  { value: "de", label: "Deutsch" },
  { value: "pt-BR", label: "Português (BR)" },
  { value: "ko", label: "한국어" },
  { value: "it", label: "Italiano" },
  { value: "zh-Hans", label: "简体中文" },
];

export const TEAM_TAB_NOTE = "The Team tab is always shown while you're a member of a team.";

// General, on the server: the time zone (users.setTimezone), the language the AI employee replies in (users.setLanguage) and whether the
// rail shows Team while you are on no team (users.setShowTeamTab). Show Team tab is offered only where teams are on for you.
function GeneralCard({ agent }: { agent: string }) {
  const { zone, problem, change } = useTimeZoneSetting();
  const lang = useLanguageSetting();
  const teamTab = useShowTeamTabSetting();
  const teams = useTeams();
  const onATeam = (teams?.teams.length ?? 0) > 0;
  const device = deviceZone();
  return (
    <Card title="General" lede="General preferences for your AI employee.">
      {zone === undefined ? (
        <p className="so-sub">Loading…</p>
      ) : (
        <>
          <Row label="Time zone" detail="Used for time references.">
            <SettingsSelect
              label="Time zone"
              value={zone}
              options={zoneOptions(zone).map((z) => ({ value: z, label: zoneCity(z) }))}
              onChange={change}
            />
          </Row>
          {device !== zone && (
            <Row label="This device's time zone" detail={zoneCity(device)}>
              <button type="button" className="so-button" onClick={() => change(device)}>
                Use it
              </button>
            </Row>
          )}
          {lang.language !== undefined && (
            <Row
              label="Language"
              detail={`The language ${agent} replies in. With Automatic, ${agent} replies in the language you write in.`}
            >
              <SettingsSelect
                label="Language"
                value={lang.language}
                options={LANGUAGE_OPTIONS}
                onChange={lang.change}
              />
            </Row>
          )}
          {teams && teamTab.on !== undefined && (
            <Row label="Show Team tab" detail={TEAM_TAB_NOTE}>
              <Switch label="Show Team tab" on={onATeam || teamTab.on} disabled={onATeam} onChange={teamTab.change} />
            </Row>
          )}
        </>
      )}
      {[problem, lang.problem, teamTab.problem].filter(Boolean).map((p) => (
        <p key={p} className="so-problem" role="alert">
          {p}
        </p>
      ))}
    </Card>
  );
}

function PermissionsCard({ state, agent }: { state: SettingsState; agent: string }) {
  const live = enabled("can-do");
  const p = state.doc?.permissions;
  // The older approval default still reads the old settings document; the live rows (can-do on) do not.
  if (!live && !p) return null;
  return (
    <Card
      title="Permissions and access"
      lede={`Set who can invoke ${agent} in group threads and when ${agent} asks for your approval. Group thread defaults apply when a thread is created, and you can change them in each thread.`}
    >
      {live || !p ? (
        <LiveApprovals agent={agent} />
      ) : (
        <>
          <h4 className="so-group-label">Threads with {agent}</h4>
          <Row
            label="Approval default"
            detail={`Used for threads with just you and ${agent}. ${MODE_COPY[p.oneToOne].detail}`}
          >
            <SettingsSelect
              label="Approval default"
              icon={<TIcon name={MODE_ICON[p.oneToOne]} size={16} />}
              value={p.oneToOne}
              options={MODES.map((m) => ({ value: m, label: MODE_COPY[m].label }))}
              onChange={(oneToOne) => state.save({ permissions: { oneToOne: oneToOne as Mode } })}
            />
          </Row>
        </>
      )}
    </Card>
  );
}

const MODE_ICON = { auto: "check", balanced: "shield", strict: "lock" } as const;
const START_OPTIONS = (modes: StartMode[]) => modes.map((m) => ({ value: m, label: START_LABEL[m] }));

// How a new chat starts, saved on the server: one for chats started for you, and three for group chats.
function LiveApprovals({ agent }: { agent: string }) {
  const { value: d, problem, onChange } = useApprovalDefaults();
  if (!d) return <p className="so-sub">{problem ?? "Loading…"}</p>;
  const pick = (id: "createdThreads" | "trustedContactsOnly" | "someoneNotTrusted", label: string, icon: GlyphName) => (
    <Row label={label} icon={<TIcon name={icon} size={16} />}>
      <SettingsSelect
        label={label}
        icon={<TIcon name={MODE_ICON[d[id]]} size={16} />}
        value={d[id]}
        options={START_OPTIONS(["auto", "balanced", "strict"])}
        onChange={(m) => void onChange({ [id]: m as StartMode })}
      />
    </Row>
  );
  return (
    <>
      <h4 className="so-group-label">Threads with {agent}</h4>
      <div className="so-rows">
        <Row
          label="Approval default"
          // Ours applies only to the threads the AI employee starts for you (convex/lib/approvalDefaults.ts, ownThreads); group threads have
          // their own rows below, so the reference's "approval safeguard in group threads" would not be true here.
          detail={`Used for threads with just you and ${agent} that ${agent} starts for you.`}
        >
          <SettingsSelect
            label="Approval default"
            icon={<TIcon name={MODE_ICON[d.ownThreads]} size={16} />}
            value={d.ownThreads}
            options={START_OPTIONS(["auto", "strict"])}
            onChange={(m) => void onChange({ ownThreads: m as "auto" | "strict" })}
          />
        </Row>
      </div>
      <h4 className="so-group-label">Group threads</h4>
      <div className="so-rows">
        {pick("createdThreads", "Threads you create", "chat")}
        {pick("trustedContactsOnly", "Only trusted contacts", "check")}
        {pick("someoneNotTrusted", "Someone isn't a trusted contact", "team")}
      </div>
      {problem && <p className="so-problem">{problem}</p>}
    </>
  );
}

const SIGN_OPTIONS: { value: SignWhen; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "new", label: "New emails" },
  { value: "both", label: "New emails and replies" },
];

function EmailCard({ agent }: { agent: string }) {
  const { settings: e, problem, change } = useEmailSettings();
  return (
    <Card title="Email" lede={`How ${agent} drafts emails for you, and how it signs them.`}>
      {!e ? (
        <p className="so-sub">{problem ?? "Loading…"}</p>
      ) : (
        <>
          <h4 className="so-group-label">Emails {agent} drafts for you</h4>
          <Row label="Add a sign-off" detail={`Shown at the bottom of emails ${agent} writes.`}>
            <SettingsSelect
              label="Add a sign-off"
              value={signWhen(e)}
              options={
                signWhen(e) === "replies"
                  ? [...SIGN_OPTIONS, { value: "replies", label: "Replies only" }]
                  : SIGN_OPTIONS
              }
              onChange={(when) => void change(SIGN_PATCH[when as SignWhen])}
            />
          </Row>
          <Row label="Show drafts in your inbox" detail="Drafts appear next to your mail for review.">
            <Switch
              label="Show drafts in your inbox"
              on={e.showDrafts}
              onChange={(showDrafts) => void change({ showDrafts })}
            />
          </Row>
          <button type="button" className="so-link" onClick={() => go({ name: "settings", section: "email" })}>
            See a sample email and more options
          </button>
        </>
      )}
      {problem && e && <p className="so-problem">{problem}</p>}
    </Card>
  );
}

function NotificationsCard({ agent }: { agent: string }) {
  const { settings: n, problem, busy, answer, alerts, costAlerts } = useNotificationSettings();
  return (
    <Card title="Notifications" lede={`What ${agent} sends you, and how much of it.`}>
      {!n ? (
        <p className="so-sub">{problem ?? "Loading…"}</p>
      ) : (
        <>
          <h4 className="so-group-label">Working with {agent}</h4>
          <Row label="Send a morning brief" detail="A short summary of your day.">
            <Switch
              disabled={busy}
              label="Send a morning brief"
              on={n.brief !== null}
              onChange={(on) => void answer("brief", on ? DEFAULT_BRIEF : "no")}
            />
          </Row>
          <Row label="Send me alerts for" detail="The rest stays in the app.">
            <SettingsSelect
              label="Send me alerts for"
              value={n.alerts.threshold}
              options={THRESHOLDS}
              onChange={(threshold) => void alerts({ threshold: threshold as Threshold })}
            />
          </Row>
          <Row
            label="Warn me about routines using far more credits than usual"
            detail="One note a day for each routine."
          >
            <Switch
              disabled={busy}
              label="Warn me about routines using far more credits than usual"
              on={n.costAlerts !== false}
              onChange={(on) => void costAlerts(on)}
            />
          </Row>
          <button type="button" className="so-link" onClick={() => go({ name: "settings", section: "notifications" })}>
            See what each alert looks like
          </button>
        </>
      )}
      {problem && n && <p className="so-problem">{problem}</p>}
    </Card>
  );
}
