// "Your AI employee remembers": one scripted chat with Hana, in the app's real thread view, beside Your story, the memory it writes as
// the chat plays. The chat shows three things in turn: it connects the dots (a shift it found), it learns from a correction (short
// replies to Hana), and it shows where it learned something (the two sources of the shift, with dates). The composer is inert:
// this is a demo, so a visitor can't type or get an error. The run starts when the section is in view, through the shared scene
// sequence, and takes about 15 seconds. Under reduced motion the end state shows at once.

import { ConvexProvider } from "./backend/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { siGmail, siGooglecalendar } from "simple-icons";
import { fakeConvex } from "./data/fake-convex";
import { ThreadDataProvider, type ThreadDataSource } from "./data/thread-source";
import { Job } from "./job";
import {
  HURRY_SPEED,
  LANDING_PAUSE_MS,
  LANDING_REPLY_TYPE_MS,
  LANDING_TYPE_MS,
  type SequenceControls,
  useSceneSequence,
} from "./landing-sequence";
import { ASH_THREAD_DATA } from "./mock/thread-data";
import type { Message, Session } from "./types";
import "./landing-memory.css";
import { IPhoneChrome } from "./landing-iphone";

type Src = "Gmail" | "Calendar";
const SRC_ICON: Record<Src, { path: string; hex: string }> = { Gmail: siGmail, Calendar: siGooglecalendar };

type Card = {
  id: string;
  title: string;
  lines: string[];
  srcs: Src[];
  /** Dated sources, shown (and the chips lit) once the chat says where it learned it. */
  dated: string[];
};

type Step =
  | { k: "say"; who: "ash" | "pip"; text: string }
  | { k: "add"; card: Card }
  | { k: "line"; text: string }
  | { k: "light" };

type Story = { msgs: Message[]; cards: Card[]; hanaLines: number; lit: boolean };

const HANA_LINES = ["Course mate.", "Genetics practical.", "Study group on Tuesdays."];

const THURSDAY: Card = {
  id: "thursday",
  title: "Thursday · Shift with Dmitri",
  lines: ["Working Thu 12 Nov, 6 to 10pm."],
  srcs: ["Calendar", "Gmail"],
  dated: ["Gmail · 30 Oct · Dmitri's swap email", "Calendar · Thu 12 Nov · 18:00 to 22:00"],
};
const SHORT: Card = {
  id: "short",
  title: "Hana · Short replies",
  lines: ["Keep replies to Hana to two or three lines."],
  srcs: [],
  dated: [],
};

const STEPS: Step[] = [
  { k: "say", who: "ash", text: "Tell Hana I can do the study group, but not Thursday." },
  {
    k: "say",
    who: "pip",
    text: "Drafted: 'Hi Hana, I'm in for the study group, just not Thursday. I swapped shifts with Dmitri, so I'm working that evening. Tuesday or Wednesday works for me.' It's waiting for your go.",
  },
  { k: "add", card: THURSDAY },
  { k: "say", who: "ash", text: "Shorter, please." },
  {
    k: "say",
    who: "pip",
    text: "Done: 'In for study group, not Thursday. Tue or Wed?' I'll keep Hana's replies this short from now on.",
  },
  { k: "add", card: SHORT },
  { k: "say", who: "ash", text: "How did you know about Thursday?" },
  {
    k: "say",
    who: "pip",
    text: "Dmitri's email on 30 Oct about the swap, and it's on your calendar for Thu 12 Nov, 6 to 10pm.",
  },
  { k: "light" },
];

// Where the chat's steps put the person card's lines: each one appears when the chat first makes it true.
const HANA_LINE_AT: Record<number, number> = { 0: 1, 1: 2, 3: 3 };

// The whole run is about 15 seconds from its first letter.
const RUN_MS = 15000;
const START_MS = 500;
const BEAT_MS = 350;
const CARD_MS = 450;
const LIGHT_MS = 600;

const rand = ([a, b]: readonly [number, number]) => a + Math.random() * (b - a);

const memFake = fakeConvex({});
const noop = () => {};

// The chat is the app's thread view, with the thread's reads answered from the messages on screen. The title is Hana's.
function memThreadSource(messages: Message[]): ThreadDataSource {
  const session = {
    id: "t-hana",
    startedBy: "ash",
    text: "Hana",
    members: ["ash", "pip"],
    names: { ash: "Ash", pip: "Pip" },
    me: "ash",
    status: "done",
    messages,
  } as unknown as Session;
  const state = { session, runId: null, locked: false, loadOlder: null };
  return {
    ...ASH_THREAD_DATA,
    useThreadSession: () => state,
    useThreadApprovals: () => [],
  };
}

function SourceChip({ src, lit }: { src: Src; lit: boolean }) {
  const icon = SRC_ICON[src];
  return (
    <span className={`lpm-chip${lit ? " is-lit" : ""}`}>
      <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
        <path d={icon.path} fill={`#${icon.hex}`} />
      </svg>
      {src}
    </span>
  );
}

const EMPTY: Story = { msgs: [], cards: [], hanaLines: 0, lit: false };

