import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { TIcon } from "./glyphs";
import { FADE, usePop } from "./motion";
import { archive } from "./store";
import "./dialogs.css";
import { useFocusTrap } from "./focus-trap";

// The dialogs and toast, in place of window.confirm, window.prompt and alert. Callers await them:
//   if (!(await askConfirm({ title, confirmLabel, danger }))) return;
//   const name = await askText({ title, value });            // null when cancelled
//   archiveWithUndo(id);                                     // archives, then an Archive toast with Undo
// One host (DialogHost) is mounted once in App. Escape cancels; Enter confirms.

type Confirm = {
  kind: "confirm";
  title: string;
  body?: string;
  confirmLabel?: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
};
type Text = {
  kind: "text";
  title: string;
  label?: string;
  value: string;
  confirmLabel?: string;
  resolve: (v: string | null) => void;
};
type Request = Confirm | Text;
type Toast = { id: number; text: string; undo?: () => void };

let showRequest: ((r: Request) => void) | null = null;

/** Resolves a dialog once: a confirm takes true only for an explicit yes; a prompt takes its text or null. */
function settle(r: Request, answer: boolean | string | null) {
  if (r.kind === "confirm") r.resolve(answer === true);
  else r.resolve(typeof answer === "string" ? answer : null);
}
let showToast: ((t: Toast) => void) | null = null;
let nextId = 1;

/** A confirm dialog: resolves true when the person confirms, false on Cancel, Escape or a click outside. */
export function askConfirm(opts: {
  title: string;
  body?: string;
  confirmLabel?: string;
  danger?: boolean;
}): Promise<boolean> {
  return new Promise((resolve) => {
    if (!showRequest) return resolve(false);
    showRequest({ kind: "confirm", ...opts, resolve });
  });
}

/** A prompt for one line of text: resolves the trimmed text, or null when cancelled. */
export function askText(opts: {
  title: string;
  label?: string;
  value?: string;
  confirmLabel?: string;
}): Promise<string | null> {
  return new Promise((resolve) => {
    if (!showRequest) return resolve(null);
    showRequest({
      kind: "text",
      title: opts.title,
      label: opts.label,
      value: opts.value ?? "",
      confirmLabel: opts.confirmLabel,
      resolve,
    });
  });
}

/** Archives a thread, then shows the Archive toast: Undo puts it back. The toast leaves after a few seconds.
 * True when it's archived; when it isn't, the problem line says why and no toast shows. */
export async function archiveWithUndo(id: string): Promise<boolean> {
  if (!(await archive(id, true))) return false;
  toast("Thread archived", () => void archive(id, false));
  return true;
}

/** The confirm before a thread is deleted for everyone (its starter only). */
export function confirmDeleteThread(): Promise<boolean> {
  return askConfirm({
    title: "Delete this thread for good?",
    body: "This can't be undone. It deletes the thread and what your AI employee remembered from it. Emails or invites already sent stay sent.",
    confirmLabel: "Delete",
    danger: true,
  });
}

/** A plain toast; Undo is optional. */
export function toast(text: string, undo?: () => void) {
  showToast?.({ id: nextId++, text, undo });
}

/** The toasts after a new one: the same words again change nothing, anything else takes its place. */
export function nextToasts<T extends { text: string }>(list: T[], t: T): T[] {
  return list.some((x) => x.text === t.text) ? list : [t];
}

export function DialogHost() {
  const [request, setRequest] = useState<Request | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const waiting = useRef<Request | null>(null);
  useEffect(() => {
    showRequest = (r) => {
      // One dialog at a time; a new one cancels the one still open.
      if (waiting.current) settle(waiting.current, null);
      waiting.current = r;
      setRequest(r);
    };
    // One toast at a time: a repeat of the one showing stays put, anything new replaces it.
    showToast = (t) => setToasts((list) => nextToasts(list, t));
    return () => {
      showRequest = null;
      showToast = null;
    };
  }, []);
  const close = () => {
    waiting.current = null;
    setRequest(null);
  };
  return (
    <>
      <AnimatePresence>
        {request && (
          <DialogCard
            key="dialog"
            request={request}
            onDone={(answer) => {
              settle(request, answer);
              close();
            }}
          />
        )}
      </AnimatePresence>
      <div className="app-toasts" aria-live="polite">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onGone={() => setToasts((list) => list.filter((x) => x.id !== t.id))} />
        ))}
      </div>
    </>
  );
}

function DialogCard({ request, onDone }: { request: Request; onDone: (answer: boolean | string | null) => void }) {
  useFocusTrap();
  const pop = usePop("center");
  const [text, setText] = useState(request.kind === "text" ? request.value : "");
  const field = useRef<HTMLInputElement>(null);
  const confirmBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const focus = request.kind === "text" ? field.current : confirmBtn.current;
    focus?.focus();
    if (request.kind === "text") field.current?.select();
  }, [request]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone(request.kind === "text" ? null : false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [request, onDone]);

  const isText = request.kind === "text";
  const trimmed = text.trim();
  const confirmLabel = request.confirmLabel ?? (isText ? "Save" : "Confirm");
  const submit = () => {
    if (isText) {
      if (trimmed) onDone(trimmed);
    } else onDone(true);
  };
  return (
    <motion.div className="app-scrim" onClick={() => onDone(isText ? null : false)} {...FADE}>
      <motion.form
        role="dialog"
        aria-modal="true"
        aria-label={request.title}
        className="app-dialog"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        {...pop}
      >
        <h2 className="app-dialog-title">{request.title}</h2>
        {request.kind === "confirm" && request.body && <p className="app-dialog-body">{request.body}</p>}
        {request.kind === "text" && (
          <label className="app-dialog-field">
            {request.label && <span className="app-dialog-label">{request.label}</span>}
            <input
              ref={field}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={200}
              aria-label={request.title}
            />
          </label>
        )}
        <div className="app-dialog-actions">
          <button type="button" className="app-dialog-cancel" onClick={() => onDone(isText ? null : false)}>
            Cancel
          </button>
          <button
            ref={confirmBtn}
            type="submit"
            className={`app-dialog-confirm${request.kind === "confirm" && request.danger ? " danger" : ""}`}
            disabled={isText && !trimmed}
          >
            {confirmLabel}
          </button>
        </div>
      </motion.form>
    </motion.div>
  );
}

const TOAST_MS = 6000;

function ToastItem({ toast: t, onGone }: { toast: Toast; onGone: () => void }) {
  const pop = usePop("bottom center");
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setOpen(false), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <AnimatePresence onExitComplete={onGone}>
      {open && (
        <motion.div className="app-toast" role="status" {...pop}>
          <span>{t.text}</span>
          {t.undo && (
            <button
              type="button"
              className="app-toast-undo"
              onClick={() => {
                t.undo?.();
                setOpen(false);
              }}
            >
              Undo
            </button>
          )}
          <button type="button" className="app-toast-close" aria-label="Close" onClick={() => setOpen(false)}>
            <TIcon name="close" size={14} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
