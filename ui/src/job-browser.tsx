import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { useLiveView } from "./data/browser-control";
import { useLivePicture } from "./data/browser-live";
import { useLatestShot } from "./data/browser-shot";
import { useFocusTrap } from "./focus-trap";
import { hostOf, signInView } from "./model";
import { cancelSignIn, useBusy } from "./store";
import type { PartBrowser, SignIn } from "./types";
import { AgentLogo, Button, Icon, SPRING, useAgentSlug } from "./ui";

// The agent's browser in the conversation: what it's looking at, the status line above the composer,
// the take-control window and the sign-in card.

/** The newest screenshot of a part as an object URL. The picture needs the sign-in header, so it's
 * fetched rather than linked. A new shotAt fetches again; the old picture stays until the new one
 * lands, and each URL is released once it's replaced. */
export function useScreenshot(id: string, partId: string, shotAt: number | undefined): string | null {
  const [src, setSrc] = useState<string | null>(null);
  const current = useRef<string | null>(null);

  useEffect(() => {
    if (shotAt === undefined) return;
    let alive = true;
    api.screenshot(id, partId, shotAt).then(
      (blob) => {
        if (!alive) return;
        const next = URL.createObjectURL(blob);
        if (current.current) URL.revokeObjectURL(current.current);
        current.current = next;
        setSrc(next);
      },
      () => {
        /* no picture yet: the card keeps its empty frame */
      },
    );
    return () => {
      alive = false;
    };
  }, [id, partId, shotAt]);

  useEffect(
    () => () => {
      if (current.current) URL.revokeObjectURL(current.current);
      current.current = null;
    },
    [],
  );

  return src;
}

/** The live picture of the agent's own browser, drawn over the card's still picture while pictures arrive (view only: it takes no click or key).
 * Nothing shows when the live picture is off for this person; a paused picture says so in plain words over the last one. */
export function LivePicture({ sessionId }: { sessionId: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useLivePicture(sessionId, canvas);
  return (
    <>
      <canvas
        ref={canvas}
        className="browser-live"
        hidden={state !== "live" && state !== "held"}
        role="img"
        aria-label="The page, live"
      />
      {(state === "held" || state === "reconnecting") && (
        <p className="control-expired" role="status">
          {state === "held" ? "The picture is paused for now." : "The picture will be back in a moment."}
        </p>
      )}
    </>
  );
}

/** The page the agent is on: the screenshot, a Take control pill over its corner while its job is
 * still going (no onTakeControl, no pill), the host under it. */
export function BrowserCard({
  id,
  partId,
  browser,
  onTakeControl,
  runId,
  viewOnly,
}: {
  id: string;
  partId: string;
  browser: PartBrowser;
  /** The picture comes only from the stored frames of the run (no old server fetch). */
  viewOnly?: boolean;
  onTakeControl?: () => void;
  /** The run the agent is browsing in: its newest uploaded picture is shown when there is one. */
  runId?: string | null;
}) {
  const fetched = useScreenshot(id, partId, viewOnly ? undefined : browser.shotAt);
  // A backend part's id is its browser session's: Browser Use's agent shows its page live here (watch only; Take control lets you in).
  const live = useLiveView(viewOnly ? partId : null);
  const uploaded = useLatestShot(runId);
  // The newer of the two pictures: an uploaded one from an earlier stretch of the run must not beat a picture fetched since.
  const src =
    uploaded && (!fetched || browser.shotAt === undefined || uploaded.takenAt >= browser.shotAt)
      ? uploaded.url
      : fetched;
  const you = browser.control === "you";
  const host = hostOf(browser.url) || "Browser";
  return (
    <motion.figure
      className="browser-card"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING}
    >
      <div className="browser-shot">
        {src ? <img src={src} alt={browser.title || host} /> : <span className="browser-empty" aria-hidden="true" />}
        {live && (
          <iframe
            className="browser-live"
            src={live}
            title={`Live view of ${host}`}
            tabIndex={-1}
            referrerPolicy="no-referrer"
          />
        )}
        {!viewOnly && <LivePicture sessionId={partId} />}
        {/* Still enabled while you're in control: after a reload the window is gone but the page says you. */}
        {onTakeControl && (
          <button type="button" className="pill browser-take" onClick={onTakeControl}>
            {you ? "You have the wheel" : "Take control"}
          </button>
        )}
      </div>
      <figcaption title={browser.url}>{host}</figcaption>
    </motion.figure>
  );
}

