import { useCallback, useEffect, useRef } from "react";

/**
 * A setTimeout that is cancelled when the component goes away. Use it for any "do this a moment later" that sets state or touches the page
 * (a Copied label clearing, a focus after a close), so nothing runs after unmount or after a test tears the page down.
 */
export function useLater(): (fn: () => void, ms: number) => void {
  const ids = useRef(new Set<number>());
  useEffect(() => {
    const live = ids.current;
    return () => {
      for (const id of live) window.clearTimeout(id);
      live.clear();
    };
  }, []);
  return useCallback((fn, ms) => {
    const id = window.setTimeout(() => {
      ids.current.delete(id);
      fn();
    }, ms);
    ids.current.add(id);
  }, []);
}
