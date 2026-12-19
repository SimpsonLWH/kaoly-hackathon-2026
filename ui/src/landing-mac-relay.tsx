// Mac to Mac: three AI employees, each at their owner's MacBook, passing requests between the Macs. Pip on Ash's Mac asks Hana's Mac
// for the rubric, Hana allows it once, the file comes back, and Dash on Lisa's Mac sends over the lab report example. The cards
// fly between the Macs on one CSS loop that runs only while the scene is on screen. Reduced motion shows the end state, no cards.
// It draws the laptops with the crew's MacBook styles, so both scenes share one look.

import { useInView } from "motion/react";
import { useRef } from "react";
import "./landing-crew.css";
import "./landing-mac-relay.css";

type Station = { owner: string; pose: string; side: "left" | "right"; screen: React.ReactNode };

const STATIONS: Station[] = [
  {
    owner: "Ash's Mac",
    pose: "/landing/pose-pip-holding-card.webp",
    side: "left",
    screen: (
      <div className="lr-app">
        <p className="lr-app-h">Pip</p>
        <p className="lr-msg">Asking Hana's Mac for the rubric.</p>
        <p className="lr-msg lr-got">
          <span className="lr-file" aria-hidden="true" />
          Rubric.pdf
        </p>
        <p className="lr-msg lr-got2">
          <span className="lr-file" aria-hidden="true" />
          Lab example.pdf
        </p>
      </div>
    ),
  },
  {
    owner: "Hana's Mac",
    pose: "/landing/pose-juno-calendar.webp",
    side: "left",
    screen: (
      <div className="lr-app lr-ask">
        <p className="lr-app-h">Ash's AI employee wants Rubric.pdf</p>
        <p className="lr-msg">Nothing else is opened.</p>
        <div className="lr-btns">
          <span className="lr-btn">Deny</span>
          <span className="lr-btn lr-allow">Allow once</span>
        </div>
      </div>
    ),
  },
  {
    owner: "Lisa's Mac",
    pose: "/landing/pose-dash-carrying-letter.webp",
    side: "right",
    screen: (
      <div className="lr-app">
        <p className="lr-app-h">Dash</p>
        <p className="lr-msg">Lisa said yes. Sending the lab report example to Ash.</p>
        <div className="lr-bar" aria-hidden="true">
          <i />
        </div>
      </div>
    ),
  },
];

export function MacRelay({ reduce }: { reduce: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const on = useInView(ref, { amount: 0.4 });
  return (
    <div
      ref={ref}
      className={`lr${on && !reduce ? " is-on" : ""}${reduce ? " is-still" : ""}`}
      role="img"
      aria-label="Pip on Ash's Mac asks Hana's Mac for a file, Hana allows it once and it comes back, and Dash on Lisa's Mac sends Ash the lab report example."
    >
      <div className="lr-sky" aria-hidden="true">
        <span className="lr-card lr-c1">
          <b>Pip</b> Can I get Rubric.pdf?
        </span>
        <span className="lr-card lr-c2 is-yes">Hana allowed it once</span>
        <span className="lr-card lr-c3 is-file">
          <span className="lr-file" /> Rubric.pdf
        </span>
        <span className="lr-card lr-c4">
          <b>Dash</b> Lab example for Ash
        </span>
      </div>
      <ul className="lr-row">
        {STATIONS.map((s) => (
          <li key={s.owner} className={`lr-station lpc-${s.side}`}>
            <div className="lpc-unit">
              <div className="lpc-laptop">
                <div className="lpc-lid">
                  <div className="lpc-screen">{s.screen}</div>
                </div>
                <div className="lpc-base" aria-hidden="true">
                  <i />
                </div>
              </div>
              <span className="lpc-shadow" aria-hidden="true" />
              <img
                className="lpc-pose lr-pose"
                src={s.pose}
                alt=""
                width={136}
                height={136}
                loading="lazy"
                decoding="async"
              />
            </div>
            <p className="lr-owner">{s.owner}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
