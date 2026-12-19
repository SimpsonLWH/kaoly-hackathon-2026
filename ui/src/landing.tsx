import { ConvexProvider } from "./backend/react";
import { askTom } from "./backend/live";
import Lenis from "lenis";
import {
  AnimatePresence,
  animate,
  type MotionValue,
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  type CSSProperties,
  type FormEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { BrandIcon, type BrandName } from "./brand-icon";
import { fakeConvex } from "./data/fake-convex";
import { InboxDataProvider } from "./data/inbox-source";
import { ThreadDataProvider } from "./data/thread-source";
import { type GlyphName, TIcon } from "./glyphs";
import { InboxPage } from "./inbox-page";
import { DemoCursor, type DemoCursorHandle } from "./landing-cursor";
import { emailProblem, type JoinState, joinProblem } from "./landing-model";
import { DEMO_CARDS, DEMO_REPLY, DEMO_THREAD_ID, demoActions } from "./mock/demo-thread";
import { ASH_INBOX_DATA, resetMockCards } from "./mock/inbox-data";
import { prepareLandingDemo } from "./mock/landing-demo";
import { ASH_THREAD_DATA } from "./mock/thread-data";
import { HomeLeadContext } from "./pages";
import { Rail } from "./shell";
import { Threads } from "./threads";
import "./landing.css";
import "./landing-overnight.css";
import "./landing-phone.css";
import { LandingBackdrop } from "./landing-backdrop";
import { PembleCrew } from "./landing-crew";
import { IPhoneChrome } from "./landing-iphone";
import { MacRelay } from "./landing-mac-relay";
import { MacScene } from "./landing-mac-scene";
import { PembleMemory } from "./landing-memory";
import { MagicBrowserScene } from "./landing-scene-browser";
import { CloseScene } from "./landing-scenes-b";
import {
  LANDING_PAUSE_MS,
  LANDING_REPLY_TYPE_MS,
  LANDING_TYPE_MS,
  usePhone,
  useSceneProgress,
  useSceneSequence,
} from "./landing-sequence";
import { TrustScene } from "./landing-trust";

// The public front door (/welcome). The app is the picture: its own rail, approval card, helper list and composer, rendered with
// Ash's sample morning. Pip talks to the reader in its own voice, and the other AI employees (Dash, Juno, Moss, Bruno) show up where the work is.

// The landing page is one look in both system modes: while it is mounted the document is forced to the app's light theme,
// so the landing tokens, the embedded app window, form fields and scrollbars stay light even when the OS is dark.
// The previous theme is restored on unmount.
function ForceLightTheme() {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.getAttribute("data-theme");
    root.setAttribute("data-theme", "light");
    return () => {
      if (previous === null) root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", previous);
    };
  }, []);
  return null;
}

// View only: every focusable thing inside the demos leaves the Tab order, including ones the scenes add later. Only the nav pill
// and the waitlist form stay reachable. The CSS rule at the end of landing.css stops clicks and hovers.
const FOCUSABLE = "a[href], button, input, textarea, select, [tabindex], [contenteditable='true']";
const REACHABLE = ".lp-nav-pill, .lp-waitlist";
function useViewOnly(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const lock = () => {
      for (const node of el.querySelectorAll<HTMLElement>(FOCUSABLE)) {
        if (node.closest(REACHABLE)) continue;
        if (node.getAttribute("tabindex") !== "-1") node.setAttribute("tabindex", "-1");
      }
    };
    lock();
    const mo = new MutationObserver(lock);
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [root]);
}

export function Landing({ join }: { join: (email: string) => Promise<string> }) {
  const trackRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useViewOnly(rootRef);
  // Phones play the same scenes as the desktop. The one difference is the hero window's size: the desktop app drawn small.
  const phone = usePhone();
  const reduce = useReducedMotion() ?? false;
  // 0 at the top of the hero track, 1 when the track ends. The window's rise finishes at half, so the second half is the hold.
  // On a phone the hero plays by itself on load (useSceneProgress), in 4 seconds.
  const progress = useSceneProgress(trackRef, 4, { reduce });
  // The nav slides away while the window holds and comes back once the page scrolls past the window section.
  const [navHidden, setNavHidden] = useState(false);
  const wordFade = useTransform(progress, [0, 0.35], [1, 0]);
  // Pip lands on the window once it holds. The latch stays on, so scrolling back up does not lift him off again.
  const [held, setHeld] = useState(false);
  const [arcAway, setArcAway] = useState(false);
  const heroRef = useRef<HTMLDivElement>(null);
  const pipAt: PipPlace = { x: useMotionValue(0), y: useMotionValue(0), s: useMotionValue(PIP_START_SCALE) };
  useMotionValueEvent(progress, "change", (v) => {
    setNavHidden(v >= 0.5 && v < 1);
    setArcAway(v >= 0.5);
    if (heroRef.current) placePip(heroRef.current, v, reduce, pipAt);
    if (v >= 0.5) setHeld(true);
  });
  // On a phone the hero window is an iPhone: its screen draws the app 375px wide, zoomed to the screen's width (landing-phone.css).
  useEffect(() => {
    const win = heroRef.current?.querySelector<HTMLElement>(".lp-hero-window");
    if (!phone || !win) return;
    const fit = () =>
      win.style.setProperty("--lp-hero-zoom", String(Math.max(0.3, Math.min(1, win.clientWidth / 375))));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(win);
    return () => ro.disconnect();
  }, [phone]);
  // Place Pip for the current scroll and again when the layout changes, so the hop lands on the window wherever it is.
  useEffect(() => {
    const place = () => {
      if (heroRef.current) placePip(heroRef.current, progress.get(), reduce, pipAt);
    };
    place();
    // The wordmark's font loads after the first paint, which moves its box; place again once the fonts are in.
    void document.fonts?.ready.then(() => {
      // The baseline measured before the font arrived is stale; forget it, then place again.
      baselineCache = null;
      place();
    });
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  });
  return (
    <div className="lp" ref={rootRef}>
      {/* On a phone the colours crossfade as each section arrives instead of sweeping with the scroll: a phone repaints a
          moving mask or clip over the whole screen on every frame, and only a fade stays smooth there. */}
      <LandingBackdrop reduce={reduce || phone} />
      <ForceLightTheme />
      <SmoothScroll />
      <header className={navHidden ? "lp-nav lp-nav-hidden" : "lp-nav"}>
        <div className="lp-nav-pill">
          <span className="lp-mark">
            <img className="lp-mark-bean" src="/landing/logo-bean.webp" width={28} height={28} alt="" />
            Kaoly
          </span>
          <button type="button" className="lp-btn" onClick={() => void openTomCase()}>
            Your bakery freezer died. Ask Tom.
          </button>
        </div>
      </header>

      <section className={reduce ? "lp-hero-track lp-static" : "lp-hero-track"} ref={trackRef} aria-label="Kaoly">
        <div className="lp-hero" ref={heroRef}>
          {/* On a phone the headline stays above the phone as it rises; only the wordmark fades, under it. */}
          <HeroHead progress={progress} reduce={reduce || phone}>
            <Reveal as="h1" className="lp-title">
              Meet the Brévane AI team.
            </Reveal>
            <p className="lp-subline">Tom quotes, the billing chaser chases, Dispatch plans. Nothing goes out without your yes.</p>
            <motion.p
              className="lp-hero-word"
              aria-hidden="true"
              style={phone && !reduce ? { opacity: wordFade } : undefined}
            >
              <span className="lp-word">Kaoly</span>
            </motion.p>
          </HeroHead>
          <div className="lp-hero-window-wrap">
            <HeroWindow progress={progress} reduce={reduce}>
              {phone ? (
                <PhoneTabBar />
              ) : (
                <div className="lp-glass lp-glass-rail-real">
                  <span className="lp-lights" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <HeroRail />
                </div>
              )}
              <div
                className="lp-hero-app"
                role="group"
                inert
                aria-hidden="true"
                aria-label="Kaoly's app: Ash's threads, her morning brief, and the Inbox with three cards waiting for her go. Nothing has gone out."
                onClickCapture={(e) => {
                  // The demo does not leave the page: a press inside the window does nothing beyond the fixed state. The demo's own
                  // cursor press is the one exception, so its Approve runs the real button's action.
                  if (demoPress) return;
                  e.preventDefault();
                  e.stopPropagation();
                }}
              >
                <ConvexProvider client={heroFake.client}>
                  <ThreadDataProvider value={ASH_THREAD_DATA}>
                    <InboxDataProvider value={ASH_INBOX_DATA}>
                      <DemoThreads reduce={reduce} />
                    </InboxDataProvider>
                  </ThreadDataProvider>
                </ConvexProvider>
              </div>
            </HeroWindow>
          </div>
          <HeroPip held={held} reduce={reduce} at={pipAt} />
          {/* The paper arc the desktop window rises over; a phone's window rises on its own, with nothing covering it. */}
          {!phone && <HeroArc away={arcAway} />}
        </div>
      </section>

      <StatementsScene reduce={reduce} />

      <MacScene reduce={reduce} />
      <MagicBrowserScene reduce={reduce} />
      <OvernightScene reduce={reduce} />

      <PembleMemory reduce={reduce} />

      {/* "You decide how much your AI employee does" is a desktop section: the phone page goes from memory to the crew. */}
      {!phone && (
        <div className="lp-pin-trust">
          <TrustScene reduce={reduce} />
        </div>
      )}

      <div className="lp-pin-crew">
        <PembleCrew reduce={reduce} />
      </div>
      <CloseScene reduce={reduce} waitlist={<Waitlist join={join} />} />

      <footer className="lp-foot">
        <span>Kaoly</span>
      </footer>
    </div>
  );
}

