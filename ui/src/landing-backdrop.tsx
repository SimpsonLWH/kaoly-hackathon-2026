// The landing page's colour sequence: one fixed backdrop behind every section, with a layer per section colour. Each layer
// after the first is revealed as its section scrolls up into view, by the transition for that boundary: a rise, a brush sweep,
// a circle iris from Pip, a wave, a diagonal drift, and an inverted arc. Sections are transparent and show this through.
// Only transform, clip-path and mask-position move (opacity only under reduced motion, as a 300ms crossfade). The textures load
// lazily: a layer's texture is set when it starts to show, except the next layer, which is loaded ahead.
// The paint runs on scroll in one animation frame, writing styles straight to the layers, so React does not re-render per frame.

import { useEffect, useRef } from "react";
import { isPhone } from "./landing-sequence";
import "./landing-backdrop.css";

type Kind = "base" | "rise" | "brush" | "iris" | "wave" | "drift" | "arc";

type Layer = {
  id: string;
  /** The section that this layer's colour belongs to. The first one is the base, with no transition. */
  selector: string;
  kind: Kind;
  /** A texture to load when the layer starts to show. White layers draw their grain in CSS instead. */
  texture: string | null;
  /** A mask for the layer: the brush stroke for the brush sweep, the wave edge for the wave. Set when the layer starts to show. */
  mask?: string;
};

const BRUSH_MASK = "/landing/brush-mask-01.webp";

