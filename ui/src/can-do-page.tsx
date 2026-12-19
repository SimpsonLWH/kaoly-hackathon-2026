import { useRef } from "react";
import { useAgentLook } from "./agent-look";
import { type Change, replyTo, summaryLine } from "./can-do-chat-model";
import {
  ACTIONS,
  ALWAYS_ASKS,
  LEVEL_LABEL,
  LEVEL_MEANING,
  type Level,
  OWN_START_MEANING,
  START_LABEL,
  START_MEANING,
} from "./can-do-model";
import { type ApprovalDefaults, type StartMode, useApprovalDefaults } from "./data/approval-defaults";
import { type DoneOnItsOwn, type LockedAsk, type ServerAction, useCanDo } from "./data/can-do";
import { enabled } from "./features";
import { TIcon } from "./glyphs";
import { type ApplyResult, PageSummary, TalkToPage, useVisibleChange } from "./page-talk";
import { Group, Row } from "./settings-parts";
import { TrustedGroups, type TrustedViewProps, useTrustedViewProps } from "./trusted-page";
import { Segmented } from "./ui";
import "./can-do.css";

// What your AI employee can do: one page for what it may do on its own, what always asks, who you trust, and what it did on its own this
// week. The levels, the always-ask list and the activity all come from what the gate really does. Plain words throughout.

export interface CanDoViewProps {
  /** The actions as the gate has them; undefined while loading. */
  actions: ServerAction[] | undefined;
  /** The things that always ask; the page's own list until the real one arrives. */
  locked?: LockedAsk[];
  /** What your AI employee did on its own in the last week; undefined while loading. */
  feed?: DoneOnItsOwn[];
  /** Saves one action's level; false when it did not go through. */
  onLevel: (action: string, level: Level) => Promise<boolean>;
  trusted: TrustedViewProps;
  /** How a new chat starts; undefined while loading, left out where it is not shown. */
  starts?: { value: ApprovalDefaults | undefined; onChange: (patch: Partial<ApprovalDefaults>) => Promise<boolean> };
  problem?: string | null;
  /** Why a change to how a new chat starts did not save. */
  startsProblem?: string | null;
  /** Your AI employee: its photo and name for the top of the page, and the chat on it. */
  pemble?: { name: string; slug: string };
}

/** The page, live. */
export function CanDoPage() {
  const { actions, locked, feed, problem, onLevel } = useCanDo();
  const trusted = useTrustedViewProps(enabled("trusted-suggestions"));
  const starts = useApprovalDefaults();
  const pemble = useAgentLook();
  return (
    <CanDoView
      actions={actions}
      locked={locked}
      feed={feed}
      onLevel={onLevel}
      trusted={trusted}
      starts={starts}
      problem={problem}
      startsProblem={starts.problem}
      pemble={pemble}
    />
  );
}

