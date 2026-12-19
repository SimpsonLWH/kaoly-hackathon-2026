import { useIsPresent } from "motion/react";
import { useEffect } from "react";

// A dialog keeps Tab inside itself and gives focus back to where it was when it closes. Call it once inside any dialog that marks itself
// aria-modal="true": the topmost such dialog on the page is the one that holds focus, so a dialog opened over another works too.

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const handled = new WeakSet<Event>();

// The dialogs that hold focus, oldest first. The last one that is still on the page is the topmost: a confirm opened over Settings
// is later in this list even when it sits earlier in the page.
const stack: HTMLElement[] = [];

function topmost(): HTMLElement | null {
  for (let i = stack.length - 1; i >= 0; i--) {
    const el = stack[i] as HTMLElement;
    if (el.isConnected) return el;
  }
  return null;
}

/** The dialog this hook belongs to: the newest aria-modal element nobody has claimed yet. */
function claim(): HTMLElement | null {
  const mine = [...document.querySelectorAll<HTMLElement>('[aria-modal="true"]')].filter((el) => !stack.includes(el));
  return mine[mine.length - 1] ?? null;
}

function visible(el: HTMLElement): boolean {
  if (el.hidden || el.getAttribute("aria-hidden") === "true" || el.closest("[hidden]") !== null) return false;
  // Hidden by a style: no box on the page. jsdom has no layout at all, so it is not asked.
  return navigator.userAgent.includes("jsdom") || el.getClientRects().length > 0;
}

/** The elements Tab can reach inside a dialog, in order. */
export function tabbables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
}

/** Moves focus one step inside the dialog, wrapping at the ends. Returns true when it moved focus itself. */
export function wrap(root: HTMLElement, from: Element | null, back: boolean): boolean {
  const items = tabbables(root);
  if (items.length === 0) {
    root.focus();
    return true;
  }
  const first = items[0] as HTMLElement;
  const last = items[items.length - 1] as HTMLElement;
  if (!from || !root.contains(from) || from === root) {
    (back ? last : first).focus();
    return true;
  }
  if (!back && from === last) {
    first.focus();
    return true;
  }
  if (back && from === first) {
    last.focus();
    return true;
  }
  return false;
}

export function useFocusTrap(): void {
  // Inside AnimatePresence a closing dialog stays mounted until it has faded: it lets go of focus when it starts to close.
  const present = useIsPresent();
  useEffect(() => {
    if (!present) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    let mine: HTMLElement | null = null;
    // Once the dialog is on the page, put focus inside it unless it already put it there.
    const start = window.setTimeout(() => {
      mine = claim();
      if (mine) stack.push(mine);
      const root = topmost();
      if (root && !root.contains(document.activeElement)) (tabbables(root)[0] ?? root).focus();
    }, 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || e.defaultPrevented || handled.has(e)) return;
      const root = topmost();
      if (!root) return;
      handled.add(e);
      if (wrap(root, document.activeElement, e.shiftKey)) e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(start);
      document.removeEventListener("keydown", onKey);
      if (mine) stack.splice(stack.indexOf(mine), 1);
      // Back to where it was, unless that is gone or sits behind another dialog that is still open.
      const other = topmost();
      if (before?.isConnected && (!other || other.contains(before))) before.focus();
    };
  }, [present]);
}
