// "Pip on a friend's Mac" in three acts. Act 1 is Ash's view: the app's real thread (Job, in mock mode) in a large window, where
// Ash asks for the file and Pip answers. Act 2 is Hana's view: her MacBook, with Ash's chat shrunk to a card at the bottom left and
// Pip hopping from the card onto the lid. Her request banner, her own Allow once, then Pip's working overlay (the clay edge glow and
// a "Ash's AI employee is working · Stop" pill), Finder, and the file sent. Act 3 brings Ash's window back to the centre, dims Hana's
// Mac and shows Pip's last turn with the file, while Pip hops down beside the chat. The three acts run in order on one timed
// sequence (landing-sequence.ts): it starts when the scene is 15% in view, each act waits for the one before, and a flick shows the
// end state. Timing: 1.6s glides, 350ms dwells, 58ms a letter. Pip's clay pointer and the file's flight are
// written straight onto their elements, so React re-renders only at the beats. Reduced motion shows Act 3's end state. The Mac is
// drawn for the landing (the app has no UI for this yet): flat shapes, no Apple marks, no copies of Apple's icons.

import { ConvexProvider } from "./backend/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  siFigma,
  siGmail,
  siGooglecalendar,
  siGooglechrome,
  siGoogledocs,
  siGoogledrive,
  siNotion,
  siSpotify,
  siWhatsapp,
  siZoom,
} from "simple-icons";
import { fakeConvex } from "./data/fake-convex";
import { ThreadDataProvider } from "./data/thread-source";
import { Job } from "./job";
import { StatusStrip } from "./job-browser";
import { DemoCursor, type DemoCursorHandle } from "./landing-cursor";
import {
  HURRY_SPEED,
  LANDING_PAUSE_MS,
  LANDING_REPLY_TYPE_MS,
  LANDING_TYPE_MS,
  type SequenceControls,
  useSceneSequence,
} from "./landing-sequence";
import { macThreadSource } from "./mock/mac-scene-thread";
import type { Message } from "./types";
import "./landing-scene-mac.css";

type Target = "allow" | "rest" | "finder" | "search" | "row" | "send" | "done";
type Pt = { x: number; y: number };

// The acts run in order on one timed sequence. Hana's beats inside Act 2: 1 the request drops in, 2 Hana allows it, 3 Pip works.
const GAP = 40;
const CARD_W = 340;
const LID_W = 984;
const LID_H = 656;
const QUERY = "rubric";
const ASK = "Can you get the genetics practical rubric from Hana?";
const PIP_REPLY = "It's only on Hana's Mac. I'll ask her. Nothing gets opened without her yes.";
const PIP_DONE = "Got it from Hana's Mac. She allowed it once, and nothing else was opened.";
export const NAME = "Ash's AI employee";
const REQUEST_BODY = "wants to find one file on your Mac: Genetics practical rubric";
const DONE_BODY = "sent Genetics practical rubric.pdf to Ash. Nothing else was opened.";
export const PIP_MASCOT = "/landing/pose-pip-peek.webp";
const FILE = { id: "f-rubric", name: "Genetics practical rubric.pdf", type: "application/pdf", size: 412_000 };
// Timing for the whole run, about 12s at any size. Typing and streaming use the landing's shared speeds (landing-sequence.ts).
const LEAD_MS = 200;
const DWELL_MS = 150;
const LONG_DWELL_MS = 300;
const SETTLE_MS = 600;
const LETTER_MS = 60;
const FLY_MS = 500;
// Act 3's own glides, in ms. The pointer's glide is a speed on the shared DemoCursor (1.6 is 1.6 times quicker than its default).
const FINDER_GLIDE_MS = 450;
const SEARCH_GLIDE_MS = 380;
const ROW_GLIDE_MS = 420;
const SEND_GLIDE_MS = 420;
const POINTER_SPEED = 1.6;
// When the section is in its last quarter screen, the scene runs three times as fast (the hook's own hurry is five times).
const HURRY_TIME = 1 / 3;
const HURRY_POINTER = 3;
// The window in Act 1 starts at this top edge and never runs past the screen: its height is set from the viewport.
const WIN_TOP = 176;
const WIN_MAX_H = 540;
const WIN_MIN_H = 360;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const rand = ([a, b]: readonly [number, number]) => a + Math.random() * (b - a);
const smooth = (t: number) => t * t * (3 - 2 * t);
const ease = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
const noop = () => undefined;

