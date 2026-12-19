import { type ReactNode, useState } from "react";
import { AutoInboxPanel } from "./auto-inbox-panel";
import { AppMark } from "./brand-icon";
import { type StockRoutine, useRoutineActions, useRoutines, useStockRoutines } from "./data/routines";
import { askConfirm, toast } from "./dialogs";
import { enabled } from "./features";
import { type GlyphName, TIcon } from "./glyphs";
import { type MenuRow, PopupMenu } from "./popup-menu";
import { powers } from "./powers-api";
import { PowersBundles } from "./powers-bundles";
import { PowersExplore } from "./powers-explore";
import { LIVE_TABS, PowersFrame } from "./powers-frame";
import { LOOK_ICONS, routineGlyph } from "./powers-glyph";
import { PowersIntegrationsLive } from "./powers-integrations-live";
import { PowersLibrary } from "./powers-library";
import { DisplayMenu, StatusMenu } from "./powers-menus";
import { Empty, errorText, Problem, Switch, useLoad } from "./powers-parts";
import { EnableControl } from "./powers-routine";
import { PowersSkills } from "./powers-skills";
import { SuggestedRoutines } from "./powers-suggested";
import type { PowersTab, Routine, Skill } from "./powers-types";
import {
  byStatus,
  type Layout,
  type RoutineSort,
  readChoice,
  type StatusFilter,
  sortRoutines,
  writeChoice,
} from "./powers-view";
import { go, rememberPrefill } from "./router";
import { Button } from "./ui";
import "./powers.css";

// Powers: the sub-nav column (powers-frame.tsx), a title and lede per page, then plain rows. Bundles sit at the foot of Routines.
// Anything that sends or posts still waits for the owner's Go (the approvals list, on Routines).

// The sub-nav item that stays lit for each page.
const LIT: Record<PowersTab, PowersTab> = {
  mine: "mine",
  routines: "routines",
  bundles: "routines",
  skills: "skills",
  integrations: "integrations",
  shared: "shared",
  explore: "explore",
};

const LEDE: Partial<Record<PowersTab, { title: string; lede: string }>> = {
  mine: {
    title: "Your powers",
    lede: "Connect your tools, automate repeatable work, and give your Pemble the instructions it needs to work your way.",
  },
  routines: { title: "Routines", lede: "Automate repeatable work on a schedule or when something changes." },
  skills: {
    title: "Skills",
    lede: "Teach your Pemble how you work with reusable instructions, examples, and reference files.",
  },
  integrations: { title: "Integrations", lede: "Connect the tools where your work already happens." },
  shared: {
    title: "Shared with you",
    lede: "Routine templates and personal instances shared with you, plus links you've opened.",
  },
  explore: { title: "Explore", lede: "" },
};

export function Powers({ tab: asked }: { tab: PowersTab }) {
  // The bare /powers address opens Routines. A named page that has nothing behind it yet says so, rather than showing Routines in its place.
  if (asked !== "mine" && !LIVE_TABS.includes(asked)) {
    const named = LEDE[asked];
    return (
      <PowersFrame lit="routines">
        <div className={`powers-page pw-tab pw-${asked}`}>
          <header className="pw-head">
            <h1 className="pw-title">{named?.title ?? "Powers"}</h1>
          </header>
          <p className="t-empty">This page isn't here yet. Routines are ready to use.</p>
        </div>
      </PowersFrame>
    );
  }
  const tab = LIVE_TABS.includes(asked) ? asked : "routines";
  const lit = LIT[tab];
  const head = LEDE[tab === "bundles" ? "routines" : tab];
  return (
    <PowersFrame lit={lit}>
      <div className={`powers-page pw-tab pw-${tab}`}>
        {head && (
          <header className="pw-head">
            <h1 className="pw-title">{head.title}</h1>
            {head.lede && <p className="pw-lede">{head.lede}</p>}
          </header>
        )}
        {tab === "mine" && <MyPowers />}
        {tab === "routines" && <Routines />}
        {tab === "bundles" && <PowersBundles />}
        {tab === "skills" && <PowersSkills />}
        {tab === "integrations" && <PowersIntegrationsLive />}
        {tab === "shared" && <PowersLibrary part="shared" />}
        {tab === "explore" && <PowersExplore />}
      </div>
    </PowersFrame>
  );
}

