// Pip and his friends, each at their own MacBook, on the screen where they are working. The character leans on the laptop's side
// and sits on its base, with a small contact shadow, and its name sits centred under the laptop. Each screen runs a short loop
// only while the crew is on screen; under reduced motion each one shows its end frame.

import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { siGmail, siGooglecalendar, siGooglechrome, siNotion } from "simple-icons";
import "./landing-crew.css";

type Member = {
  name: string;
  role: string;
  pose: string;
  side: "left" | "right";
  screen: ReactNode;
  title: string;
};

// Whether the crew is on screen. Pip's typing runs only while it is.
const CrewOn = createContext(false);

const PIP_TEXT = "Tuesday works, see you there.";

function Logo({ path, hex, label }: { path: string; hex: string; label: string }) {
  return (
    <svg className="lpc-logo" viewBox="0 0 24 24" role="img" aria-label={label}>
      <path d={path} fill={`#${hex}`} />
    </svg>
  );
}

// Pip's reply types one letter at a time and holds, then starts again. Each letter is a whole character, so no word is cut.
function PipTyping() {
  const on = useContext(CrewOn);
  const [n, setN] = useState(PIP_TEXT.length);
  useEffect(() => {
    if (!on) {
      setN(PIP_TEXT.length);
      return;
    }
    let i = 0;
    let t: number;
    const tick = () => {
      i += 1;
      setN(i);
      if (i < PIP_TEXT.length) t = window.setTimeout(tick, 80);
      else {
        t = window.setTimeout(() => {
          i = 0;
          setN(0);
          t = window.setTimeout(tick, 400);
        }, 1600);
      }
    };
    setN(0);
    t = window.setTimeout(tick, 400);
    return () => window.clearTimeout(t);
  }, [on]);
  return (
    <p className="lpc-type">
      <span>{PIP_TEXT.slice(0, n)}</span>
      {on && <i className="lpc-caret" aria-hidden="true" />}
    </p>
  );
}

// Each character stands on the left of its laptop, except Bruno, who stands on the right at the row's end. A character on the
// right of one laptop would meet the next laptop's character across the gap, so the sides are set to avoid that.
const MEMBERS: Member[] = [
  {
    name: "Pip",
    role: "sends your emails",
    pose: "/landing/pose-pip-holding-card.webp",
    side: "left",
    title: "Pip is drafting a Gmail reply",
    screen: (
      <div className="lpc-app lpc-mail">
        <div className="lpc-appbar">
          <Logo path={siGmail.path} hex={siGmail.hex} label="Gmail" />
          <span>New message</span>
        </div>
        <div className="lpc-field">To: Hana</div>
        <div className="lpc-field">Subject: Study group</div>
        <PipTyping />
      </div>
    ),
  },
  {
    name: "Dash",
    role: "books your flights",
    pose: "/landing/pose-dash-carrying-letter.webp",
    side: "left",
    title: "Dash is comparing flights in the magic browser",
    screen: (
      <div className="lpc-app lpc-browser">
        <div className="lpc-appbar">
          <Logo path={siGooglechrome.path} hex={siGooglechrome.hex} label="Browser" />
          <span className="lpc-url">google.com/travel/flights</span>
        </div>
        <div className="lpc-route">London → Lisbon · Thu 12 Nov</div>
        <div className="lpc-row">06:15 · £162</div>
        <div className="lpc-row lpc-row-hit">07:10 · £138</div>
        <div className="lpc-row">09:40 · £151</div>
      </div>
    ),
  },
  {
    name: "Juno",
    role: "sorts your calendar",
    pose: "/landing/pose-juno-calendar.webp",
    side: "left",
    title: "Juno is picking a slot in the week",
    screen: (
      <div className="lpc-app lpc-cal">
        <div className="lpc-appbar">
          <Logo path={siGooglecalendar.path} hex={siGooglecalendar.hex} label="Calendar" />
          <span>Week 46</span>
        </div>
        <div className="lpc-days" aria-hidden="true">
          <span>Mon</span>
          <span>Tue</span>
          <span>Wed</span>
          <span>Thu</span>
          <span>Fri</span>
        </div>
        <div className="lpc-grid" aria-hidden="true">
          <i className="lpc-busy" style={{ gridColumn: 2, gridRow: "2 / span 2" }} />
          <i className="lpc-busy" style={{ gridColumn: 4, gridRow: "1 / span 2" }} />
          <i className="lpc-slot" style={{ gridColumn: 4, gridRow: "4 / span 2" }} />
        </div>
      </div>
    ),
  },
  {
    name: "Moss",
    role: "writes your notes",
    pose: "/landing/pose-moss-notebook.webp",
    side: "left",
    title: "Moss is filling in a Notion page with notes",
    screen: (
      <div className="lpc-app lpc-notes">
        <div className="lpc-appbar">
          <Logo path={siNotion.path} hex={siNotion.hex} label="Notion" />
          <span>Practical 3</span>
        </div>
        <p className="lpc-h">Inheritance notes</p>
        <p className="lpc-line lpc-l1">Cross the two heterozygous lines.</p>
        <p className="lpc-line lpc-l2">Count the phenotypes, then compare to 3:1.</p>
        <p className="lpc-line lpc-l3">Results table next.</p>
      </div>
    ),
  },
  {
    name: "Bruno",
    role: "buys your stuff",
    pose: "/landing/pose-bruno-approved-stamp.webp",
    side: "right",
    title: "Bruno's Link payment, approved",
    screen: (
      <div className="lpc-app lpc-pay">
        <div className="lpc-appbar">
          <span className="lpc-wordmark">Link</span>
          <span>Pay</span>
        </div>
        <div className="lpc-card">
          <p className="lpc-amount">£138.00</p>
          <p className="lpc-merchant">Aerolume · London ⇄ Lisbon</p>
          <p className="lpc-merchant">Visa •••• 4242</p>
          <span className="lpc-stamp">Approve</span>
        </div>
      </div>
    ),
  },
];

/** Whether the crew is on screen. Loops run only then; with reduced motion they never start. */
function useOnScreen(reduce: boolean) {
  const ref = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduce || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setOn(!!entry?.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, [reduce]);
  return { ref, on: on && !reduce };
}

export function PembleCrew({ reduce }: { reduce: boolean }) {
  const { ref, on } = useOnScreen(reduce);
  return (
    <CrewOn.Provider value={on}>
      <section ref={ref} className={`lpc${on ? " is-on" : ""}`} aria-labelledby="lpc-heading">
        <h2 id="lpc-heading" className="lpc-heading">
          So many AI employees to choose from.
        </h2>
        <p className="lpc-sub">Every AI employee has its own style. Pick yours when you join.</p>
        <ul className="lpc-row-list">
          {MEMBERS.map((m, i) => (
            <li
              key={m.name}
              className={`lpc-member lpc-${m.name.toLowerCase()} lpc-${m.side}`}
              style={{ ["--i" as string]: i }}
            >
              <div className="lpc-unit">
                <div className="lpc-laptop" role="img" aria-label={m.title}>
                  <div className="lpc-lid">
                    <div className="lpc-screen">{m.screen}</div>
                  </div>
                  <div className="lpc-base" aria-hidden="true">
                    <i />
                  </div>
                </div>
                <span className="lpc-shadow" aria-hidden="true" />
                <img
                  className="lpc-pose"
                  src={m.pose}
                  alt=""
                  width={136}
                  height={136}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <p className="lpc-name">
                <b>{m.name}</b> <span>{m.role}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>
    </CrewOn.Provider>
  );
}