const ago = (at: number, now = Date.now()): string => {
  const mins = Math.max(0, Math.round((now - at) / 60_000));
  if (mins < 60) return mins <= 1 ? "just now" : `${mins} minutes ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return hours === 1 ? "an hour ago" : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
};

const STATUS: Record<DoneOnItsOwn["status"], string> = {
  done: "Done",
  failed: "Didn't work",
  pending: "Working on it",
};

function StartRow<M extends StartMode>(props: {
  id: string;
  title: string;
  meaning: Record<StartMode, string>;
  modes: M[];
  value: M;
  onChange: (mode: M) => void;
}) {
  return (
    <Row label={props.title} detail={props.meaning[props.value]}>
      <Segmented<M>
        id={`can-do-start-${props.id}`}
        label={props.title}
        value={props.value}
        options={props.modes.map((value) => ({ value, label: START_LABEL[value] }))}
        onChange={props.onChange}
      />
    </Row>
  );
}

/** Everything under your AI employee's name and picture, as the rest of Settings: groups of rows with the control on the right. */
export function CanDoView({
  actions,
  locked,
  feed,
  onLevel,
  trusted,
  starts,
  problem,
  startsProblem,
  pemble,
}: CanDoViewProps) {
  const visible = useVisibleChange();
  const levels: Record<string, Level | undefined> = Object.fromEntries((actions ?? []).map((a) => [a.id, a.level]));
  const sendLevels = actions?.find((a) => a.id === "send-email")?.levels;
  const ctx = {
    levels,
    groups: (trusted.lists ?? []).map((l) => ({ name: l.name, mode: l.mode })),
    ready: actions !== undefined,
    sendLevels,
  };
  // What is set right now, for checking a proposal when you say yes.
  const latest = useRef({ ...ctx, lists: trusted.lists });
  latest.current = { ...ctx, lists: trusted.lists };

  // A change is made on the real control, one at a time: scroll to it, then change it, then light it. Each is checked against what
  // it was proposed against first, and the page says so if it did not go through.
  const apply = async (changes: Change[]): Promise<ApplyResult> => {
    const now = latest.current;
    const gone = (c: Change) =>
      c.kind === "level"
        ? (now.levels[c.action] ?? "ask") !== c.from
        : now.groups.find((g) => g.name === c.group)?.mode !== c.from;
    if (changes.some(gone)) return "stale";
    let done = 0;
    for (const c of changes) {
      const target = c.kind === "level" ? { row: c.action } : { group: c.group };
      const ok = await visible.change(target, async () => {
        if (c.kind === "level") return onLevel(c.action, c.level);
        // The group as it is now, not as it was when you said yes: its people are saved whole.
        const list = latest.current.lists?.find((l) => l.name === c.group);
        return list ? (await trusted.onTrustGroup(list)) !== false : false;
      });
      if (!ok) return done > 0 ? "partial" : "failed";
      done++;
    }
  };

  const asks = locked && locked.length > 0 ? locked : ALWAYS_ASKS;
  return (
    <div className="can-do aide-card">
      <h2 className="aide-card-title">What your AI employee can do</h2>
      {pemble && <PageSummary slug={pemble.slug}>{summaryLine(ctx)}</PageSummary>}
      {pemble && (
        <TalkToPage<Change>
          name={pemble.name}
          reply={(said) => replyTo(said, latest.current)}
          apply={apply}
          onApplied={visible.settle}
        />
      )}
      <Group title="On its own">
        <Row label="Draft emails" detail="Free. Nothing is sent until you say yes.">
          <TIcon name="check" size={18} className="can-do-tick" />
        </Row>
        {actions === undefined ? (
          <p className="empty">Loading…</p>
        ) : (
          ACTIONS.map((spec) => {
            const a = actions.find((x) => x.id === spec.id);
            const soon = !a || !a.available;
            const offered = (a?.levels ?? spec.levels).filter((l): l is Level => spec.levels.includes(l));
            const level = a && offered.includes(a.level) ? a.level : "ask";
            return (
              <Row
                key={spec.id}
                rowId={spec.id}
                flash={visible.lit.row === spec.id}
                label={spec.title}
                detail={soon ? spec.line : LEVEL_MEANING[level]}
              >
                {soon ? (
                  <span className="can-do-soon">Coming soon</span>
                ) : (
                  <Segmented<Level>
                    id={`can-do-${spec.id}`}
                    label={spec.title}
                    value={level}
                    options={offered.map((value) => ({ value, label: LEVEL_LABEL[value] }))}
                    onChange={(l) => void onLevel(spec.id, l)}
                  />
                )}
              </Row>
            );
          })
        )}
      </Group>

      {starts && (
        <Group title="How a new chat starts" foot="Only new chats. A chat you already have keeps the way it is set.">
          {starts.value === undefined ? (
            <p className="empty" role="status">
              Loading…
            </p>
          ) : (
            <>
              <StartRow
                id="own"
                title="Chats started for you"
                meaning={OWN_START_MEANING}
                modes={["auto", "strict"] as ("auto" | "strict")[]}
                value={starts.value.ownThreads}
                onChange={(ownThreads) => void starts.onChange({ ownThreads })}
              />
              <StartRow
                id="created"
                title="Chats you start yourself"
                meaning={START_MEANING}
                modes={["auto", "balanced", "strict"]}
                value={starts.value.createdThreads}
                onChange={(m) => void starts.onChange({ createdThreads: m })}
              />
            </>
          )}
        </Group>
      )}

      <Group title="Always asks first">
        {asks.map((a) => (
          <Row key={a.id} label={a.title} detail={a.line}>
            <TIcon name="lock" size={16} className="can-do-lock" />
          </Row>
        ))}
      </Group>

      <Group title="People you trust" foot="Used when an action is set to Unless trusted.">
        <TrustedGroups {...trusted} flashGroup={visible.lit.group} />
      </Group>

      <Group title="What I did on my own this week">
        {feed === undefined ? (
          <p className="empty">Loading…</p>
        ) : feed.length === 0 ? (
          <Row label="Nothing yet" detail="Anything I do without asking will show here.">
            {null}
          </Row>
        ) : (
          feed.slice(0, 8).map((f) => (
            <Row
              key={`${f.at}-${f.tool}`}
              label={f.title.charAt(0).toUpperCase() + f.title.slice(1)}
              detail={[f.touched.length > 0 ? f.touched.join(", ") : null, f.about, ago(f.at)]
                .filter(Boolean)
                .join(" · ")}
            >
              <span className="can-do-feed-meta">{STATUS[f.status]}</span>
            </Row>
          ))
        )}
      </Group>
      {[problem, trusted.problem, startsProblem].filter(Boolean).map((text) => (
        <p key={text} className="problem" role="alert">
          {text}
        </p>
      ))}
    </div>
  );
}
