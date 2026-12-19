import { forwardRef, type RefObject, useEffect, useImperativeHandle, useRef } from "react";
import "./landing-cursor.css";

// A macOS-style pointer that the landing page drives through its real controls. It glides between targets along a gentle
// quadratic curve, on a critically damped spring (stiffness 170, damping 26), so it decelerates into each target. A click
// scales the tip to 0.9 and back, ripples a ring from the tip, and gives the target its real pressed look. It fades out after
// 2 s with nothing to do, and it is not drawn at all under reduced motion. The host must be positioned (the pointer is
// absolutely placed inside the host, and measured against it).

export type CursorTarget = HTMLElement | RefObject<HTMLElement | null> | null | undefined;

export type DemoCursorHandle = {
  /** Glide to a target's centre. Resolves true on arrival, false if a newer move or hide() cut it short. */
  moveTo: (target: CursorTarget) => Promise<boolean>;
  /** Place the pointer on a target at once, with no glide. Returns false if the target is not there. */
  snapTo: (target: CursorTarget) => boolean;
  /** Rest on the target for a moment, then press. Resolves once the press is over. */
  click: (target?: CursorTarget) => Promise<void>;
  /** Fade out now and stop any glide in progress. */
  hide: () => void;
};

// Overdamped on purpose: a slow, even glide with no overshoot. About 1.0 to 1.6s per move.
const STIFFNESS = 90;
const DAMPING = 22;
const IDLE_MS = 2000;
// The cursor rests on a target before it presses, and the press holds for a moment.
const DWELL_MS = 350;
const PRESS_MS = 180;

const resolve = (t: CursorTarget): HTMLElement | null => (t && "current" in t ? t.current : (t ?? null));

// The host's on-screen frame, and the scale from its layout size to what is drawn. Rects are on screen, but the pointer is
// placed in the host's own layout space, so a scaled ancestor (the Mac scene's laptop) must be divided back out.
function frameOf(root: HTMLElement) {
  const box = root.getBoundingClientRect();
  const w = root.offsetWidth || box.width || 1;
  const h = root.offsetHeight || box.height || 1;
  return { left: box.left, top: box.top, sx: box.width / w || 1, sy: box.height / h || 1 };
}

// The point the tip should sit on for a target: the centre of its live rect, in the host's layout space.
function aimAt(root: HTMLElement, el: HTMLElement) {
  const f = frameOf(root);
  const r = el.getBoundingClientRect();
  return {
    x: (r.left + r.width / 2 - f.left) / f.sx,
    y: (r.top + r.height / 2 - f.top) / f.sy,
    clientX: r.left + r.width / 2,
    clientY: r.top + r.height / 2,
  };
}

function restart(node: HTMLElement | null, cls: string) {
  if (!node) return;
  node.classList.remove(cls);
  void node.offsetWidth;
  node.classList.add(cls);
}

