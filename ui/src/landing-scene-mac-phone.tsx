// The Mac scene on a phone: a short vertical story of three cards. Ash's chat (the app's real thread view), Hana's screen
// (a close-up of its top right, with Hana's own tap on Allow once), then Ash's chat again with the file. Pip hops between
// the cards. Each card reveals as it scrolls in; reduced motion shows the finished state.

import { ConvexProvider } from "./backend/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ThreadDataProvider } from "./data/thread-source";
import { Job } from "./job";
import { ASK_MSG, DONE_MSG, FileIcon, NAME, PIP_MASCOT, REPLY_MSG, sceneFake } from "./landing-scene-mac";
import { macThreadSource } from "./mock/mac-scene-thread";
import type { Message } from "./types";
import "./landing-scene-mac-phone.css";
import { MacWindowBar } from "./landing-iphone";
import { usePhone } from "./landing-sequence";

const noop = () => undefined;

/** Shows its children once they scroll into view; with reduced motion they show at once. */
function Reveal({ reduce, className, children }: { reduce: boolean; className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(reduce);
  useEffect(() => {
    if (reduce) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setOn(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduce]);
  return (
    <div ref={ref} className={`${className}${on ? " is-in" : ""}`}>
      {children}
    </div>
  );
}

/** Ash's thread, from the app's own Job view with the scene's mock messages. */
function ChatStep({ reduce, id, messages }: { reduce: boolean; id: string; messages: Message[] }) {
  const phone = usePhone();
  return (
    <Reveal reduce={reduce} className="lpp-step">
      <p className="lpp-tag">{phone ? "Ash's Mac" : "Ash"}</p>
      <div className="lpp-chat">
        <MacWindowBar title="Kaoly" />
        <ConvexProvider client={sceneFake.client}>
          <ThreadDataProvider value={macThreadSource(messages)}>
            <div className="threads-main">
              <Job id={id} me="ash" sidebar={{ collapsed: true, toggle: noop }} />
            </div>
          </ThreadDataProvider>
        </ConvexProvider>
      </div>
    </Reveal>
  );
}

/** Hana's screen, cropped to its top right: the menu bar, the request banner with Hana's tap, the working pill and glow, and a Finder row. */
function HanaStep({ reduce }: { reduce: boolean }) {
  return (
    <Reveal reduce={reduce} className="lpp-step">
      <p className="lpp-tag">Hana's Mac</p>
      <div className="lpp-screen">
        <div className="lpp-menubar" aria-hidden="true">
          <span>Finder</span>
          <span>Fri 13 Nov 9:41</span>
        </div>
        <div className="lpp-banner">
          <img src={PIP_MASCOT} width={36} height={36} alt="" />
          <div className="lpp-banner-text">
            <p>
              <b>{NAME}</b> wants to find one file on your Mac: Genetics practical rubric
            </p>
            <div className="lpp-actions">
              <span className="lpp-btn">Deny</span>
              <span className="lpp-allow">
                <span className="lpp-btn is-primary">Allow once</span>
                <svg className="lpp-cursor" width="22" height="22" viewBox="0 0 20 20" aria-hidden="true">
                  <path
                    d="M2 1.5 L2 15.5 L5.8 12 L8.4 18 L10.8 17 L8.2 11.2 L13.4 11.2 Z"
                    fill="#1c1c1e"
                    stroke="#fff"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </div>
          </div>
        </div>
        <div className="lpp-glow" aria-hidden="true" />
        <div className="lpp-pill">
          <img src={PIP_MASCOT} width={16} height={16} alt="" aria-hidden="true" />
          <span>{NAME} is working</span>
          <span className="lpp-stop">Stop</span>
        </div>
        <div className="lpp-finder" aria-hidden="true">
          <div className="lpp-row">
            <FileIcon kind="txt" />
            <span>Genetics practical notes</span>
          </div>
          <div className="lpp-row is-picked">
            <FileIcon kind="pdf" />
            <span>Genetics practical rubric.pdf</span>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

export function PhoneMacStory({ reduce }: { reduce: boolean }) {
  return (
    <section className="lp-section lpp" aria-label="Your AI employee on a friend's Mac">
      <h2 className="lp-h2 lpp-head">Your AI employee can reach a friend's Mac.</h2>
      <div className="lpp-story">
        <ChatStep reduce={reduce} id="t-hana-1" messages={[ASK_MSG, REPLY_MSG]} />
        <Reveal reduce={reduce} className="lpp-gap">
          <img className="lpp-pip lpp-pip-l" src={PIP_MASCOT} width={44} height={44} alt="" />
        </Reveal>
        <HanaStep reduce={reduce} />
        <Reveal reduce={reduce} className="lpp-gap">
          <img className="lpp-pip lpp-pip-r" src={PIP_MASCOT} width={44} height={44} alt="" />
        </Reveal>
        <ChatStep reduce={reduce} id="t-hana-2" messages={[ASK_MSG, REPLY_MSG, DONE_MSG]} />
      </div>
    </section>
  );
}
