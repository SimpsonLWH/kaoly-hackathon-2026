"use client";
// Client hook for the presenter page. Data and key handling live here so the page stays thin.

import { useCallback, useEffect, useReducer } from "react";
import { COURT_STEPS } from "./beats";
import { initialState, keyToAction, reduce, type PresenterAction, type PresenterState } from "./sequence";

export function usePresenter() {
  const [state, dispatch] = useReducer(
    (s: PresenterState, a: PresenterAction) => reduce(s, a),
    undefined,
    () => initialState(false),
  );

  // Respect the OS reduced-motion setting on load. The presenter can toggle it with "M".
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dispatch({ type: "set_reduced_motion", value: true });
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const a = keyToAction(e.key, state);
      if (a) { e.preventDefault(); dispatch(a); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state]);

  const act = useCallback((a: PresenterAction) => dispatch(a), []);
  return { state, step: COURT_STEPS[state.index], steps: COURT_STEPS, act };
}
