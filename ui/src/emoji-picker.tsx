import { useEffect, useMemo, useRef, useState } from "react";
import { TIcon } from "./glyphs";

// The emoji picker (measured): 296 by 340, a search field across the top, then every
// emoji in Unicode's groups under 12px headings, nine to a row in 32px cells (18px glyphs, 6px
// radius). The emoji list loads on first open, so it stays out of the main bundle.

type Group = { label: string; items: { emoji: string; name: string }[] };

let cache: Promise<Group[]> | null = null;
function loadGroups(): Promise<Group[]> {
  cache ??= import("./emoji-data").then((m) =>
    m.EMOJI_GROUPS.map((g) => ({
      label: g.label,
      items: g.items.split("|").map((it) => {
        const space = it.indexOf(" ");
        return { emoji: it.slice(0, space), name: it.slice(space + 1) };
      }),
    })),
  );
  return cache;
}

/** Groups narrowed to the emoji whose name has every word of the search in it. */
export function searchEmoji(groups: Group[], q: string): Group[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return groups;
  return groups
    .map((g) => ({ ...g, items: g.items.filter((it) => words.every((w) => it.name.includes(w))) }))
    .filter((g) => g.items.length > 0);
}

export function EmojiPicker({ onPick }: { onPick: (emoji: string) => void }) {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [q, setQ] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let live = true;
    loadGroups().then(
      (g) => live && setGroups(g),
      () => live && setGroups([]),
    );
    field.current?.focus({ preventScroll: true });
    return () => {
      live = false;
    };
  }, []);
  const shown = useMemo(() => (groups ? searchEmoji(groups, q) : []), [groups, q]);
  const first = shown[0]?.items[0]?.emoji;
  return (
    <div className="emoji-picker">
      <label className="emoji-search">
        <TIcon name="search" size={16} />
        <input
          ref={field}
          type="search"
          placeholder="Search…"
          aria-label="Search emoji"
          value={q}
          maxLength={40}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && first) {
              e.preventDefault();
              onPick(first);
            }
          }}
        />
      </label>
      <div className="emoji-body">
        {groups === null && <p className="emoji-empty">Loading…</p>}
        {groups !== null && shown.length === 0 && <p className="emoji-empty">No emoji match that.</p>}
        {shown.map((g) => (
          <section key={g.label} aria-label={g.label}>
            <p className="emoji-head">{g.label}</p>
            <div className="emoji-grid">
              {g.items.map((it) => (
                <button
                  key={it.emoji}
                  type="button"
                  className="emoji-cell"
                  aria-label={it.name}
                  title={it.name}
                  onClick={() => onPick(it.emoji)}
                >
                  {it.emoji}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
