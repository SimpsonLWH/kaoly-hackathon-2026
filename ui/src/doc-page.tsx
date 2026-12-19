import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ApiError } from "./api";
import { contentApi } from "./content-api";
import { STALE_MESSAGE, timeAgo, withoutReply } from "./content-helpers";
import type { Comment, Doc } from "./content-types";
import { askConfirm } from "./dialogs";
import { downloadBlob, printHtml } from "./download";
import { orLeave } from "./gone";
import { errorText } from "./library";
import { Prose } from "./markdown";
import { go } from "./router";

// One doc: its title and text (edited by the owner in the rich editor, read by everyone else),
// comments, version history, sharing and export. Saves wait a moment after the last change and
// send the version they started from, so a save that lost to someone else's is refused.

const DocEditor = lazy(() => import("./doc-editor"));
const SAVE_DELAY_MS = 800;

type Save = "saved" | "saving" | "unsaved" | "conflict";

export function DocPage({ id }: { id: string }) {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [save, setSave] = useState<Save>("saved");
  const [title, setTitle] = useState("");
  const pending = useRef<{ body?: string; title?: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const versionRef = useRef(0);

  useEffect(() => {
    orLeave(contentApi.doc(id), "doc")
      .then((d) => {
        setDoc(d);
        setTitle(d.title);
        versionRef.current = d.version;
      })
      .catch((err: unknown) => setProblem(errorText(err)));
  }, [id]);

  const flush = async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const change = pending.current;
    if (!change || !doc) return;
    pending.current = null;
    setSave("saving");
    try {
      const next = await contentApi.saveDoc(id, versionRef.current, change);
      versionRef.current = next.version;
      setDoc((d) => (d ? { ...d, ...next } : next));
      setSave(pending.current ? "unsaved" : "saved");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setSave("conflict");
      else setProblem(errorText(err));
    }
  };

  const queue = (change: { body?: string; title?: string }) => {
    pending.current = { ...pending.current, ...change };
    setSave("unsaved");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
  };

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  if (problem && !doc)
    return (
      <main className="page content-page">
        <p className="problem" role="alert">
          {problem}
        </p>
      </main>
    );
  if (!doc)
    return (
      <main className="page content-page">
        <p className="empty">Loading…</p>
      </main>
    );

  const mine = doc.mine;
  const reload = () => window.location.reload();

  return (
    <main className="page content-page doc-page">
      <header className="page-header content-head">
        <input
          className="content-title"
          aria-label="Title"
          value={title}
          readOnly={!mine}
          onChange={(e) => {
            setTitle(e.target.value);
            queue({ title: e.target.value });
          }}
        />
        <span className="content-status" aria-live="polite">
          {mine ? statusText(save) : `From ${doc.owner}`}
        </span>
      </header>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {save === "conflict" && (
        <p className="problem" role="alert">
          {STALE_MESSAGE}{" "}
          <button type="button" className="text-action" onClick={reload}>
            Reload
          </button>
        </p>
      )}

      <section className="content-section doc-body" aria-label="Text">
        {mine ? (
          <Suspense fallback={<p className="empty">Loading the editor…</p>}>
            <DocEditor initial={doc.body} readOnly={!mine} onChange={(body) => queue({ body })} />
          </Suspense>
        ) : (
          <Prose text={doc.body || "Nothing written yet."} />
        )}
      </section>

      <Comments doc={doc} onChange={setDoc} onProblem={setProblem} />
      {mine && (
        <Sharing
          kind="docs"
          id={doc.id}
          sharedWith={doc.sharedWith}
          onShared={(names) => setDoc((d) => (d ? { ...d, sharedWith: names } : d))}
          onProblem={setProblem}
        />
      )}
      <Tools doc={doc} onChange={setDoc} onProblem={setProblem} versionRef={versionRef} onBeforeAction={flush} />
    </main>
  );
}

function statusText(save: Save): string {
  return save === "saving"
    ? "Saving…"
    : save === "unsaved"
      ? "Not saved yet"
      : save === "conflict"
        ? "Conflict"
        : "Saved";
}

