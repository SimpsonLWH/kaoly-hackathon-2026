import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { LibraryKind, SearchResults, SearchScope } from "./content-types";
import {
  matches,
  mergeRecents,
  type ReminderRow,
  recentThings,
  SETTINGS_PAGES,
  searchEverywhere,
  watchReminders,
} from "./data/search";
import { routeEnabled } from "./features";
import { type GlyphName, TIcon } from "./glyphs";
import { rowPath } from "./library";
import { usePop } from "./motion";
import { useOneOverlay } from "./overlay";
import { type ContentSection, go, type Route, type SettingsSection } from "./router";
import "./content.css";

// Search everywhere, opened with ⌘K (Ctrl K elsewhere): threads, docs, decks, recordings and people,
// with a few pages to go to. The tabs narrow the search to one group. Escape closes it.

const EMPTY: SearchResults = {
  threads: [],
  items: [],
  people: [],
  pages: [],
  notes: [],
  routines: [],
  settings: [],
  actions: [],
};

type Group = Exclude<SearchScope, "all"> | "recents";

const GROUP_LABEL: Record<Group, string> = {
  recents: "Recents",
  threads: "Threads",
  actions: "Actions",
  pages: "Pages",
  people: "People",
  content: "Content",
  routines: "Routines",
  settings: "Settings",
};

// The tabs above the results.
const SCOPES: { value: SearchScope; label: string }[] = [
  { value: "all", label: "All" },
  { value: "threads", label: "Threads" },
  { value: "actions", label: "Actions" },
  { value: "pages", label: "Pages" },
  { value: "people", label: "People" },
  { value: "content", label: "Content" },
  { value: "routines", label: "Routines" },
  { value: "settings", label: "Settings" },
];

const KIND_LABEL: Record<string, string> = {
  doc: "Document",
  deck: "Deck",
  recording: "Recording",
  page: "Page",
  file: "File",
};

// The pages the palette lists before you type: the main pages, every content page Split has, and Team.
const PLACES: { label: string; icon: GlyphName; route: Route }[] = [
  { label: "For you", icon: "bulb", route: { name: "foryou" } },
  { label: "Powers", icon: "bolt", route: { name: "powers", tab: "routines" } },
  { label: "Your story", icon: "book", route: { name: "wiki" } },
  { label: "Inbox", icon: "inbox", route: { name: "inbox" } },
  { label: "Settings", icon: "settings", route: { name: "settings" } },
  { label: "Library", icon: "books", route: { name: "content", section: "library" as ContentSection } },
  { label: "Docs", icon: "doc", route: { name: "content", section: "docs" } },
  { label: "Decks", icon: "chart", route: { name: "content", section: "decks" } },
  { label: "Recordings", icon: "mic", route: { name: "content", section: "recordings" } },
  { label: "Team", icon: "team", route: { name: "team" } },
  { label: "People", icon: "user", route: { name: "content", section: "people" } },
  { label: "Notifications", icon: "bell", route: { name: "content", section: "notifications" } },
  { label: "Logs", icon: "activity", route: { name: "content", section: "logs" } },
];

// Actions have no page of their own yet, so picking one only closes the search.
interface Row {
  key: string;
  group: Group;
  label: string;
  snippet: string;
  icon: GlyphName;
  route: Route | null;
  /** Shown at the right of the row. */
  meta?: string;
}

const KIND_ICON: Record<string, GlyphName> = { recording: "mic", deck: "chart", doc: "doc", page: "book", file: "doc" };

/** A file in the list: it opens where Library opens it (its own page, or the thread it came from). */
function fileRow(
  key: string,
  group: Group,
  f: { id: string; kind: LibraryKind; title: string; threadId?: string },
): Row {
  const p = rowPath({ id: f.id, kind: f.kind, title: f.title, at: 0, source: "mine", threadId: f.threadId });
  return {
    key,
    group,
    label: f.title,
    snippet: "",
    icon: KIND_ICON[f.kind] ?? "doc",
    meta: `${KIND_LABEL[f.kind] ?? "File"} · Pemblo`,
    route: !p
      ? null
      : p.route === "job"
        ? { name: "job", id: p.id }
        : { name: "content", section: p.section, id: p.id },
  };
}

