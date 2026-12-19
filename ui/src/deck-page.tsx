import { useEffect, useRef, useState } from "react";
import { ApiError } from "./api";
import { contentApi } from "./content-api";
import { bulletsOf, STALE_MESSAGE, stepSlide, timeAgo } from "./content-helpers";
import type { Deck, DeckStyle, Slide, SlideLayout } from "./content-types";
import { askConfirm } from "./dialogs";
import { Sharing } from "./doc-page";
import { downloadBlob, printHtml } from "./download";
import { orLeave } from "./gone";
import { errorText } from "./library";
import { go } from "./router";

// One deck: slides edited in a list (text, layout, order), a style, Present full screen, and
// export as HTML (or PDF through the print dialog). Saves wait a moment after a change and send the
// version they started from, as docs do.

const STYLES: { value: DeckStyle; label: string }[] = [
  { value: "plain", label: "Plain" },
  { value: "dark", label: "Dark" },
  { value: "warm", label: "Warm" },
  { value: "mono", label: "Mono" },
];
const LAYOUTS: { value: SlideLayout; label: string }[] = [
  { value: "title", label: "Title" },
  { value: "text", label: "Text" },
  { value: "bullets", label: "Bullets" },
  { value: "quote", label: "Quote" },
];
const SAVE_DELAY_MS = 800;

type Draft = { title: string; style: DeckStyle; slides: Slide[] };