/** My powers: one search over everything, then Integrations, Routines and Skills, each with its
 * "All" link. Suggestions live on For you, so they are not repeated here. */
function MyPowers() {
  const routines = useLoad(() => powers.routines(), "routines");
  const skills = useLoad(() => powers.skills(), "skills");
  const integrations = useLoad(() => powers.integrations(), "integrations");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const match = (text: string) => q === "" || text.toLowerCase().includes(q);
  const none = q ? `No matches for “${query.trim()}”.` : null;

  const routineList = (routines.data?.routines ?? []).filter((r) => match(r.name) || match(r.goal));
  const skillList = (skills.data?.skills ?? []).filter((s) => match(s.name) || match(s.description));
  const connected = (integrations.data?.integrations ?? []).filter((i) => i.status === "connected");
  const appList = connected.filter((i) => match(i.name));

  return (
    <>
      <div className="pw-search pw-search-wide">
        <TIcon name="search" size={16} />
        <input
          type="search"
          aria-label="Search powers"
          placeholder="Search powers"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <Problem text={routines.error ?? skills.error ?? integrations.error} />

      <PwGroup
        title="Integrations"
        lede="Connect the tools where your work already happens."
        all="See all"
        onAll={() => go({ name: "powers", tab: "integrations" })}
      >
        {connected.length === 0 ? (
          <p className="pw-none">No apps connected yet.</p>
        ) : appList.length === 0 ? (
          <p className="pw-none">{none}</p>
        ) : (
          <ul className="pw-apps" aria-label="Connected apps">
            {appList.map((i) => (
              <li key={i.id} className="pw-app" title={i.name}>
                <span className="pw-app-tile" aria-hidden="true">
                  <AppMark slug={i.app || i.id} name={i.name} size={18} />
                </span>
                <span className="pw-app-name">{i.name}</span>
              </li>
            ))}
          </ul>
        )}
      </PwGroup>

      <PwGroup
        title="Routines"
        lede="Automate repeatable work on a schedule or when something changes."
        all="All routines"
        onAll={() => go({ name: "powers", tab: "routines" })}
      >
        {routines.data && routineList.length === 0 && <p className="pw-none">{none ?? "No routines yet."}</p>}
        {routineList.length > 0 && (
          <ul className="pw-rows">
            {routineList.map((r) => (
              <RoutineRow key={r.id} routine={r} onChanged={routines.reload} />
            ))}
          </ul>
        )}
      </PwGroup>

      <PwGroup
        title="Skills"
        lede="Teach your Pemble how you work with reusable instructions, examples, and reference files."
        all="Create a skill"
        onAll={() => go({ name: "powers", tab: "skills" })}
      >
        {skills.data && skillList.length === 0 && <p className="pw-none">{none ?? "No skills yet."}</p>}
        {skillList.length > 0 && (
          <ul className="pw-rows">
            {skillList.map((s) => (
              <SkillRow key={s.id} skill={s} />
            ))}
          </ul>
        )}
      </PwGroup>
    </>
  );
}

