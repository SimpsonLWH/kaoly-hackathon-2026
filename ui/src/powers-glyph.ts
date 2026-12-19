import { GLYPH_NAMES, type GlyphName } from "./glyphs";

// The glyph and colour a routine's tile shows. Each routine gets its own (Loose-Ends Sweep
// orange checklist, Morning Briefing yellow sun, Meeting Briefing green search, Auto-inbox blue
// inbox). The owner can pick another in the routine's "Icon & color" editor; that choice (look) wins.
// The mention menu reads the same mapping, so a routine looks the same in both places.

export interface RoutineGlyph {
  icon: GlyphName;
  /** Tile fill. The glyph is drawn in white on top. */
  color: string;
}

// The routine colours (its "Icon & color" editor, measured in lab and converted to sRGB): eleven
// hues, each Bright then Deep. These are fixed tile fills, the same in both themes.
export const LOOK_COLORS: { id: string; name: string; rgb: string }[] = (
  [
    ["sun", "rgb(217, 91, 49)", "rgb(145, 43, 0)"],
    ["lichen", "rgb(131, 145, 39)", "rgb(81, 90, 22)"],
    ["rain", "rgb(78, 155, 162)", "rgb(44, 91, 96)"],
    ["butter", "rgb(160, 142, 0)", "rgb(95, 83, 2)"],
    ["lake", "rgb(80, 149, 120)", "rgb(48, 93, 74)"],
    ["bubblegum", "rgb(223, 85, 131)", "rgb(149, 21, 75)"],
    ["grass", "rgb(94, 150, 98)", "rgb(57, 96, 60)"],
    ["lavender", "rgb(161, 124, 185)", "rgb(101, 65, 123)"],
    ["acorn", "rgb(184, 128, 34)", "rgb(110, 75, 15)"],
    ["bluebell", "rgb(105, 140, 199)", "rgb(46, 81, 141)"],
    ["fawn", "rgb(176, 127, 119)", "rgb(107, 73, 68)"],
  ] satisfies [string, string, string][]
).flatMap(([hue, bright, deep]) => [
  { id: `bright-${hue}`, name: `Bright ${hue}`, rgb: bright },
  { id: `deep-${hue}`, name: `Deep ${hue}`, rgb: deep },
]);

/** Bright row first, then Deep, as the two rows of swatches are laid out. */
export const LOOK_ROWS = [
  LOOK_COLORS.filter((c) => c.id.startsWith("bright-")),
  LOOK_COLORS.filter((c) => c.id.startsWith("deep-")),
];

// Icons offered in the editor: the line icons the app draws, minus the app's own chrome glyphs.
const NOT_TILES = new Set([
  "more",
  "plus",
  "close",
  "chevronDown",
  "chevronRight",
  "tick",
  "collapseSidebar",
  "threadSearch",
  "threadDetails",
  "sidebar",
  "details",
  "running",
  "send",
  "logout",
  "sliders",
  "filter",
  "filterCircle",
  "shuffle",
  "at",
]);
export const LOOK_ICONS: GlyphName[] = GLYPH_NAMES.filter((n) => !NOT_TILES.has(n));

const KNOWN: { match: RegExp; glyph: RoutineGlyph }[] = [
  { match: /loose|open loop/i, glyph: { icon: "checklist", color: "rgb(249, 115, 22)" } },
  { match: /^morning/i, glyph: { icon: "sun", color: "rgb(247, 194, 29)" } },
  { match: /meeting/i, glyph: { icon: "search", color: "rgb(34, 197, 94)" } },
  { match: /inbox|mail/i, glyph: { icon: "inbox", color: "rgb(59, 130, 246)" } },
];

// Routines with no known name get a glyph from this set, chosen by their id, so the tile stays put.
const FALLBACK: RoutineGlyph[] = [
  { icon: "bolt", color: "rgb(139, 111, 214)" },
  { icon: "bolt", color: "rgb(208, 101, 107)" },
  { icon: "bolt", color: "rgb(79, 184, 107)" },
];

export function routineGlyph(routine: {
  id: string;
  name: string;
  look?: { icon: string; color: string };
}): RoutineGlyph {
  const base = defaultGlyph(routine);
  if (!routine.look) return base;
  const look = routine.look;
  const color = LOOK_COLORS.find((c) => c.id === look.color)?.rgb ?? base.color;
  const icon = (LOOK_ICONS as string[]).includes(routine.look.icon) ? (routine.look.icon as GlyphName) : base.icon;
  return { icon, color };
}

function defaultGlyph(routine: { id: string; name: string }): RoutineGlyph {
  const known = KNOWN.find((k) => k.match.test(routine.name));
  if (known) return known.glyph;
  let h = 0;
  for (const c of routine.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return FALLBACK[h % FALLBACK.length] as RoutineGlyph;
}
