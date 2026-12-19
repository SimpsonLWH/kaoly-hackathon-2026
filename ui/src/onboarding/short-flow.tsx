import { useQuery } from "../backend/react";
import { Component, type ReactNode, useEffect, useRef, useState } from "react";
import { useAuthActions } from "../auth-actions";
import { api } from "../data/backend";
import { connectionCalls } from "../data/connections";
import { useSetupActions, useSetupState } from "../data/onboarding";
import { useProfile } from "../data/profile";
import { zonePickedInSetup } from "../data/timezone";
import { forgetReferralCode, keptReferralCode } from "../referral-code";
import { plainError } from "../request";
import { AgentLogo } from "../ui";
import { YouView } from "../you-page";
import {
  position,
  readyToFinish,
  type Screen,
  type SetupState,
  screenFor,
  stepsToMark,
  zoneStep,
} from "./short-flow-model";
import "../sign-in.css";
import "./short-flow.css";

// Getting set up, in our own short way: connect Google, confirm the time zone, wait while Pemblo reads your mail and calendar, check what it
// learned, done. Terms and privacy come first (terms-gate.tsx). When setup is off, or can't be read, the app opens as usual.

/** Puts focus on a screen's heading when the screen appears, so a screen reader announces it and the keyboard starts there. */
function useHeadingFocus() {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return ref;
}

/** The choices, in the words a person would use. The id is the word the server stores (convex/onboarding/flow.ts). */
export const SURVEY_CHOICES: readonly { id: string; label: string }[] = [
  { id: "friend", label: "A friend or colleague" },
  { id: "search", label: "A web search" },
  { id: "social", label: "Social media" },
  { id: "work", label: "At work" },
  { id: "news", label: "An article or newsletter" },
  { id: "other", label: "Somewhere else" },
];

function Card(props: { screen: Screen | "survey"; title: string; lead: string; children: ReactNode; wide?: boolean }) {
  const heading = useHeadingFocus();
  return (
    <main className="sign-in">
      <section className={`si-card ob-short${props.wide ? " wide" : ""}`} aria-labelledby="setup-title">
        <div className="si-logo">
          <AgentLogo size={28} />
          <span className="si-wordmark">Pemblo</span>
        </div>
        {props.screen !== "survey" && <p className="ob-count">{position(props.screen)}</p>}
        <h1 id="setup-title" className="si-title" ref={heading} tabIndex={-1}>
          {props.title}
        </h1>
        <p className="si-lead">{props.lead}</p>
        {props.children}
      </section>
    </main>
  );
}

export function ConnectScreen(props: {
  busy: boolean;
  problem: string | null;
  onConnect: () => void;
  onSignOut: () => void;
}) {
  return (
    <Card
      screen="connect"
      title="Connect your Google account"
      lead="Pemblo reads your mail and calendar to learn who you are and what's on your plate. It never sends anything without your yes."
    >
      {props.problem && (
        <p className="si-problem" role="alert">
          {props.problem}
        </p>
      )}
      <button type="button" className="si-button" disabled={props.busy} onClick={props.onConnect}>
        <span>{props.busy ? "One moment…" : "Connect Google"}</span>
      </button>
      <button type="button" className="si-button" disabled={props.busy} onClick={props.onSignOut}>
        <span>Sign out</span>
      </button>
    </Card>
  );
}