function PwGroup(props: { title: string; lede: string; all: string; onAll: () => void; children: ReactNode }) {
  const id = `pw-${props.title.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section className="pw-group" aria-labelledby={id}>
      <div className="pw-group-head">
        <h2 id={id}>{props.title}</h2>
        <p className="pw-lede">{props.lede}</p>
      </div>
      <div className="pw-group-body">{props.children}</div>
      <button type="button" className="pw-all" onClick={props.onAll}>
        {props.all} <span aria-hidden="true">→</span>
      </button>
    </section>
  );
}

const ROUTINE_SORT_KEY = "powers.routines.sort";
const ROUTINE_LAYOUT_KEY = "powers.routines.layout";
const ROUTINE_SORTS: { value: RoutineSort; label: string }[] = [
  { value: "updated", label: "Recently updated" },
  { value: "name", label: "Name" },
  { value: "credits", label: "Credit usage" },
];

/** Routines: a search and Create, then the scope tabs with counts, the Status menu and Display, then the ready-made ones. */
function Routines() {
  const routines = useRoutines();
  const stock = useStockRoutines();
  const actions = useRoutineActions();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<RoutineSort>(() => readChoice(ROUTINE_SORT_KEY, ["updated", "name"], "updated"));
  const [layout, setLayout] = useState<Layout>(() => readChoice(ROUTINE_LAYOUT_KEY, ["list", "card"], "list"));
  const q = query.trim().toLowerCase();

  const all = routines ?? [];
  const shown = sortRoutines(byStatus(all, status), sort).filter(
    (r) => !q || r.name.toLowerCase().includes(q) || r.goal.toLowerCase().includes(q),
  );
  // The search narrows the ready-made ones too, by name or description.
  const ready = (stock ?? []).filter(
    (s) => !s.routineId && (!q || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)),
  );
  const autoInboxId = (stock ?? []).find((s) => s.slug === AUTO_INBOX)?.routineId;
  // Creating a routine is a conversation: a new thread opens with the start of the sentence filled in.
  const create = () => {
    rememberPrefill("Create a routine that ");
    go({ name: "new" });
  };

  return (
    <>
      <div className="pw-toolbar">
        <div className="pw-search">
          <TIcon name="search" size={16} />
          <input
            type="search"
            aria-label="Search routines"
            placeholder="Search routines"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Button kind="primary" onClick={create}>
          <TIcon name="plus" size={14} /> Create
        </Button>
      </div>

      <div className="pw-filters">
        <div className="pw-tabs" role="tablist" aria-label="Routine owners">
          <button type="button" role="tab" aria-selected className="on">
            All <span className="pw-count">{all.length}</span>
          </button>
        </div>
        <div className="pw-filter-end">
          <StatusMenu label="Filter routines by status" value={status} onChange={setStatus} />
          <DisplayMenu
            label="Routine display"
            sorts={ROUTINE_SORTS.filter((s) => s.value !== "credits")}
            sort={sort}
            layout={layout}
            onSort={(v) => {
              setSort(v);
              writeChoice(ROUTINE_SORT_KEY, v);
            }}
            onLayout={(v) => {
              setLayout(v);
              writeChoice(ROUTINE_LAYOUT_KEY, v);
            }}
          />
        </div>
      </div>

      {!routines && <p className="pw-none">Loading…</p>}
      {routines && all.length === 0 && (
        <Empty
          line="Routines do a job for you on a schedule, or when mail or a meeting comes in. Describe one in plain words."
          action="Create"
          onAction={create}
        />
      )}
      {routines && all.length > 0 && shown.length === 0 && !(q && ready.length > 0) && (
        <p className="pw-none">{q ? `No matches for “${query.trim()}”.` : "Nothing matches this filter."}</p>
      )}
      {shown.length > 0 && (
        <ul className={layout === "card" ? "pw-cards" : "pw-rows"}>
          {shown.map((r) => (
            <LiveRoutineRow
              key={r.id}
              routine={r}
              actions={actions}
              card={layout === "card"}
              hasSettings={enabled("auto-inbox-settings") && autoInboxId === r.id}
            />
          ))}
        </ul>
      )}

      {ready.length > 0 && (
        <section className="pw-group" aria-label="Ready-made routines">
          <div className="pw-group-head">
            <h2>Ready-made</h2>
            <p className="pw-lede">Routines that are set up for you. Turn one on and it starts working for you.</p>
          </div>
          <ul className={layout === "card" ? "pw-cards" : "pw-rows"}>
            {ready.map((s) => (
              <StockRow key={s.slug} item={s} actions={actions} card={layout === "card"} />
            ))}
          </ul>
        </section>
      )}

      <SuggestedRoutines card={layout === "card"} />
    </>
  );
}

type Actions = ReturnType<typeof useRoutineActions>;

function LiveRoutineRow({
  routine,
  actions,
  card = false,
  hasSettings = false,
}: {
  routine: Routine;
  actions: Actions;
  card?: boolean;
  hasSettings?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const glyph = routineGlyph(routine);
  const [busy, setBusy] = useState(false);
  const attempt = async <T,>(work: () => Promise<T>, done?: string | ((result: T) => string)) => {
    setBusy(true);
    try {
      const result = await work();
      if (done) toast(typeof done === "function" ? done(result) : done);
    } catch (err) {
      toast(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    const ok = await askConfirm({
      title: `Delete ${routine.name}?`,
      body: "Its history goes too. This can't be undone.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (ok) await attempt(() => actions.remove(routine.id), `${routine.name} deleted`);
  };
  const first: MenuRow[] = [
    ...(routine.enabled
      ? [
          {
            label: "Run now",
            onSelect: () =>
              void attempt(
                () => actions.run(routine.id),
                (r) => (r.queued ? `${routine.name}: ${r.message}` : `${routine.name} is running`),
              ),
          },
          { label: "Disable routine", onSelect: () => void attempt(() => actions.setEnabled(routine.id, false)) },
        ]
      : []),
    { label: "Edit", onSelect: () => go({ name: "routine", id: routine.id }) },
  ];
  return (
    <>
      <li className={card ? "pw-card" : "pw-row"}>
        <span className="pw-tile" style={{ background: glyph.color }} aria-hidden="true">
          <TIcon name={glyph.icon} size={20} stroke={1.9} />
        </span>
        <button
          type="button"
          className="pw-row-main"
          onClick={() => go({ name: "routine", id: routine.id })}
          aria-label={`Open ${routine.name}`}
          data-tip={routine.goal || undefined}
        >
          <span className="pw-row-title">{routine.name}</span>
          <span className="pw-row-desc">{routine.goal || "No description yet."}</span>
        </button>
        <div className="pw-row-end">
          {hasSettings && <SettingsToggle name={routine.name} open={open} onToggle={() => setOpen((o) => !o)} />}
          <div className="powers-enable">
            <div className="powers-enable-row">
              <Switch
                on={routine.enabled}
                label={`${routine.name} is ${routine.enabled ? "on" : "off"}`}
                disabled={busy}
                onChange={(on) => void attempt(() => actions.setEnabled(routine.id, on))}
              />
            </div>
          </div>
          <PopupMenu
            label={`Actions for ${routine.name}`}
            triggerClass="pw-more"
            className="pw-row-menu"
            width={200}
            trigger={<TIcon name="more" size={16} />}
            groups={[{ rows: first }, { rows: [{ label: "Delete", danger: true, onSelect: () => void remove() }] }]}
          />
        </div>
      </li>
      {hasSettings && open && (
        <li className="pw-settings">
          <AutoInboxPanel />
        </li>
      )}
    </>
  );
}

const AUTO_INBOX = "auto_inbox";

/** The button on the Auto-inbox card that opens its settings under the card. */
function SettingsToggle({ name, open, onToggle }: { name: string; open: boolean; onToggle: () => void }) {
  return (
    <Button kind="text" label={`${open ? "Hide" : "Show"} settings for ${name}`} onClick={onToggle}>
      Settings
    </Button>
  );
}

/** A ready-made routine that isn't on yet: the same tile and words, with a switch that turns it on. */
function StockRow({ item, actions, card = false }: { item: StockRoutine; actions: Actions; card?: boolean }) {
  const [open, setOpen] = useState(false);
  const base = routineGlyph({ id: item.slug, name: item.name });
  const glyph = (LOOK_ICONS as string[]).includes(item.icon) ? { ...base, icon: item.icon as GlyphName } : base;
  const [busy, setBusy] = useState(false);
  const turnOn = async () => {
    setBusy(true);
    try {
      const line = await actions.turnOnStock(item.slug);
      toast(typeof line === "string" && line ? line : `${item.name} is on`);
    } catch (err) {
      toast(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  const hasSettings = item.slug === AUTO_INBOX && enabled("auto-inbox-settings");
  return (
    <>
      <li className={card ? "pw-card" : "pw-row"}>
        <span className="pw-tile" style={{ background: glyph.color }} aria-hidden="true">
          <TIcon name={glyph.icon} size={20} stroke={1.9} />
        </span>
        <div className="pw-row-main" data-tip={item.description}>
          <span className="pw-row-title">{item.name}</span>
          <span className="pw-row-desc">{item.description}</span>
        </div>
        <div className="pw-row-end">
          {hasSettings && <SettingsToggle name={item.name} open={open} onToggle={() => setOpen((o) => !o)} />}
          <Switch on={false} label={`Turn on ${item.name}`} disabled={busy} onChange={() => void turnOn()} />
        </div>
      </li>
      {hasSettings && open && (
        <li className="pw-settings">
          <AutoInboxPanel />
        </li>
      )}
    </>
  );
}

function RoutineRow({ routine, onChanged, card = false }: { routine: Routine; onChanged: () => void; card?: boolean }) {
  const glyph = routineGlyph(routine);
  return (
    <li className={card ? "pw-card" : "pw-row"}>
      <span className="pw-tile" style={{ background: glyph.color }} aria-hidden="true">
        <TIcon name={glyph.icon} size={20} stroke={1.9} />
      </span>
      <button
        type="button"
        className="pw-row-main"
        onClick={() => go({ name: "routine", id: routine.id })}
        aria-label={`Open ${routine.name}`}
        data-tip={routine.goal || undefined}
      >
        <span className="pw-row-title">{routine.name}</span>
        <span className="pw-row-desc">{routine.goal || "No description yet."}</span>
      </button>
      <div className="pw-row-end">
        <EnableControl routine={routine} onChanged={onChanged} bare />
        <RowMenu routine={routine} onChanged={onChanged} />
      </div>
    </li>
  );
}

/** The "…" menu on a routine: Disable routine, Edit, Share, then Delete under a rule. Delete asks first.
 * There is no "Select..." (bulk select): Split has no bulk actions on routines. */
function RowMenu({ routine, onChanged }: { routine: Routine; onChanged: () => void }) {
  const run = async (work: () => Promise<unknown>, done?: string) => {
    try {
      await work();
      if (done) toast(done);
      onChanged();
    } catch (err) {
      toast(errorText(err));
    }
  };
  const remove = async () => {
    const ok = await askConfirm({
      title: `Delete ${routine.name}?`,
      body: "Its runs and versions go too. This can't be undone.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (ok) await run(() => powers.deleteRoutine(routine.id), `${routine.name} deleted`);
  };
  const first: MenuRow[] = [
    ...(routine.enabled
      ? [{ label: "Disable routine", onSelect: () => void run(() => powers.setEnabled(routine.id, false)) }]
      : []),
    { label: "Edit", onSelect: () => go({ name: "routine", id: routine.id }) },
    { label: "Share", onSelect: () => void run(() => powers.shareRoutine(routine.id), "Shared to Explore") },
  ];
  return (
    <PopupMenu
      label={`Actions for ${routine.name}`}
      triggerClass="pw-more"
      className="pw-row-menu"
      width={200}
      trigger={<TIcon name="more" size={16} />}
      groups={[{ rows: first }, { rows: [{ label: "Delete", danger: true, onSelect: () => void remove() }] }]}
    />
  );
}

function SkillRow({ skill }: { skill: Skill }) {
  return (
    <li className="pw-row">
      <span className="pw-tile" style={{ background: "rgb(79, 184, 107)" }} aria-hidden="true">
        <TIcon name="book" size={20} stroke={1.9} />
      </span>
      <button
        type="button"
        className="pw-row-main"
        onClick={() => go({ name: "powers", tab: "skills" })}
        aria-label={`Open ${skill.name}`}
      >
        <span className="pw-row-title">{skill.name}</span>
        <span className="pw-row-desc">{skill.description || "No description yet."}</span>
      </button>
    </li>
  );
}