// Order is stacking order: each later layer sits over the ones before it.
const LAYERS: Layer[] = [
  { id: "hero", selector: ".lp-hero-track", kind: "base", texture: "/landing/bg-rust.webp" },
  { id: "statements", selector: ".lp-statements", kind: "rise", texture: null },
  { id: "overnight", selector: ".lp-overnight", kind: "brush", texture: "/landing/bg-golden.webp", mask: BRUSH_MASK },
  { id: "say", selector: ".lp-collab", kind: "iris", texture: "/landing/bg-sage.webp" },
  { id: "trust", selector: ".lp-trust", kind: "drift", texture: null },
  { id: "close", selector: ".lp-b-close", kind: "arc", texture: "/landing/bg-rust.webp" },
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
// The reveal spring, and the close arc's sag as a share of the screen's height.
const SPRING_K = 240;
const SPRING_C = 31;
// Within this distance of its target a layer snaps to it, and a layer at its target is fully covering.
const SNAP = 0.002;
const COVERED = 1;
const ARC_SAG_VH = 0.08;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * How far a section has come up into view. The change starts as the section's top crosses 70% of the screen and is finished
 * by the time its top reaches the upper third (33%), so a colour turns over within about a third of a screen of scroll.
 */
function reveal(el: HTMLElement | null): number {
  if (!el) return 0;
  const vh = window.innerHeight;
  return clamp01((vh * 0.7 - el.getBoundingClientRect().top) / (vh * 0.37));
}

/** Pip's centre in the Overnight scene, where the say-colour iris grows from. Falls back to the screen's centre. */
function pipCentre(): { x: number; y: number } {
  const img = document.querySelector<HTMLElement>(".lp-overnight .lp-figure img");
  if (!img) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const r = img.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** A phone gets a portrait crop of each texture, 900 by 1350 (about a tenth of the bytes); a wider screen gets the full one. */
export function textureFor(src: string): string {
  return isPhone() ? src.replace(/\.webp$/, "-phone.webp") : src;
}

export function LandingBackdrop({ reduce }: { reduce: boolean }) {
  const refs = useRef<Array<HTMLDivElement | null>>([]);
  const sections = useRef<Array<HTMLElement | null>>([]);
  const loaded = useRef<boolean[]>(LAYERS.map(() => false));

  useEffect(() => {
    let frame = 0;
    let last = 0;
    const springs = LAYERS.map(() => ({ x: 0, v: 0 }));
    // Each layer's reveal chases its section's target on a spring (stiffness 240, damping 31, critical damping, so a colour settles in well under a second), so the colour glides. Frames run
    // only while a spring is moving.
    const tick = (time: number) => {
      frame = 0;
      const dt = last ? Math.min(0.034, (time - last) / 1000) : 1 / 60;
      last = time;
      let settled = true;
      const r = springs.map((sp, i) => {
        const target = i === 0 ? 1 : reveal(sectionFor(i));
        if (i === 0 || reduce) {
          sp.x = target;
          sp.v = 0;
          return target;
        }
        const a = -SPRING_K * (sp.x - target) - SPRING_C * sp.v;
        sp.v += a * dt;
        sp.x += sp.v * dt;
        // Snap when close: a spring only approaches its target, and a layer at 0.999 would keep its partial mask.
        if (Math.abs(sp.x - target) < SNAP && Math.abs(sp.v) < SNAP) {
          sp.x = target;
          sp.v = 0;
        }
        if (sp.x !== target || sp.v !== 0) settled = false;
        return sp.x;
      });
      paint(r);
      if (!settled) frame = requestAnimationFrame(tick);
      else last = 0;
    };
    const sectionFor = (i: number): HTMLElement | null => {
      if (!sections.current[i]) sections.current[i] = document.querySelector<HTMLElement>(LAYERS[i]?.selector ?? "");
      return sections.current[i] ?? null;
    };
    const paint = (r: number[]) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      // The next layer to show: the first one not yet fully revealed. It loads ahead of time.
      let next = r.findIndex((v, i) => i > 0 && v < COVERED);
      if (next < 0) next = LAYERS.length - 1;
      // The top-most layer that covers the whole screen: every layer under it is hidden, so no colour can show through its edges.
      let covering = 0;
      r.forEach((v, i) => {
        if (v >= COVERED) covering = i;
      });
      const pip = LAYERS.some((l) => l.kind === "iris") ? pipCentre() : null;
      LAYERS.forEach((layer, i) => {
        const el = refs.current[i];
        if (!el) return;
        const v = r[i] ?? 0;
        const show = v > 0 || i === next || i === 0;
        if (show && !loaded.current[i] && layer.texture) {
          el.style.backgroundImage = `url("${textureFor(layer.texture)}")`;
          loaded.current[i] = true;
        }
        // Only the moving transitions use a mask; the crossfade shows the whole layer.
        if (show && layer.mask && !reduce && !el.style.maskImage) {
          el.style.maskImage = layer.mask.startsWith("url(") ? layer.mask : `url("${layer.mask}")`;
        }
        // A layer that has not started to show is hidden outright, so no texture or mask is needed for it yet.
        el.style.visibility = i < covering ? "hidden" : i === 0 || v > 0 ? "visible" : "hidden";
        if (reduce) {
          // Reduced motion: no travel, a 300ms crossfade when the next colour is half in.
          el.style.opacity = i === 0 || v >= 0.5 ? "1" : "0";
          return;
        }
        switch (layer.kind) {
          case "base":
            break;
          case "rise":
            el.style.clipPath = `inset(${(1 - v) * 100}% 0 0 0)`;
            break;
          case "brush":
            // The stroke's mask is about three viewports wide: it crosses from the right edge to the left and reveals what it passes.
            // Once the sweep has passed, the stroke's mask comes off so the whole section is sand; scrolling back restores it.
            el.style.maskImage = v >= COVERED ? "none" : `url("${BRUSH_MASK}")`;
            el.style.maskPosition = `${lerp(135, -45, v)}% 50%`;
            el.style.maskSize = "300vw auto";
            el.style.maskRepeat = "no-repeat";
            el.style.maskMode = "luminance";
            break;
          case "iris": {
            const c = pip ?? { x: vw / 2, y: vh / 2 };
            const radius = v * Math.hypot(vw, vh);
            el.style.clipPath = `circle(${radius}px at ${c.x}px ${c.y}px)`;
            break;
          }
          case "wave":
            el.style.maskSize = "100% 200%";
            el.style.maskRepeat = "no-repeat";
            el.style.maskPosition = `0% ${v * 100}%`;
            break;
          case "drift":
            // A diagonal front with its bottom edge running 30% behind its top edge.
            el.style.clipPath = `polygon(0 0, ${v * 150}% 0, ${v * 150 - 30}% 100%, 0 100%)`;
            break;
          case "arc":
            // A half-ellipse hung from the top edge: it drops down, its lower edge curving the way the hero's arc does, inverted.
            // The bottom edge sags 8vh at its middle, so it reads as an arc, not a half-screen shape.
            {
              const edge = v * vh;
              const sag = ARC_SAG_VH * vh;
              el.style.clipPath = `path("M0 0 H${vw} V${edge} Q${vw / 2} ${edge + 2 * sag} 0 ${edge} Z")`;
            }
            break;
        }
      });
    };
    const schedule = () => {
      if (frame) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [reduce]);

  return (
    <div className="lp-bd" aria-hidden="true">
      {LAYERS.map((layer, i) => (
        <div
          key={layer.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className={`lp-bd-layer lp-bd-${layer.kind}${layer.texture === null && i > 0 ? " lp-bd-paper" : ""}${
            reduce ? " lp-bd-reduce" : ""
          }`}
          data-layer={layer.id}
        />
      ))}
    </div>
  );
}