export function ZoneScreen(props: {
  name: string;
  onName: (name: string) => void;
  zone: string;
  zones: readonly string[];
  busy: boolean;
  problem: string | null;
  onZone: (zone: string) => void;
  onContinue: () => void;
}) {
  return (
    <Card
      screen="zone"
      title="Is this right?"
      lead="Pemblo uses your name and time zone to write times the way you'd say them."
    >
      <dl className="ob-rows">
        <div>
          <dt id="ob-name-label">Name</dt>
          <dd>
            <input
              className="ob-select"
              type="text"
              aria-labelledby="ob-name-label"
              autoComplete="name"
              maxLength={80}
              value={props.name}
              onChange={(e) => props.onName(e.target.value)}
            />
          </dd>
        </div>
        <div>
          <dt id="ob-zone-label">Time zone</dt>
          <dd>
            <select
              className="ob-select"
              aria-labelledby="ob-zone-label"
              value={props.zone}
              onChange={(e) => props.onZone(e.target.value)}
            >
              {props.zones.map((z) => (
                <option key={z} value={z}>
                  {z.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </dd>
        </div>
      </dl>
      {props.problem && (
        <p className="si-problem" role="alert">
          {props.problem}
        </p>
      )}
      <button type="button" className="si-button" disabled={props.busy} onClick={props.onContinue}>
        <span>{props.busy ? "One moment…" : "Continue"}</span>
      </button>
    </Card>
  );
}

export function SurveyScreen(props: {
  busy: boolean;
  problem: string | null;
  onAnswer: (answer: string, other?: string) => void;
  onSkip: () => void;
}) {
  const [answer, setAnswer] = useState<string | null>(null);
  const [other, setOther] = useState("");
  return (
    <Card
      screen="survey"
      title="How did you hear about Pemblo?"
      lead="One quick question. It only helps us know where people find us."
    >
      <fieldset className="ob-survey">
        <legend className="ob-survey-legend">Pick the closest</legend>
        {SURVEY_CHOICES.map((c) => (
          <label key={c.id} className="ob-survey-choice">
            <input type="radio" name="survey" checked={answer === c.id} onChange={() => setAnswer(c.id)} />
            <span>{c.label}</span>
          </label>
        ))}
      </fieldset>
      {answer === "other" && (
        <input
          className="ob-select ob-survey-other"
          type="text"
          aria-label="Tell us where"
          placeholder="Tell us where"
          maxLength={200}
          value={other}
          onChange={(e) => setOther(e.target.value)}
        />
      )}
      {props.problem && (
        <p className="si-problem" role="alert">
          {props.problem}
        </p>
      )}
      <button
        type="button"
        className="si-button"
        disabled={props.busy || answer === null}
        onClick={() => answer && props.onAnswer(answer, answer === "other" ? other.trim() || undefined : undefined)}
      >
        <span>{props.busy ? "One moment…" : "Continue"}</span>
      </button>
      <button type="button" className="si-button" disabled={props.busy} onClick={props.onSkip}>
        <span>Skip</span>
      </button>
    </Card>
  );
}

export function ReadingScreen(props: { done: boolean; onContinue: () => void }) {
  return (
    <Card
      screen="reading"
      title={props.done ? "Pemblo has read your mail and calendar" : "Pemblo is reading your mail and calendar"}
      lead={
        props.done
          ? "Next you can check what it learned."
          : "This takes a few minutes. You can keep going while it works."
      }
    >
      <button type="button" className="si-button" onClick={props.onContinue}>
        <span>Continue</span>
      </button>
    </Card>
  );
}

export function CheckScreen(props: { busy: boolean; problem: string | null; onDone: () => void }) {
  const p = useProfile();
  const heading = useHeadingFocus();
  return (
    <main className="ob-check" aria-labelledby="check-title">
      <header className="ob-check-head">
        <p className="ob-count">{position("check")}</p>
        <h1 id="check-title" className="si-title" ref={heading} tabIndex={-1}>
          Here's what Pemblo learned about you
        </h1>
        <p className="si-lead">Fix anything that's off. You can change all of this later.</p>
      </header>
      <div className="ob-check-body">
        <YouView
          sections={p.sections ?? null}
          problem={p.problem}
          busy={p.busy}
          revealed={p.revealed}
          onConfirm={(s, f) => p.confirm(s, f.key, f.fieldVersion, f.hidden === true)}
          onIgnore={(s, f) => p.ignore(s, f.key, f.fieldVersion)}
          onReveal={(s, f) => p.reveal(s, f.key, f.fieldVersion)}
          onCorrect={(s, f, text) => p.correct(s, f.key, f.fieldVersion, text)}
          onRemove={(s, f) => p.remove(s, f.key, f.fieldVersion)}
        />
      </div>
      <footer className="ob-check-foot">
        {props.problem && (
          <p className="si-problem" role="alert">
            {props.problem}
          </p>
        )}
        <button type="button" className="si-button" disabled={props.busy} onClick={props.onDone}>
          <span>{props.busy ? "One moment…" : "Looks right, let's go"}</span>
        </button>
      </footer>
    </main>
  );
}

const browserZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};

const zonesList = (): string[] => {
  try {
    return Intl.supportedValuesOf("timeZone");
  } catch {
    return ["UTC"];
  }
};

function Flow({ state, children }: { state: SetupState | undefined; children: ReactNode }) {
  const act = useSetupActions();
  const me = useQuery(api.users.me, {}) as { name: string | null; timezone: string } | undefined;
  const { signOut } = useAuthActions();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [readingSeen, setReadingSeen] = useState(false);
  const [surveyDone, setSurveyDone] = useState(false);
  const [zone, setZone] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const marked = useRef(new Set<string>());
  const [tries, setTries] = useState(0);

  // Tell the server what is already true: terms accepted, Google connected.
  useEffect(() => {
    if (!state) return;
    for (const step of stepsToMark(state)) {
      if (marked.current.has(step)) continue;
      marked.current.add(step);
      act.complete(step).catch((e) => {
        marked.current.delete(step);
        setProblem(plainError(e));
      });
    }
  }, [state, tries]);

  // Where the person came from (26.10): asked once while setup is under way, with the invite code kept from a link, if there was one.
  const claimed = useRef(false);
  const underway = !!state && state.enabled && !state.finished;
  useEffect(() => {
    if (!underway || claimed.current) return;
    claimed.current = true;
    act
      .claimSource(keptReferralCode())
      .then(() => forgetReferralCode())
      .catch(() => {
        claimed.current = false;
      });
  }, [underway]);

  const screen = state ? screenFor(state, readingSeen) : null;
  const finishing = useRef(false);
  const recorded = !!state && readyToFinish(state);
  useEffect(() => {
    if (screen !== "finishing" || !recorded || finishing.current) return;
    finishing.current = true;
    act.finish().catch((e) => setProblem(plainError(e)));
  }, [screen, recorded, tries]);

  // leaving: the page is going away on success (Google's consent page), so the button stays off until then.
  const run = async (fn: () => Promise<unknown>, leaving = false) => {
    setBusy(true);
    setProblem(null);
    try {
      await fn();
      if (leaving) return;
    } catch (e) {
      setProblem(plainError(e));
    }
    setBusy(false);
  };

  if (state === undefined || (screen === "zone" && me === undefined))
    return (
      <main className="splash" role="status" aria-label="Loading">
        <AgentLogo size={44} />
      </main>
    );
  if (screen === null) return <>{children}</>;
  if (screen === "connect")
    return (
      <ConnectScreen
        busy={busy}
        problem={problem}
        onConnect={() => void run(async () => location.assign(await connectionCalls.start()), true)}
        onSignOut={() => void signOut()}
      />
    );
  if (screen === "zone") {
    const zones = zonesList();
    const chosen = zone ?? me?.timezone ?? browserZone();
    return (
      <ZoneScreen
        name={name ?? me?.name ?? ""}
        onName={setName}
        zone={chosen}
        zones={zones.includes(chosen) ? zones : [chosen, ...zones]}
        busy={busy}
        problem={problem}
        onZone={setZone}
        onContinue={() =>
          void run(async () => {
            // Only a changed name is saved; the server trims it and says plainly if it isn't a name.
            if (name !== null && name.trim() !== (me?.name ?? "")) await act.setName(name);
            await act.setZone(chosen);
            zonePickedInSetup(chosen);
            await act.complete(zoneStep(state));
          })
        }
      />
    );
  }
  if (screen === "reading" && !surveyDone && !state.surveyed)
    return (
      <SurveyScreen
        busy={busy}
        problem={problem}
        onAnswer={(answer, other) =>
          void run(async () => {
            await act.answerSurvey(answer, other);
            setSurveyDone(true);
          })
        }
        onSkip={() => {
          setSurveyDone(true);
        }}
      />
    );
  if (screen === "reading")
    return <ReadingScreen done={state.ready?.building === "done"} onContinue={() => setReadingSeen(true)} />;
  if (screen === "check")
    return <CheckScreen busy={busy} problem={problem} onDone={() => void run(() => act.complete("profile_review"))} />;
  return (
    <main className="splash" role="status" aria-label="Finishing setup">
      <AgentLogo size={44} />
      {problem && (
        <>
          <p className="si-problem" role="alert">
            {problem}
          </p>
          <button
            type="button"
            className="si-button"
            onClick={() => {
              setProblem(null);
              finishing.current = false;
              marked.current.clear();
              setTries((n) => n + 1);
            }}
          >
            <span>Try again</span>
          </button>
        </>
      )}
    </main>
  );
}

// Only reading setup is guarded: if that fails (a server without it) the app opens, and an error inside the app itself is never hidden.
class Guard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Probe({ onState }: { onState: (s: SetupState | undefined) => void }) {
  const state = useSetupState();
  useEffect(() => onState(state), [state, onState]);
  return null;
}

/** How long setup may take to read before the app opens anyway: nobody is kept on a splash by a read that never answers. */
export const READ_TIMEOUT_MS = 10_000;

export function SetupGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SetupState | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const unread = state === undefined;
  useEffect(() => {
    if (!unread) return;
    const timer = window.setTimeout(() => setFailed(true), READ_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [unread]);
  if (failed) return <>{children}</>;
  return (
    <>
      <Guard onFail={() => setFailed(true)}>
        <Probe onState={setState} />
      </Guard>
      <Flow state={state}>{children}</Flow>
    </>
  );
}
