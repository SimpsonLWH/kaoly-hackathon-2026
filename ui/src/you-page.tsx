import { useRef, useState } from "react";
import { useAgentLook } from "./agent-look";
import { useGoogleAccounts } from "./data/connections";
import { useGettingToKnow } from "./data/memory-progress";
import { useProfile } from "./data/profile";
import { type ApplyResult, PageSummary, TalkToPage, useVisibleChange } from "./page-talk";
import { type ProfileField, type ProfileSection, type Revealed, shownValue, waiting } from "./profile-model";
import { go } from "./router";
import { Group } from "./settings-parts";
import { useStore } from "./store";
import { type YouChange, youReply, youSummary } from "./you-chat-model";
import { Fact, MissingFact } from "./you-facts";
import { findFact, GROUPS, type Placed, unplaced } from "./you-groups";
import "./settings-modal.css";
import "./you-page.css";

// You: what your AI employee knows about you, in Settings. Your AI employee speaks first, then six groups of facts. A fact it is unsure
// about says "Not sure", with one button to say they are all right; one it does not have says so quietly, never a blank row. A newer value
// beside one you confirmed is one quiet line under it. A private value stays hidden until you ask to see it. Payment details are
// never shown. Everything shown is drawn inert: a hidden character is a visible mark.

export function YouPage() {
  const p = useProfile();
  return (
    <YouView
      gettingToKnow={useGettingToKnow()}
      sections={p.sections ?? null}
      problem={p.problem}
      busy={p.busy}
      revealed={p.revealed}
      onConfirm={(s, f) => p.confirm(s, f.key, f.fieldVersion, f.hidden === true)}
      onIgnore={(s, f) => p.ignore(s, f.key, f.fieldVersion)}
      onStillRight={(s, f) => p.stillRight(s, f.key, f.fieldVersion)}
      onReveal={(s, f) => p.reveal(s, f.key, f.fieldVersion)}
      onCorrect={(s, f, text) => p.correct(s, f.key, f.fieldVersion, text)}
      onRemove={(s, f) => p.remove(s, f.key, f.fieldVersion)}
    />
  );
}

export interface YouViewProps {
  /** Null while loading. */
  sections: ProfileSection[] | null;
  problem: string | null;
  busy: ReadonlySet<string>;
  revealed: Record<string, Revealed>;
  // Each answers false when it did not go through.
  onConfirm: (section: string, field: ProfileField) => void | Promise<boolean>;
  onIgnore: (section: string, field: ProfileField) => void | Promise<boolean>;
  /** "Still right?" answered yes on a value confirmed long ago. */
  onStillRight?: (section: string, field: ProfileField) => void | Promise<boolean>;
  onReveal: (section: string, field: ProfileField) => void | Promise<boolean>;
  onCorrect: (section: string, field: ProfileField, text: string) => void | Promise<boolean>;
  onRemove: (section: string, field: ProfileField) => void | Promise<boolean>;
  /** The row just changed from the chat (`section/key`), lit for a moment. */
  lit?: string;
  /** The first read of your accounts is still running. */
  gettingToKnow?: boolean;
}

