import { useRef, useState } from "react";
import { useAgentLook } from "./agent-look";
import { CalendarPicks } from "./calendar-picks";
import { useGoogleAccounts } from "./data/connections";
import { useScheduling } from "./data/scheduling";
import { extrasHidden } from "./features";
import { HoursWindows } from "./hours-windows";
import { type ApplyResult, PageSummary, TalkToPage, unchanged, useVisibleChange } from "./page-talk";
import { type SchedulingChange, schedulingReply, schedulingSummary } from "./scheduling-chat-model";
import {
  bookKey,
  busyAfter,
  type CalendarInfo,
  calendarKey,
  countsAsBusy,
  type DayShaping,
  NEW_RULE,
  numbersOf,
  PROVIDER_LABEL,
  type Prefs,
  type Provider,
  phoneOk,
  prefsProblem,
  RULE_KIND_LABEL,
  type Rule,
  type RuleKind,
  ruleSummary,
  START_STYLE_LABEL,
  STRENGTH_LABEL,
  type StartStyle,
  type Strength,
  type Trip,
  tripsProblem,
  weekdaysOf,
} from "./scheduling-model";
import { days, hours, minutes, NumberPick } from "./scheduling-picks";
import { deviceZone, zoneCity, zoneOptions } from "./settings-model";
import { DayPicker, Group, NumberInput, RemoveButton, Row, Switch, TextInput, TimeInput } from "./settings-parts";
import { SettingsSelect } from "./settings-select";
import { Segmented } from "./ui";
import { WeekView } from "./week-view";

// Scheduling: when your AI employee may offer times, how the day is shaped, how proposals read, the standing rules and where you are.
// Every control saves on its own, the way the rest of Settings does.

