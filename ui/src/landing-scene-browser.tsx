// The magic browser scene: Pip books a flight to Lisbon for Joss's birthday. The conversation is the app's real thread view
// (Job, in mock mode). The browser has three tabs: Google Flights to search and pick the flights, an invented airline's own
// checkout, and the inbox with the e-ticket. One timed chain runs it, started by useSceneSequence once the scene is 15% in
// view; a flick sets the end state and scrolling back above the start replays it. Mock data only: nothing reaches the network.

import { ConvexProvider } from "./backend/react";
import { motion } from "motion/react";
import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { mascotUrl } from "./agent-accent";
import type { ApprovalCardData } from "./data/approvals";
import { fakeConvex } from "./data/fake-convex";
import { ThreadDataProvider } from "./data/thread-source";
import { Job } from "./job";
import { StatusStrip } from "./job-browser";
import { AerolumeView } from "./landing-aerolume";
import { DemoCursor, type DemoCursorHandle } from "./landing-cursor";
import { PIP } from "./landing-data";
import { FlightsView } from "./landing-flights";
import { LANDING_TYPE_MS, type SequenceControls, useSceneSequence } from "./landing-sequence";
import {
  AIRLINE,
  BACK_DAY,
  CARD,
  EMAIL,
  FARE_TEXT,
  NAME,
  OUT_DAY,
  PAGES,
  START,
  type TripPage,
} from "./landing-trip-data";
import { TripMailView } from "./landing-trip-mail";
import { jossThreadSource } from "./mock/browser-scene-thread";
import type { Message } from "./types";
import { SPRING } from "./ui";
import "./landing-scene-browser.css";
import { IPhoneChrome } from "./landing-iphone";

const noop = () => undefined;
// The chain's pacing: dwell waits run at PACE of their nominal time, and cursor glides run GLIDE times faster.
// Typing keeps its own 25-35ms (LANDING_TYPE_MS) and is not scaled.
const PACE = 0.3;
const GLIDE = 6;
const PIP_NAME = PIP.name;
const ASK = "Joss's birthday weekend is in Lisbon on Friday the 13th. Want me to find you a flight?";
const YES = "Yes, morning flight, cabin bag only, under £150.";
const BOOKED = `Booked: 07:10 Thu out, Sun back, seat 14A, ${FARE_TEXT}. Ticket's in your inbox and the flights are on your calendar.`;

const PAY_CARD = {
  _id: "pay-aerolume",
  runId: "run-pay-aerolume",
  threadId: "t-joss",
  alsoThreadId: null,
  tool: "browser_pay",
  title: `Pay ${FARE_TEXT} to ${AIRLINE} for London ⇄ Lisbon, 12 to 15 Nov`,
  input: {},
  fields: [
    { path: [{ key: "amount" }], type: "string", value: FARE_TEXT },
    { path: [{ key: "card" }], type: "string", value: CARD },
    { path: [{ key: "where" }], type: "string", value: AIRLINE },
  ],
  notSent: true,
  canAlwaysAllow: false,
  agentKey: "pip",
  why: { kind: "reading", context: "Joss's birthday is on Friday the 13th.", suspicious: false },
  flags: [],
  repeatAt: null,
  repeatClock: null,
  subagent: false,
  bundleId: null,
  expiresAt: Date.UTC(2026, 10, 3, 9, 0),
} as unknown as ApprovalCardData;
const PAY_APPROVALS: ApprovalCardData[] = [PAY_CARD];
const NO_APPROVALS: ApprovalCardData[] = [];

// The page once the chain has finished: what a flick, or reduced motion, shows.
const END: TripPage = {
  ...START,
  stage: 99,
  tab: "mail",
  from: "London",
  to: "Lisbon",
  depart: OUT_DAY,
  ret: BACK_DAY,
  results: true,
  filters: true,
  picked: true,
  retPicked: true,
  aero: "booked",
  name: NAME,
  email: EMAIL,
  seat: "14A",
  bags: true,
  mail: true,
  chatAsk: true,
  chatYes: true,
  chatBooked: true,
};

