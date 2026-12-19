import { useEffect, useRef } from "react";

// Floating layers that sit over the page (the rail's bell, Help and More menus, the search) share one rule: opening one closes the
// others, so there is only ever one open, and Escape (which each layer already handles) closes just that one (TP-07).
const live = new Map<symbol, () => void>();

/** Call with whether this layer is open and how to close it. Opening it closes any other layer that is open. */
export function useOneOverlay(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const id = Symbol("overlay");
    for (const [other, closeOther] of [...live]) {
      live.delete(other);
      closeOther();
    }
    live.set(id, () => closeRef.current());
    return () => {
      live.delete(id);
    };
  }, [open]);
}