export function SchedulingPage() {
  const { profiles, calendars, zones, problem, setProblem, savePrefs, saveZones } = useScheduling();
  const look = useAgentLook();
  const visible = useVisibleChange();
  const [more, setMore] = useState(false);
  // What a change from the chat is merged into: the settings as they are when you say yes, never as they were when you asked.
  const latest = useRef<Prefs | null>(null);
  latest.current = profiles?.work ?? null;
  if (!profiles || !zones) return <p className="empty">Loading…</p>;
  const setTrips = async (trips: Trip[]): Promise<boolean> => {
    const bad = tripsProblem(trips);
    if (bad) {
      setProblem(bad);
      return false;
    }
    return saveZones({ ...zones, trips });
  };
  const save = async (next: Prefs): Promise<boolean> => {
    const bad = prefsProblem(next);
    if (bad) {
      setProblem(bad);
      return false;
    }
    return savePrefs("work", next);
  };
  // A change from the chat lands where you can see it: the row opens (when it is under "More settings"), scrolls into view,
  // changes and lights. The week view and the one switch are always showing.
  const apply = async (changes: SchedulingChange[]): Promise<ApplyResult> => {
    // Only what the proposal changes, and only if it still holds what you were shown; otherwise it is asked again.
    const now = latest.current;
    if (now && changes.some((c) => c.from && !unchanged(c.from, now))) return "stale";
    let opened = more;
    let done = 0;
    for (const c of changes) {
      if (c.row !== "hours" && c.row !== "hard-limit" && !opened) {
        opened = true;
        setMore(true);
        // Wait for the row to be on the page (up to a second) so it can be scrolled to.
        for (let i = 0; i < 20 && !document.querySelector(`[data-row="${c.row}"]`); i++) {
          await new Promise((r) => window.setTimeout(r, 50));
        }
      }
      const ok = await visible.change({ row: c.row }, async () => {
        if (!latest.current) return false;
        // The next change in this proposal builds on this one, not on the settings as they were a moment ago.
        const before = latest.current;
        latest.current = { ...before, ...c.patch };
        const saved = await save(latest.current);
        if (!saved) latest.current = before;
        return saved;
      });
      if (!ok) return done > 0 ? "partial" : "failed";
      done++;
    }
  };
  const lit = (row: string) => visible.lit.row === row;
  return (
    <div className={extrasHidden() ? "scheduling scheduling-exact" : "scheduling"}>
      {/* The summary line and the talk-to-the-page box are ours alone; they stay with the extra screens. */}
      {!extrasHidden() && <PageSummary slug={look.slug}>{schedulingSummary(profiles.work)}</PageSummary>}
      {!extrasHidden() && (
        <TalkToPage<SchedulingChange>
          name={look.name}
          reply={(said) => schedulingReply(said, latest.current ?? profiles.work)}
          apply={apply}
          onApplied={visible.settle}
        />
      )}
      <Group
        title="Working hours"
        foot="When you're open to meetings. Times your AI employee offers stay inside these hours."
      >
        <div className={`settings-row stacked${lit("hours") ? " flash" : ""}`} data-row="hours">
          {/* The reference lists the windows; our own drawn week view opens from Edit. */}
          {extrasHidden() ? (
            <HoursWindows
              hours={profiles.work.workingHours}
              onChange={(workingHours) => save({ ...profiles.work, workingHours })}
            />
          ) : (
            <WeekView
              hours={profiles.work.workingHours}
              onChange={(workingHours) => save({ ...profiles.work, workingHours })}
            />
          )}
        </div>
        <Row
          rowId="hard-limit"
          flash={lit("hard-limit")}
          label={extrasHidden() ? "Hard limit" : "Never outside work hours"}
          detail={extrasHidden() ? "Never schedule outside these hours." : "Everything else counts as personal."}
        >
          <Switch
            label={extrasHidden() ? "Hard limit" : "Never outside work hours"}
            on={profiles.work.hardLimit}
            onChange={(hardLimit) => save({ ...profiles.work, hardLimit })}
          />
        </Row>
      </Group>
      {/* Every group shows at once, as on the reference; the fold under "More scheduling settings" is an extra. */}
      {more || extrasHidden() ? (
        <>
          <Profile
            prefs={profiles.work}
            calendars={calendars ?? []}
            setProblem={setProblem}
            save={(next) => void savePrefs("work", next)}
            lit={lit}
          />
          {!extrasHidden() && (
            <ZonesGroup
              zones={zones}
              onHome={(home) => void saveZones({ ...zones, ...(home ? { home } : { home: undefined }) })}
              onTrips={setTrips}
            />
          )}
        </>
      ) : (
        <button type="button" className="accounts-button" aria-expanded={false} onClick={() => setMore(true)}>
          More scheduling settings
        </button>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

function Profile(props: {
  prefs: Prefs;
  calendars: readonly CalendarInfo[];
  setProblem: (p: string | null) => void;
  save: (next: Prefs) => void;
  lit: (row: string) => boolean;
}) {
  // The reference shows each number setting as a dropdown of set choices; with extra screens on, the free inputs stay.
  const exact = extrasHidden();
  const { prefs, calendars, setProblem, lit } = props;
  const accounts = useGoogleAccounts();
  const emailOf = (connection: string) => accounts?.find((a) => a._id === connection)?.accountEmail;
  // "A phone call" is chosen before its number is typed; it is kept only once there is a number.
  const [phoneFirst, setPhoneFirst] = useState(false);

  const shown: Provider = phoneFirst ? "phone" : prefs.conferencing.provider;

  // A change is checked before it is sent; one that can't be kept is explained and left unsaved.
  const set = (next: Prefs) => {
    const bad = prefsProblem(next);
    if (bad) setProblem(bad);
    else props.save(next);
  };
  const setRule = (i: number, rule: Rule) => set({ ...prefs, rules: prefs.rules.map((r, j) => (j === i ? rule : r)) });

  return (
    <>
      {exact && calendars.length > 0 && (
        <Group
          title="Calendars"
          foot="Pick the calendars your AI employee reads by default when it checks your free time or answers about your schedule. It can still read the others when you ask."
        >
          <CalendarPicks calendars={calendars} emailOf={emailOf} setProblem={setProblem} />
        </Group>
      )}
      {!exact && calendars.some((c) => c.on) && (
        <Group title="Calendars" foot="Busy calendars keep meetings from being offered at that time.">
          {calendars
            .filter((c) => c.on)
            .map((c) => (
              <Row key={calendarKey(c)} label={c.name} detail={c.primary ? "Main calendar" : undefined}>
                <Switch
                  label={`${c.name} counts as busy`}
                  on={countsAsBusy(prefs, c)}
                  onChange={(on) => {
                    const next = busyAfter(prefs, calendars, c, on);
                    if (next === null) {
                      setProblem("At least one calendar has to count as busy.");
                      return;
                    }
                    const { busyCalendars: _, ...rest } = prefs;
                    set(next ? { ...rest, busyCalendars: next } : rest);
                  }}
                />
              </Row>
            ))}
          <Row label="Book new meetings on">
            <SettingsSelect
              label="Book new meetings on"
              value={bookKey(prefs)}
              options={[
                { value: "", label: "Your main calendar" },
                ...calendars.filter((c) => c.on).map((c) => ({ value: calendarKey(c), label: c.name })),
              ]}
              onChange={(key) => {
                const { bookOn: _, ...rest } = prefs;
                const pick = calendars.find((c) => calendarKey(c) === key);
                set(pick ? { ...rest, bookOn: { connection: pick.connection, calendarId: pick.calendarId } } : rest);
              }}
            />
          </Row>
        </Group>
      )}

      <Group title="Scheduling preferences" foot="How your AI employee spreads meetings across your day.">
        <Row
          rowId="shaping"
          flash={lit("shaping")}
          label={exact ? "Day shaping" : "Days"}
          detail={exact ? "How you like meetings spread across your days." : undefined}
        >
          {exact ? (
            <SettingsSelect
              label="Day shaping"
              value={prefs.dayShaping}
              options={[
                { value: "none", label: "No preference" },
                { value: "consolidate", label: "Group them together" },
                { value: "spread", label: "Spread them out" },
              ]}
              onChange={(dayShaping) => set({ ...prefs, dayShaping: dayShaping as DayShaping })}
            />
          ) : (
            <Segmented<DayShaping>
              id="day-shaping"
              value={prefs.dayShaping}
              options={[
                { value: "none", label: "No preference" },
                { value: "consolidate", label: "Group" },
                { value: "spread", label: "Spread" },
              ]}
              onChange={(dayShaping) => set({ ...prefs, dayShaping })}
            />
          )}
        </Row>
        <Row
          rowId="buffer"
          flash={lit("buffer")}
          label="Time between meetings"
          detail={
            exact ? "Clear time kept around your meetings, so new ones aren't booked right up against them." : undefined
          }
        >
          {exact ? (
            <NumberPick
              label="Time between meetings"
              value={prefs.bufferMinutes}
              presets={[0, 5, 10, 15, 30, 45, 60]}
              format={(n) => (n === 0 ? "No buffer" : minutes(n))}
              onPick={(bufferMinutes) => set({ ...prefs, bufferMinutes: bufferMinutes ?? 0 })}
            />
          ) : (
            <NumberInput
              label="Time between meetings"
              value={prefs.bufferMinutes}
              min={0}
              max={240}
              whole
              unit="minutes"
              onCommit={(bufferMinutes) => set({ ...prefs, bufferMinutes })}
            />
          )}
        </Row>
        <Row
          rowId="max-hours"
          flash={lit("max-hours")}
          label="Most meeting time a day"
          detail={
            exact
              ? "Days whose meetings would go past this aren't offered."
              : prefs.maxMeetingHours === undefined
                ? "No limit."
                : undefined
          }
        >
          {exact ? (
            <NumberPick
              label="Most meeting time a day"
              value={prefs.maxMeetingHours}
              presets={[2, 3, 4, 5, 6, 7, 8]}
              format={hours}
              off="Off"
              onPick={(maxMeetingHours) => {
                const { maxMeetingHours: _, ...rest } = prefs;
                set(maxMeetingHours === undefined ? rest : { ...rest, maxMeetingHours });
              }}
            />
          ) : (
            <span className="settings-inline">
              <Switch
                label="Limit meeting time a day"
                on={prefs.maxMeetingHours !== undefined}
                onChange={(on) => {
                  const { maxMeetingHours: _, ...rest } = prefs;
                  set(on ? { ...rest, maxMeetingHours: 6 } : rest);
                }}
              />
              {prefs.maxMeetingHours !== undefined && (
                <NumberInput
                  label="Most meeting time a day"
                  value={prefs.maxMeetingHours}
                  min={0.5}
                  max={24}
                  unit="hours"
                  onCommit={(maxMeetingHours) => set({ ...prefs, maxMeetingHours })}
                />
              )}
            </span>
          )}
        </Row>
        <Row
          rowId="max-row"
          flash={lit("max-row")}
          label="Most meetings in a row"
          detail={
            exact
              ? "After this many meetings in a row, a break is kept before booking more."
              : prefs.maxBackToBack === undefined
                ? "No limit."
                : undefined
          }
        >
          {exact ? (
            <NumberPick
              label="Most meetings in a row"
              value={prefs.maxBackToBack}
              presets={[2, 3, 4, 5, 6]}
              format={(n) => `${n} meetings`}
              off="Off"
              onPick={(maxBackToBack) => {
                const { maxBackToBack: _, ...rest } = prefs;
                set(maxBackToBack === undefined ? rest : { ...rest, maxBackToBack });
              }}
            />
          ) : (
            <span className="settings-inline">
              <Switch
                label="Limit meetings in a row"
                on={prefs.maxBackToBack !== undefined}
                onChange={(on) => {
                  const { maxBackToBack: _, ...rest } = prefs;
                  set(on ? { ...rest, maxBackToBack: 3 } : rest);
                }}
              />
              {prefs.maxBackToBack !== undefined && (
                <NumberInput
                  label="Most meetings in a row"
                  value={prefs.maxBackToBack}
                  min={1}
                  max={20}
                  whole
                  onCommit={(maxBackToBack) => set({ ...prefs, maxBackToBack })}
                />
              )}
            </span>
          )}
        </Row>
        <Row
          rowId="break"
          flash={lit("break")}
          label="Break after them"
          detail={exact ? "How long a break to keep before the next run of meetings." : undefined}
        >
          {exact ? (
            <NumberPick
              label="Break length"
              value={prefs.breakMinutes}
              presets={[0, 10, 15, 30, 45, 60]}
              format={(n) => (n === 0 ? "Off" : minutes(n))}
              onPick={(breakMinutes) => set({ ...prefs, breakMinutes: breakMinutes ?? 0 })}
            />
          ) : (
            <NumberInput
              label="Break length"
              value={prefs.breakMinutes}
              min={0}
              max={240}
              whole
              unit="minutes"
              onCommit={(breakMinutes) => set({ ...prefs, breakMinutes })}
            />
          )}
        </Row>
      </Group>

      <Group title="Scheduling proposals" foot="How your AI employee offers times to other people.">
        <Row
          rowId="notice"
          flash={lit("notice")}
          label="Minimum notice"
          detail="Nothing is offered sooner than this from now."
        >
          {exact ? (
            <NumberPick
              label="Minimum notice"
              value={prefs.minNoticeHours}
              presets={[0, 1, 2, 4, 8, 12, 24, 48, 72]}
              format={(n) => (n === 0 ? "No minimum" : hours(n))}
              onPick={(minNoticeHours) => set({ ...prefs, minNoticeHours: minNoticeHours ?? 0 })}
            />
          ) : (
            <NumberInput
              label="Minimum notice"
              value={prefs.minNoticeHours}
              min={0}
              max={720}
              whole
              unit="hours"
              onCommit={(minNoticeHours) => set({ ...prefs, minNoticeHours })}
            />
          )}
        </Row>
        <Row rowId="count" flash={lit("count")} label="Times to offer" detail="How many times to offer at once.">
          {exact ? (
            <NumberPick
              label="Times to offer"
              value={prefs.proposalCount}
              presets={[1, 2, 3, 4, 5]}
              format={(n) => (n === 1 ? "1 time" : `Up to ${n} times`)}
              onPick={(proposalCount) => set({ ...prefs, proposalCount: proposalCount ?? 3 })}
            />
          ) : (
            <NumberInput
              label="Times to offer"
              value={prefs.proposalCount}
              min={1}
              max={10}
              whole
              onCommit={(proposalCount) => set({ ...prefs, proposalCount })}
            />
          )}
        </Row>
        <Row rowId="ahead" flash={lit("ahead")} label="Look ahead" detail="Times are offered within this many days.">
          {exact ? (
            <NumberPick
              label="Days to look ahead"
              value={prefs.proposalDays}
              presets={[3, 5, 7, 10, 14, 21, 30]}
              format={days}
              onPick={(proposalDays) => set({ ...prefs, proposalDays: proposalDays ?? 7 })}
            />
          ) : (
            <NumberInput
              label="Days to look ahead"
              value={prefs.proposalDays}
              min={1}
              max={30}
              whole
              unit="days"
              onCommit={(proposalDays) => set({ ...prefs, proposalDays })}
            />
          )}
        </Row>
        <Row
          rowId="start-style"
          flash={lit("start-style")}
          label="Start times"
          detail="When an offered time may begin."
        >
          {exact ? (
            <SettingsSelect
              label="Start times"
              value={prefs.startStyle ?? "any"}
              options={(Object.keys(START_STYLE_LABEL) as StartStyle[]).map((value) => ({
                value,
                label: START_STYLE_LABEL[value],
              }))}
              onChange={(startStyle) => set({ ...prefs, startStyle: startStyle as StartStyle })}
            />
          ) : (
            <Segmented<StartStyle>
              id="start-style"
              value={prefs.startStyle ?? "any"}
              options={(Object.keys(START_STYLE_LABEL) as StartStyle[]).map((value) => ({
                value,
                label: START_STYLE_LABEL[value],
              }))}
              onChange={(startStyle) => set({ ...prefs, startStyle })}
            />
          )}
        </Row>
        <Row
          rowId="gap"
          flash={lit("gap")}
          label="Gap between options"
          detail="Offered times are at least this far apart."
        >
          {exact ? (
            <NumberPick
              label="Gap between options"
              value={prefs.optionGapMinutes ?? 0}
              presets={[0, 15, 30, 60, 90, 120]}
              format={(n) => (n === 0 ? "No gap" : minutes(n))}
              onPick={(optionGapMinutes) => set({ ...prefs, optionGapMinutes: optionGapMinutes ?? 0 })}
            />
          ) : (
            <NumberInput
              label="Gap between options"
              value={prefs.optionGapMinutes ?? 0}
              min={0}
              max={240}
              whole
              unit="minutes"
              onCommit={(optionGapMinutes) => set({ ...prefs, optionGapMinutes })}
            />
          )}
        </Row>
        <Row
          rowId="copy"
          flash={lit("copy")}
          label="Copy your AI employee"
          detail="Your AI employee is copied on the scheduling emails it writes for you."
        >
          <Switch
            label="Copy your AI employee on scheduling emails"
            on={prefs.copyAssistant ?? false}
            onChange={(copyAssistant) => set({ ...prefs, copyAssistant })}
          />
        </Row>
      </Group>

      <Group title="Conferencing" foot="The meeting link your AI employee adds to an invite.">
        <Row rowId="link" flash={lit("link")} label="Add to new meetings">
          <Segmented<Provider>
            id="conferencing"
            value={shown}
            options={(Object.keys(PROVIDER_LABEL) as Provider[]).map((value) => ({
              value,
              label: PROVIDER_LABEL[value],
            }))}
            onChange={(provider) => {
              if (provider === "phone" && !phoneOk(prefs.conferencing.phone ?? "")) {
                setPhoneFirst(true);
                return;
              }
              setPhoneFirst(false);
              set({ ...prefs, conferencing: { ...prefs.conferencing, provider } });
            }}
          />
        </Row>
        {shown === "phone" && (
          <Row label="Phone number" detail="Shared with the people you meet.">
            <TextInput
              label="Phone number"
              value={prefs.conferencing.phone ?? ""}
              max={30}
              onCommit={(phone) => {
                if (!phoneOk(phone)) {
                  setProblem("Add a phone number for phone meetings.");
                  return;
                }
                setPhoneFirst(false);
                set({ ...prefs, conferencing: { ...prefs.conferencing, provider: "phone", phone } });
              }}
            />
          </Row>
        )}
        {shown !== "none" && (
          <Row label="When">
            <Segmented
              id="conferencing-when"
              value={prefs.conferencing.when}
              options={[
                { value: "with_guests", label: "With guests" },
                { value: "always", label: "Always" },
              ]}
              onChange={(when) => set({ ...prefs, conferencing: { ...prefs.conferencing, when } })}
            />
          </Row>
        )}
      </Group>

      <Group title="Other preferences" foot="Never is a hard no. Avoid and prefer only change the order.">
        {prefs.rules.map((r, i) => (
          <RuleRow
            // biome-ignore lint/suspicious/noArrayIndexKey: standing rules have no id and are edited in place, so position is their identity
            key={i}
            index={i}
            rule={r}
            onChange={(next) => setRule(i, next)}
            onRemove={() => set({ ...prefs, rules: prefs.rules.filter((_, j) => j !== i) })}
          />
        ))}
        <div className="settings-add">
          <button
            type="button"
            className="button button-text"
            onClick={() => set({ ...prefs, rules: [...prefs.rules, NEW_RULE] })}
          >
            Add a rule
          </button>
        </div>

        <div className="settings-row">
          <TextInput
            label="Other scheduling preferences"
            placeholder="For example: keep Friday afternoons free"
            value={prefs.other}
            max={2000}
            allowEmpty
            onCommit={(other) => set({ ...prefs, other })}
          />
        </div>
      </Group>
    </>
  );
}

function RuleRow(props: { index: number; rule: Rule; onChange: (r: Rule) => void; onRemove: () => void }) {
  const { rule, onChange } = props;
  return (
    <div className="rule-row">
      <div className="rule-head">
        <SettingsSelect
          label="Kind of rule"
          value={rule.kind}
          options={(Object.keys(RULE_KIND_LABEL) as RuleKind[]).map((value) => ({
            value,
            label: RULE_KIND_LABEL[value],
          }))}
          onChange={(kind) => onChange({ ...rule, kind: kind as RuleKind })}
        />
        <Segmented<Strength>
          id={`rule-strength-${props.index}`}
          value={rule.strength}
          options={(Object.keys(STRENGTH_LABEL) as Strength[]).map((value) => ({
            value,
            label: STRENGTH_LABEL[value],
          }))}
          onChange={(strength) => onChange({ ...rule, strength })}
        />
        <RemoveButton label="Remove this rule" onClick={props.onRemove} />
      </div>
      <DayPicker
        label="Days for this rule"
        value={weekdaysOf(rule.days)}
        onChange={(days) => onChange({ ...rule, days: numbersOf(days) })}
      />
      <div className="window-times">
        <TimeInput label="Rule from" value={rule.start} onChange={(start) => onChange({ ...rule, start })} />
        <span className="row-detail">to</span>
        <TimeInput label="Rule to" value={rule.end} onChange={(end) => onChange({ ...rule, end })} />
      </div>
      <TextInput
        label="Note for this rule"
        placeholder="A note, for example Family time"
        value={rule.label ?? ""}
        max={100}
        allowEmpty
        onCommit={(label) => {
          const { label: _, ...rest } = rule;
          onChange(label ? { ...rest, label } : rest);
        }}
      />
      <p className="row-detail">{ruleSummary(rule)}</p>
    </div>
  );
}

const HOME_SAME = "";

function ZonesGroup(props: {
  zones: { home?: string; trips: Trip[] };
  onHome: (home: string | undefined) => void;
  onTrips: (trips: Trip[]) => Promise<boolean>;
}) {
  const { zones } = props;
  const [draft, setDraft] = useState<Trip>({ label: "", zone: deviceZone(), start: "", end: "" });
  const options = (current: string) => zoneOptions(current).map((z) => ({ value: z, label: zoneCity(z) }));
  return (
    <Group title="Where you are" foot="Times follow the time zone you are in that day.">
      <Row label="Home time zone" detail="Used when no trip covers the day.">
        <SettingsSelect
          label="Home time zone"
          value={zones.home ?? HOME_SAME}
          options={[{ value: HOME_SAME, label: "Same as my calendar" }, ...options(zones.home ?? deviceZone())]}
          onChange={(home) => props.onHome(home === HOME_SAME ? undefined : home)}
        />
      </Row>
      {zones.trips.map((t, i) => (
        <div className="rule-row" key={`${t.start}-${t.end}-${t.zone}`}>
          <div className="rule-head">
            <span className="settings-label">{t.label || "Trip"}</span>
            <RemoveButton
              label="Remove this trip"
              onClick={() => void props.onTrips(zones.trips.filter((_, j) => j !== i))}
            />
          </div>
          <p className="row-detail">
            {zoneCity(t.zone)}, {t.start} to {t.end}
          </p>
        </div>
      ))}
      <div className="rule-row">
        <TextInput
          label="Trip name"
          placeholder="A name, for example Lisbon offsite"
          value={draft.label}
          max={100}
          allowEmpty
          onCommit={(label) => setDraft({ ...draft, label })}
        />
        <SettingsSelect
          label="Trip time zone"
          value={draft.zone}
          options={options(draft.zone)}
          onChange={(zone) => setDraft({ ...draft, zone })}
        />
        <div className="window-times">
          <input
            type="date"
            className="settings-time settings-date"
            aria-label="Trip starts"
            value={draft.start}
            onChange={(e) => setDraft({ ...draft, start: e.target.value })}
          />
          <span className="row-detail">to</span>
          <input
            type="date"
            className="settings-time settings-date"
            aria-label="Trip ends"
            value={draft.end}
            onChange={(e) => setDraft({ ...draft, end: e.target.value })}
          />
        </div>
        <div className="settings-add">
          <button
            type="button"
            className="button button-text"
            disabled={!draft.start || !draft.end}
            onClick={async () => {
              if (await props.onTrips([...zones.trips, draft])) setDraft({ ...draft, label: "", start: "", end: "" });
            }}
          >
            Add a trip
          </button>
        </div>
      </div>
    </Group>
  );
}
