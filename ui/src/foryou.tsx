import { useAction, useConvex, useMutation } from "./backend/react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { call } from "./api";
import { curly } from "./curly-quotes";
import { useAgentNames } from "./data/agent-names";
import { api } from "./data/backend";
import { type Next, type Suggestion, useForYou, useForYouActions } from "./data/foryou";
import { useGettingToKnow } from "./data/memory-progress";
import { toast } from "./dialogs";
import { enabled, routeEnabled } from "./features";
import {
  actionVerb,
  asAgent,
  groupSuggestions,
  headingFor,
  packsWithData,
  type Section as SectionId,
  searchFor,
  sectionFromSearch,
} from "./foryou-model";
import { TIcon } from "./glyphs";
import { Prose } from "./markdown";
import { usePop } from "./motion";
import { plainError } from "./request";
import { go, rememberPrefill } from "./router";
import { errorText, Group, Switch } from "./settings-parts";
import { Section } from "./shell";
import { TeamRoutineOffers, useTeamRoutineOffers } from "./team-routine-offers";
import { AGENT_NAME } from "./thread-panel-model";
import { Button } from "./ui";
import "./foryou.css";

// The daily rhythm (RHYTHM-CONTRACT.md): For you, a briefing to read or listen to, and
// Settings → Briefings.

interface Briefing {
  id: string;
  kind: "daily" | "weekly";
  at: number;
  title: string;
  markdown: string;
  help: { label: string; kind: "task" | "routine"; text: string }[];
}

type Topic = "schedule" | "flags" | "help" | "team" | "jobs";
type Weekday = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";
export interface Prefs {
  daily: { on: boolean; time: string; topics: Topic[] };
  weekly: { on: boolean; day: Weekday; time: string };
  roles: string[];
}

type ActResult =
  | { type: "job"; sessionId: string }
  | { type: "remembered" }
  | { type: "open"; route: string; value: string };

export const rhythmApi = {
  prefs: () => call<{ prefs: Prefs; roles: { id: string; label: string }[] }>("GET", "/v1/assistant/rhythm/prefs"),
  savePrefs: (p: Partial<Prefs>) => call<{ prefs: Prefs }>("PUT", "/v1/assistant/rhythm/prefs", p),
};

// Where a one-tap result goes next, from For you.
function followNext(n: Next) {
  if (n.type === "thread") {
    // Only when the thread page is on: go() would fall back to home, and the text would turn up in the wrong box.
    if (n.prefill && routeEnabled({ name: "job", id: n.threadId })) rememberPrefill(n.prefill);
    go({ name: "job", id: n.threadId });
  } else if (n.type === "settings") go({ name: "settings", section: n.section });
}

// Where a briefing's one-tap result goes next.
function follow(r: ActResult) {
  if (r.type === "job") go({ name: "job", id: r.sessionId });
  else if (r.type === "open") {
    if (r.route === "routine") go({ name: "routine", id: r.value });
    else if (r.route === "powers-template") go({ name: "powers", tab: "routines" });
    else if (r.route === "powers-integrations") go({ name: "powers", tab: "integrations" });
    else if (r.route === "powers-skill") go({ name: "powers", tab: "skills" });
    else go({ name: "powers", tab: "explore" });
  }
}

/** A group's "..." menu and the details popover close on a click outside them, or on Escape. */
function useDismissOnOutside(open: string | null, inside: string, close: () => void) {
  useEffect(() => {
    if (open === null) return;
    const down = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest(inside)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, inside, close]);
}

const UNDO_WINDOW_MS = 4000;

/** For you: a sub-nav column (All, Quick ones, Routines, Level up, audience packs), and under a
 * heading, groups of plain rows. A row is one click: its action. Hover shows the details and dismiss. */
