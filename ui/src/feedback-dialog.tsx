import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useDiscardUpload, useSendFeedback } from "./data/feedback";
import { toast } from "./dialogs";
import { feedbackProblem, MAX_TEXT, screenshotProblem } from "./feedback-model";
import { FADE, usePop } from "./motion";
import { useRoute } from "./router";
import { AgentLogo, useAgentSlug } from "./ui";
import "./dialogs.css";

// Send feedback: a few words and, if it helps, a screenshot. Opened from the account menu; nothing leaves the app except to
// the people who build it. Mounted once in App (FeedbackHost); anything calls openFeedback().

let show: (() => void) | null = null;

export function openFeedback() {
  show?.();
}

export function FeedbackHost() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    show = () => setOpen(true);
    return () => {
      show = null;
    };
  }, []);
  return <AnimatePresence>{open && <FeedbackCard key="feedback" onClose={() => setOpen(false)} />}</AnimatePresence>;
}

function FeedbackCard({ onClose }: { onClose: () => void }) {
  const pop = usePop("center");
  const route = useRoute();
  const sendFeedback = useSendFeedback();
  const discardUpload = useDiscardUpload();
  const slug = useAgentSlug();
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The stored copy of the chosen screenshot once it has uploaded, so a retry after a refusal sends it again without a second upload.
  const uploaded = useRef<{ file: File; id: string } | null>(null);
  const pressedScrim = useRef(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => box.current?.focus(), []);
  // A screenshot that uploaded but was never sent (the form was closed, or another file was chosen) is let go.
  const sent = useRef(false);
  const discardRef = useRef(discardUpload);
  discardRef.current = discardUpload;
  useEffect(
    () => () => {
      if (!sent.current && uploaded.current) discardRef.current(uploaded.current.id);
    },
    [],
  );
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [busy, onClose]);

  const submit = async () => {
    const bad = feedbackProblem(text);
    if (bad) return setProblem(bad);
    setBusy(true);
    setProblem(null);
    if (uploaded.current && uploaded.current.file !== file) {
      discardUpload(uploaded.current.id);
      uploaded.current = null;
    }
    const known = uploaded.current && uploaded.current.file === file ? uploaded.current.id : undefined;
    const result = await sendFeedback(text.trim(), file, route.name, known);
    setBusy(false);
    if (file && result.uploaded) uploaded.current = { file, id: result.uploaded };
    if (result.problem) return setProblem(result.problem);
    sent.current = true;
    toast("Thanks, that's sent.");
    onClose();
  };

  return (
    // Closes only when the press and the release were both on the backdrop, so selecting text and letting go outside doesn't lose it.
    <motion.div
      className="app-scrim"
      onMouseDown={(e) => {
        pressedScrim.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (!busy && pressedScrim.current && e.target === e.currentTarget) onClose();
      }}
      {...FADE}
    >
      <motion.form
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-title"
        className="app-dialog feedback-dialog"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        {...pop}
      >
        <div className="feedback-head">
          <AgentLogo size={32} slug={slug} />
          <h2 id="feedback-title" className="app-dialog-title">
            Send feedback
          </h2>
        </div>
        <label className="app-dialog-field">
          <span className="app-dialog-label">What's working, what isn't, or what you'd like</span>
          <textarea
            ref={box}
            className="feedback-text"
            value={text}
            maxLength={MAX_TEXT}
            rows={5}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <div className="feedback-shot">
          <input
            ref={picker}
            type="file"
            accept="image/png,image/jpeg"
            hidden
            aria-label="Add a screenshot"
            onChange={(e) => {
              const next = e.target.files?.[0] ?? null;
              e.target.value = "";
              if (!next) return;
              const bad = screenshotProblem(next);
              if (bad) return setProblem(bad);
              setProblem(null);
              setFile(next);
            }}
          />
          {file ? (
            <>
              <span className="feedback-file">{file.name}</span>
              <button type="button" className="app-dialog-cancel feedback-pick" onClick={() => setFile(null)}>
                Remove
              </button>
            </>
          ) : (
            <button type="button" className="app-dialog-cancel feedback-pick" onClick={() => picker.current?.click()}>
              Add a screenshot
            </button>
          )}
        </div>
        <p className="feedback-note">This demo keeps feedback in this browser only. Nothing is sent.</p>
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        <div className="app-dialog-actions">
          <button type="button" className="app-dialog-cancel" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="app-dialog-confirm" disabled={busy || text.trim().length === 0}>
            {busy ? "Sending…" : "Send"}
          </button>
        </div>
      </motion.form>
    </motion.div>
  );
}