// `speed` (optional, read at each move) scales the glide: 2 is twice as quick, and the default 1 is the spring as it always was.
export const DemoCursor = forwardRef<DemoCursorHandle, { reduce: boolean; speed?: () => number }>(function DemoCursor(
  { reduce, speed },
  ref,
) {
  const host = useRef<HTMLDivElement>(null);
  const pointer = useRef<HTMLDivElement>(null);
  const at = useRef<{ x: number; y: number } | null>(null);
  const frame = useRef(0);
  const idle = useRef(0);
  // Timers from a click (the dwell, the press), cancelled when the cursor goes away.
  const pending = useRef(new Set<number>());
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      pending.current.delete(id);
      fn();
    }, ms);
    pending.current.add(id);
  };
  const settle = useRef<((arrived: boolean) => void) | null>(null);

  const setOn = (on: boolean) => pointer.current?.classList.toggle("is-on", on);
  const armIdle = () => {
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(() => setOn(false), IDLE_MS);
  };
  const cancel = () => {
    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = 0;
    const done = settle.current;
    settle.current = null;
    done?.(false);
  };
  const place = (x: number, y: number) => {
    at.current = { x, y };
    if (pointer.current) pointer.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  useImperativeHandle(
    ref,
    (): DemoCursorHandle => ({
      moveTo(target) {
        cancel();
        const el = resolve(target);
        const root = host.current;
        if (reduce || !el || !root) return Promise.resolve(false);
        // Aimed from the live rect at the moment the glide starts, never from a stored position.
        const to = aimAt(root, el);
        const from = at.current ?? { x: Math.max(0, root.clientWidth - 24), y: to.y + 120 };
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const dist = Math.hypot(dx, dy) || 1;
        // The control point sits off the straight line, so the path curves gently.
        const bow = Math.min(72, dist * 0.18);
        const ctrl = { x: (from.x + to.x) / 2 - (dy / dist) * bow, y: (from.y + to.y) / 2 + (dx / dist) * bow };
        setOn(true);
        window.clearTimeout(idle.current);
        const k = speed ? speed() : 1;
        const stiffness = STIFFNESS * k * k;
        const damping = DAMPING * k;
        return new Promise<boolean>((done) => {
          settle.current = done;
          let x = 0;
          let v = 0;
          let last = performance.now();
          const step = (now: number) => {
            const dt = Math.min(0.032, (now - last) / 1000);
            last = now;
            // Four substeps keep the spring stable at any frame rate.
            for (let i = 0; i < 4; i++) {
              v += (stiffness * (1 - x) - damping * v) * (dt / 4);
              x += v * (dt / 4);
            }
            const settled = Math.abs(1 - x) < 0.0005 && Math.abs(v) < 0.002;
            const k = settled ? 1 : x;
            const u = 1 - k;
            place(
              u * u * from.x + 2 * u * k * ctrl.x + k * k * to.x,
              u * u * from.y + 2 * u * k * ctrl.y + k * k * to.y,
            );
            if (settled) {
              frame.current = 0;
              settle.current = null;
              armIdle();
              done(true);
              return;
            }
            frame.current = requestAnimationFrame(step);
          };
          frame.current = requestAnimationFrame(step);
        });
      },
      snapTo(target) {
        cancel();
        const el = resolve(target);
        const root = host.current;
        if (reduce || !el || !root) return false;
        const aim = aimAt(root, el);
        place(aim.x, aim.y);
        setOn(true);
        armIdle();
        return true;
      },
      click(target) {
        if (reduce) return Promise.resolve();
        window.clearTimeout(idle.current);
        setOn(true);
        return new Promise<void>((done) => {
          later(() => {
            const el = resolve(target);
            const root = host.current;
            // Measured again just before the press: layout may have moved during the glide or the dwell.
            if (el && root) {
              const aim = aimAt(root, el);
              const now = at.current;
              if (!now || Math.hypot(aim.x - now.x, aim.y - now.y) > 0.5) place(aim.x, aim.y);
              // The press is announced with the tip's client position, so the walk can check what sits under it.
              window.dispatchEvent(
                new CustomEvent("lp-cursor-press", {
                  detail: { x: aim.clientX, y: aim.clientY, target: el },
                }),
              );
            }
            setOn(true);
            armIdle();
            restart(pointer.current, "is-pressing");
            if (el) {
              el.classList.add("is-pressed");
              later(() => el.classList.remove("is-pressed"), PRESS_MS);
            }
            later(done, PRESS_MS);
          }, DWELL_MS);
        });
      },
      hide() {
        cancel();
        window.clearTimeout(idle.current);
        setOn(false);
      },
    }),
    [reduce],
  );

  useEffect(
    () => () => {
      cancel();
      window.clearTimeout(idle.current);
      for (const id of pending.current) window.clearTimeout(id);
      pending.current.clear();
    },
    // cancel reads only refs, so this runs once, on unmount.
    [],
  );

  if (reduce) return null;
  return (
    <div ref={host} className="lp-cursor-host" aria-hidden="true">
      <div ref={pointer} className="lp-cursor">
        <span className="lp-cursor-ring" />
        <span className="lp-cursor-body">
          <svg width={22} height={22} viewBox="0 0 20 20" focusable="false" aria-hidden="true">
            <path
              d="M1 1V15.2l3.9-3.7 2.7 6.4 2.6-1.1-2.7-6.3h5.1Z"
              fill="#000"
              stroke="#fff"
              strokeWidth={2.2}
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </div>
    </div>
  );
});