export function ForYou() {
  const [section, setSection] = useState<SectionId>(() => sectionFromSearch(location.search));
  const [onlyNew, setOnlyNew] = useState(false);
  const {
    list: rawList,
    everything: rawEverything,
    roles,
    complete,
    hide,
    unhide,
  } = useForYou(section, section === "all" && onlyNew);
  const actions = useForYouActions();
  const { names } = useAgentNames();
  const agent = names?.agentName || AGENT_NAME;
  // The text of each suggestion says "Pemble" for the agent; the owner's chosen name goes in where they see it.
  const named = <T extends { title: string; reason?: string | null }>(rows: T[]): T[] =>
    rows.map((s) => ({
      ...s,
      title: curly(asAgent(s.title, agent)),
      reason: s.reason ? curly(asAgent(s.reason, agent)) : s.reason,
    }));
  // The team's routines come from the live cards below, so the nightly card for the same routine is left out.
  const teamOn = enabled("team");
  const own = (rows: typeof rawEverything) => (teamOn ? rows.filter((s) => !s.tags.includes("team-routine")) : rows);
  const list = rawList ? named(own(rawList)) : rawList;
  const everything = named(own(rawEverything));
  const teamOffers = useTeamRoutineOffers(teamOn);
  const learning = useGettingToKnow();
  const showTeam = teamOn && (section === "all" || section === "routines");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [details, setDetails] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const undoable = useRef<{ ids: string[]; at: number }>({ ids: [], at: 0 });

  const pick = useCallback((next: SectionId) => {
    setSection(next);
    if (next !== "all") setOnlyNew(false);
    setDetails(null);
    setMenu(null);
    history.replaceState(null, "", `${location.pathname}${searchFor(next)}`);
  }, []);

  const closeDetails = useCallback(() => setDetails(null), []);
  const closeMenu = useCallback(() => setMenu(null), []);
  useDismissOnOutside(details, ".fy-details, .fy-tool", closeDetails);
  useDismissOnOutside(menu, ".fy-menu, .fy-more", closeMenu);

  const act = async (s: Suggestion) => {
    setBusy(s.id);
    setProblem(null);
    try {
      const next = await actions.act(s.id);
      // Acted on: the row leaves (it is marked done), whatever the kind.
      hide([s.id]);
      setDetails(null);
      followNext(next);
    } catch (e) {
      setProblem(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  // Dismiss is "Not now": the row leaves at once, and the server keeps it away.
  const dismiss = (ids: string[]) => {
    hide(ids);
    setDetails(null);
    void Promise.allSettled(ids.map((id) => actions.dismiss(id))).then((results) => {
      const failed = results.flatMap((r, i) => (r.status === "rejected" ? [i] : []));
      const first = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
      const kept = ids.filter((_, i) => !failed.includes(i));
      if (kept.length > 0) {
        // Dismissals a moment apart share one toast, so its single Undo brings back all of them (the toast ignores a
        // second one with the same words).
        const recent = Date.now() - undoable.current.at < UNDO_WINDOW_MS ? undoable.current.ids : [];
        const all = [...recent, ...kept];
        undoable.current = { ids: all, at: Date.now() };
        toast(all.length === 1 ? "Suggestion dismissed" : `${all.length} suggestions dismissed`, () => {
          undoable.current = { ids: [], at: 0 };
          void Promise.allSettled(all.map((id) => actions.undoDismiss(id))).then((back) => {
            // Only rows the server really brought back (it refuses past an hour, or with the feed off).
            unhide(
              all.filter((_, i) => {
                const r = back[i];
                return r?.status === "fulfilled" && (r.value?.restored ?? 0) > 0;
              }),
            );
          });
        });
      }
      if (!first) return;
      unhide(failed.map((i) => ids[i] as string));
      setProblem(errorText(first.reason));
    });
  };

  // The "Edit prompt" action: the suggestion's words go into a new thread's composer, to change before sending.
  const editPrompt = (s: Suggestion) => {
    setDetails(null);
    rememberPrefill(s.action);
    go({ name: "new" });
  };

  const remindTomorrow = (id: string) => {
    hide([id]);
    setDetails(null);
    void actions.snooze(id, 24).catch((e: unknown) => {
      unhide([id]);
      setProblem(errorText(e));
    });
  };

  // D dismisses the focused row; Enter (the row's own button) starts it.
  const onKey = (e: React.KeyboardEvent<HTMLUListElement>) => {
    // With the details open, its own keys (Enter, D) apply instead.
    if (details !== null || (e.key !== "d" && e.key !== "D") || e.metaKey || e.ctrlKey || e.altKey) return;
    const row = (e.target as HTMLElement).closest<HTMLElement>("[data-id]");
    if (!row?.dataset.id) return;
    e.preventDefault();
    dismiss([row.dataset.id]);
  };

  const categories: { section: SectionId; label: string; has: (s: Suggestion) => boolean }[] = [
    { section: "tasks", label: "Quick ones", has: (s) => s.tags.includes("quick") },
    { section: "routines", label: "Routines", has: (s) => s.tags.includes("routine") },
    { section: "level-up", label: `Level up ${agent}`, has: (s) => s.tags.includes("level") },
  ];
  const packs = packsWithData(roles, everything);
  const nav = [
    { label: "All", on: section === "all", onClick: () => pick("all") },
    ...categories
      .filter((c) => everything.some(c.has) || section === c.section)
      .map((c) => ({ label: c.label, on: section === c.section, onClick: () => pick(c.section) })),
    ...packs.map((p) => ({ label: p.label, on: section === `pack:${p.id}`, onClick: () => pick(`pack:${p.id}`) })),
  ];
  const groups = list ? groupSuggestions(list, roles, agent) : [];

  return (
    <Section
      title="For you"
      nav={nav}
      right={
        <>
          {section === "all" && (
            <button
              type="button"
              className={`fy-toggle${onlyNew ? " on" : ""}`}
              aria-pressed={onlyNew}
              onClick={() => setOnlyNew((v) => !v)}
            >
              Show only new
            </button>
          )}
          {/* The bell is a "For you alerts" switch. Split has no such setting, so the bell opens
              Settings → Notifications, where the morning brief and the alerts are set. */}
          <button
            type="button"
            className="fy-bell"
            aria-label="For you alerts"
            title="For you alerts"
            onClick={() => go({ name: "settings", section: "notifications" })}
          >
            <TIcon name="bell" size={18} />
          </button>
        </>
      }
    >
      <div className="fy-page">
        <h1 className="fy-heading">
          {headingFor(section, agent, packs.find((p) => section === `pack:${p.id}`)?.label ?? null)}
        </h1>
        {learning && (
          <p className="fy-note" role="status">
            Getting to know you. Suggestions get better as {agent} finishes reading your mail and calendar.
          </p>
        )}
        {complete && list?.length === 0 && !(showTeam && teamOffers.length > 0) && (
          <p className="fy-empty">No new suggestions in this view.</p>
        )}
        {showTeam && <TeamRoutineOffers offers={teamOffers} />}
        {groups.map((g) => (
          <section className="fy-group" key={g.key} aria-label={g.title}>
            <div className="fy-group-head">
              <h2>{g.title}</h2>
              <div className={`fy-menu-wrap${menu === g.key ? " open" : ""}`}>
                <button
                  type="button"
                  className="fy-more"
                  aria-label={`${g.title}: options`}
                  aria-expanded={menu === g.key}
                  onClick={() => setMenu(menu === g.key ? null : g.key)}
                >
                  <TIcon name="more" size={18} />
                </button>
                {menu === g.key && (
                  <div className="fy-menu glass" role="menu">
                    <button
                      type="button"
                      role="menuitem"
                      className="fy-menu-item"
                      onClick={() => dismiss(g.items.map((s) => s.id))}
                    >
                      <TIcon name="close" size={14} />
                      Dismiss section
                    </button>
                  </div>
                )}
              </div>
            </div>
            <ul className="fy-list" onKeyDown={onKey}>
              <AnimatePresence initial={false}>
                {g.items.map((s) => (
                  // Removal collapses the row's grid track while it fades out.
                  <motion.li
                    key={s.id}
                    data-id={s.id}
                    className="fy-item"
                    layout
                    initial={{ opacity: 0, gridTemplateRows: "0fr" }}
                    animate={{ opacity: 1, gridTemplateRows: "1fr" }}
                    exit={{
                      opacity: 0,
                      gridTemplateRows: "0fr",
                      overflow: "hidden",
                      transition: { duration: 0.2, ease: [0.4, 0, 0.2, 1] },
                    }}
                    transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                  >
                    <div className="fy-row">
                      <button
                        type="button"
                        className="fy-main"
                        disabled={busy !== null}
                        aria-label={`${actionVerb(s.kind)}: ${s.title}`}
                        onClick={() => void act(s)}
                      >
                        <TIcon name={s.kind === "routine" ? "loop" : "pencil"} size={16} className="fy-icon" />
                        <span className="fy-text">
                          <span className="fy-title-line">
                            <span className="fy-title">{s.title}</span>
                            {s.new && <span className="fy-new">New</span>}
                          </span>
                          {s.reason && <span className="fy-reason">{s.reason}</span>}
                        </span>
                      </button>
                      <div className="fy-tools">
                        <button
                          type="button"
                          className="fy-tool"
                          aria-label={`Suggestion details: ${s.title}`}
                          aria-expanded={details === s.id}
                          onClick={() => setDetails(details === s.id ? null : s.id)}
                        >
                          <TIcon name="info" size={16} />
                        </button>
                        <button
                          type="button"
                          className="fy-tool"
                          aria-label={`Dismiss suggestion: ${s.title}`}
                          onClick={() => dismiss([s.id])}
                        >
                          <TIcon name="close" size={14} />
                        </button>
                      </div>
                      <AnimatePresence>
                        {details === s.id && (
                          <Details
                            key="details"
                            s={s}
                            agentBusy={busy !== null}
                            onAct={() => void act(s)}
                            onEdit={() => editPrompt(s)}
                            onLater={() => remindTomorrow(s.id)}
                            onDismiss={() => dismiss([s.id])}
                          />
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </section>
        ))}
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
      </div>
    </Section>
  );
}

/** Suggestion details (measured): a popover over the row, the column's full width, with the
 * title, the reason, a rule, then the actions as 32px rows: the one-tap action (Enter), Edit prompt
 * (tasks), Remind me tomorrow, and Dismiss suggestion (D). */
function Details(props: {
  s: Suggestion;
  agentBusy: boolean;
  onAct: () => void;
  onEdit: () => void;
  onLater: () => void;
  onDismiss: () => void;
}) {
  const { s } = props;
  const pop = usePop("top center");
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "Enter" && !props.agentBusy) {
        e.preventDefault();
        props.onAct();
      } else if (e.key === "d" || e.key === "D") {
        e.preventDefault();
        props.onDismiss();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [props]);
  return (
    <motion.div className="fy-details" role="dialog" aria-label={`Suggestion details: ${s.title}`} {...pop}>
      <div className="fy-details-body">
        <p className="fy-details-title">{s.title}</p>
        {s.reason && <p className="fy-details-why">{s.reason}</p>}
      </div>
      <div className="fy-details-rule" />
      <div className="fy-details-list" role="menu" aria-label="Suggestion actions">
        <button type="button" role="menuitem" className="fy-act" disabled={props.agentBusy} onClick={props.onAct}>
          <TIcon name={s.kind === "routine" ? "loop" : "plus"} size={16} />
          <span>{actionVerb(s.kind)}</span>
          <kbd>↵</kbd>
        </button>
        {s.kind === "task" && (
          <button type="button" role="menuitem" className="fy-act" onClick={props.onEdit}>
            <TIcon name="pencil" size={16} />
            <span>Edit task</span>
          </button>
        )}
        <button type="button" role="menuitem" className="fy-act" onClick={props.onLater}>
          <TIcon name="clock" size={16} />
          <span>Remind me tomorrow</span>
        </button>
        <button type="button" role="menuitem" className="fy-act" onClick={props.onDismiss}>
          <TIcon name="check" size={16} />
          <span>Dismiss suggestion</span>
          <kbd>D</kbd>
        </button>
      </div>
    </motion.div>
  );
}

/** Read the full briefing, listen to it, and start what it offers. */
export function BriefingPage({ id }: { id: string }) {
  const [b, setB] = useState<Briefing | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [stopped, setStopped] = useState(false);
  const client = useConvex();
  const startHelp = useMutation(api.briefPage.help);
  const setBrief = useMutation(api.notificationSettings.set);

  // The "Turn off morning briefings" action: turns the morning briefing off in one tap (Settings → Notifications
  // turns it back on).
  const stopDaily = async () => {
    setProblem(null);
    try {
      await setBrief({ question: "brief", value: "no" });
      setStopped(true);
    } catch (e) {
      setProblem(plainError(e));
    }
  };

  useEffect(() => {
    let live = true;
    setB(null);
    setProblem(null);
    client
      .query(api.briefPage.get, { id })
      .then((r) => live && setB(r))
      .catch((e: unknown) => live && setProblem(plainError(e)));
    return () => {
      live = false;
      window.speechSynthesis?.cancel();
    };
  }, [id, client]);

  const listen = () => {
    const synth = window.speechSynthesis;
    if (!synth || !b) return;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    // Read as plain words: headings, links and list marks dropped.
    const words = `${b.title}. ${b.markdown}`.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[#*_`>|-]+/g, " ");
    const u = new SpeechSynthesisUtterance(words);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    synth.cancel();
    synth.speak(u);
    setSpeaking(true);
  };

  return (
    <main className="page briefing-page">
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {!b && !problem && <p className="empty">Loading…</p>}
      {b && (
        <>
          <header className="page-header">
            <h1>{b.title}</h1>
            {"speechSynthesis" in window && (
              <Button kind="glass" onClick={listen}>
                {speaking ? "Stop" : "Listen"}
              </Button>
            )}
          </header>
          <Prose text={b.markdown} />
          {b.kind === "daily" &&
            (stopped ? (
              <p className="briefing-stopped" role="status">
                Daily briefings are off.{" "}
                <button
                  type="button"
                  className="briefing-link"
                  onClick={() => go({ name: "settings", section: "notifications" })}
                >
                  Turn them back on in Settings
                </button>
              </p>
            ) : (
              <button type="button" className="briefing-stop" onClick={() => void stopDaily()}>
                Turn off morning briefings
              </button>
            ))}
          {b.help.length > 0 && (
            <Group title="I can help with">
              {b.help.map((h, i) => (
                <div className="briefing-help" key={h.label}>
                  <span className="settings-label">{h.label}</span>
                  <Button
                    kind="primary"
                    disabled={busy !== null}
                    onClick={async () => {
                      setBusy(i);
                      try {
                        follow(await startHelp({ id: b.id, index: i }));
                      } catch (e) {
                        setProblem(errorText(e));
                      } finally {
                        setBusy(null);
                      }
                    }}
                  >
                    {busy === i ? "…" : h.kind === "task" ? "Do this now" : "Make this a routine"}
                  </Button>
                </div>
              ))}
            </Group>
          )}
        </>
      )}
    </main>
  );
}

const TOPICS: { id: Topic; label: string }[] = [
  { id: "schedule", label: "Your schedule" },
  { id: "flags", label: "Flags: deadlines and things to watch" },
  { id: "team", label: "What your Pemble shared, and requests" },
  { id: "jobs", label: "Jobs that finished" },
  { id: "help", label: "Ways I can help" },
];
const DAYS: { id: Weekday; label: string }[] = [
  { id: "mon", label: "Monday" },
  { id: "tue", label: "Tuesday" },
  { id: "wed", label: "Wednesday" },
  { id: "thu", label: "Thursday" },
  { id: "fri", label: "Friday" },
  { id: "sat", label: "Saturday" },
  { id: "sun", label: "Sunday" },
];

/** Settings → Briefings. */
export function BriefingSettings() {
  const briefNow = useAction(api.briefPage.now);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [roles, setRoles] = useState<{ id: string; label: string }[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    rhythmApi
      .prefs()
      .then((r) => {
        setPrefs(r.prefs);
        setRoles(r.roles);
      })
      .catch((e: unknown) => setProblem(errorText(e)));
  }, []);

  const save = async (patch: Partial<Prefs>) => {
    setProblem(null);
    try {
      setPrefs((await rhythmApi.savePrefs(patch)).prefs);
    } catch (e) {
      setProblem(errorText(e));
    }
  };

  if (!prefs) return problem ? <p className="problem">{problem}</p> : <p className="empty">Loading…</p>;
  return (
    <>
      <p className="lead settings-lead">
        Your Pemble posts a briefing to your main thread each morning, and a longer one once a week.
      </p>
      <Group title="Morning briefing">
        <Switch
          label="Send me a morning briefing"
          on={prefs.daily.on}
          onChange={(on) => void save({ daily: { ...prefs.daily, on } })}
        />
        <label className="settings-row">
          <span className="settings-label">Time</span>
          <input
            type="time"
            value={prefs.daily.time}
            onChange={(e) => e.target.value && void save({ daily: { ...prefs.daily, time: e.target.value } })}
          />
        </label>
        {TOPICS.map((t) => (
          <Switch
            key={t.id}
            label={t.label}
            on={prefs.daily.topics.includes(t.id)}
            onChange={(on) =>
              void save({
                daily: {
                  ...prefs.daily,
                  topics: on ? [...prefs.daily.topics, t.id] : prefs.daily.topics.filter((x) => x !== t.id),
                },
              })
            }
          />
        ))}
      </Group>
      <Group title="Weekly briefing">
        <Switch
          label="Send me a weekly briefing"
          on={prefs.weekly.on}
          onChange={(on) => void save({ weekly: { ...prefs.weekly, on } })}
        />
        <label className="settings-row">
          <span className="settings-label">Day</span>
          <select
            value={prefs.weekly.day}
            onChange={(e) => void save({ weekly: { ...prefs.weekly, day: e.target.value as Weekday } })}
          >
            {DAYS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label className="settings-row">
          <span className="settings-label">Time</span>
          <input
            type="time"
            value={prefs.weekly.time}
            onChange={(e) => e.target.value && void save({ weekly: { ...prefs.weekly, time: e.target.value } })}
          />
        </label>
      </Group>
      <Group title="Role packs" foot="Starter ideas in For you for the work you do.">
        {roles.map((r) => (
          <Switch
            key={r.id}
            label={r.label}
            on={prefs.roles.includes(r.id)}
            onChange={(on) => void save({ roles: on ? [...prefs.roles, r.id] : prefs.roles.filter((x) => x !== r.id) })}
          />
        ))}
      </Group>
      <div className="card-actions">
        <Button
          kind="glass"
          onClick={async () => {
            setProblem(null);
            try {
              const briefing = await briefNow({ kind: "daily" });
              setSent("Posted to your main thread.");
              go({ name: "briefing", id: briefing.id });
            } catch (e) {
              setProblem(plainError(e));
            }
          }}
        >
          Brief me now
        </Button>
      </div>
      {sent && <p className="lead">{sent}</p>}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
