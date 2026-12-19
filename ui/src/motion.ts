import { useReducedMotion } from "motion/react";

// Motion in the web app, for the Radix overlays (measured): popovers, menus, dialogs and
// toasts enter in 150ms on the same strong ease-out as the CSS, from opacity 0, scale .95 and 8px above (a centred dialog only scales, with no slide), and leave in 150ms to opacity 0
// and scale .95. Hover fills change instantly (no fill transition). Accordions and the sidebar
// keep their own timings. Under prefers-reduced-motion overlays cross-fade only (no scale, no slide).

// The same strong ease-out as --ease-out in the CSS (motion takes the curve, not a variable).
export const POP_TRANSITION = { duration: 0.15, ease: [0.23, 1, 0.32, 1] } as const;

/** Props for a motion.div that pops from its trigger. `origin` is the CSS transform-origin, e.g. "top right". */
export function usePop(origin: string) {
  const reduced = useReducedMotion();
  // A centred dialog is not hanging from a trigger, so it does not slide: it scales in and out along the same path. Only an
  // anchored menu drops in from above.
  const centred = origin === "center";
  return {
    initial: reduced ? { opacity: 0 } : centred ? { opacity: 0, scale: 0.96 } : { opacity: 0, scale: 0.95, y: -8 },
    animate: reduced ? { opacity: 1 } : centred ? { opacity: 1, scale: 1 } : { opacity: 1, scale: 1, y: 0 },
    exit: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95 },
    transition: POP_TRANSITION,
    style: { transformOrigin: origin },
  };
}

/** A plain cross-fade, for the backdrops and scrims. */
export const FADE = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: POP_TRANSITION,
} as const;