export function PembleMemory({ reduce }: { reduce: boolean }) {
  const [story, setStory] = useState<Story>(EMPTY);
  const section = useRef<HTMLElement>(null);
  const thread = useMemo(() => memThreadSource(story.msgs), [story.msgs]);

  // One run of the chat. Each step checks the sequence is still live, so a reset or a flick past ends it at once.
  const playRun = async (ctl: SequenceControls) => {
    // The scene is one screen tall, so the sequence is always in its last quarter and would hurry. The chat keeps its own pace:
    // the hook scales every wait by its hurry speed, so a wait is asked for at the reciprocal while hurrying.
    const wait = (ms: number) => ctl.wait(ctl.hurry() ? ms / HURRY_SPEED : ms);
    const put = (fn: (s: Story) => Story) => {
      if (ctl.alive()) setStory(fn);
    };
    const t0 = performance.now();
    put(() => EMPTY);
    if (!(await wait(START_MS))) return;
    for (const [idx, step] of STEPS.entries()) {
      if (step.k === "say") {
        const pip = step.who === "pip";
        const id = `m-${idx}`;
        // Added once by id: a second run (React runs effects twice in development) never doubles a message.
        put((s) =>
          s.msgs.some((m) => m.id === id)
            ? s
            : { ...s, msgs: [...s.msgs, { id, author: step.who, kind: "said", text: "", draft: pip }] },
        );
        const n = step.text.length;
        for (let k = reduce ? n : 1; k <= n; k++) {
          if (!ctl.alive()) return;
          const text = step.text.slice(0, k);
          const writing = pip && k < n;
          put((s) => ({ ...s, msgs: s.msgs.map((m) => (m.id === id ? { ...m, text, draft: writing } : m)) }));
          if (k < n) {
            const [a, b] = pip ? LANDING_REPLY_TYPE_MS : LANDING_TYPE_MS;
            const punct = ".,?'".includes(step.text[k - 1] ?? "");
            if (!(await wait(rand([a, b]) + (punct ? LANDING_PAUSE_MS : 0)))) return;
          }
        }
        if (!(await wait(BEAT_MS))) return;
        if (HANA_LINE_AT[idx] !== undefined) {
          const count = HANA_LINE_AT[idx];
          put((s) => ({ ...s, hanaLines: count }));
        }
      } else if (step.k === "add") {
        put((s) => (s.cards.includes(step.card) ? s : { ...s, cards: [...s.cards, step.card] }));
        if (!(await wait(CARD_MS))) return;
      } else if (step.k === "light") {
        put((s) => ({ ...s, lit: true }));
        if (!(await wait(LIGHT_MS))) return;
      }
    }
    // Hold until the run has its full length, so the end state is on screen for a moment.
    if (!reduce) {
      const elapsed = performance.now() - t0;
      if (elapsed < RUN_MS && !(await wait(RUN_MS - elapsed))) return;
    }
  };

  useSceneSequence(section, playRun, { reduce });

  // Reduced motion: the end state is the frame, from the first render.
  useEffect(() => {
    if (!reduce) return;
    void playRun({ wait: () => Promise.resolve(true), alive: () => true, hurry: () => false });
    // playRun reads only setStory and the reduce flag.
  }, [reduce]);

  return (
    // The outer section is tall (the scene pins it); the sticky stage inside is one screen, like the Mac scene.
    <section ref={section} className={reduce ? "lp-section lpm" : "lp-scene lpm"} aria-labelledby="lpm-title">
      <div className="lpm-stick">
        <div className="lpm-inner">
          <h2 id="lpm-title" className="lpm-h2">
            Your AI employee remembers, and shows you where from.
          </h2>

          <div className="lpm-stage">
            {/* The composer is inert: the demo is only watched, so nothing can be typed, focused or sent. */}
            <div className="lpm-chat" inert>
              <IPhoneChrome />
              <ConvexProvider client={memFake.client}>
                <ThreadDataProvider value={thread}>
                  <div className="threads-main">
                    <Job id="t-hana" me="ash" sidebar={{ collapsed: true, toggle: noop }} />
                  </div>
                </ThreadDataProvider>
              </ConvexProvider>
              <div className="lpm-reply" aria-hidden="true">
                Reply to Pip
              </div>
            </div>

            <aside className="lpm-panel" aria-label="Your story">
              <h3 className="lpm-panel-title">Your story</h3>
              <ul className="lpm-cards">
                <li className="lpm-slot">
                  <div className="lpm-card">
                    <div className="lpm-card-top">
                      <h4 className="lpm-card-title">Hana</h4>
                    </div>
                    <ul className="lpm-lines">
                      {HANA_LINES.slice(0, story.hanaLines).map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                  </div>
                </li>
                {story.cards.map((c) => (
                  <li key={c.id} className="lpm-slot">
                    <div className="lpm-card">
                      <div className="lpm-card-top">
                        <h4 className="lpm-card-title">{c.title}</h4>
                        {c.srcs.length > 0 && (
                          <span className="lpm-chips">
                            {c.srcs.map((s) => (
                              <SourceChip key={s} src={s} lit={story.lit} />
                            ))}
                          </span>
                        )}
                      </div>
                      {c.lines.map((l) => (
                        <p key={l} className="lpm-line">
                          {l}
                        </p>
                      ))}
                      {story.lit && c.dated.length > 0 && (
                        <ul className="lpm-dated" aria-label={`Where ${c.title} came from`}>
                          {c.dated.map((d) => (
                            <li key={d}>{d}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}