function Comments({
  doc,
  onChange,
  onProblem,
}: {
  doc: Doc;
  onChange: (d: Doc) => void;
  onProblem: (p: string | null) => void;
}) {
  const [text, setText] = useState("");
  const add = async () => {
    const clean = text.trim();
    if (!clean) return;
    try {
      const c: Comment = await contentApi.comment(doc.id, clean);
      onChange({ ...doc, comments: [...doc.comments, c] });
      setText("");
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  const toggle = async (c: Comment) => {
    try {
      const next = await contentApi.resolveComment(doc.id, c.id, !c.resolved);
      onChange({ ...doc, comments: doc.comments.map((x) => (x.id === next.id ? next : x)) });
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  // Posting a draft is the owner's Go; discarding one removes it.
  const decide = async (c: Comment, replyId: string, action: "post" | "discard") => {
    try {
      const out = await contentApi.decideDraft(doc.id, c.id, replyId, action);
      const next = "id" in out ? out : withoutReply(c, replyId);
      onChange({ ...doc, comments: doc.comments.map((x) => (x.id === c.id ? next : x)) });
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  return (
    <section className="content-section" aria-label="Comments">
      <h2 className="wiki-list-heading">Comments</h2>
      {doc.comments.length === 0 && (
        <p className="empty">No comments yet. Your AI employee reads these when you ask it to address them.</p>
      )}
      <ul className="content-comments">
        {doc.comments.map((c) => (
          <li key={c.id} className={c.resolved ? "resolved" : undefined}>
            <p className="content-comment-meta">
              {c.author} · {timeAgo(c.at, Date.now())}
              {c.resolved ? " · Resolved" : ""}
            </p>
            <p>{c.text}</p>
            {doc.mine && (
              <button type="button" className="text-action" onClick={() => void toggle(c)}>
                {c.resolved ? "Reopen" : "Resolve"}
              </button>
            )}
            {(c.replies ?? []).map((r) => (
              <div key={r.id} className="content-comment-reply">
                <p className="content-comment-meta">
                  {r.author} · {timeAgo(r.at, Date.now())}
                  {r.draft ? " · Draft, not posted yet" : ""}
                </p>
                <p>{r.text}</p>
                {doc.mine && r.draft && (
                  <p>
                    <button type="button" className="text-action" onClick={() => void decide(c, r.id, "post")}>
                      Post
                    </button>{" "}
                    <button type="button" className="text-action" onClick={() => void decide(c, r.id, "discard")}>
                      Discard
                    </button>
                  </p>
                )}
              </div>
            ))}
            <ReplyForm doc={doc} comment={c} onChange={onChange} onProblem={onProblem} />
          </li>
        ))}
      </ul>
      <div className="content-inline-form">
        <input
          aria-label="Add a comment"
          placeholder="Add a comment. Mention @Kaoly to ask your AI employee"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
        />
        <button type="button" className="button button-secondary" onClick={() => void add()} disabled={!text.trim()}>
          Comment
        </button>
      </div>
    </section>
  );
}

// A reply under one comment. Mentioning @Split asks the owner's agent for a draft, which the owner posts or discards.
function ReplyForm({
  doc,
  comment,
  onChange,
  onProblem,
}: {
  doc: Doc;
  comment: Comment;
  onChange: (d: Doc) => void;
  onProblem: (p: string | null) => void;
}) {
  const [text, setText] = useState("");
  const send = async () => {
    const clean = text.trim();
    if (!clean) return;
    try {
      const next: Comment = await contentApi.reply(doc.id, comment.id, clean);
      onChange({ ...doc, comments: doc.comments.map((x) => (x.id === next.id ? next : x)) });
      setText("");
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  return (
    <div className="content-inline-form">
      <input
        aria-label={`Reply to ${comment.author}`}
        placeholder="Reply. Mention @Kaoly to ask your AI employee"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={2000}
      />
      <button type="button" className="button button-secondary" onClick={() => void send()} disabled={!text.trim()}>
        Reply
      </button>
    </div>
  );
}

// Who else can see this doc or deck. The owner adds people by name from the team; they can read and comment.
export function Sharing({
  kind,
  id,
  sharedWith,
  onShared,
  onProblem,
}: {
  kind: "docs" | "decks";
  id: string;
  sharedWith: string[];
  onShared: (names: string[]) => void;
  onProblem: (p: string | null) => void;
}) {
  const [name, setName] = useState("");
  const share = async () => {
    try {
      const next = (await contentApi.share(kind, id, name.trim())) as { sharedWith: string[] };
      onShared(next.sharedWith);
      setName("");
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  const remove = async (who: string) => {
    try {
      const next = (await contentApi.unshare(kind, id, who)) as { sharedWith: string[] };
      onShared(next.sharedWith);
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  return (
    <section className="content-section" aria-label="Share">
      <h2 className="wiki-list-heading">Share with</h2>
      <p className="lead">People here can read and comment. Only you can edit.</p>
      {sharedWith.length > 0 && (
        <ul className="content-chips">
          {sharedWith.map((who) => (
            <li key={who}>
              <button
                type="button"
                className="chip on"
                onClick={() => void remove(who)}
                aria-label={`Stop sharing with ${who}`}
              >
                {who} ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="content-inline-form">
        <input
          aria-label="Name"
          placeholder="Someone on the team"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="button" className="button button-secondary" onClick={() => void share()} disabled={!name.trim()}>
          Share
        </button>
      </div>
    </section>
  );
}

function Tools({
  doc,
  onChange,
  onProblem,
  versionRef,
  onBeforeAction,
}: {
  doc: Doc;
  onChange: (d: Doc) => void;
  onProblem: (p: string | null) => void;
  versionRef: { current: number };
  onBeforeAction: () => Promise<void>;
}) {
  const [history, setHistory] = useState<{ id: string; at: number; title: string; by: string }[] | null>(null);
  const exportAs = async (format: "md" | "html") => {
    try {
      const blob = await contentApi.exportFile("docs", doc.id, format);
      downloadBlob(blob, `${doc.title || "doc"}.${format}`);
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  // PDF is the browser's print of the HTML export, the same way a deck saves as PDF.
  const savePdf = async () => {
    try {
      printHtml(await contentApi.exportFile("docs", doc.id, "html"));
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  const showHistory = async () => {
    await onBeforeAction();
    try {
      setHistory((await contentApi.versions(doc.id)).versions);
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  const restore = async (versionId: string) => {
    await onBeforeAction();
    try {
      const next = await contentApi.restore(doc.id, versionId, versionRef.current);
      versionRef.current = next.version;
      onChange(next);
      setHistory(null);
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  const remove = async () => {
    if (
      !(await askConfirm({
        title: "Delete this doc?",
        body: "This can't be undone.",
        confirmLabel: "Delete",
        danger: true,
      }))
    )
      return;
    try {
      await contentApi.deleteDoc(doc.id);
      go({ name: "content", section: "docs" });
    } catch (err) {
      onProblem(errorText(err));
    }
  };
  return (
    <section className="content-section content-tools" aria-label="More">
      <button type="button" className="button button-secondary" onClick={() => void exportAs("md")}>
        Export Markdown
      </button>
      <button type="button" className="button button-secondary" onClick={() => void exportAs("html")}>
        Export HTML
      </button>
      <button type="button" className="button button-secondary" onClick={() => void savePdf()}>
        Save as PDF
      </button>
      {doc.mine && (
        <>
          <button type="button" className="button button-secondary" onClick={() => void showHistory()}>
            History
          </button>
          <button type="button" className="button button-secondary" onClick={() => void remove()}>
            Delete
          </button>
        </>
      )}
      {history && (
        <ul className="content-rows" aria-label="Versions">
          {history.length === 0 && <li className="empty">No earlier versions yet.</li>}
          {history.map((v) => (
            <li key={v.id}>
              <button type="button" className="content-row" onClick={() => void restore(v.id)}>
                <span className="content-row-title">{v.title}</span>
                <span className="content-row-meta">
                  Saved by {v.by} · {timeAgo(v.at, Date.now())} · Restore
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