export function DeckPage({ id }: { id: string }) {
  const [deck, setDeck] = useState<Deck | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [status, setStatus] = useState<"saved" | "saving" | "unsaved" | "conflict">("saved");
  const [problem, setProblem] = useState<string | null>(null);
  const [presenting, setPresenting] = useState(false);
  const versionRef = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<Draft | null>(null);

  useEffect(() => {
    orLeave(contentApi.deck(id), "deck")
      .then((d) => {
        setDeck(d);
        versionRef.current = d.version;
        const start = { title: d.title, style: d.style, slides: d.slides };
        latest.current = start;
        setDraft(start);
      })
      .catch((err: unknown) => setProblem(errorText(err)));
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [id]);

  const save = async () => {
    const d = latest.current;
    if (!d || !deck) return;
    setStatus("saving");
    try {
      const next = await contentApi.saveDeck(id, versionRef.current, {
        title: d.title,
        style: d.style,
        slides: d.slides.map(({ layout, title, body }) => ({ layout, title, body })),
      });
      versionRef.current = next.version;
      setDeck(next);
      // Slide ids come back from the server; keep the list in step with them.
      setDraft((cur) => (cur && latest.current === d ? { ...cur, slides: next.slides } : cur));
      latest.current = latest.current === d ? { ...d, slides: next.slides } : latest.current;
      setStatus(latest.current !== d ? "unsaved" : "saved");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setStatus("conflict");
      else setProblem(errorText(err));
    }
  };

  const change = (next: Draft) => {
    latest.current = next;
    setDraft(next);
    setStatus("unsaved");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_DELAY_MS);
  };

  if (problem && !draft)
    return (
      <main className="page content-page">
        <p className="problem" role="alert">
          {problem}
        </p>
      </main>
    );
  if (!deck || !draft)
    return (
      <main className="page content-page">
        <p className="empty">Loading…</p>
      </main>
    );
  const mine = deck.mine;

  const setSlide = (index: number, patch: Partial<Slide>) =>
    change({ ...draft, slides: draft.slides.map((s, i) => (i === index ? { ...s, ...patch } : s)) });
  const move = (index: number, to: number) => {
    if (to < 0 || to >= draft.slides.length) return;
    const slides = [...draft.slides];
    const [item] = slides.splice(index, 1);
    slides.splice(to, 0, item as (typeof slides)[number]);
    change({ ...draft, slides });
  };
  const addSlide = () =>
    change({
      ...draft,
      slides: [...draft.slides, { id: `new-${Date.now()}`, layout: "bullets", title: "New slide", body: "" }],
    });
  const removeSlide = (index: number) => {
    if (draft.slides.length <= 1) return;
    change({ ...draft, slides: draft.slides.filter((_, i) => i !== index) });
  };

  const exportAs = async (format: "html" | "md") => {
    try {
      const blob = await contentApi.exportFile("decks", deck.id, format);
      if (format === "html") downloadBlob(blob, `${deck.title || "deck"}.html`);
      else downloadBlob(blob, `${deck.title || "deck"}.md`);
    } catch (err) {
      setProblem(errorText(err));
    }
  };
  const pdf = async () => {
    try {
      printHtml(await contentApi.exportFile("decks", deck.id, "html"));
    } catch (err) {
      setProblem(errorText(err));
    }
  };
  const remove = async () => {
    if (
      !(await askConfirm({
        title: "Delete this deck?",
        body: "This can't be undone.",
        confirmLabel: "Delete",
        danger: true,
      }))
    )
      return;
    try {
      await contentApi.deleteDeck(deck.id);
      go({ name: "content", section: "decks" });
    } catch (err) {
      setProblem(errorText(err));
    }
  };

  return (
    <main className="page content-page deck-page">
      <header className="page-header content-head">
        <input
          className="content-title"
          aria-label="Title"
          value={draft.title}
          readOnly={!mine}
          onChange={(e) => change({ ...draft, title: e.target.value })}
        />
        <span className="content-status" aria-live="polite">
          {mine ? statusText(status) : `From ${deck.owner}`}
        </span>
      </header>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {status === "conflict" && (
        <p className="problem" role="alert">
          {STALE_MESSAGE}{" "}
          <button type="button" className="text-action" onClick={() => window.location.reload()}>
            Reload
          </button>
        </p>
      )}

      <section className="content-section content-tools" aria-label="Deck">
        <button type="button" className="button button-primary" onClick={() => setPresenting(true)}>
          Present
        </button>
        {mine && (
          <select
            className="content-select"
            aria-label="Style"
            value={draft.style}
            onChange={(e) => change({ ...draft, style: e.target.value as DeckStyle })}
          >
            {STYLES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        )}
        <button type="button" className="button button-secondary" onClick={() => void exportAs("html")}>
          Export HTML
        </button>
        <button type="button" className="button button-secondary" onClick={() => void pdf()}>
          Save as PDF
        </button>
        {mine && (
          <button type="button" className="button button-secondary" onClick={() => void remove()}>
            Delete
          </button>
        )}
      </section>

      <ol className="deck-slides" aria-label="Slides">
        {draft.slides.map((s, i) => (
          <li key={s.id} className="deck-slide-edit">
            <div className="content-inline-form">
              <span className="content-row-meta">Slide {i + 1}</span>
              {mine && (
                <select
                  aria-label={`Layout for slide ${i + 1}`}
                  value={s.layout}
                  onChange={(e) => setSlide(i, { layout: e.target.value as SlideLayout })}
                >
                  {LAYOUTS.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <input
              aria-label={`Slide ${i + 1} title`}
              value={s.title}
              readOnly={!mine}
              onChange={(e) => setSlide(i, { title: e.target.value })}
            />
            <textarea
              aria-label={`Slide ${i + 1} text`}
              value={s.body}
              readOnly={!mine}
              rows={s.layout === "bullets" ? 4 : 2}
              placeholder={s.layout === "bullets" ? "One bullet per line" : ""}
              onChange={(e) => setSlide(i, { body: e.target.value })}
            />
            {mine && (
              <div className="content-inline-form">
                <button type="button" className="text-action" onClick={() => move(i, i - 1)} disabled={i === 0}>
                  Up
                </button>
                <button
                  type="button"
                  className="text-action"
                  onClick={() => move(i, i + 1)}
                  disabled={i === draft.slides.length - 1}
                >
                  Down
                </button>
                <button
                  type="button"
                  className="text-action"
                  onClick={() => removeSlide(i)}
                  disabled={draft.slides.length <= 1}
                >
                  Remove
                </button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {mine && (
        <button type="button" className="button button-secondary" onClick={addSlide}>
          Add slide
        </button>
      )}
      <p className="content-row-meta">Last changed {timeAgo(deck.updatedAt, Date.now())}</p>
      {mine && (
        <Sharing
          kind="decks"
          id={deck.id}
          sharedWith={deck.sharedWith}
          onShared={(names) => setDeck((d) => (d ? { ...d, sharedWith: names } : d))}
          onProblem={setProblem}
        />
      )}

      {presenting && (
        <Presenter slides={draft.slides} style={draft.style} title={draft.title} onClose={() => setPresenting(false)} />
      )}
    </main>
  );
}

function statusText(s: "saved" | "saving" | "unsaved" | "conflict"): string {
  return s === "saving" ? "Saving…" : s === "unsaved" ? "Not saved yet" : s === "conflict" ? "Conflict" : "Saved";
}

// Full screen: arrow keys, space and page keys move; Escape leaves.
export function Presenter({
  slides,
  style,
  title,
  onClose,
}: {
  slides: Slide[];
  style: DeckStyle;
  title: string;
  onClose: () => void;
}) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ")
        setAt((n) => stepSlide(n, slides.length, "next"));
      else if (e.key === "ArrowLeft" || e.key === "PageUp") setAt((n) => stepSlide(n, slides.length, "prev"));
      else if (e.key === "Home") setAt(0);
      else if (e.key === "End") setAt(slides.length - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slides.length, onClose]);
  const s = slides[at];
  return (
    <div className={`presenter deck-style-${style}`} role="dialog" aria-label={`Presenting ${title}`}>
      <button type="button" className="presenter-close" onClick={onClose}>
        Close
      </button>
      {s && <SlideView slide={s} />}
      <p className="presenter-count">
        {at + 1} / {slides.length}
      </p>
      <div className="presenter-nav">
        <button
          type="button"
          className="text-action"
          onClick={() => setAt((n) => stepSlide(n, slides.length, "prev"))}
          disabled={at === 0}
        >
          Back
        </button>
        <button
          type="button"
          className="text-action"
          onClick={() => setAt((n) => stepSlide(n, slides.length, "next"))}
          disabled={at === slides.length - 1}
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function SlideView({ slide }: { slide: Slide }) {
  return (
    <article className={`deck-slide layout-${slide.layout}`}>
      <h2>{slide.title}</h2>
      {slide.layout === "bullets" ? (
        <ul>
          {bulletsOf(slide.body).map((b, i) => (
            <li key={`${i}-${b}`}>{b}</li>
          ))}
        </ul>
      ) : (
        <p>{slide.body}</p>
      )}
    </article>
  );
}
