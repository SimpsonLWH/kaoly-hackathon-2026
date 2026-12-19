import { useRef } from "react";
import { useAgentLook } from "./agent-look";
import { useNotificationSettings } from "./data/notification-settings";
import {
  CHANNELS,
  channelsOf,
  DEFAULT_APPROVAL,
  DEFAULT_BRIEF,
  DEFAULT_SCHEDULING,
  IMPORTANT_LABEL,
  LEVELS,
  type Level,
  type NotificationSettings,
  reachLine,
  SOURCES,
  settingWords,
  spanOf,
  THRESHOLDS,
  type Threshold,
} from "./notification-model";
import {
  type NotificationChange,
  notificationsReply,
  notificationsSummary,
  snapshot,
  spanWords,
} from "./notifications-chat-model";
import { type ApplyResult, PageSummary, TalkToPage, useVisibleChange } from "./page-talk";
import { TEXT_AVAILABLE } from "./routine-page-model";
import { Group, Row, Switch } from "./settings-parts";
import { Segmented } from "./ui";
import "./notifications-page.css";

// Notifications: a sample of what reaches you, as it is set (the morning brief, an alert of each kind with the ways it arrives, the
// quiet hours), and two controls. Everything else is changed by talking to your AI employee, and the sample shows the result. The last
// change can be undone for an hour.

const SAMPLE_BRIEF: Record<string, string> = {
  calendar: "Three meetings today, the first at 10:00.",
  deadlines: "The Northwind proposal is due on Friday.",
  open_loops: "Still waiting on Priya for the budget.",
  email: "Two emails need a reply.",
};
const SAMPLE_ALERT: Record<Level, string> = {
  watch: "Priya's replies have slowed down this week.",
  important: "Priya moved Thursday's review to 2pm.",
  urgent: "The Northwind invoice payment didn't go through.",
};
const LEVELS_SHOWN: Record<Threshold, Level[]> = {
  all: ["watch", "important", "urgent"],
  important: ["important", "urgent"],
  urgent: ["urgent"],
};