/**
 * Inertial wheel scrolling for this page only. Lenis eases the wheel input and writes the window's scroll position each frame,
 * so the scroll-linked motion below glides. Off under reduced motion, and off on touch screens, which keep native scrolling.
 */
/** The nav's and the phone hero's "Join the waitlist": the page glides to the end of the close section, where its words and
 * form have fully come in (they come in as the section scrolls, so its first frame is empty). The email field takes focus
 * without a second jump. */
/** The welcome's primary action: POST /api/bakery opens (or returns) this visitor's case, then the app opens its thread. */
async function openTomCase(): Promise<void> {
  try {
    const id = await askTom();
    location.assign(`/job/${id}`);
  } catch {
    goToWaitlist();
  }
}

function goToWaitlist(): void {
  const close = document.getElementById("waitlist");
  if (!close) return;
  const target = () => Math.max(0, close.getBoundingClientRect().bottom + window.scrollY - window.innerHeight);
  const glide = (top: number) => {
    if (smoothScroller) smoothScroller.scrollTo(top, { duration: 1.4 });
    else window.scrollTo({ top, behavior: "smooth" });
  };
  glide(target());
  // Scenes on the way can grow as they start to play (on a phone they play once on screen), which moves the close down. Until
  // the page arrives, aim again whenever the close's end has moved, for up to five seconds.
  let aimed = target();
  const started = performance.now();
  const check = () => {
    const now = target();
    if (Math.abs(now - aimed) > 2) {
      aimed = now;
      glide(now);
    }
    if (Math.abs(window.scrollY - now) > 2 && performance.now() - started < 5000) window.setTimeout(check, 250);
  };
  window.setTimeout(check, 250);
  document.querySelector<HTMLInputElement>("#waitlist input[type='email']")?.focus({ preventScroll: true });
}

// The smooth scroller while it runs, so the nav's jump goes through it rather than fighting it.
let smoothScroller: Lenis | null = null;

function SmoothScroll() {
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(pointer: coarse)").matches) return;
    // Anchor links (the nav's "Join the waitlist") glide through the same smooth scroll as the wheel.
    const lenis = new Lenis({ lerp: 0.22, smoothWheel: true, autoRaf: false, anchors: true });
    let frame = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    smoothScroller = lenis;
    return () => {
      cancelAnimationFrame(frame);
      smoothScroller = null;
      lenis.destroy();
    };
  }, []);
  return null;
}

const MORNING_LINE = "Three things wait for your go. Nothing has gone out.";
const MORNING_WORD_MS = 90;

/** Pip's morning line, streamed a word at a time under the greeting. Whole at once under reduced motion. */
function MorningLine({ reduce, playing }: { reduce: boolean; playing: boolean }) {
  const words = MORNING_LINE.split(" ");
  // Whole at rest, so the greeting never reads as empty; it types out only when the demo starts a run.
  const [shown, setShown] = useState(words.length);
  const wasPlaying = useRef(false);
  useEffect(() => {
    if (playing && !wasPlaying.current && !reduce) setShown(0);
    wasPlaying.current = playing;
  }, [playing, reduce]);
  useEffect(() => {
    if (shown >= words.length || !playing) return;
    const t = window.setTimeout(() => setShown((n) => n + 1), MORNING_WORD_MS);
    return () => window.clearTimeout(t);
  }, [shown, words.length, playing]);
  return (
    <p className="lp-morning-line">
      <span aria-hidden="true">{words.slice(0, shown).join(" ")}</span>
    </p>
  );
}

// The thread beat, in ms from its start: the helper steps through Gmail, Calendar and Drafting while Pip's reply streams in, then
// the drafts come in, the cursor scrolls to the first and approves it, and the cursor clicks Inbox. One timeline drives it, so
// reduced motion can show the end state at once.
const THREAD_REPLY_AT_MS = 1000;
const THREAD_CALENDAR_AT_MS = 1800;
const THREAD_DRAFTING_AT_MS = 2800;
const THREAD_HELPER_GAP_MS = 500;
const THREAD_CARD_STEP_MS = 320;
const THREAD_SCROLL_MS = 900;
const THREAD_HOLD_MS = 500;
const CARDS_COUNT = 3;
// After Approve, the Sent line holds for a moment before the cursor goes to Inbox.
const DEMO_SENT_HOLD_MS = 1200;
const DEMO_SENT_MS = DEMO_SENT_HOLD_MS;
// Typing is slow enough to read as someone typing: the request at 45 to 70ms a character, Pip's reply at 20 to 30ms.
const REQUEST_TYPE_MS = LANDING_TYPE_MS;
const REPLY_TYPE_MS = LANDING_REPLY_TYPE_MS;
const TYPE_PAUSE_MS = LANDING_PAUSE_MS;
const REQUEST_TEXT = "Sort out Dmitri's shift swap and the boiler visit on Friday";

/** When each character of a line appears, in ms from the start. Seeded, so a line types the same way on every run. */
function typeSchedule(text: string, seed: number, [min, max]: readonly [number, number]) {
  let s = seed;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const chars = Array.from(text);
  const at: number[] = [];
  let t = 0;
  for (const ch of chars) {
    at.push(t);
    t += min + next() * (max - min);
    if (ch === "," || ch === ".") t += TYPE_PAUSE_MS;
  }
  return { chars, at, length: t };
}

