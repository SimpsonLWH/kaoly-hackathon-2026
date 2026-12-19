import { useRef, useState } from "react";
import { useRoutineActions, useStockRoutines } from "./data/routines";
import {
  categoryOf,
  chipsWithRoutines,
  type ExploreChip,
  type ExploreRoutine,
  featured,
  installed,
  TILE,
  underChip,
} from "./explore-model";
import { type GlyphName, TIcon } from "./glyphs";
import "./powers-explore.css";

// Powers > Explore, live on convex/stockRoutines.ts: a row of featured ready-made routines (not installed yet), then "Routines from
// Pemblo" with the reference's task chips and a grid where each routine says Install or Installed (ui-map/powers-tabs). Install is
// stockRoutines.turnOn, the same as Routines' "turn on"; it makes the owner's own copy and turns it on.
//
// Not here, because nothing backs them yet: routines other people shared into Explore (no sharing table, see the Powers tabs scope note).

// The catalogue's icon names, as our glyphs.
const GLYPH: Record<string, GlyphName> = {
  inbox: "inbox",
  shield: "shield",
  sun: "sun",
  calendar: "calendar",
  mail: "mail",
  clock: "clock",
  chart: "chart",
  alert: "alert",
  checklist: "checklist",
  book: "book",
  briefcase: "briefcase",
  people: "team",
  list: "checklist",
  receipt: "doc",
  table: "doc",
  notes: "pencil",
  newspaper: "doc",
  hourglass: "clock",
  moon: "sun",
  plane: "arrowUpRight",
  return: "loop",
  map: "pin",
  check: "check",
};

function Tile({ item, size }: { item: ExploreRoutine; size: 40 | 48 }) {
  return (
    <span className={`px-tile px-tile-${TILE[categoryOf(item)]} px-tile-${size}`} aria-hidden="true">
      <TIcon name={GLYPH[item.icon] ?? "loop"} size={size === 48 ? 24 : 20} />
    </span>
  );
}

export function PowersExplore() {
  const list = useStockRoutines();
  const actions = useRoutineActions();
  const [chip, setChip] = useState<ExploreChip>("All");
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; problem: boolean } | null>(null);
  const row = useRef<HTMLDivElement>(null);
  if (list === null) return <p className="t-empty">Loading…</p>;
  const top = featured(list);
  const chips = chipsWithRoutines(list);
  const shown = underChip(list, chips.includes(chip) ? chip : "All");

  const install = async (item: ExploreRoutine) => {
    setBusy(item.slug);
    setNote(null);
    try {
      const line = await actions.turnOnStock(item.slug);
      setNote({ text: typeof line === "string" && line ? line : `${item.name} is on.`, problem: false });
    } catch (err) {
      setNote({
        text: err instanceof Error ? err.message : "That routine can't be turned on right now.",
        problem: true,
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="px">
      {note && (
        <p className={note.problem ? "px-note problem" : "px-note"} role={note.problem ? "alert" : "status"}>
          {note.text}
        </p>
      )}
      {top.length > 0 && (
        <div className="px-featured-wrap">
          <div className="px-featured" ref={row}>
            {top.map((item) => (
              <article key={item.slug} className="px-feature" aria-label={item.name}>
                <Tile item={item} size={48} />
                <h2 className="px-feature-name">{item.name}</h2>
                <p className="px-feature-by">Pemblo</p>
                <p className="px-feature-text">{item.description}</p>
                <button
                  type="button"
                  className="px-install-wide"
                  disabled={busy === item.slug}
                  onClick={() => void install(item)}
                >
                  {busy === item.slug ? "Installing…" : "Install"}
                </button>
              </article>
            ))}
          </div>
          {top.length > 3 && (
            <button
              type="button"
              className="px-scroll"
              aria-label="Scroll right"
              onClick={() => row.current?.scrollBy({ left: 300, behavior: "smooth" })}
            >
              <TIcon name="chevronRight" size={16} />
            </button>
          )}
        </div>
      )}
      <section className="px-library" aria-labelledby="px-library-title">
        <h2 className="px-heading" id="px-library-title">
          Routines from Pemblo
        </h2>
        <p className="px-sub">Ready-made routines to help you get started.</p>
        <div className="px-chips" role="tablist" aria-label="Kind of routine">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={c === chip}
              className={`px-chip${c === chip ? " on" : ""}`}
              onClick={() => setChip(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="px-grid">
          {shown.map((item) => (
            <article key={item.slug} className="px-card" aria-label={item.name}>
              <div className="px-card-top">
                <Tile item={item} size={40} />
                {installed(item) ? (
                  <span className="px-installed">
                    <TIcon name="check" size={16} />
                    Installed
                  </span>
                ) : (
                  <button
                    type="button"
                    className="px-install"
                    aria-label={`Install ${item.name}`}
                    disabled={busy === item.slug}
                    onClick={() => void install(item)}
                  >
                    {busy === item.slug ? "Installing…" : "Install"}
                  </button>
                )}
              </div>
              <h3 className="px-card-name">{item.name}</h3>
              <p className="px-card-text">{item.description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