export function YouView(props: YouViewProps) {
  const { sections, problem } = props;
  const look = useAgentLook();
  const visible = useVisibleChange();
  const me = useStore((s) => s.dashboard?.myName) || null;
  const callName = useStore((s) => s.dashboard?.callName) || null;
  const myEmail = useStore((s) => s.dashboard?.myEmail) ?? null;
  const accounts = useGoogleAccounts();
  const [applying, setApplying] = useState(false);
  const busy = useRef(false);
  // The facts as they are right now, for checking an answer when you say yes.
  const latest = useRef(sections);
  latest.current = sections;
  if (!sections) return <p className="empty">Loading…</p>;
  const nameField = findFact(sections, ["name"]);
  const photoRaw = findFact(sections, ["photo"])?.field;
  // Only a web address is drawn as a picture; anything else falls back to your initials.
  const photoUrl =
    photoRaw?.value && /^https:\/\//i.test(photoRaw.value) && !photoRaw.hidden ? photoRaw.value : undefined;
  const emails = [
    ...new Set([myEmail, ...(accounts ?? []).map((a) => a.accountEmail)].filter((e): e is string => !!e)),
  ];
  const rest = unplaced(sections);
  // What you asked to be called wins over the account's first name.
  const first = callName?.trim() || (me?.trim().split(/\s+/)[0] ?? null);
  // A change from the chat lands on the real row: scroll to it, change it, light it.
  const apply = async (changes: YouChange[]): Promise<ApplyResult> => {
    // Each answer is about a version of the fact you were shown. If a fact has changed since, nothing is touched and it is asked again.
    const now = latest.current ?? [];
    const gone = (c: YouChange) =>
      now.find((s) => s.section === c.section)?.fields.find((f) => f.key === c.field.key)?.fieldVersion !==
      c.field.fieldVersion;
    if (changes.some(gone)) return "stale";
    // Two quick answers must not both run: the second would meet a version that has already moved.
    if (busy.current) return "failed";
    busy.current = true;
    setApplying(true);
    try {
      let done = 0;
      for (const c of changes) {
        const ok = await visible.change({ row: c.row }, async () => {
          if (c.kind === "confirm") return (await props.onConfirm(c.section, c.field)) !== false;
          if (c.kind === "remove") return (await props.onRemove(c.section, c.field)) !== false;
          if (c.text) return (await props.onCorrect(c.section, c.field, c.text)) !== false;
          return false;
        });
        if (!ok) return done > 0 ? "partial" : "failed";
        done++;
      }
    } finally {
      busy.current = false;
      setApplying(false);
    }
  };
  const shown = { ...props, lit: visible.lit.row };
  // The one control: when some facts are marked "Not sure", one tap says they are all right. Anything else is said in the chat.
  // A private value counts once you have asked to see it.
  const seenPrivate = sections.flatMap((sec) =>
    sec.fields
      .filter(
        (f) =>
          f.hidden &&
          f.state === "unconfirmed" &&
          props.revealed[`${sec.section}/${f.key}`]?.version === f.fieldVersion,
      )
      .map((field) => ({ kind: "confirm" as const, row: `${sec.section}/${field.key}`, section: sec.section, field })),
  );
  // The same count the AI employee speaks: every fact it is not sure of, whether or not the button below can confirm it.
  const open = waiting(sections);
  const unsure = [...(youReply("everything looks right", sections).proposal?.changes ?? []), ...seenPrivate];
  return (
    <div className="you-page">
      <PageSummary slug={look.slug}>{youSummary(sections, first)}</PageSummary>
      <TalkToPage<YouChange>
        name={look.name}
        reply={(said) => youReply(said, sections)}
        apply={apply}
        onApplied={visible.back}
      />
      {props.gettingToKnow && (
        <p className="you-unsure" role="status">
          Getting to know you…
        </p>
      )}
      {open > 0 && (
        <div className="you-unsure" role="status">
          <span>
            {open === 1 ? "There is one thing I'm not sure about." : `There are ${open} things I'm not sure about.`}
          </span>
          {unsure.length > 0 && (
            <button type="button" className="accounts-button" disabled={applying} onClick={() => void apply(unsure)}>
              Everything looks right
            </button>
          )}
        </div>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {GROUPS.map((g) => (
        <Group key={g.id} title={g.title}>
          {g.id === "basics" && <NameRow field={nameField} me={me} props={shown} photo={photoUrl} />}
          {g.id === "contact" && <Emails emails={emails} main={myEmail} />}
          {g.facts.map((spec) => {
            const hit = findFact(sections, spec.keys);
            return hit ? (
              <Fact
                key={spec.label}
                section={hit.section}
                f={hit.field}
                props={shown}
                label={spec.label}
                shape={spec.shape}
              />
            ) : (
              <MissingFact key={spec.label} label={spec.label} />
            );
          })}
          {g.id === "work" && <WorkHours />}
        </Group>
      ))}
      {rest.length > 0 && (
        <Group title="More I have noticed">
          {rest.map((p: Placed) => (
            <Fact key={`${p.section}/${p.field.key}`} section={p.section} f={p.field} props={shown} />
          ))}
        </Group>
      )}
    </div>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase() || "Y";
}

/** The top of Basics: your picture (your initials until there is one) and your name as the title. */
function NameRow({
  field,
  me,
  props,
  photo,
}: {
  field?: Placed;
  me: string | null;
  props: YouViewProps;
  photo?: string;
}) {
  const shown = field
    ? shownValue(field.field, props.revealed[`${field.section}/${field.field.key}`])
    : (me ?? undefined);
  const mark = photo ? (
    <img className="you-avatar" src={photo} alt="" referrerPolicy="no-referrer" />
  ) : (
    <span className="you-avatar" aria-hidden="true">
      {initials(shown ?? "You")}
    </span>
  );
  if (!field) {
    return (
      <div className="you-fact you-fact-title">
        <div className="you-fact-line">
          {mark}
          <h3 className="you-title">{shown ?? "You"}</h3>
        </div>
      </div>
    );
  }
  return (
    <Fact
      section={field.section}
      f={field.field}
      props={props}
      label="Name"
      title={(value) => (
        <>
          {mark}
          <h3 className="you-title">{value}</h3>
        </>
      )}
    />
  );
}

/** Every connected address, the one you signed in with marked as the main one. */
function Emails({ emails, main }: { emails: string[]; main: string | null }) {
  if (emails.length === 0) return <MissingFact label="Email" />;
  return (
    <>
      {emails.map((e) => (
        <div key={e} className="you-fact">
          <div className="you-fact-line">
            <span className="you-label">Email</span>
            <span className="you-value">{e}</span>
            {e === main && <span className="you-main">Main</span>}
          </div>
        </div>
      ))}
    </>
  );
}

/** Work hours are set in Scheduling; here they are one line that goes there. */
function WorkHours() {
  return (
    <div className="you-fact">
      <div className="you-fact-line">
        <span className="you-label">Work hours</span>
        <span className="you-value">
          <button
            type="button"
            className="you-link you-find"
            onClick={() => go({ name: "settings", section: "scheduling" })}
          >
            See them in Scheduling
          </button>
        </span>
      </div>
    </div>
  );
}
