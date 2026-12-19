import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { type GlyphName, TIcon } from "./glyphs";
import { usePop } from "./motion";
import { powers } from "./powers-api";
import { LOOK_COLORS, LOOK_ICONS, LOOK_ROWS, routineGlyph } from "./powers-glyph";
import { errorText } from "./powers-parts";
import type { Routine } from "./powers-types";

// The routine tile and its "Icon & color" editor (measured): a 64px tile with a 16px radius opens a
// 384px popover 12px below it: the title and a Random button, "Color" over two rows of eleven 24px
// swatches (Bright, then Deep), a search field, then the icons in rows of eight. A pick saves at once.

/** The icon name as words, for its label and the search ("chevronDown" reads "chevron down"). */
function words(name: string): string {
  return name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
}

export function RoutineLook({
  routine,
  onSaved,
  onPick,
}: {
  routine: { id: string; name: string; look?: Routine["look"] };
  onSaved: (r: Routine) => void;
  /** Saves a pick through this instead of the old routines API. */
  onPick?: (look: { icon: string; color: string }) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [look, setLook] = useState(routine.look);
  const root = useRef<HTMLDivElement>(null);
  const pop = usePop("top left");
  const glyph = routineGlyph({ ...routine, look });
  const chosenColor = LOOK_COLORS.find((c) => c.rgb === glyph.color)?.id ?? null;

  useEffect(() => setLook(routine.look), [routine.look]);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  async function save(next: { icon: string; color: string }) {
    const before = look;
    setLook(next);
    setProblem(null);
    try {
      if (onPick) await onPick(next);
      else onSaved((await powers.setLook(routine.id, next)).routine);
    } catch (err) {
      setLook(before);
      setProblem(errorText(err));
    }
  }

  // A colour keeps the current icon, and an icon keeps the current colour.
  const pickColor = (color: string) => void save({ icon: glyph.icon, color });
  const pickIcon = (icon: GlyphName) =>
    void save({ icon, color: chosenColor ?? (LOOK_COLORS[0] as (typeof LOOK_COLORS)[number]).id });
  const random = () => {
    const color = (LOOK_COLORS[Math.floor(Math.random() * LOOK_COLORS.length)] as (typeof LOOK_COLORS)[number]).id;
    const icon = LOOK_ICONS[Math.floor(Math.random() * LOOK_ICONS.length)] as GlyphName;
    void save({ icon, color });
  };
  const q = query.trim().toLowerCase();
  const icons = LOOK_ICONS.filter((n) => !q || words(n).includes(q));

  return (
    <div className="rl-wrap" ref={root}>
      <button
        type="button"
        className="rl-tile"
        style={{ background: glyph.color }}
        aria-label="Edit routine icon and color"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <TIcon name={glyph.icon} size={32} stroke={1.9} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div key="look" role="dialog" aria-label="Routine appearance" className="rl-pop" {...pop}>
            <div className="rl-head">
              <span className="rl-title">Icon &amp; color</span>
              <button type="button" className="rl-random" aria-label="Random" title="Random" onClick={random}>
                <TIcon name="shuffle" size={16} stroke={2} />
              </button>
            </div>
            <div className="rl-label">Color</div>
            <div className="rl-colors">
              {LOOK_ROWS.flat().map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="rl-swatch"
                  style={{ background: c.rgb }}
                  aria-label={c.name.replace(/^(\w)/, (m) => m.toUpperCase())}
                  title={c.name.replace(/^(\w)/, (m) => m.toUpperCase())}
                  aria-pressed={chosenColor === c.id}
                  onClick={() => pickColor(c.id)}
                />
              ))}
            </div>
            <input
              className="rl-search"
              type="search"
              placeholder="Search for an icon"
              aria-label="Search icons"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="rl-icons">
              {icons.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="rl-icon"
                  aria-label={words(n).replace(/^(\w)/, (m) => m.toUpperCase())}
                  aria-pressed={glyph.icon === n}
                  onClick={() => pickIcon(n)}
                >
                  <TIcon name={n} size={20} />
                </button>
              ))}
              {icons.length === 0 && <p className="rl-none">No icons match “{query.trim()}”.</p>}
            </div>
            {problem && (
              <p className="problem" role="alert">
                {problem}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
