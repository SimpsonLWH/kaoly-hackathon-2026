import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { appSlugOf, type BrainHit, searchBrain } from "./data/wiki";
import { TIcon } from "./glyphs";
import { POP_TRANSITION } from "./motion";
import { plainError } from "./request";
import { snippet } from "./wiki-team-model";

// Search across the team's knowledge, from the wiki's header. Results say whose agent each one came
// from, and a section of a wiki page opens that page. Escape closes it. Waits a moment after typing,
// so a search is sent once the words settle.

const SETTLE_MS = 250;

export function WikiSearchPanel({ onClose, onOpen }: { onClose: () => void; onOpen: (slug: string) => void }) {
  const reduced = useReducedMotion();
  const [words, setWords] = useState("");
  const [hits, setHits] = useState<BrainHit[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    field.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);

  useEffect(() => {
    const q = words.trim();
    setProblem(null);
    if (!q) {
      setHits(null);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      searchBrain(q)
        .then((r) => live && setHits(r))
        .catch((err: unknown) => live && setProblem(plainError(err)));
    }, SETTLE_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [words]);

  return (
    <motion.aside
      className="wiki-search-panel"
      role="dialog"
      aria-label="Search the company brain"
      initial={reduced ? { opacity: 0 } : { opacity: 0, x: 8 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: 8 }}
      transition={POP_TRANSITION}
    >
      <header className="wiki-chat-head">
        <h2>Search</h2>
        <button type="button" className="wiki-chat-close" aria-label="Close search" onClick={onClose}>
          <TIcon name="close" size={16} />
        </button>
      </header>
      <div className="wiki-search-body">
        <input
          ref={field}
          className="wiki-search-field"
          type="search"
          value={words}
          maxLength={500}
          placeholder="Search the company brain"
          aria-label="Search the company brain"
          onChange={(e) => setWords(e.target.value)}
        />
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        {hits && hits.length === 0 && <p className="t-empty">Nothing found for that yet.</p>}
        {hits && hits.length > 0 && (
          <ul className="wiki-search-hits" aria-label="Results">
            {hits.map((h, i) => {
              const slug = appSlugOf(h.slug);
              const fact = h.matched_facts[0];
              return (
                <li key={`${h.slug}-${i}`}>
                  <p>{snippet(fact?.text ?? h.summary)}</p>
                  <div className="wiki-search-meta">
                    <span className="row-detail">
                      {h.title}
                      {fact?.sources[0] ? ` · ${fact.sources[0].file} (${fact.sources[0].key})` : ""}
                    </span>
                    {slug && (
                      <button
                        type="button"
                        className="t-pill"
                        onClick={() => {
                          onOpen(slug);
                          onClose();
                        }}
                      >
                        Open page
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </motion.aside>
  );
}

/** The header button that opens the search panel. */
export function WikiSearchButton({ onClick, open }: { onClick: () => void; open: boolean }) {
  return (
    <button
      type="button"
      className="wiki-chat-btn"
      aria-label="Search the company brain"
      aria-expanded={open}
      onClick={onClick}
    >
      <TIcon name="search" size={16} />
      Search
    </button>
  );
}