const REPLY_TYPE = typeSchedule(DEMO_REPLY, 7, REPLY_TYPE_MS);
const REQUEST_TYPE = typeSchedule(REQUEST_TEXT, 11, REQUEST_TYPE_MS);

// The demo's three beats, in order: the home greeting, the morning brief opened, then the Inbox with the three cards.
// It starts when the window reaches its hold. Reduced motion starts on the Inbox, as a still.
// The home beat holds for the cursor to reach the box, the request to type out, the cursor to reach Send and click, then a short rest.
// The caret holds for this long after the request has typed, then the demo sends.
const BRIEF_CARET_HOLD_MS = 400;
const DEMO_GLIDE_MS = 1000;
// The home beat: the cursor sits on the box and clicks, types the request, holds, glides to Send and clicks. The beat holds for
// all of it, then a rest.
const DEMO_CLICK_MS = 530;
const DEMO_HOME_MS = DEMO_GLIDE_MS * 2 + DEMO_CLICK_MS * 2 + REQUEST_TYPE.length + BRIEF_CARET_HOLD_MS + 500;
// The thread beat's length, from its start to the Inbox click, and a hold after it.
const DEMO_THREAD_MS =
  THREAD_REPLY_AT_MS +
  REPLY_TYPE.length +
  THREAD_HELPER_GAP_MS +
  400 +
  CARDS_COUNT * THREAD_CARD_STEP_MS +
  500 +
  THREAD_SCROLL_MS +
  DEMO_GLIDE_MS +
  DEMO_CLICK_MS +
  DEMO_SENT_MS +
  DEMO_GLIDE_MS +
  DEMO_CLICK_MS +
  THREAD_HOLD_MS;
// A hold after the approve, so the Sent line stays on screen before the inbox.
const DEMO_MORNING_MS = DEMO_THREAD_MS + 4000;
const DEMO_INBOX_MS = 2500;
const noNavigate = () => undefined;
// Set only while the demo's cursor presses a button, so the inert window lets that one press through.
let demoPress = false;

let measureCanvas: CanvasRenderingContext2D | null = null;
/** A 2D context to measure the typed text with, made once. */
function measureContext(): CanvasRenderingContext2D | null {
  if (!measureCanvas) measureCanvas = document.createElement("canvas").getContext("2d");
  return measureCanvas;
}