// Types into a controlled field: the native setter, then an input event, so the field's own state takes the words.
function setNativeValue(el: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

export const ASK_MSG: Message = { id: "m-ask", author: "ash", kind: "said", text: ASK };
export const REPLY_MSG: Message = { id: "m-reply", author: "pip", kind: "said", text: PIP_REPLY };
export const DONE_MSG: Message = { id: "m-done", author: "pip", kind: "said", text: PIP_DONE, attachments: [FILE] };
export const sceneFake = fakeConvex({});

// The Finder's files: the match is the one row left after the search.
const FILES = [
  { name: "Lab notes.txt", kind: "txt", date: "Oct 28, 2026", size: "4 KB" },
  { name: "Genetics practical rubric.pdf", kind: "pdf", date: "Nov 2, 2026", size: "402 KB" },
  { name: "Reading list.txt", kind: "txt", date: "Oct 30, 2026", size: "1 KB" },
] as const;

// What the timed run has done so far.
type Run = { typed: string; filtered: boolean; picked: boolean; sent: boolean; replied: boolean };
const RUN_START: Run = { typed: "", filtered: false, picked: false, sent: false, replied: false };
const RUN_END: Run = { typed: QUERY, filtered: true, picked: true, sent: true, replied: true };

// The dock: third-party apps with their official marks (simple-icons, CC0), each on a white tile, then Pip's tile. The
// generic trash and the divider sit after Pip. No Apple marks and no copies of Apple's own app icons.
// An app's mark: a simple-icons path in its brand colour, or the brand's own file (src), used unmodified.
type DockApp = { name: string; path?: string; hex?: string; src?: string; running?: boolean };
const DOCK_APPS: DockApp[] = [
  { name: "Chrome", path: siGooglechrome.path, hex: `#${siGooglechrome.hex}`, running: true },
  { name: "Slack", src: "/landing/slack-hash.svg", running: true },
  { name: "Spotify", path: siSpotify.path, hex: `#${siSpotify.hex}`, running: true },
  { name: "Notion", path: siNotion.path, hex: `#${siNotion.hex}` },
  { name: "WhatsApp", path: siWhatsapp.path, hex: `#${siWhatsapp.hex}`, running: true },
  { name: "Zoom", path: siZoom.path, hex: `#${siZoom.hex}` },
  { name: "Gmail", path: siGmail.path, hex: `#${siGmail.hex}` },
  { name: "Google Calendar", path: siGooglecalendar.path, hex: `#${siGooglecalendar.hex}` },
  { name: "Google Drive", path: siGoogledrive.path, hex: `#${siGoogledrive.hex}`, running: true },
  { name: "Google Docs", path: siGoogledocs.path, hex: `#${siGoogledocs.hex}` },
  { name: "VS Code", src: "/landing/vscode-icon.svg" },
  { name: "Figma", path: siFigma.path, hex: `#${siFigma.hex}` },
];

function AppTile({ app }: { app: DockApp }) {
  return (
    <span className="lp-b-mac-tile" title={app.name}>
      {app.src ? (
        <img src={app.src} width={24} height={24} alt="" />
      ) : (
        <svg width="24" height="24" viewBox="0 0 24 24" role="img" aria-hidden="true">
          <path d={app.path} fill={app.hex} />
        </svg>
      )}
      {app.running && <i className="lp-b-mac-running" />}
    </span>
  );
}

// A generic trash can, drawn flat.
function Trash() {
  return (
    <svg width="24" height="26" viewBox="0 0 24 26" aria-hidden="true">
      <rect x="3" y="5" width="18" height="2.4" rx="1.2" fill="#8d9097" />
      <rect x="9" y="2" width="6" height="3" rx="1" fill="#8d9097" />
      <path d="M5 8.6h14l-1.3 14.2a2 2 0 0 1-2 1.8H8.3a2 2 0 0 1-2-1.8z" fill="#c9ccd1" />
      <path d="M9 11v9M12 11v9M15 11v9" stroke="#8d9097" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

// Generic desktop files for the right edge: a PDF page, a folder named Uni, and a screenshot.
function DesktopIcons() {
  return (
    <div className="lp-b-mac-desktop" aria-hidden="true">
      <span className="lp-b-mac-dicon">
        <svg width="40" height="48" viewBox="0 0 40 48" aria-hidden="true">
          <path d="M5 2h22l8 8v36H5z" fill="#fff" stroke="#c8c6c0" />
          <path d="M27 2v8h8" fill="#eee" stroke="#c8c6c0" />
          <rect x="9" y="26" width="22" height="9" rx="2" fill="#c0584a" />
          <text x="20" y="33" textAnchor="middle" fontSize="6" fontWeight="700" fill="#fff">
            PDF
          </text>
        </svg>
        <span>Rubric.pdf</span>
      </span>
      <span className="lp-b-mac-dicon">
        <svg width="46" height="38" viewBox="0 0 46 38" aria-hidden="true">
          <path d="M2 8a3 3 0 0 1 3-3h11l4 4h21a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill="#7fb0e6" />
          <path d="M2 14h42v19a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill="#9cc4ef" />
        </svg>
        <span>Uni</span>
      </span>
      <span className="lp-b-mac-dicon">
        <svg width="46" height="36" viewBox="0 0 46 36" aria-hidden="true">
          <rect x="1" y="1" width="44" height="34" rx="3" fill="#f4f1e8" stroke="#c8c6c0" />
          <rect x="6" y="6" width="34" height="18" rx="2" fill="#bcd0ae" />
          <path d="M6 20l9-7 7 5 6-4 12 9H6z" fill="#8fae7e" />
          <circle cx="32" cy="12" r="3" fill="#f7e7b8" />
        </svg>
        <span>Screenshot</span>
      </span>
    </div>
  );
}

// The menu bar's status items, drawn flat.
function MenuGlyphs() {
  return (
    <>
      <svg width="15" height="11" viewBox="0 0 15 11" aria-hidden="true">
        <path d="M1 4.2a9 9 0 0 1 13 0" fill="none" stroke="#1c1c1e" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M3.4 6.8a5.6 5.6 0 0 1 8.2 0" fill="none" stroke="#1c1c1e" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="7.5" cy="9.4" r="1.4" fill="#1c1c1e" />
      </svg>
      <svg width="24" height="12" viewBox="0 0 24 12" aria-hidden="true">
        <rect x="0.6" y="0.6" width="20.4" height="10.8" rx="3" fill="none" stroke="#1c1c1e" strokeWidth="1.2" />
        <rect x="2.4" y="2.4" width="14" height="7.2" rx="1.6" fill="#1c1c1e" />
        <path d="M22.4 4v4" stroke="#1c1c1e" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <rect x="0.6" y="0.6" width="12.8" height="12.8" rx="3.4" fill="none" stroke="#1c1c1e" strokeWidth="1.2" />
        <path d="M4 5.2h6M4 8.8h6" stroke="#1c1c1e" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="5.2" cy="5.2" r="1.3" fill="#1c1c1e" />
        <circle cx="8.8" cy="8.8" r="1.3" fill="#1c1c1e" />
      </svg>
    </>
  );
}

// What the timed run has done so far.

export function FileIcon({ kind }: { kind: "pdf" | "txt" }) {
  return (
    <svg className="lp-b-mac-ico" width="14" height="18" viewBox="0 0 14 18" aria-hidden="true">
      <path d="M1 1h8l4 4v12H1z" fill="#fff" stroke="#c8c6c0" strokeWidth="0.8" />
      <path d="M9 1v4h4" fill="#eee" stroke="#c8c6c0" strokeWidth="0.8" />
      {kind === "pdf" ? (
        <rect x="3" y="9" width="8" height="3" rx="0.8" fill="#c0584a" />
      ) : (
        <path d="M3 9.5h7M3 12h7" stroke="#8a8a86" strokeWidth="1" />
      )}
    </svg>
  );
}

export function DesktopMacScene({ reduce }: { reduce: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const winRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const agent = useRef<HTMLDivElement>(null);
  const flyer = useRef<HTMLDivElement>(null);
  const cursor = useRef<DemoCursorHandle>(null);
  const ashCursor = useRef<DemoCursorHandle>(null);
  const pointerSpeed = useRef<() => number>(() => POINTER_SPEED);
  const statusRef = useRef<HTMLDivElement>(null);
  const restRef = useRef<HTMLSpanElement>(null);
  const allowRef = useRef<HTMLButtonElement>(null);
  const finderRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLLIElement>(null);
  const sendRef = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const points = useRef<Record<Target, Pt>>({
    allow: { x: 0, y: 0 },
    rest: { x: 0, y: 0 },
    finder: { x: 0, y: 0 },
    search: { x: 0, y: 0 },
    row: { x: 0, y: 0 },
    send: { x: 0, y: 0 },
    done: { x: 0, y: 0 },
  });
  const pos = useRef<Pt>({ x: 0, y: 0 });
  const [act, setAct] = useState<1 | 2 | 3>(reduce ? 3 : 1);
  const [step, setStep] = useState(reduce ? 4 : 0);
  const [allowed, setAllowed] = useState(reduce);
  const [run, setRun] = useState<Run>(reduce ? RUN_END : RUN_START);
  const [msgs, setMsgs] = useState<Message[]>(reduce ? [ASK_MSG, REPLY_MSG, DONE_MSG] : []);
  const [ashSent, setAshSent] = useState(reduce);
  // Pip's reply has finished streaming; the waiting row shows only after it.
  const [replyDone, setReplyDone] = useState(reduce);
  const thread = useMemo(() => macThreadSource(msgs), [msgs]);

  const working = !reduce && act >= 2 && step >= 3 && !run.replied;
  const finderOn = act >= 2 && step >= 3 && !run.replied;
  const requestOn = act >= 2 && step >= 1 && step < 3 && !allowed && !run.replied;
  const doneOn = run.replied;
  const statusOn = ashSent && replyDone && !run.replied;

  const placeAgent = (p: Pt) => {
    pos.current = p;
    if (agent.current) agent.current.style.transform = `translate3d(${p.x - 2}px, ${p.y - 2}px, 0)`;
  };
  const setAgentOn = (on: boolean) => {
    if (agent.current) agent.current.style.opacity = on ? "1" : "0";
  };
  // A point's centre, relative to the stage.
  const at = (el: HTMLElement | null): Pt => {
    const base = stage.current?.getBoundingClientRect();
    if (!el || !base) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    return { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2 };
  };
  // Act 2 lays out in two columns: the card on the left, the laptop scaled to the rest. Under 1100px the card becomes a
  // strip above the laptop. The geometry is written to the stage as CSS variables, so the laptop, the card, the Hana tag and
  // Pip's flight all read one set of numbers at every width.
  const layout = () => {
    const el = stage.current;
    const card = cardRef.current;
    if (!el || !card) return;
    const W = el.offsetWidth;
    const H = el.offsetHeight;
    if (!W || !H) return;
    const set = (k: string, v: string) => el.style.setProperty(k, v);
    const px = (v: number) => `${v}px`;
    const stacked = W < 900;
    const cardW = stacked ? W - 2 * GAP : CARD_W;
    const cardH = card.offsetHeight;
    let cardX: number;
    let cardY: number;
    let lapX: number;
    let lapY: number;
    let s: number;
    if (stacked) {
      cardX = GAP;
      cardY = 164;
      lapY = cardY + cardH + 56;
      s = Math.min(1, (W - 2 * GAP) / LID_W, (H - lapY - 24) / LID_H);
      lapX = (W - LID_W * s) / 2;
    } else if (W < 1100) {
      // Between 900 and 1100 the ASH card is a column on the left and the laptop fills the rest, so it never covers the screen.
      lapY = 214;
      cardX = 16;
      cardY = lapY + LID_H * Math.min(1, (H - lapY - 24) / LID_H) - cardH;
      const colX = cardX + cardW + GAP;
      // The base overhangs the lid by a little, so the column keeps 40px clear on the right.
      const colW = W - 40 - colX;
      s = Math.min(1, (H - lapY - 24) / LID_H, colW / LID_W);
      lapX = colX + (colW - LID_W * s) / 2;
    } else {
      // The laptop sits on the page's centre line and is scaled to fit below the heading with 24px to spare. The ASH card
      // floats over its lower-left corner (never pushing the laptop), at least 16px from the viewport edge.
      lapY = 214;
      s = Math.min(1, (H - lapY - 24) / LID_H, (W - 32) / LID_W);
      lapX = (W - LID_W * s) / 2;
      cardX = Math.max(16, lapX - 60);
      cardY = lapY + LID_H * s - cardH - 24;
    }
    set("--card-x", px(cardX));
    set("--card-w", px(cardW));
    set("--win-h", px(Math.max(WIN_MIN_H, Math.min(WIN_MAX_H, H - WIN_TOP - 20))));
    // Pip rests beside the "Hana's Mac" tag, just above the lid's top edge, and fades in there.
    const pipX = lapX + 124;
    const pipY = lapY - 58;
    set("--card-y", px(cardY));
    set("--lap-x", px(lapX));
    set("--lap-y", px(lapY));
    set("--lap-s", String(s));
    set("--pip-x", px(pipX));
    set("--pip-y", px(pipY));
  };
  const measure = () => {
    layout();
    points.current = {
      allow: at(allowRef.current),
      rest: at(restRef.current),
      finder: at(finderRef.current),
      search: at(searchRef.current),
      row: at(rowRef.current),
      send: at(sendRef.current),
      done: at(doneRef.current),
    };
    if (!reduce && !run.replied) placeAgent(points.current.allow);
  };

  useLayoutEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
    // The measure reads refs only, at mount and on resize.
  }, []);

  const playRun = async (ctl: SequenceControls) => {
    const alive = ctl.alive;
    // The hook speeds every wait by HURRY_SPEED in its last quarter; the scene asks for the 3x pace instead.
    const pause = (ms: number) => ctl.wait(ctl.hurry() ? (ms * HURRY_TIME) / HURRY_SPEED : ms);
    const pace = (ms: number) => (ctl.hurry() ? ms * HURRY_TIME : ms);
    // Both pointers glide at this speed, and at the hurry's speed in the last quarter.
    pointerSpeed.current = () => (ctl.hurry() ? HURRY_POINTER : POINTER_SPEED);
    // Punctuation holds a little longer than a letter, up to the shared 80ms.
    const typePause = (ch: string) => pause(rand(LANDING_TYPE_MS) + (".,?".includes(ch) ? LANDING_PAUSE_MS : 0));
    const streamPause = (ch: string) =>
      pause(rand(LANDING_REPLY_TYPE_MS) + (".,?".includes(ch) ? LANDING_PAUSE_MS : 0));
    // The next painted frame, so a target is read after React has drawn the change that moved it.
    const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    const glide = (to: Pt, ms: number) =>
      new Promise<boolean>((done) => {
        const from = pos.current;
        const t0 = performance.now();
        const d = pace(ms);
        const frame = (now: number) => {
          if (!alive()) return done(false);
          const t = clamp01((now - t0) / d);
          const e = ease(t);
          placeAgent({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e });
          if (t < 1) requestAnimationFrame(frame);
          else done(true);
        };
        requestAnimationFrame(frame);
      });
    // The file flies to Ash's window, wherever it is now: the card in Act 2, the centre in Act 3.
    const fly = (ms: number) =>
      new Promise<boolean>((done) => {
        const from = at(sendRef.current);
        const to = at(cardRef.current);
        const t0 = performance.now();
        const el = flyer.current;
        const d = pace(ms);
        const frame = (now: number) => {
          if (!alive() || !el) return done(false);
          const t = clamp01((now - t0) / d);
          const e = smooth(t);
          el.style.opacity = t < 1 ? "1" : "0";
          el.style.transform = `translate3d(${from.x + (to.x - from.x) * e - 90}px, ${from.y + (to.y - from.y) * e - 16}px, 0)`;
          if (t < 1) requestAnimationFrame(frame);
          else done(true);
        };
        requestAnimationFrame(frame);
      });

    // Act 1, Ash's view: the cursor goes to the composer, types the ask and sends it, then Pip's reply streams in and the
    // waiting line shows. Nothing is in the thread before this starts.
    if (!(await pause(LEAD_MS))) return;
    const cur = ashCursor.current;
    const area = winRef.current?.querySelector("textarea");
    if (!cur || !area) return;
    if (!(await cur.moveTo(area))) return;
    for (let i = 1; i <= ASK.length; i++) {
      if (!alive()) return;
      setNativeValue(area, ASK.slice(0, i));
      if (!(await typePause(ASK[i - 1] ?? ""))) return;
    }
    if (!(await pause(DWELL_MS))) return;
    const send = winRef.current?.querySelector<HTMLButtonElement>('button[aria-label="Send"]');
    if (!send || !(await cur.moveTo(send))) return;
    await cur.click(send);
    if (!alive()) return;
    // The mock thread sends nothing: the scene adds the ask itself and clears the field.
    setNativeValue(area, "");
    setMsgs([ASK_MSG]);
    setAshSent(true);
    if (!(await pause(250))) return;
    for (let i = 1; i <= PIP_REPLY.length; i++) {
      if (!alive()) return;
      setMsgs([ASK_MSG, { ...REPLY_MSG, text: PIP_REPLY.slice(0, i) }]);
      if (!(await streamPause(PIP_REPLY[i - 1] ?? ""))) return;
    }
    setReplyDone(true);
    if (!(await pause(LONG_DWELL_MS))) return;

    // Act 2, Hana's view: her laptop slides in and settles, then her request banner drops in.
    setAct(2);
    if (!(await pause(SETTLE_MS))) return;
    measure();
    setStep(1);
    const c = cursor.current;
    if (!c) return;
    if (!(await c.moveTo(restRef))) return;
    if (!(await pause(DWELL_MS))) return;
    // Hana allows it once: her cursor clicks Allow, then Pip's working glow and pill take over.
    setStep(2);
    if (!(await c.moveTo(allowRef))) return;
    await c.click(allowRef);
    if (!alive()) return;
    setAllowed(true);
    if (!(await pause(DWELL_MS))) return;
    setStep(3);
    c.hide();

    // Pip works on Hana's Mac: Finder, type the name, select the file, send it to Ash.
    setAgentOn(true);
    placeAgent(at(allowRef.current));
    if (!(await glide(at(finderRef.current), FINDER_GLIDE_MS))) return;
    if (!(await glide(at(searchRef.current), SEARCH_GLIDE_MS))) return;
    for (let i = 1; i <= QUERY.length; i++) {
      if (!alive()) return;
      const typed = QUERY.slice(0, i);
      setRun((r) => ({ ...r, typed }));
      if (!(await pause(LETTER_MS))) return;
    }
    if (!(await pause(DWELL_MS))) return;
    setRun((r) => ({ ...r, filtered: true }));
    await nextFrame();
    if (!alive()) return;
    if (!(await glide(at(rowRef.current), ROW_GLIDE_MS))) return;
    if (!(await pause(DWELL_MS))) return;
    setRun((r) => ({ ...r, picked: true }));
    await nextFrame();
    if (!alive()) return;
    if (!(await glide(at(sendRef.current), SEND_GLIDE_MS))) return;
    if (!(await pause(DWELL_MS))) return;
    setRun((r) => ({ ...r, sent: true }));

    // Act 3, Ash's view again: the file flies back, the chat grows, then Pip's last turn with the file.
    if (!(await fly(FLY_MS))) return;
    setAct(3);
    setAgentOn(false);
    setRun((r) => ({ ...r, replied: true }));
    setMsgs((m) => [...m.filter((x) => x.id !== DONE_MSG.id), DONE_MSG]);
  };

  // The scene's timed run. It starts once the scene is 15% in view and plays the three acts in order; each act waits for the one
  // before it. A flick past the scene shows the end state; scrolling back above it resets the run and it plays again.
  const { state: sequence } = useSceneSequence(ref, playRun, { reduce });

  // The waiting row sits just under the last turn in the thread, wherever that turn ends at this width.
  useLayoutEffect(() => {
    const row = statusRef.current;
    const win = winRef.current;
    if (!row || !win) return;
    const bubbles = win.querySelectorAll<HTMLElement>(".bubble");
    const last = bubbles[bubbles.length - 1];
    if (!last) return;
    row.style.top = `${last.getBoundingClientRect().bottom - win.getBoundingClientRect().top + 14}px`;
  }, [msgs, statusOn]);

  // The start and end states, applied whenever the run resets or is flicked past.
  useEffect(() => {
    if (reduce) return;
    if (sequence === "idle") {
      setAct(1);
      setStep(0);
      setAllowed(false);
      setRun(RUN_START);
      setMsgs([]);
      setAshSent(false);
      setReplyDone(false);
      setAgentOn(false);
      if (flyer.current) flyer.current.style.opacity = "0";
      cursor.current?.hide();
      ashCursor.current?.hide();
    } else if (sequence === "done") {
      setAct(3);
      setStep(4);
      setAllowed(true);
      setRun(RUN_END);
      setMsgs([ASK_MSG, REPLY_MSG, DONE_MSG]);
      setAshSent(true);
      setReplyDone(true);
      setAgentOn(false);
      if (flyer.current) flyer.current.style.opacity = "0";
      cursor.current?.hide();
      ashCursor.current?.hide();
    }
  }, [sequence, reduce]);

  return (
    <section
      ref={ref}
      className={reduce ? "lp-section lp-b-mac" : "lp-scene lp-b-mac"}
      aria-label="Your AI employee on a friend's Mac"
    >
      <div className="lp-b-mac-stage" ref={stage}>
        <h2 className="lp-h2 lp-b-mac-head">Your AI employee can reach a friend's Mac.</h2>

        {/* Ash's window: the app's real thread. Large in Act 1 and 3, a card at the bottom left in Act 2. */}
        <div className={`lp-a-win${act === 2 ? " is-card" : ""}`} ref={winRef}>
          <ConvexProvider client={sceneFake.client}>
            <ThreadDataProvider value={thread}>
              {/* The app's thread styles are scoped to .threads-main, so the scene's thread sits in the same wrapper. */}
              <div className="threads-main">
                <Job id="t-hana" me="ash" sidebar={{ collapsed: true, toggle: noop }} />
              </div>
            </ThreadDataProvider>
          </ConvexProvider>
          {statusOn && (
            <div className="lp-a-status" ref={statusRef}>
              <StatusStrip text="Waiting for Hana…" agent="Pip" />
            </div>
          )}
        </div>
        {/* Act 2's card: the title, the wait and Pip's last turn, set at a readable size for the 380px card. */}
        <div ref={cardRef} className={`lp-a-card${act === 2 ? " is-on" : ""}`} aria-hidden="true">
          <p className="lp-a-card-label">Ash</p>
          <p className="lp-a-card-title">Hana's rubric</p>
          <div className="lp-a-card-turn">
            <img src={PIP_MASCOT} width={26} height={26} alt="" />
            <div>
              <b>Pip</b>
              <p>{PIP_REPLY}</p>
            </div>
          </div>
          <p className="lp-a-card-status">
            <img src={PIP_MASCOT} width={16} height={16} alt="" />
            Waiting for Hana…
          </p>
        </div>
        <DemoCursor ref={ashCursor} reduce={reduce} speed={() => pointerSpeed.current()} />

        <p className={`lp-a-tag lp-a-tag-hana${act === 2 ? " is-on" : ""}`} aria-hidden="true">
          Hana's Mac
        </p>

        {/* Hana's MacBook, flat: an aluminium rim round a black bezel, a notch with the camera, a base with a trackpad. */}
        <div className={`lp-a-laptop${act >= 2 ? " is-on" : ""}${act === 3 ? " is-dim" : ""}`}>
          <div className="lp-b-mac-display">
            <div className="lp-b-mac-lid is-on" role="group" aria-label="Hana's Mac">
              <div className={`lp-b-mac-screen${working ? " is-working" : ""}`}>
                <div className="lp-b-mac-menubar" aria-hidden="true">
                  <span className="lp-b-mac-menu-left">
                    {["Finder", "File", "Edit", "View", "Go"].map((m) => (
                      <span key={m} className={m === "Finder" ? "is-bold" : undefined}>
                        {m}
                      </span>
                    ))}
                  </span>
                  <span className="lp-b-mac-menu-right">
                    <MenuGlyphs />
                    <span>Fri 13 Nov 9:41</span>
                  </span>
                </div>

                <div className="lp-b-mac-desk">
                  <DesktopIcons />

                  {/* Hana's own work: a plain document she is writing. Her cursor rests on it until she allows the request. */}
                  <div className="lp-b-mac-doc" aria-hidden="true">
                    <div className="lp-b-mac-doc-bar">
                      <span className="lp-b-mac-lights">
                        <i />
                        <i />
                        <i />
                      </span>
                      <span className="lp-b-mac-doc-title">Genetics practical notes</span>
                    </div>
                    <div className="lp-b-mac-doc-body">
                      <p className="lp-b-mac-doc-h">Practical 3: inheritance</p>
                      <p>Cross the two heterozygous lines and count the phenotypes in the offspring.</p>
                      <p>Check each ratio against the expected 3:1 before writing up the results.</p>
                      <p>Results table: draft the columns first, then fill them in.</p>
                      <span className="lp-b-mac-rest" ref={restRef} />
                    </div>
                  </div>

                  <div className={`lp-b-mac-banner${requestOn ? " is-on" : ""}`} aria-hidden={!requestOn}>
                    <img
                      className="lp-b-mac-banner-app"
                      src={PIP_MASCOT}
                      width={36}
                      height={36}
                      alt=""
                      aria-hidden="true"
                    />
                    <div className="lp-b-mac-banner-body">
                      <p className="lp-b-mac-banner-head">{NAME}</p>
                      <p>{REQUEST_BODY}</p>
                      <div className="lp-b-mac-banner-actions">
                        <button type="button" className="lp-b-mac-btn" tabIndex={-1}>
                          Deny
                        </button>
                        <button
                          type="button"
                          className="lp-b-mac-btn lp-b-mac-btn-primary"
                          ref={allowRef}
                          tabIndex={-1}
                        >
                          Allow once
                        </button>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`lp-b-mac-banner lp-b-mac-done${doneOn ? " is-on" : ""}`}
                    ref={doneRef}
                    aria-hidden={!doneOn}
                  >
                    <img
                      className="lp-b-mac-banner-app"
                      src={PIP_MASCOT}
                      width={36}
                      height={36}
                      alt=""
                      aria-hidden="true"
                    />
                    <div className="lp-b-mac-banner-body">
                      <p className="lp-b-mac-banner-head">{NAME}</p>
                      <p>{DONE_BODY}</p>
                    </div>
                  </div>

                  <div className={`lp-b-mac-finder${finderOn ? " is-on" : ""}`} ref={finderRef} aria-hidden="true">
                    <div className="lp-b-mac-toolbar">
                      <span className="lp-b-mac-lights" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                      <span className="lp-b-mac-nav" aria-hidden="true">
                        ‹ ›
                      </span>
                      <span className="lp-b-mac-title">Documents</span>
                      <span className="lp-b-mac-views" aria-hidden="true">
                        <i />
                        <i />
                      </span>
                      <div className="lp-b-mac-search" ref={searchRef}>
                        <span className="lp-b-mac-typed">{run.typed}</span>
                        {!run.typed && <span className="lp-b-mac-placeholder">Search</span>}
                      </div>
                    </div>
                    <div className="lp-b-mac-finder-body">
                      <div className="lp-b-mac-side">
                        <p className="lp-b-mac-side-head">Favourites</p>
                        <span>Recents</span>
                        <span>Desktop</span>
                        <span>Documents</span>
                        <span>Downloads</span>
                        <p className="lp-b-mac-side-head">Locations</p>
                        <span>Hana's Mac</span>
                      </div>
                      <div className="lp-b-mac-list">
                        <div className="lp-b-mac-cols" aria-hidden="true">
                          <span>Name</span>
                          <span>Date modified</span>
                          <span>Size</span>
                        </div>
                        <ul>
                          {FILES.map((f) => {
                            const match = f.name.includes(QUERY);
                            return (
                              <li
                                key={f.name}
                                ref={match ? rowRef : undefined}
                                className={`lp-b-mac-row${run.filtered && !match ? " is-filtered" : ""}${
                                  run.picked && match ? " is-selected" : ""
                                }`}
                              >
                                <span className="lp-b-mac-name">
                                  <FileIcon kind={f.kind} />
                                  <span className="lp-b-mac-fname">{f.name}</span>
                                </span>
                                <span>{f.date}</span>
                                <span>{f.size}</span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </div>
                    <div className="lp-b-mac-finder-foot">
                      <button
                        type="button"
                        className={`lp-b-mac-btn lp-b-mac-btn-primary${run.sent ? " is-sent" : ""}`}
                        ref={sendRef}
                        tabIndex={-1}
                      >
                        Send to Ash
                      </button>
                    </div>
                  </div>

                  <div className="lp-b-mac-dock" aria-hidden="true">
                    {DOCK_APPS.map((app) => (
                      <AppTile key={app.name} app={app} />
                    ))}
                    <span className="lp-b-mac-tile is-pip" title="Pip">
                      <img src={PIP_MASCOT} width={34} height={34} alt="" />
                    </span>
                    <span className="lp-b-mac-divider" />
                    <span className="lp-b-mac-tile is-trash" title="Trash">
                      <Trash />
                    </span>
                  </div>

                  <DemoCursor ref={cursor} reduce={reduce} speed={() => pointerSpeed.current()} />
                </div>

                {/* Pip's overlays while it works on this screen: the clay edge glow and a status pill under the notch. */}
                <div className="lp-b-mac-glow" aria-hidden="true" />
                <div className="lp-b-mac-status" role="status">
                  <img src={PIP_MASCOT} width={16} height={16} alt="" aria-hidden="true" />
                  <span>{NAME} is working</span>
                  <button type="button" className="lp-b-mac-stop" tabIndex={-1}>
                    Stop
                  </button>
                </div>
                <span className="lp-b-mac-notch" aria-hidden="true">
                  <i />
                </span>
              </div>
              <div className="lp-b-mac-base" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Pip: fades in beside Hana's Mac tag in Act 2, and fades out in Act 3. */}
        <img
          className={`lp-a-pip${act === 2 ? " is-out" : ""}${act === 3 ? " is-gone" : ""}`}
          src={PIP_MASCOT}
          width={56}
          height={56}
          alt=""
          aria-hidden="true"
        />

        <div className="lp-b-mac-agent" ref={agent} aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 20 20" role="img">
            <title>Your AI employee's pointer</title>
            <path
              d="M2 1.5 L2 15.5 L5.8 12 L8.4 18 L10.8 17 L8.2 11.2 L13.4 11.2 Z"
              style={{ fill: "var(--lp-clay)" }}
              stroke="white"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          <span className="lp-b-mac-tag">
            <img src={PIP_MASCOT} width={18} height={18} alt="" />
            <span>{NAME}</span>
          </span>
        </div>

        <div className="lp-b-mac-flyer" ref={flyer} aria-hidden="true">
          PDF Genetics practical rubric.pdf
        </div>
      </div>
    </section>
  );
}