// The status line under the browser, by where the chain is.
function stripFor(p: TripPage): string {
  if (p.tab === "mail") return p.mail ? "Opened the e-ticket" : "Checking your inbox";
  if (p.tab === "aerolume") {
    if (p.aero === "booked") return "Booking confirmed";
    if (p.approval) return `${PIP_NAME} · Waiting for your go`;
    if (p.aero === "paying") return `Paying ${FARE_TEXT} to ${AIRLINE}`;
    if (p.aero === "payment") return `Ready to pay ${FARE_TEXT}`;
    if (p.aero === "bags") return "Choosing bags";
    if (p.aero === "seat") return `Choosing seat ${p.seat ?? ""}`.trim();
    return `Filling in ${NAME}`;
  }
  if (p.options) return `Continuing with ${AIRLINE}`;
  if (p.picked) return "Choosing the return flight";
  if (p.results) return "Filtering flights by stops and times";
  if (p.picker) return "Choosing dates";
  if (p.focus) return `Typing ${p.focus === "from" ? "London" : "Lisbon"}`;
  return "Opening Google Flights";
}

// The site renders at a true desktop width (or phone width) and is scaled to the frame, so its layout never shrinks.
function Scaled({
  children,
  scrollRef,
  phoneFrame,
}: {
  children: ReactNode;
  scrollRef: RefObject<HTMLDivElement | null>;
  phoneFrame: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => setWidth(el.clientWidth);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Laptop-sized frames draw the site at 1100px, not 1440, so its text stays readable once scaled down.
  const base = phoneFrame ? 760 : width < 800 ? 1260 : 1440;
  const scale = width / base;
  return (
    <div ref={wrap} className="lp-trip-frame">
      <div
        ref={scrollRef}
        className="lp-trip-scroll"
        style={{ width: base, height: `${100 / scale}%`, transform: `scale(${scale})`, transformOrigin: "0 0" }}
      >
        {children}
      </div>
    </div>
  );
}

function BrowserWindow({
  page,
  tab,
  siteRef,
  cursorTip,
  phoneFrame,
  hot,
}: {
  page: TripPage;
  tab: TripPage["tab"];
  siteRef: RefObject<HTMLDivElement | null>;
  cursorTip: boolean;
  phoneFrame: boolean;
  hot: string | null;
}) {
  const url = PAGES[tab];
  const tabs: { id: TripPage["tab"]; title: string }[] = [
    { id: "flights", title: "Google Flights" },
    { id: "aerolume", title: AIRLINE },
    { id: "mail", title: "Inbox" },
  ];
  return (
    <div className="lp-mb-browser">
      <div className="lp-mb-tabs">
        <span className="lp-mb-lights" aria-hidden="true">
          <i className="lp-mb-light is-red" />
          <i className="lp-mb-light is-amber" />
          <i className="lp-mb-light is-green" />
        </span>
        {tabs.map((t) => (
          <span key={t.id} className={`lp-mb-tab${tab === t.id ? " is-active" : ""}`}>
            {t.title}
          </span>
        ))}
      </div>
      <div className="lp-mb-toolbar">
        <span className="lp-mb-url">
          <span>{url}</span>
        </span>
        <span className="lp-mb-take-wrap">
          <span className={`lp-mb-take${hot === "take" ? " is-hot" : ""}`} data-cursor="take">
            Take control
          </span>
          {cursorTip && (
            <span role="tooltip" className="lp-mb-tip is-on">
              Jump in anytime. Your AI employee pauses.
            </span>
          )}
        </span>
        <span className={`lp-mb-badge${page.approval ? " is-waiting" : ""}`}>
          <img src={mascotUrl(PIP.slug)} width={20} height={20} alt="" />
          {page.approval ? "Waiting for your go" : `Magic browser · ${PIP_NAME}`}
        </span>
      </div>
      <div className="lp-mb-viewport">
        <Scaled scrollRef={siteRef} phoneFrame={phoneFrame}>
          {tab === "flights" && <FlightsView page={page} hot={hot} />}
          {tab === "aerolume" && <AerolumeView page={page} hot={hot} />}
          {tab === "mail" && <TripMailView page={page} />}
        </Scaled>
      </div>
    </div>
  );
}

export function MagicBrowserScene({ reduce }: { reduce: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cursor = useRef<DemoCursorHandle>(null);
  const site = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<TripPage>(START);
  const [open, setOpen] = useState(false);
  const [tip, setTip] = useState(false);
  const [phoneFrame, setPhoneFrame] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 600px)");
    const sync = () => setPhoneFrame(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const target = (name: string): HTMLElement | null => {
    const root = stage.current;
    if (!root) return null;
    if (name === "approve") return root.querySelector<HTMLElement>(".lp-mb-chat .needs-go-option.primary");
    return root.querySelector<HTMLElement>(`[data-cursor="${name}"]`);
  };

  const { state, run } = useSceneSequence(
    ref,
    async (ctl: SequenceControls) => {
      const patch = (p: Partial<TripPage>) => setPage((prev) => ({ ...prev, ...p }));
      const alive = () => ctl.alive();
      const wait = (ms: number) => ctl.wait(ms * PACE);
      // Glide to a target, optionally click it, then apply the page change. Every await is followed by an alive() check.
      const act = async (name: string, after?: Partial<TripPage>, click = true): Promise<boolean> => {
        const el = target(name);
        // A control that is not on the page yet still applies its change, so the chain never waits on a missing element.
        if (!el) {
          if (after) patch(after);
          return alive();
        }
        el.scrollIntoView({ block: "nearest", behavior: "smooth" });
        if (!(await cursor.current?.moveTo(el))) return false;
        if (!alive()) return false;
        if (click) {
          await cursor.current?.click(el);
          if (!alive()) return false;
        }
        if (after) patch(after);
        return true;
      };
      const hover = async (name: string) => {
        patch({ hot: name });
        const ok = await act(name, undefined, false);
        patch({ hot: null });
        return ok;
      };
      const type = async (field: "from" | "to" | "name" | "email", text: string) => {
        for (let i = 1; i <= text.length; i++) {
          if (!alive()) return false;
          patch({ [field]: text.slice(0, i) } as Partial<TripPage>);
          const [lo, hi] = LANDING_TYPE_MS;
          if (!(await ctl.wait(lo + Math.random() * (hi - lo)))) return false;
        }
        return alive();
      };
      setPage(START);
      setOpen(false);
      if (!(await wait(600))) return;
      setTip(true);
      if (!(await hover("take"))) return;
      if (!(await wait(1400))) return;
      setTip(false);
      patch({ chatAsk: true });
      if (!(await wait(1400))) return;
      patch({ chatYes: true });
      if (!(await wait(900))) return;
      setOpen(true);
      if (!(await wait(900))) return;
      // Search: From, To, dates, Search.
      if (!(await act("from", { focus: "from" }, false))) return;
      if (!(await type("from", "London"))) return;
      if (!(await wait(350))) return;
      if (!(await act("to", { focus: "to" }, false))) return;
      if (!(await type("to", "Lisbon"))) return;
      if (!(await wait(300))) return;
      patch({ focus: null });
      if (!(await act("depart", { picker: true }, false))) return;
      if (!(await wait(500))) return;
      if (!(await act("day-12", { depart: OUT_DAY }, false))) return;
      if (!(await wait(350))) return;
      if (!(await act("day-15", { ret: BACK_DAY }, false))) return;
      if (!(await wait(400))) return;
      if (!(await act("done", { picker: false }))) return;
      if (!(await act("search", { results: true }))) return;
      if (!(await wait(1000))) return;
      // Filters: stops, bags, times. The list re-sorts once they are on.
      if (!(await act("f-stops"))) return;
      if (!(await wait(250))) return;
      if (!(await act("f-bags", undefined, false))) return;
      if (!(await wait(250))) return;
      if (!(await act("f-times", { filters: true }, false))) return;
      if (!(await wait(900))) return;
      // Scroll the list, hover two options, pick the 07:10.
      if (!(await hover("opt-0915"))) return;
      if (!(await wait(300))) return;
      if (!(await hover("opt-0710"))) return;
      if (!(await wait(300))) return;
      if (!(await act("opt-0710", { picked: true }))) return;
      if (!(await wait(800))) return;
      if (!(await act("ret-1840", { retPicked: true }))) return;
      if (!(await wait(700))) return;
      patch({ options: true });
      if (!(await wait(700))) return;
      // Airline checkout in its own tab.
      if (!(await act("continue", { tab: "aerolume", aero: "passenger" }, false))) return;
      if (!(await wait(700))) return;
      if (!(await act("a-name", undefined, false))) return;
      if (!(await type("name", NAME))) return;
      if (!(await act("a-email", undefined, false))) return;
      if (!(await type("email", EMAIL))) return;
      if (!(await wait(400))) return;
      if (!(await act("a-next", { aero: "seat" }))) return;
      if (!(await wait(500))) return;
      if (!(await act("seat-14A", { seat: "14A" }))) return;
      if (!(await wait(400))) return;
      if (!(await act("a-next2", { aero: "bags" }, false))) return;
      if (!(await wait(400))) return;
      if (!(await act("bags-1", { bags: true }, false))) return;
      if (!(await wait(300))) return;
      if (!(await act("a-pay", { aero: "payment" }))) return;
      if (!(await wait(700))) return;
      // Pay: the agent stops for approval; the chain waits for it.
      if (!(await act("pay", { approval: true }))) return;
      while (alive() && !target("approve")) {
        if (!(await wait(150))) return;
      }
      if (!(await act("approve", { approval: false, aero: "paying" }))) return;
      if (!(await wait(1600))) return;
      patch({ aero: "booked", chatBooked: true });
      if (!(await wait(1100))) return;
      if (!(await act("mail-row", { tab: "mail", mail: true }, false))) return;
      await wait(1200);
    },
    { reduce },
  );

  // A flick sets the end state; reduced motion shows it from the first render.
  const view: TripPage = state === "done" ? END : page;
  const showOpen = open || state === "done";
  const showTip = tip && state === "playing";
  const thread = (() => {
    const messages: Message[] = [];
    if (view.chatAsk) messages.push({ id: "ask", author: "pip", kind: "result", text: ASK } as unknown as Message);
    if (view.chatYes) messages.push({ id: "yes", author: "ash", kind: "said", text: YES } as Message);
    if (view.chatBooked)
      messages.push({ id: "booked", author: "pip", kind: "result", text: BOOKED } as unknown as Message);
    return jossThreadSource(messages, view.approval ? PAY_APPROVALS : NO_APPROVALS);
  })();

  return (
    <section
      ref={ref}
      className={reduce ? "lp-section lp-mb" : "lp-scene lp-mb"}
      aria-label="Your AI employee books a flight to Lisbon on Google Flights and pays with the saved card"
      data-run={run}
    >
      <div ref={stage} className="lp-mb-stage">
        <h2 className="lp-h2 lp-mb-h">Your AI employee has its own browser.</h2>
        <p className="lp-mb-sub">It does the searching, the forms and the checkout. You just pack.</p>
        <div className="lp-mb-row">
          <div className="lp-mb-chat">
            <IPhoneChrome />
            <div className="threads-main">
              <ConvexProvider client={fakeConvex({}).client}>
                <ThreadDataProvider value={thread}>
                  <Job id="t-joss" sidebar={{ collapsed: true, toggle: noop }} />
                </ThreadDataProvider>
              </ConvexProvider>
            </div>
          </div>
          <div className="lp-mb-main">
            {showOpen && (
              <motion.div
                className="lp-mb-window"
                initial={reduce ? false : { opacity: 0, scale: 0.94, x: -40 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                transition={SPRING}
              >
                <BrowserWindow
                  page={view}
                  tab={view.tab}
                  siteRef={site}
                  cursorTip={showTip}
                  phoneFrame={phoneFrame}
                  hot={view.hot}
                />
              </motion.div>
            )}
            {showOpen && (
              <div className="lp-mb-status">
                <StatusStrip text={stripFor(view)} agent={PIP_NAME} />
                <span className="lp-mb-status-ctl">
                  <span>Take control</span>
                  <span aria-hidden="true">·</span>
                  <span>Stop</span>
                </span>
              </div>
            )}
          </div>
        </div>
        {!reduce && <DemoCursor ref={cursor} reduce={reduce} speed={() => GLIDE} />}
      </div>
    </section>
  );
}