function DemoThreads({ reduce }: { reduce: boolean }) {
  const cursor = useRef<DemoCursorHandle>(null);
  const [beat, setBeat] = useState<0 | 1 | 2>(reduce ? 2 : 0);
  const [armed, setArmed] = useState(false);
  const [visible, setVisible] = useState(true);
  const host = useRef<HTMLDivElement>(null);
  // The demo starts once the window is on screen and the wink has run, so it never plays before the reader can see it.
  useSceneSequence(
    host,
    async (ctl) => {
      if (await ctl.wait(WINK_DELAY_MS)) setArmed(true);
    },
    { reduce },
  );
  // Off screen the demo stops: no timer runs and the streamed text holds, so nothing is drawn for nobody.
  useEffect(() => {
    const el = host.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry) setVisible(entry.isIntersecting);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const playing = armed && visible && !reduce;
  // Each beat holds for its own time, then moves on. The Inbox holds, then the demo loops back to home.
  useEffect(() => {
    if (!playing) return;
    const hold = beat === 0 ? DEMO_HOME_MS : beat === 1 ? DEMO_MORNING_MS : DEMO_INBOX_MS;
    const id = window.setTimeout(() => setBeat((b) => (b === 2 ? 0 : ((b + 1) as 1 | 2))), hold);
    return () => window.clearTimeout(id);
  }, [playing, beat]);
  // The home beat: the demo cursor glides to the composer and clicks, the request types a character at a time through the real
  // composer's input, the caret follows it and holds, then the cursor glides to Send and clicks, and the box clears. The composer
  // keeps no draft in the demo (see Home), so nothing typed here is saved.
  useEffect(() => {
    if (!playing || beat !== 0) return;
    // A fresh run: every demo card is waiting again.
    resetMockCards();
    const hostEl = host.current;
    const box = hostEl?.querySelector<HTMLTextAreaElement>(".home-composer textarea");
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
    if (!hostEl || !box || !setValue) return;
    const c = cursor.current;
    let alive = true;
    const timers = new Set<number>();
    const markers: HTMLElement[] = [];
    const wait = (ms: number) =>
      new Promise<void>((done) => {
        const id = window.setTimeout(
          () => {
            timers.delete(id);
            done();
          },
          Math.max(0, ms),
        );
        timers.add(id);
      });
    const write = (text: string) => {
      setValue.call(box, text);
      box.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const bar = document.createElement("span");
    bar.className = "lp-fake-caret";
    bar.setAttribute("aria-hidden", "true");
    hostEl.appendChild(bar);
    // Where a character index sits in the composer, in the host's frame. A transparent marker there is what the cursor glides to.
    const pointAt = (index: number, text: string): HTMLElement => {
      const cs = getComputedStyle(box);
      const br = box.getBoundingClientRect();
      const ctx = measureContext();
      if (ctx) ctx.font = cs.font;
      const width = ctx ? ctx.measureText(text.slice(0, index)).width : 0;
      const lineHeight = Number.parseFloat(cs.lineHeight) || Number.parseFloat(cs.fontSize) * 1.4;
      const marker = document.createElement("span");
      marker.className = "lp-demo-pt";
      const blk = blockOf(marker);
      marker.style.left = `${(br.left - blk.left) / blk.sx + Number.parseFloat(cs.paddingLeft) + width}px`;
      marker.style.top = `${(br.top - blk.top) / blk.sy + Number.parseFloat(cs.paddingTop) + lineHeight / 2}px`;
      hostEl.appendChild(marker);
      markers.push(marker);
      return marker;
    };
    // The caret follows the text it is at, and is placed again every frame, since the composer can still be moving.
    let caretText = "";
    let caretFrame = 0;
    const followCaret = () => {
      placeCaret(caretText);
      caretFrame = requestAnimationFrame(followCaret);
    };
    // A containing block's own CSS px for a screen point. The hero window is scaled while it rises, so screen rects and CSS
    // offsets differ by that scale; a caret placed without dividing by it sits off its line.
    const blockOf = (el: HTMLElement) => {
      const block = (el.offsetParent as HTMLElement | null) ?? hostEl;
      const r = block.getBoundingClientRect();
      return {
        left: r.left,
        top: r.top,
        sx: r.width / (block.offsetWidth || r.width) || 1,
        sy: r.height / (block.offsetHeight || r.height) || 1,
      };
    };
    const placeCaret = (text: string) => {
      caretText = text;
      const cs = getComputedStyle(box);
      const ctx = measureContext();
      if (!ctx) return;
      ctx.font = cs.font;
      const br = box.getBoundingClientRect();
      const blk = blockOf(bar);
      const lineHeight = Number.parseFloat(cs.lineHeight) || Number.parseFloat(cs.fontSize) * 1.4;
      bar.style.left = `${(br.left - blk.left) / blk.sx + Number.parseFloat(cs.paddingLeft) + ctx.measureText(text).width}px`;
      bar.style.top = `${(br.top - blk.top) / blk.sy + Number.parseFloat(cs.paddingTop)}px`;
      bar.style.height = `${lineHeight}px`;
    };
    caretFrame = requestAnimationFrame(followCaret);
    // The caret types the request, then the cursor sends it.
    const run = async () => {
      // The cursor starts on the composer, so the request types about 0.8s after load instead of after a glide.
      if (!alive || !c?.snapTo(box)) return;
      await c?.click(box);
      if (!alive) return;
      box.focus();
      const t0 = performance.now();
      for (let i = 0; i < REQUEST_TYPE.chars.length; i++) {
        await wait(t0 + (REQUEST_TYPE.at[i] ?? 0) - performance.now());
        if (!alive) return;
        const text = REQUEST_TYPE.chars.slice(0, i + 1).join("");
        write(text);
        placeCaret(text);
      }
      await wait(BRIEF_CARET_HOLD_MS);
      if (!alive) return;
      bar.remove();
      const send = hostEl.querySelector<HTMLElement>(".home-composer button[aria-label='Send']") ?? box;
      if (!(await c?.moveTo(send)) || !alive) return;
      await c?.click(send);
      if (!alive) return;
      demoActions.request();
      write("");
    };
    void run();
    return () => {
      alive = false;
      cancelAnimationFrame(caretFrame);
      for (const id of timers) window.clearTimeout(id);
      for (const m of markers) m.remove();
      bar.remove();
      box.style.caretColor = "";
      c?.hide();
      hostEl.closest(".lp-hero-app")?.setAttribute("inert", "");
    };
  }, [playing, beat]);
  // The thread beat: the request is in the real thread, Pip's helper steps through Gmail, Calendar and Drafting while the reply
  // streams in, the drafts come in, the cursor scrolls the thread to the first and presses Approve on it through the real button,
  // then clicks Inbox in the sidebar.
  useEffect(() => {
    if (!playing || beat !== 1) return;
    const hostEl = host.current;
    const c = cursor.current;
    if (!hostEl) return;
    let alive = true;
    const timers = new Set<number>();
    const wait = (ms: number) =>
      new Promise<void>((done) => {
        const id = window.setTimeout(
          () => {
            timers.delete(id);
            done();
          },
          Math.max(0, ms),
        );
        timers.add(id);
      });
    const t0 = performance.now();
    // Waits until `ms` after the beat started.
    const at = (ms: number) => wait(t0 + ms - performance.now());
    const reply = async () => {
      for (let i = 0; i < REPLY_TYPE.chars.length; i++) {
        await at(THREAD_REPLY_AT_MS + (REPLY_TYPE.at[i] ?? 0));
        if (!alive) return;
        demoActions.reply(i + 1);
      }
    };
    const replyEnd = THREAD_REPLY_AT_MS + REPLY_TYPE.length;
    const run = async () => {
      demoActions.request();
      // The reply streams on its own schedule from the start of the beat, so it starts at THREAD_REPLY_AT_MS.
      void reply();
      await at(600);
      if (!alive) return;
      demoActions.helper("gmail");
      await at(THREAD_CALENDAR_AT_MS);
      if (!alive) return;
      demoActions.helper("calendar");
      await at(THREAD_DRAFTING_AT_MS);
      if (!alive) return;
      demoActions.helper("drafting");
      await at(replyEnd + THREAD_HELPER_GAP_MS);
      if (!alive) return;
      demoActions.helper("done");
      await at(replyEnd + THREAD_HELPER_GAP_MS + 400);
      for (let k = 1; k <= CARDS_COUNT; k++) {
        if (!alive) return;
        demoActions.cards(k);
        await at(replyEnd + THREAD_HELPER_GAP_MS + 400 + k * THREAD_CARD_STEP_MS);
      }
      if (!alive) return;
      await wait(500);
      if (!alive) return;
      // The scroll: the thread's own scroller moves to the drafts, easing, rather than jumping.
      const scroller = hostEl.querySelector<HTMLElement>(".messages");
      const from = scroller?.scrollTop ?? 0;
      const to = scroller ? Math.max(0, scroller.scrollHeight - scroller.clientHeight) : 0;
      const start = performance.now();
      const scrollAlong = () => {
        const k = Math.min(1, (performance.now() - start) / THREAD_SCROLL_MS);
        const eased = 1 - (1 - k) ** 3;
        if (scroller) scroller.scrollTop = from + (to - from) * eased;
        if (k < 1 && alive) window.requestAnimationFrame(scrollAlong);
      };
      window.requestAnimationFrame(scrollAlong);
      await wait(THREAD_SCROLL_MS);
      if (!alive) return;
      const btn = hostEl.querySelector<HTMLElement>(".needs-go-option.primary");
      if (!btn) return;
      if (!(await c?.moveTo(btn)) || !alive) return;
      await c?.click(btn);
      if (!alive) return;
      // The card may have re-rendered while the cursor moved, so the live button is the one pressed.
      demoPress = true;
      try {
        hostEl.querySelector<HTMLElement>(".needs-go-option.primary")?.click();
      } finally {
        demoPress = false;
      }
      await wait(DEMO_SENT_HOLD_MS);
      if (!alive) return;
      // The bell in the sidebar header: the cursor clicks it, and the Inbox panel opens with the count one lower.
      const inbox = hostEl.querySelector<HTMLElement>('button[aria-label^="Notifications"]');
      if (!inbox || !(await c?.moveTo(inbox)) || !alive) return;
      await c?.click(inbox);
      if (alive) setBeat(2);
    };
    void run();
    return () => {
      alive = false;
      for (const id of timers) window.clearTimeout(id);
      c?.hide();
    };
  }, [playing, beat]);
  // Reduced motion shows the end state: the first card approved, so the inbox count is one lower.
  useEffect(() => {
    if (!reduce) return;
    demoActions.request();
    demoActions.reply(DEMO_REPLY.length);
    demoActions.helper("done");
    demoActions.cards(CARDS_COUNT);
    demoActions.approve(DEMO_CARDS[0]?._id ?? "");
  }, [reduce]);
  return (
    <div ref={host} className="lp-demo">
      <DemoCursor ref={cursor} reduce={reduce} />
      <div key={beat} className="lp-demo-beat">
        {beat === 0 && (
          <HomeLeadContext.Provider value={<MorningLine reduce={reduce} playing={playing} />}>
            <Threads />
          </HomeLeadContext.Provider>
        )}
        {beat === 1 && <Threads id={DEMO_THREAD_ID} />}
        {beat === 2 && <Threads inbox={<InboxPage navigate={noNavigate} />} />}
      </div>
    </div>
  );
}

/**
 * The headline and bean, which lift and fade as the window arrives.
 */
function HeroHead({
  children,
  progress,
  reduce,
}: {
  children: ReactNode;
  progress: MotionValue<number>;
  reduce: boolean;
}) {
  const fade = useTransform(progress, [0, 0.35], [1, 0]);
  const lift = useTransform(progress, [0, 0.5], [0, -12]);
  const transform = useMotionTemplate`translateY(${lift}svh)`;
  // Once the wordmark has faded it leaves the accessibility tree and the hit path, so nothing sits under the window.
  const visibility = useTransform(progress, (p) => (p >= 0.35 ? "hidden" : "visible"));
  return (
    <motion.div
      className="lp-hero-head"
      style={{
        opacity: reduce ? 1 : fade,
        transform: reduce ? "none" : transform,
        visibility: reduce ? "visible" : visibility,
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * The product window. It starts low in the stage and rises and grows into full view by the middle of the track; the second
 * half holds it there, so the demo has a viewport of scroll to play in before the page releases.
 */
function HeroWindow({
  children,
  progress,
  reduce,
}: {
  children: ReactNode;
  progress: MotionValue<number>;
  reduce: boolean;
}) {
  // Starts just under the wordmark, so the greeting shows above the arc from the first frame.
  // The window starts 32svh low, close under the wordmark at load, and rises to its place by the hold.
  const rise = useTransform(progress, [0, 0.5], [32, 0]);
  const grow = useTransform(progress, [0, 0.5], [0.96, 1]);
  const transform = useMotionTemplate`translateY(${rise}svh) scale(${grow})`;
  return (
    <motion.div className="lp-hero-window lp-glass" style={{ transform: reduce ? "none" : transform }}>
      <IPhoneChrome />
      {children}
    </motion.div>
  );
}

/**
 * The white curve with the waitlist. It slides down and away as the window rises, so the form is never over the window.
 */
/** The waitlist arc. It slides down and out while the window holds, and comes back when the page scrolls past the hold. */
function HeroArc({ away }: { away: boolean }) {
  return <div className={away ? "lp-hero-arc is-away" : "lp-hero-arc"} />;
}

// The reveal's timing, measured on the reference and matched (scrollY and reveal activity, headless, 1440): the reveal ends about
// 0.7s after the wheel. The ease-out curve mirrors --lp-ease-out in landing.tokens.css; motion needs it as numbers.
const REVEAL_SECONDS = 0.6;
const REVEAL_EASE = [0.23, 1, 0.32, 1] as const;

// The overnight scene: the four lines tick off as you scroll through the scene, and the drafts bubble lands last.
// The scene pins while it plays, so the next section comes in after it is done. Reduced motion shows the end state.
// The morning brief: the card Pip posts in the main chat, in the landing's sand section. Each row builds as the reader scrolls and
// stays fully dark once it is shown. The footer glides to the drafts it is about.
type OvernightRow = {
  app: BrandName | "browser" | "mac";
  source: string;
  line: string;
  chip: string;
  tone: "needs" | "done" | "waiting";
};
const OVERNIGHT: OvernightRow[] = [
  {
    app: "slack",
    source: "#lab-group",
    line: "Told Priya you'll run the PCR on Thursday at 2.",
    chip: "Sent",
    tone: "done",
  },
  {
    app: "gmail",
    source: "Gmail",
    line: "Sent your replies to Dmitri and Mrs Pathak.",
    chip: "2 sent",
    tone: "done",
  },
  {
    app: "mac",
    source: "Lisa's Mac",
    line: "Lisa allowed it once. Her lab example is in your draft.",
    chip: "Done",
    tone: "done",
  },
  {
    app: "browser",
    source: "Magic browser",
    line: "Booked Saturday's gym class. Your usual train is next.",
    chip: "Needs your yes",
    tone: "needs",
  },
];
// Row i is fully shown by these scroll positions, one after the other.
const overnightRange = (i: number): [number, number] => [0.12 + i * 0.14, 0.12 + i * 0.14 + 0.1];

// Icons for the two rows without a brand mark: a globe for the magic browser, a laptop for a friend's Mac. One stroke weight,
// the text's own colour.
function RowIcon({ app }: { app: OvernightRow["app"] }) {
  if (app === "browser") {
    return (
      <svg
        className="lp-ov-icon"
        width={20}
        height={20}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        aria-hidden="true"
      >
        <circle cx={12} cy={12} r={9} />
        <path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18" />
      </svg>
    );
  }
  if (app === "mac") {
    return (
      <svg
        className="lp-ov-icon"
        width={20}
        height={20}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        aria-hidden="true"
      >
        <rect x={4} y={5} width={16} height={11} rx={1.5} />
        <path d="M2 19h20" />
      </svg>
    );
  }
  return <BrandIcon name={app} size={20} />;
}

// A row's box grows from nothing to its own height as the reader scrolls, so the card holds exactly the rows shown so far.
function OvernightRowView({
  row,
  range,
  progress,
  reduce,
  panel,
  chip,
}: {
  row: OvernightRow;
  range: [number, number];
  progress: MotionValue<number>;
  reduce: boolean;
  panel?: ReactNode;
  chip?: { text: string; tone: OvernightRow["tone"] };
}) {
  const shown = chip ?? { text: row.chip, tone: row.tone };
  const inner = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(0);
  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    const measure = () => setFull(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const opacity = useTransform(progress, range, [0, 1]);
  const y = useTransform(progress, range, [10, 0]);
  const transform = useMotionTemplate`translateY(${y}px)`;
  const height = useTransform(progress, range, [0, full]);
  // The chip lands just after its row, with a small overshoot.
  const chipAt = range[1] - (range[1] - range[0]) * 0.25;
  const chipScale = useTransform(progress, [chipAt, chipAt + 0.03, chipAt + 0.05], [0.6, 1.08, 1]);
  const chipOpacity = useTransform(progress, [chipAt, chipAt + 0.02], [0, 1]);
  return (
    <motion.li className="lp-ov-row" style={reduce ? undefined : { height }}>
      <motion.div ref={inner} className="lp-ov-row-in" style={reduce ? undefined : { opacity, transform }}>
        <span className={`lp-ov-tile is-${row.app}`}>
          <RowIcon app={row.app} />
        </span>
        <div className="lp-ov-text">
          <p className="lp-ov-line">
            <b className="lp-ov-source">{row.source}</b> {row.line}
          </p>
        </div>
        <motion.span
          key={shown.text}
          className={`lp-ov-chip is-${shown.tone}`}
          style={reduce ? undefined : { scale: chipScale, opacity: chipOpacity }}
          initial={chip ? { scale: 0.7 } : false}
          animate={{ scale: 1 }}
        >
          {shown.tone === "done" && (
            <svg
              width={12}
              height={12}
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              aria-hidden="true"
            >
              <path d="M2.5 6.2l2.3 2.3 4.7-5" />
            </svg>
          )}
          {shown.text}
        </motion.span>
        <AnimatePresence initial={false}>
          {panel && (
            <motion.div
              key="panel"
              className="lp-ov-panel"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease: REVEAL_EASE }}
            >
              {panel}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.li>
  );
}

// Once every row is in, the replies to what Pip already sent come in on their own: Priya on Slack, then Dmitri and Mrs Pathak
// by email. The one thing that spends money waits: the cursor opens the train and presses Approve, and it books. It plays again
// if the reader scrolls back up. Reduced motion shows the end state.
const OV_ALL_IN = 0.62;
type OvAct = 0 | 1 | 2 | 3 | 4 | 5;
function useOvernightScript(progress: MotionValue<number>, reduce: boolean, wrap: RefObject<HTMLDivElement | null>) {
  const cursor = useRef<DemoCursorHandle>(null);
  const [act, setAct] = useState<OvAct>(reduce ? 5 : 0);
  const running = useRef(false);
  const token = useRef(0);
  const find = (name: string) => wrap.current?.querySelector<HTMLElement>(`[data-ov="${name}"]`) ?? null;
  const play = async () => {
    const my = ++token.current;
    running.current = true;
    const alive = () => token.current === my;
    const wait = (ms: number) => new Promise<boolean>((r) => window.setTimeout(() => r(alive()), ms));
    const c = cursor.current;
    if (!(await wait(600))) return;
    setAct(1); // Priya replies
    if (!(await wait(1300))) return;
    setAct(2); // Dmitri replies
    if (!(await wait(900))) return;
    setAct(3); // Mrs Pathak replies
    if (!(await wait(1100))) return;
    setAct(4); // the train opens for a yes
    if (!(await wait(600))) return;
    if (!(await c?.moveTo(find("approve"))) || !alive()) return;
    await c?.click(find("approve"));
    if (!alive()) return;
    setAct(5); // booked
    await wait(700);
    if (alive()) c?.hide();
  };
  useMotionValueEvent(progress, "change", (v) => {
    if (reduce) return;
    if (v >= OV_ALL_IN && !running.current) void play();
    if (v < 0.05 && running.current) {
      token.current += 1;
      running.current = false;
      cursor.current?.hide();
      setAct(0);
    }
  });
  useEffect(
    () => () => {
      token.current += 1;
    },
    [],
  );
  return { act, cursor };
}

function Reply({ who, text }: { who: string; text: string }) {
  return (
    <p className="lp-ov-in">
      <b>{who}</b> {text}
    </p>
  );
}

// A made-up QR code for the ticket: the three corner squares, then a fixed scatter of modules. Not a real code.
const QR_N = 21;
const QR_BITS = Array.from({ length: QR_N * QR_N }, (_, i) => {
  const x = i % QR_N;
  const y = Math.floor(i / QR_N);
  const corner = (cx: number, cy: number) => x >= cx && x < cx + 7 && y >= cy && y < cy + 7;
  if (corner(0, 0) || corner(14, 0) || corner(0, 14)) return false;
  return ((x * 7 + y * 13 + x * y * 3) % 5 === 0) !== ((x + y) % 3 === 0);
});
const QR_CELLS = QR_BITS.flatMap((on, i) => (on ? [{ x: i % QR_N, y: Math.floor(i / QR_N) }] : []));
function FakeQr({ size }: { size: number }) {
  const finder = (x: number, y: number) => (
    <g key={`f-${x}-${y}`}>
      <rect x={x} y={y} width={7} height={7} fill="#1a1a1a" />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#fff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} fill="#1a1a1a" />
    </g>
  );
  return (
    <svg className="lp-ov-qr" width={size} height={size} viewBox={`-1 -1 ${QR_N + 2} ${QR_N + 2}`} aria-hidden="true">
      <rect x={-1} y={-1} width={QR_N + 2} height={QR_N + 2} fill="#fff" />
      {QR_CELLS.map(({ x, y }) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#1a1a1a" />
      ))}
      {finder(0, 0)}
      {finder(14, 0)}
      {finder(0, 14)}
    </svg>
  );
}

function OvernightCard({ progress, reduce }: { progress: MotionValue<number>; reduce: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const { act, cursor } = useOvernightScript(progress, reduce, wrap);
  // One panel open at a time, so the card stays the height of the screen.
  const slackPanel = act === 1 ? <Reply who="Priya" text="Perfect, thank you!" /> : undefined;
  const gmailPanel =
    act === 2 || act === 3 ? (
      <div className="lp-ov-ins">
        <Reply who="Dmitri" text="Legend, the swap's on." />
        {act === 3 && <Reply who="Mrs Pathak" text="Friday at 10 it is." />}
      </div>
    ) : undefined;
  const browserPanel =
    act === 4 ? (
      <div className="lp-ov-pay">
        <div className="lp-ov-pay-what">
          <b>Your usual 7:48 to Bristol is ready. Should I book it?</b>
          <span>£23.40 · Visa •••• 4242</span>
        </div>
        <span className="lp-ov-btn" data-ov="approve">
          Book it
        </span>
      </div>
    ) : act >= 5 ? (
      <div className="lp-ov-ticket">
        <FakeQr size={68} />
        <div className="lp-ov-pay-what">
          <b>Booked. Your ticket is ready.</b>
          <span>Bristol Temple Meads · 7:48 · Coach C, seat 42</span>
          <span>£23.40 paid · Visa •••• 4242</span>
        </div>
      </div>
    ) : undefined;
  const chips: Partial<Record<OvernightRow["app"], { text: string; tone: OvernightRow["tone"] }>> = {
    ...(act >= 1 ? { slack: { text: "Priya replied", tone: "done" } } : {}),
    ...(act === 2 ? { gmail: { text: "1 reply", tone: "done" } } : {}),
    ...(act >= 3 ? { gmail: { text: "2 replies", tone: "done" } } : {}),
    ...(act >= 5 ? { browser: { text: "Booked", tone: "done" } } : {}),
  };
  return (
    <div className="lp-ov-wrap" ref={wrap}>
      <DemoCursor ref={cursor} reduce={reduce} />
      <div className="lp-ov-glow" aria-hidden="true" />
      <article className="lp-ov-card" aria-label="Your morning">
        <IPhoneChrome />
        <div className="lp-ov-head">
          <img className="lp-ov-avatar" src="/landing/pose-pip-peek.webp" width={32} height={32} alt="" />
          <p className="lp-ov-who">
            <b>Pip</b> · 7:02am
          </p>
        </div>
        <h3 className="lp-ov-title">Your morning</h3>
        <ol className="lp-ov-rows">
          {OVERNIGHT.map((row, i) => (
            <OvernightRowView
              key={row.line}
              row={row}
              range={overnightRange(i)}
              progress={progress}
              reduce={reduce}
              panel={
                row.app === "slack"
                  ? slackPanel
                  : row.app === "gmail"
                    ? gmailPanel
                    : row.app === "browser"
                      ? browserPanel
                      : undefined
              }
              chip={chips[row.app]}
            />
          ))}
        </ol>
      </article>
      <span className="lp-ov-moss" aria-hidden="true">
        <PipFigure pose="moss-notebook" size={96} />
      </span>
    </div>
  );
}

function OvernightScene({ reduce }: { reduce: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const scrollYProgress = useSceneProgress(ref, 3, { reduce });
  return (
    <section
      ref={ref}
      className={`${reduce ? "lp-section" : "lp-scene"} lp-overnight lp-bg-sand`}
      aria-label="Work done before you ask"
    >
      <div className="lp-scene-stick lp-ov-stick">
        <h2 className="lp-h2">How your morning looks with Kaoly.</h2>
        <OvernightCard progress={scrollYProgress} reduce={reduce} />
      </div>
    </section>
  );
}

// The statements: two lines, pinned. Each sentence's words light from dim to full ink as it comes up, and Pip under it holds
// the card for that line. The last line lands with the wink. Reduced motion shows both lines lit, at rest.
const STATEMENTS = [
  { text: "Your AI employee does the work, not just the talking.", card: "relay" },
  { text: "Nothing goes out without your yes.", card: "none" },
] as const;
type StatementCard = "mail" | "clock" | "calendar" | "voice" | "relay" | "none";

/** Pip peeking, with the real wink: it plays once, when the line comes into view. */
function WinkPeek({ size }: { size: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.6 });
  return (
    <span
      ref={ref}
      className={seen ? "lp-wink-peek lp-wink" : "lp-wink-peek"}
      style={{ width: size, "--lp-wink-start": "0ms" } as CSSProperties}
      aria-hidden="true"
    >
      <img src="/landing/pose-pip-peek.webp" width={640} height={640} alt="" />
      <span className="lp-wink-frames">
        <img className="lp-wink-f lp-wink-f1" src="/landing/wink/third.png" width={62} height={62} alt="" />
        <img className="lp-wink-f lp-wink-f2" src="/landing/wink/two-thirds.png" width={62} height={62} alt="" />
        <img className="lp-wink-f lp-wink-f3" src="/landing/wink/closed.png" width={62} height={62} alt="" />
      </span>
    </span>
  );
}

function StatementCardView({ card }: { card: StatementCard }) {
  if (card === "mail") return <BrandIcon name="gmail" size={36} />;
  if (card === "calendar") return <BrandIcon name="google-calendar" size={36} />;
  if (card === "clock") return <TIcon name="clock" size={36} />;
  if (card === "voice") return <TIcon name="mic" size={36} />;
  return null;
}

/** One word of a statement: dim until its share of the line's scroll comes, then full ink. */
function KaraokeWord({
  progress,
  from,
  to,
  children,
}: {
  progress: MotionValue<number>;
  from: number;
  to: number;
  children: string;
}) {
  const opacity = useTransform(progress, [from, to], [0.3, 1]);
  return <motion.span style={{ opacity }}>{children}</motion.span>;
}

function Statement({
  progress,
  index,
  total,
  text,
  card,
}: {
  progress: MotionValue<number>;
  index: number;
  total: number;
  text: string;
  card: StatementCard;
}) {
  const span = 1 / total;
  const start = index * span;
  const end = start + span;
  // Each line fades in at the start of its slice and out at the end, so the next line takes over. The first line is on screen
  // from the first frame of the pin, so the scene never opens on an empty page. The last line holds to the end of the pin:
  // nothing fades out there, so the scene never releases onto an empty screen.
  const last = index === total - 1;
  const show = useTransform(
    progress,
    index === 0 && !last
      ? [start, end - span * 0.02, end]
      : last
        ? [start - span * 0.02, start, end]
        : [start - span * 0.02, start, end - span * 0.02, end],
    index === 0 && !last ? [1, 1, 0] : last ? [0, 1, 1] : [0, 1, 1, 0],
  );
  const words = text.split(" ");
  return (
    <motion.div className="lp-statement" style={{ opacity: show }}>
      <p className="lp-statement-text">
        {words.map((word, j) => {
          const from = start + span * (0.08 + (0.42 * j) / words.length);
          const to = start + span * (0.08 + (0.42 * (j + 1)) / words.length);
          return (
            <span key={`${j}-${word}`}>
              <KaraokeWord progress={progress} from={from} to={to}>
                {word}
              </KaraokeWord>
              {j < words.length - 1 ? " " : ""}
            </span>
          );
        })}
      </p>
      <div className="lp-statement-pip">
        {card === "relay" ? (
          <MacRelay reduce={false} />
        ) : card === "none" ? (
          <WinkPeek size={200} />
        ) : (
          <PipFigure pose="pip-holding-card" size={200} />
        )}
        {card !== "none" && card !== "relay" && (
          <span className="lp-held-card" aria-hidden="true">
            <StatementCardView card={card} />
          </span>
        )}
      </div>
    </motion.div>
  );
}

function StatementsScene({ reduce }: { reduce: boolean }) {
  const ref = useRef<HTMLElement>(null);
  // On a phone both lines play by themselves once the section is on screen, in 8 seconds.
  const scrollYProgress = useSceneProgress(ref, 8, { reduce });
  if (reduce) {
    return (
      <section ref={ref} className="lp-section lp-bg-paper lp-statements-still" aria-label="What your AI employee did">
        <ol className="lp-statement-list">
          {STATEMENTS.map(({ text }) => (
            <li key={text}>{text}</li>
          ))}
        </ol>
      </section>
    );
  }
  return (
    <section ref={ref} className="lp-scene lp-statements lp-bg-paper" aria-label="What your AI employee did">
      <div className="lp-scene-stick">
        <div className="lp-statement-stage">
          {STATEMENTS.map(({ text, card }, i) => (
            <Statement
              key={text}
              progress={scrollYProgress}
              index={i}
              total={STATEMENTS.length}
              text={text}
              card={card}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

// Spike: the real rail under a stand-in client that answers every query as still loading. No network.
const heroFake = fakeConvex({});
/** On a phone the hero's app has an iPhone tab bar instead of the desktop rail: a floating Liquid Glass pill with four tabs,
 * Threads picked under a lighter glass lens. A picture only, like the rest of the hero window. */
const PHONE_TABS: { label: string; icon: GlyphName }[] = [
  { label: "Threads", icon: "house" },
  { label: "For you", icon: "bulb" },
  { label: "Routines", icon: "bolt" },
  { label: "Your story", icon: "book" },
];
function PhoneTabBar() {
  prepareLandingDemo();
  return (
    <div className="lp-tabbar" aria-hidden="true">
      {PHONE_TABS.map((tab, i) => (
        <span key={tab.label} className={i === 0 ? "lp-tabbar-tab is-on" : "lp-tabbar-tab"}>
          <TIcon name={tab.icon} size={13} stroke={2} />
          <span>{tab.label}</span>
        </span>
      ))}
    </div>
  );
}

function HeroRail() {
  prepareLandingDemo();
  return (
    <ConvexProvider client={heroFake.client}>
      <Rail preview />
    </ConvexProvider>
  );
}

// Pip's place on the hero: beside the wordmark at load, then, as the window rises, a hop down to the window's top edge.
// The hop is scrubbed by scroll (x eases along one curve, y runs along another with an arc over it), so scrolling back reverses it.
type PipPlace = { x: MotionValue<number>; y: MotionValue<number>; s: MotionValue<number> };
const PIP_START_SCALE = 1.25;
const PIP_HOP_PX = 120;
const PIP_START_GAP_PX = 24;
const PIP_HOLD_AT = 0.5;

// The bean in the artwork spans these fractions of the square image, from its top to its feet, so the square is sized from the
// bean's height, not its box. Pip's visible height is set to the cap height of the wordmark's P.
const PIP_BEAN_TOP = 139 / 640;
const PIP_BEAN_FEET = 608 / 640;

// Where the baseline sits below the wordmark's box top. A zero-height inline box sits exactly on the baseline, so its bottom
// is the baseline. Cached per font, so the probe runs only when the wordmark's size changes.
let baselineCache: { font: string; offset: number } | null = null;
function baselineFromTop(word: HTMLElement): number {
  const font = getComputedStyle(word).font;
  if (baselineCache?.font === font) return baselineCache.offset;
  const probe = document.createElement("span");
  probe.style.cssText = "display: inline-block; width: 0; height: 0; vertical-align: baseline;";
  word.appendChild(probe);
  const offset = probe.getBoundingClientRect().bottom - word.getBoundingClientRect().top;
  probe.remove();
  baselineCache = { font, offset };
  return offset;
}

function placePip(hero: HTMLElement, p: number, reduce: boolean, at: PipPlace): void {
  const pip = hero.querySelector<HTMLElement>(".lp-hero-pip");
  const word = hero.querySelector<HTMLElement>(".lp-hero-word .lp-word");
  const win = hero.querySelector<HTMLElement>(".lp-hero-window");
  if (!pip || !word || !win) return;
  const size = pip.offsetWidth;
  // The P's cap height, from the wordmark's font. Pip's visible height is that, so his square is that over the bean's share of it.
  const cs = getComputedStyle(word);
  const ctx = measureContext();
  // Without a canvas (a test page), the cap height is taken as the usual share of the font size.
  let capHeight = Number.parseFloat(cs.fontSize) * 0.7;
  if (ctx) {
    ctx.font = cs.font;
    capHeight = ctx.measureText("P").actualBoundingBoxAscent;
  }
  const startSize = capHeight / (PIP_BEAN_FEET - PIP_BEAN_TOP);
  const startScale = startSize / size;
  // The group's padding reads this, so the wordmark makes room for Pip at his starting size. Set before any rectangle is read.
  hero.style.setProperty("--lp-pip-start-w", `${startSize}px`);
  const h = hero.getBoundingClientRect();
  const w = word.getBoundingClientRect();
  const r = win.getBoundingClientRect();
  // The inline box's top is the ascent line; the baseline is measured from it, so the feet can sit on it exactly.
  const baseline = w.top - h.top + baselineFromTop(word);
  // Reduced motion has no hop: Pip is beside the wordmark, then on the window at the hold.
  const t = reduce ? (p >= PIP_HOLD_AT ? 1 : 0) : Math.min(1, Math.max(0, p / PIP_HOLD_AT));
  const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  const feetInset = (1 - PIP_BEAN_FEET) * size;
  const startX = w.right - h.left + PIP_START_GAP_PX + (size * startScale) / 2;
  // The feet sit on the baseline at the start; the wrapper's bottom is a little below the feet.
  const startY = baseline + feetInset * startScale;
  const endX = r.left - h.left + r.width / 2;
  const endY = r.top - h.top + size * 0.05;
  const arc = reduce ? 0 : PIP_HOP_PX * Math.sin(Math.PI * t);
  // The wrapper's origin is its bottom centre, so the feet sit on (x, y) at every scale.
  at.x.set(startX + (endX - startX) * e - size / 2);
  at.y.set(startY + (endY - startY) * t - arc - size);
  at.s.set(startScale + (1 - startScale) * e);
}

// Three eye-region frames are composited from the approved art, so every other pixel is the original.
// Timing mirrors the wink tokens in landing.tokens.css: the wink starts 900ms after load and runs 860ms in all
// (anticipation 80ms, close 160ms, hold 380ms, open 240ms). It plays once on load; a click or tap replays it at once,
// after a 2s cooldown. Reduced motion shows the bean still.
const WINK_DELAY_MS = 900;
const WINK_TOTAL_MS = 860;
const WINK_REPLAY_COOLDOWN_MS = 2000;
type WinkPhase = "load" | "replay" | "idle";

// Pip's landing on the window: a 24px fall, a squash on touch-down, one rebound and a smaller one, then the wink. Spring
// stiffness 400, damping 14. At rest a slow 3s bob of 2px, squashing a touch at the bottom of each bob so he looks sat down.
const PIP_SPRING = { type: "spring", stiffness: 400, damping: 14 } as const;
const PIP_BOB = { duration: 3, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" as const, times: [0, 0.5, 1] };

function HeroPip({ held, reduce, at }: { held: boolean; reduce: boolean; at: PipPlace }) {
  const [phase, setPhase] = useState<WinkPhase>(reduce ? "idle" : "load");
  const body = useRef<HTMLSpanElement>(null);
  const replayRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    const el = body.current;
    if (!held || reduce || !el) return;
    let alive = true;
    let bob: { stop: () => void } | undefined;
    (async () => {
      // The fall is a short ease-in, so it lands without a spring overshoot sinking Pip into the frame.
      await animate(el, { y: [-24, 0] }, { duration: 0.26, ease: [0.55, 0, 1, 0.45] });
      if (!alive) return;
      await animate(el, { scaleX: [1.06, 1], scaleY: [0.9, 1] }, PIP_SPRING);
      if (!alive) return;
      await animate(el, { y: [0, -6, 0] }, PIP_SPRING);
      if (!alive) return;
      await animate(el, { y: [0, -2, 0] }, PIP_SPRING);
      if (!alive) return;
      replayRef.current();
      bob = animate(el, { y: [0, -2, 0], scaleY: [1, 1, 0.985] }, PIP_BOB);
    })();
    return () => {
      alive = false;
      bob?.stop();
    };
  }, [held, reduce]);
  const [run, setRun] = useState(0);
  const lastStart = useRef(0);
  useEffect(() => {
    if (phase === "idle") return;
    const delay = phase === "load" ? WINK_DELAY_MS : 0;
    const t = window.setTimeout(() => setPhase("idle"), delay + WINK_TOTAL_MS + 50);
    return () => window.clearTimeout(t);
  }, [phase, run]);
  const replay = () => {
    if (reduce || phase !== "idle") return;
    const now = Date.now();
    if (now - lastStart.current < WINK_REPLAY_COOLDOWN_MS) return;
    lastStart.current = now;
    setRun((r) => r + 1);
    setPhase("replay");
  };
  replayRef.current = replay;
  const cls = phase === "load" ? " lp-wink" : phase === "replay" ? " lp-wink lp-wink-replay" : "";
  return (
    <motion.span
      className={`lp-hero-pip${cls}`}
      style={{ x: at.x, y: at.y, scale: at.s }}
      aria-hidden="true"
      onClick={replay}
      onPointerEnter={(e) => {
        // Hover replays only where a real pointer hovers; touch and taps use the click, under the same cooldown.
        if (e.pointerType === "mouse" && window.matchMedia("(hover: hover) and (pointer: fine)").matches) replay();
      }}
    >
      <span className="lp-pip-body" ref={body}>
        <img src="/landing/pose-pip-peek.webp" width={640} height={640} alt="" />
        {/* Keyed by run, so each wink starts its frames afresh without remounting Pip's body, where the bounce runs. */}
        <span key={run} className="lp-wink-frames">
          <img className="lp-wink-f lp-wink-f1" src="/landing/wink/third.png" width={62} height={62} alt="" />
          <img className="lp-wink-f lp-wink-f2" src="/landing/wink/two-thirds.png" width={62} height={62} alt="" />
          <img className="lp-wink-f lp-wink-f3" src="/landing/wink/closed.png" width={62} height={62} alt="" />
        </span>
      </span>
    </motion.span>
  );
}

function Reveal({
  children,
  as = "p",
  className,
}: {
  children: ReactNode;
  as?: "div" | "p" | "h1" | "h2";
  className?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.3 });
  const Tag = motion[as];
  return (
    <Tag
      ref={ref as never}
      className={className}
      initial={reduce ? false : { opacity: 0, transform: "translateY(14px)" }}
      animate={seen || reduce ? { opacity: 1, transform: "translateY(0px)" } : undefined}
      transition={{ duration: REVEAL_SECONDS, ease: REVEAL_EASE }}
    >
      {children}
    </Tag>
  );
}

/** An AI employee from the artwork. Its name, when given, is said beside it, never in a picture caption. */
function PipFigure({ pose, size, label }: { pose: string; size: number; label?: string }) {
  return (
    <figure className="lp-figure">
      <img src={`/landing/pose-${pose}.webp`} alt="" width={size} height={size} />
      {label && <figcaption>{label}</figcaption>}
    </figure>
  );
}

function Waitlist({ join, compact }: { join: (email: string) => Promise<string>; compact?: boolean }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<JoinState>({ kind: "idle" });
  const errorId = useId();
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (state.kind === "sending") return;
    const problem = emailProblem(email);
    if (problem) {
      setState({ kind: "error", message: problem });
      return;
    }
    setState({ kind: "sending" });
    try {
      setState({ kind: "done", message: await join(email) });
    } catch (err) {
      setState({ kind: "error", message: joinProblem(err) });
    }
  };
  if (state.kind === "done") return <p className="lp-done">{state.message}</p>;
  return (
    <div className="lp-waitlist">
      <form className={`lp-form${compact ? " compact" : ""}`} onSubmit={send} noValidate>
        <input
          type="email"
          aria-label="Your email"
          aria-invalid={state.kind === "error"}
          aria-describedby={state.kind === "error" ? errorId : undefined}
          placeholder="you@example.com"
          value={email}
          maxLength={254}
          required
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" className="lp-btn" disabled={state.kind === "sending"}>
          Join the waitlist
        </button>
      </form>
      {state.kind === "error" && (
        <p className="lp-problem" id={errorId} role="alert">
          {state.message}
        </p>
      )}
    </div>
  );
}