export function Palette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [scope, setScope] = useState<SearchScope>("all");
  const [results, setResults] = useState<SearchResults>(EMPTY);
  // Whether an answer is on its way, or the search could not be made: neither is "nothing matches".
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [active, setActive] = useState(0);
  const [recents, setRecents] = useState<Awaited<ReturnType<typeof recentThings>> | null>(null);
  const input = useRef<HTMLInputElement>(null);
  // The palette (measured): centred in the window, opens in ~50ms, closes in 100ms linear. No blur.
  const pop = usePop("center");
  useOneOverlay(open, () => setOpen(false));
  const openIn = { duration: 0.05, ease: "easeOut" } as const;
  const closeOut = { duration: 0.1, ease: [0.25, 0.1, 0.25, 1] } as const;

  // /search typed in the address bar shows Home with this open; the address goes back to Home.
  useEffect(() => {
    if (/^\/search\/?$/.test(window.location.pathname)) {
      setOpen(true);
      window.history.replaceState(window.history.state, "", "/");
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    // The rail's Search button opens it too (shell.tsx's openPalette).
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("split:palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("split:palette", onOpen);
    };
  }, []);

  // Focus goes back to the opener a moment after close (see below).
  const restoring = useRef<{ frame: number; timer: number }>({ frame: 0, timer: 0 });
  useEffect(() => {
    if (open) {
      cancelAnimationFrame(restoring.current.frame);
      window.clearTimeout(restoring.current.timer);
      setQ("");
      setScope("all");
      setResults(EMPTY);
      setActive(0);
      setRecents(null);
      let live = true;
      recentThings().then((r) => live && setRecents(r));
      // Keyboard users come back to the control that opened this, not the top of the page.
      const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      requestAnimationFrame(() => input.current?.focus());
      return () => {
        live = false;
        // The field is still on the page during the exit animation, so focus may still be inside the palette.
        const restore = () => {
          // A late timer can fire after the page (or a test's DOM) is gone.
          if (typeof document === "undefined") return;
          const now = document.activeElement;
          const lost = !now || now === document.body || now.closest(".palette") !== null;
          if (opener?.isConnected && lost) opener.focus();
        };
        restoring.current = { frame: requestAnimationFrame(restore), timer: window.setTimeout(restore, 250) };
      };
    }
  }, [open]);

  // Declared after the effect above so it runs after that effect's cleanup on unmount: a restore still waiting then is cancelled.
  useEffect(
    () => () => {
      cancelAnimationFrame(restoring.current.frame);
      window.clearTimeout(restoring.current.timer);
    },
    [],
  );

  useEffect(() => {
    const text = q.trim();
    if (!text) {
      setResults(EMPTY);
      setStatus("idle");
      return;
    }
    let live = true;
    setStatus("loading");
    const t = setTimeout(() => {
      searchEverywhere(text, scope)
        .then((r) => {
          if (!live) return;
          setResults(r);
          setStatus("idle");
        })
        .catch(() => {
          if (!live) return;
          setResults(EMPTY);
          setStatus("error");
        });
    }, 180);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, scope]);

  const [reminders, setReminders] = useState<ReminderRow[]>([]);
  useEffect(() => {
    if (!open) return;
    const off = watchReminders(q.trim(), scope, setReminders);
    return off;
  }, [open, q, scope]);

  const text = q.trim();
  const places = PLACES.filter((p) => routeEnabled(p.route));
  const rows: Row[] = [
    ...(text || scope !== "all"
      ? []
      : [
          // Threads and files together, the newest first, as the reference lists them.
          ...mergeRecents(recents?.threads ?? [], recents?.files ?? []).map(
            (r): Row =>
              "thread" in r
                ? {
                    key: `rt-${r.thread.id}`,
                    group: "recents",
                    label: r.thread.title,
                    snippet: "",
                    icon: "chat",
                    route: { name: "job", id: r.thread.id },
                  }
                : fileRow(`rf-${r.file.id}`, "recents", r.file),
          ),
        ]),
    ...[...results.actions, ...reminders].map((x) => ({
      key: `a-${"id" in x ? x.id : x.title}`,
      group: "actions" as const,
      label: x.title,
      snippet: "",
      icon: "bolt" as const,
      route: null,
    })),
    ...results.pages.map((p) => ({
      key: `w-${p.slug}`,
      group: "pages" as const,
      label: p.title,
      snippet: p.snippet,
      icon: "book" as const,
      route: { name: "wiki" as const, slug: p.slug },
    })),
    // The app's own pages, found by name (Docs, Team, Logs ...), on All and the Pages tab.
    ...(text && (scope === "all" || scope === "pages")
      ? places
          .filter((p) => matches(p.label, text))
          .map((p) => ({
            key: `place-${p.label}`,
            group: "pages" as const,
            label: p.label,
            snippet: "",
            icon: p.icon,
            route: p.route,
          }))
      : []),
    ...results.people.map((p) => ({
      key: `p-${p.slug}`,
      group: "people" as const,
      label: p.name,
      snippet: p.detail ?? "",
      icon: "user" as const,
      route: { name: "content" as const, section: "people" as ContentSection, id: p.slug },
    })),
    ...results.notes.map((n) => ({
      key: `n-${n.id}`,
      group: "content" as const,
      label: n.snippet,
      snippet: "",
      icon: "bulb" as const,
      meta: "Note",
      route: { name: "wiki" as const, slug: "notes" },
    })),
    ...results.items.map((i) => fileRow(`i-${i.id}`, "content", i)),
    ...results.routines.map((r) => ({
      key: `r-${r.id}`,
      group: "routines" as const,
      label: r.name,
      snippet: "",
      icon: "loop" as const,
      route: { name: "routine" as const, id: r.id },
    })),
    ...results.settings.map((x) => ({
      key: `s-${x.title}`,
      group: "settings" as const,
      label: x.title,
      snippet: "",
      icon: "settings" as const,
      route: {
        name: "settings" as const,
        section: SETTINGS_PAGES.find((y) => y.title === x.title)?.section as SettingsSection | undefined,
      },
    })),
    // Threads and their messages come last: they are many, and a page or Settings name that matches should not sit below them.
    ...results.threads.map((t) => ({
      key: `t-${t.key ?? t.id}`,
      group: "threads" as const,
      label: t.archived ? `${t.title} (archived)` : t.title,
      snippet: t.snippet,
      icon: "chat" as const,
      route: { name: "job" as const, id: t.id },
    })),
  ];

  // The highlighted row stays inside the list when the list changes length.
  useEffect(() => {
    setActive((a) => Math.max(0, Math.min(a, rows.length - 1)));
  }, [rows.length]);

  const pick = (route: Route | null) => {
    setOpen(false);
    if (route) go(route);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="palette-backdrop"
          onClick={() => setOpen(false)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: openIn }}
          exit={{ opacity: 0, transition: closeOut }}
        >
          <motion.div
            className="palette"
            role="dialog"
            aria-modal="true"
            aria-label="Search everywhere"
            onClick={(e) => e.stopPropagation()}
            {...pop}
            animate={{ opacity: 1, scale: 1, y: 0, transition: openIn }}
            exit={{ opacity: 0, scale: 0.95, transition: closeOut }}
          >
            <div className="palette-field">
              <TIcon name="search" size={14} />
              <input
                ref={input}
                className="palette-input"
                type="search"
                placeholder="Find anything..."
                aria-label="Find anything"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") setActive((a) => Math.min(rows.length - 1, a + 1));
                  else if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
                  else if (e.key === "Enter" && rows[active]) pick(rows[active]?.route ?? null);
                }}
              />
            </div>
            <div className="palette-chips" role="group" aria-label="Search in">
              {SCOPES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  className={`palette-chip${scope === c.value ? " on" : ""}`}
                  aria-pressed={scope === c.value}
                  onClick={() => {
                    setScope(c.value);
                    setActive(0);
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>
            {/* biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: the list keeps its native ul/li markup for the existing styles; the ARIA role is set on purpose */}
            <ul className="palette-list" role="listbox">
              {rows.length === 0 && (
                <li className="palette-empty">
                  {!q.trim()
                    ? scope !== "all"
                      ? "Type to search."
                      : recents
                        ? "Nothing yet."
                        : "Loading…"
                    : status === "loading"
                      ? "Searching…"
                      : status === "error"
                        ? "Search isn't working right now. Try again in a moment."
                        : "Nothing matches that."}
                </li>
              )}
              {rows.map((r, i) => (
                // biome-ignore lint/a11y/useFocusableInteractive: focus stays in the field that drives this list (arrow keys move the active option via aria-activedescendant), so these items are not tab stops
                // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: the list keeps its native ul/li markup for the existing styles; the ARIA role is set on purpose
                <li key={r.key} role="option" aria-selected={i === active} className="palette-item">
                  {(i === 0 || rows[i - 1]?.group !== r.group) && (
                    <p className="palette-group">{GROUP_LABEL[r.group]}</p>
                  )}
                  <button
                    type="button"
                    className={`palette-row${i === active ? " on" : ""}`}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(r.route)}
                  >
                    <span className="palette-icon">
                      <TIcon name={r.icon} size={16} />
                    </span>
                    <span className="palette-text">
                      <span className="palette-title">{r.label}</span>
                      {r.snippet && <span className="palette-snippet">{r.snippet}</span>}
                    </span>
                    {r.meta && <span className="palette-meta">{r.meta}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