export function NotificationsPage() {
  const hook = useNotificationSettings();
  const { settings: s, problem, busy, answer, email, costAlerts, autowork, alerts, undo } = hook;
  const look = useAgentLook();
  const visible = useVisibleChange();
  // What the settings are right now, for checking a proposal when you say yes.
  const latest = useRef(s);
  latest.current = s;
  if (!s) return <NotificationsSkeleton />;
  // A change from the chat lands where you can see it: the control or sample scrolls into view, changes and lights.
  const apply = async (changes: NotificationChange[]): Promise<ApplyResult> => {
    // Only what the proposal changes, and only if it still holds what you were shown; otherwise it is asked again.
    const now = latest.current;
    if (now && changes.some((c) => c.from !== undefined && c.from !== snapshot(c.make, now))) return "stale";
    let done = 0;
    for (const c of changes) {
      const ok = await visible.change({ row: c.row }, () => {
        const m = c.make;
        if (m.k === "answer") return answer(m.question, m.value);
        if (m.k === "alerts") return alerts(m.patch);
        if (m.k === "email") return email(m.on);
        return autowork(m.next);
      });
      if (!ok) return done > 0 ? "partial" : "failed";
      done++;
    }
  };
  const lit = (row: string) => visible.lit.row === row;
  return (
    <div className="notifications">
      <PageSummary slug={look.slug}>{notificationsSummary(s)}</PageSummary>
      <TalkToPage<NotificationChange>
        name={look.name}
        reply={(said) => notificationsReply(said, s)}
        apply={apply}
        onApplied={visible.settle}
      />
      {s.undo && (
        <p className="lead">
          You changed {settingWords(s.undo.setting)}.{" "}
          <button type="button" className="text-action" onClick={() => void undo()}>
            Undo
          </button>
        </p>
      )}
      <BriefSample s={s} flash={lit("brief")} />
      <AlertSample s={s} flash={lit("alert")} />
      <ExtrasSample s={s} flash={lit("extras")} />
      <Group title="Settings">
        <Row label="Send a morning brief">
          <Switch
            disabled={busy}
            label="Send a morning brief"
            on={s.brief !== null}
            onChange={(on) => void answer("brief", on ? DEFAULT_BRIEF : "no")}
          />
        </Row>
        <Row
          rowId="alert-threshold"
          flash={lit("alert-threshold")}
          label="Send me alerts for"
          detail="The rest stays in the app."
        >
          <Segmented
            id="alert-threshold"
            value={s.alerts.threshold}
            options={THRESHOLDS}
            onChange={(threshold: Threshold) => void alerts({ threshold })}
          />
        </Row>
        <Row
          label="Warn me when a routine uses far more credits than usual"
          detail="You get one note a day for each routine."
        >
          <Switch
            disabled={busy}
            label="Warn me when a routine uses far more credits than usual"
            on={s.costAlerts !== false}
            onChange={(on) => void costAlerts(on)}
          />
        </Row>
      </Group>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

function Card({
  row,
  flash,
  title,
  note,
  example,
  children,
}: {
  row: string;
  flash: boolean;
  title: string;
  note?: string;
  /** The lines under it are made-up samples, not your mail or your calendar. */
  example?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={`notif-card${flash ? " page-flash" : ""}`} data-row={row} aria-label={title}>
      <header className="notif-card-head">
        <h3>
          {title}
          {example && <span className="notif-example">Example</span>}
        </h3>
        {note && <span>{note}</span>}
      </header>
      {children}
    </section>
  );
}

function BriefSample({ s, flash }: { s: NotificationSettings; flash: boolean }) {
  if (!s.brief) {
    return (
      <Card row="brief" flash={flash} title="Morning brief">
        <p className="notif-line notif-quiet">No morning brief.</p>
      </Card>
    );
  }
  const lines = SOURCES.filter((o) => s.briefContents.includes(o.value));
  return (
    <Card
      row="brief"
      flash={flash}
      title="Morning brief"
      example
      note={`${s.brief.time} ${spanWords(spanOf(s.brief.days), s.brief.days)}`}
    >
      {lines.map((o) => (
        <p key={o.value} className="notif-line notif-sample">
          {SAMPLE_BRIEF[o.value]}
        </p>
      ))}
    </Card>
  );
}

function AlertSample({ s, flash }: { s: NotificationSettings; flash: boolean }) {
  const shown = LEVELS_SHOWN[s.alerts.threshold];
  return (
    <Card
      row="alert"
      flash={flash}
      title="Alerts"
      example
      note={s.quiet ? `Quiet ${s.quiet.start} to ${s.quiet.end}` : undefined}
    >
      {LEVELS.filter((l) => shown.includes(l.value)).map((l) => (
        <div key={l.value} className="notif-alert">
          <span className="notif-level">{l.label}</span>
          <p className="notif-line notif-sample">{SAMPLE_ALERT[l.value]}</p>
          <span className="notif-ways">
            {channelsOf(s.alerts.channels[l.value]).map((c) => (
              <span key={c} className="notif-way">
                {CHANNELS.find((o) => o.value === c)?.label}
                {c === "text" && !TEXT_AVAILABLE ? " (not available yet)" : ""}
              </span>
            ))}
          </span>
        </div>
      ))}
      <p className="notif-foot">
        {s.alerts.threshold === "all" ? "Everything I notice reaches you." : "The rest stays in the app."}
        {s.quiet ? " In quiet hours I hold alerts until morning unless they can't wait." : ""}
        {s.alerts.emailFallback && TEXT_AVAILABLE ? " If one of these doesn't work, I email you instead." : ""}
      </p>
      <p className="notif-foot">
        {reachLine("Requests for your yes", s.alerts.approvalChannel ?? DEFAULT_APPROVAL, s.email)}
      </p>
      <p className="notif-foot">
        {reachLine("Scheduling messages", s.alerts.schedulingChannel ?? DEFAULT_SCHEDULING, s.email)}
      </p>
    </Card>
  );
}

function ExtrasSample({ s, flash }: { s: NotificationSettings; flash: boolean }) {
  const topics = s.checkIns.topics.length > 0 ? ` about ${s.checkIns.topics.join(", ")}` : "";
  return (
    <Card row="extras" flash={flash} title="On my own">
      <p className="notif-line">
        {s.checkIns.enabled ? `I check in with you each week${topics}.` : "I don't check in."}
      </p>
      <p className="notif-line">
        {s.email ? "You get an email copy of my nudges." : "I don't email you copies of my nudges."}
      </p>
      <p className="notif-line">
        {s.autowork.mailReplies ? "I draft replies to your email." : "I don't draft email replies."}
      </p>
      <p className="notif-line">
        {s.autowork.meetingPrep ? "I prepare notes for your meetings." : "I don't prepare meeting notes."}
      </p>
      <p className="notif-line">
        {s.autowork.followupDrafts
          ? "I draft a nudge when mail you sent gets no reply."
          : "I don't draft nudges for unanswered mail."}
      </p>
      <p className="notif-line">
        {s.autowork.routineResults
          ? "I get your routines' results ready ahead of time."
          : "I don't prepare routine results ahead of time."}
      </p>
      <p className="notif-foot">
        What counts as important:{" "}
        {s.importantKinds
          .map((k, i) => {
            const t = IMPORTANT_LABEL[k] ?? k;
            return i === 0 ? t : t.charAt(0).toLowerCase() + t.slice(1);
          })
          .join(", ") || "nothing yet"}
        .
      </p>
    </Card>
  );
}

/** The page's own shape while settings load: the same cards, grey, so it never sits on a bare word. */
function NotificationsSkeleton() {
  return (
    <div className="notifications" role="status" aria-label="Loading">
      {[0, 1, 2].map((i) => (
        <section key={i} className="notif-card notif-card-loading">
          <div className="skeleton">
            <span style={{ width: "30%" }} />
            <span style={{ width: "85%" }} />
            <span style={{ width: "60%" }} />
          </div>
        </section>
      ))}
    </div>
  );
}