/** The newest thing the agent is doing in its browser, in a slim strip above the composer. */
export function StatusStrip({ text, agent }: { text: string; agent?: string }) {
  const slug = useAgentSlug();
  // "Sage · Waiting for your approval": the agent's name stands still in its ink; the status sweeps.
  const who = agent && text.startsWith(agent) ? agent : "";
  return (
    <motion.div
      className="status-strip"
      role="status"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 6 }}
      transition={SPRING}
    >
      <AgentLogo size={18} slug={slug} />
      <span className="status-strip-line">
        {who && <span className="status-strip-who">{who}</span>}
        <span className="shimmer-text">{text.slice(who.length)}</span>
      </span>
    </motion.div>
  );
}

/** The take-control window: a large sheet over the job with the live view of the page. Esc, the close
 * button and Hand back all give the page back to the agent. */
export function ControlSheet({
  liveUrl,
  url,
  onHandBack,
  onAgain,
}: {
  liveUrl: string;
  url: string;
  onHandBack: () => void;
  onAgain: () => void;
}) {
  useFocusTrap();
  const [expired, setExpired] = useState(false);
  const [live, setLive] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sheet.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onHandBack();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onHandBack]);

  return (
    <motion.div
      className="control-layer"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
    >
      <div className="control-scrim" onClick={onHandBack} aria-hidden="true" />
      <motion.div
        ref={sheet}
        className="control-sheet glass"
        role="dialog"
        aria-modal="true"
        aria-label="Take control of the browser"
        tabIndex={-1}
        initial={{ opacity: 0, y: 24, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.985 }}
        transition={SPRING}
      >
        <header className="control-bar">
          <span className="control-url" title={url}>
            {url || (live ? "Live view" : "Opening the page")}
          </span>
          <button type="button" className="icon-button" aria-label="Close" onClick={onHandBack}>
            <Icon name="close" size={16} />
          </button>
        </header>
        <div className="control-banner">
          <div>
            <p className="control-title">You have the wheel</p>
            <p className="card-detail">Close this window to give the browser back to your AI employee.</p>
          </div>
          <Button kind="primary" onClick={onHandBack}>
            Give back
          </Button>
        </div>
        <div className="control-view">
          {expired ? (
            <div className="control-expired">
              <p>This view has expired</p>
              <Button kind="secondary" onClick={onAgain}>
                Open again
              </Button>
            </div>
          ) : (
            <iframe
              src={liveUrl}
              title="Live view of the browser"
              allow="clipboard-read; clipboard-write"
              onLoad={() => setLive(true)}
              onError={() => setExpired(true)}
            />
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/** A login the agent can't do, waiting for its owner. Open asks; the rest say how it ended. */
export function SignInCard({
  id,
  partId,
  signIn,
  onTakeControl,
}: {
  id: string;
  partId: string;
  signIn: SignIn;
  onTakeControl: () => void;
}) {
  const view = signInView(signIn);
  // While Not now or Sign in is on its way, neither can be pressed again.
  const busy = useBusy("sign-in", partId);
  if (view === "done")
    return (
      <div className="host muted">
        <p>Signed in</p>
      </div>
    );
  if (view === "cancelled")
    return (
      <div className="host muted">
        <p>Not signed in</p>
      </div>
    );
  if (view === "expired")
    return (
      <div className="host muted">
        <p>This sign-in has ended. Ask again for a new one.</p>
      </div>
    );
  return (
    <motion.div
      className="card sign-in-request"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING}
    >
      <h3>Sign in to {signIn.site} to continue</h3>
      <p className="card-detail">You sign in yourself.</p>
      <div className="card-actions">
        <Button kind="secondary" disabled={busy} onClick={() => void cancelSignIn(id, partId)}>
          Not now
        </Button>
        <Button kind="primary" disabled={busy} onClick={onTakeControl}>
          Sign in
        </Button>
      </div>
    </motion.div>
  );
}
