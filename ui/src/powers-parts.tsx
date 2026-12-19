import { motion } from "motion/react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { plainError } from "./request";
import { Button, SPRING } from "./ui";

// Pieces every Powers screen shares: loading a list, the on/off switch, the inline confirm step
// and the empty state (one useful line and one action).

export function errorText(err: unknown): string {
  return plainError(err);
}

/** Loads a list once per key, and again on reload(). Errors are kept, not thrown into the page. */
export function useLoad<T>(load: () => Promise<T>, key: string) {
  const [state, setState] = useState<{ data: T | null; error: string | null }>({ data: null, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    load()
      .then((data) => {
        if (live) setState({ data, error: null });
      })
      .catch((err: unknown) => {
        if (live) setState((s) => ({ ...s, error: errorText(err) }));
      });
    return () => {
      live = false;
    };
    // load is a new function each render; the key and tick say when to fetch again.
  }, [key, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data: state.data, error: state.error, reload };
}

/** An On/Off switch: a button that says what it is, not a checkbox. */
export function Switch(props: { on: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.on}
      aria-label={props.label}
      className={`powers-switch${props.on ? " on" : ""}`}
      disabled={props.disabled}
      onClick={() => props.onChange(!props.on)}
    >
      <motion.span className="powers-switch-knob" layout transition={SPRING} />
    </button>
  );
}

/** A confirm step in place: the words say what happens, and the button says it again. */
export function Confirm(props: {
  message: string;
  action: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <motion.div
      className="powers-confirm"
      role="group"
      aria-label="Confirm"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING}
    >
      <p>{props.message}</p>
      <div className="powers-actions">
        <Button kind="primary" onClick={props.onConfirm} disabled={props.busy}>
          {props.action}
        </Button>
        <Button kind="glass" onClick={props.onCancel} disabled={props.busy}>
          Cancel
        </Button>
      </div>
    </motion.div>
  );
}

/** An empty list: one line that says why it's empty, and one thing to do about it. */
export function Empty(props: { line: string; action?: string; onAction?: () => void; children?: ReactNode }) {
  return (
    <div className="powers-empty">
      <p>{props.line}</p>
      {props.action && props.onAction && (
        <Button kind="glass" onClick={props.onAction}>
          {props.action}
        </Button>
      )}
      {props.children}
    </div>
  );
}

export function Problem({ text }: { text: string | null }) {
  return text ? (
    <p className="problem" role="alert">
      {text}
    </p>
  ) : null;
}
