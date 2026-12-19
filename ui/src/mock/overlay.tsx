import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { agentTone } from "./agent-tone";
import { AGENT, ME } from "./data";
import { AgentMessage, AppFrame, ThreadsColumn, ThreadView } from "./shell";
import "./overlay.css";

// The teammate's-agent overlay: a calm card at the top-right of the Mac, under the menu bar, while a
// teammate's agent asks your agent something or works on your Mac. Four frames (?mock=overlay&frame=1..4);
// &cycle=1 changes frame 1's activity line twice, for the looping recording. Sample data only.

/** The OKLCH tone of an agent's mascot: same lightness and chroma, only the hue changes (see onboarding). */
const toneStyle = (slug: string) => ({ "--agent": agentTone(slug) }) as CSSProperties;

export type Teammate = { name: string; slug: string; frame: string };
export const HENRY: Teammate = { name: "Henry's AI employee", slug: "bear", frame: "Henry" };
export const PRIYA: Teammate = { name: "Priya's AI employee", slug: "fox", frame: "Priya" };

const CYCLE = [
  "Henry's AI employee is asking about Northwind",
  "Henry's AI employee is checking your calendar",
  "Henry's AI employee is reading your email",
];

export function useCycle(lines: string[], enabled: boolean): string {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const t1 = window.setTimeout(() => setI(1), 1300);
    const t2 = window.setTimeout(() => setI(2), 2600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [enabled]);
  return lines[enabled ? i : 0] ?? lines[0] ?? "";
}

/**
 * The pop-up: a thin card with the teammate's figure typing and one line saying what their agent is doing
 * right now. Nothing else: no name row, no details, no buttons. The line changes in place as the work moves on.
 */
export function AgentCard({ agent, line }: { agent: Teammate; line: string }) {
  return (
    <div className="ov-card" style={toneStyle(agent.slug)} role="status">
      <div className="ov-figure">
        <img className="ov-typist" src={`/mascots/typing/${agent.slug}.png`} alt="" />
      </div>
      {/* Keyed by the text, so each change cross-fades in. */}
      <div className="ov-line" key={line}>
        {line}
      </div>
    </div>
  );
}

/** The scene: a plain 1440×900 Mac desktop with a menu bar and a mail-like window, nothing branded. */
function Scene({ children }: { children: ReactNode }) {
  return (
    <div className="ov-scene">
      <div className="ov-menubar">
        <span className="ov-menu-strong">Mail</span>
        <span>File</span>
        <span>Edit</span>
        <span>View</span>
        <span>Window</span>
        <span className="ov-clock">Tue 9:41</span>
      </div>
      <div className="ov-window" aria-hidden="true">
        <div className="ov-titlebar">
          <i />
          <i />
          <i />
          <span>Inbox</span>
        </div>
        <div className="ov-panes">
          <div className="ov-list">
            {Array.from({ length: 7 }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: placeholder mail rows: fixed count, never reordered
              <div key={i} className={`ov-row-mail${i === 1 ? " on" : ""}`}>
                <b />
                <span />
              </div>
            ))}
          </div>
          <div className="ov-reading">
            <div className="ov-skel h1" />
            <div className="ov-skel" />
            <div className="ov-skel" />
            <div className="ov-skel short" />
            <div className="ov-skel" />
            <div className="ov-skel" />
            <div className="ov-skel w70" />
          </div>
        </div>
      </div>
      <div className="ov-slot">{children}</div>
    </div>
  );
}

/** The live web app shell (rail, Threads column, main thread) with the teammate's card inside the window, under the header. */
function WebScene({ children }: { children: ReactNode }) {
  return (
    <div className="ov-web">
      <AppFrame>
        <div className="threads" style={{ "--side-w": "300px", "--side-open-w": "300px" } as CSSProperties}>
          <ThreadsColumn activeTitle="Main thread" />
          <div className="threads-main">
            <ThreadView title="Main thread" composerPlaceholder={`Message ${AGENT}`}>
              <AgentMessage at="9:20 AM">
                <p>
                  Hi {ME.first}, I'm {AGENT}. Tell me what's on your plate and I'll start on today's most urgent work.
                </p>
              </AgentMessage>
            </ThreadView>
          </div>
        </div>
      </AppFrame>
      <div className="ov-slot-web">{children}</div>
    </div>
  );
}

export function OverlayMock({ frame }: { frame: number }) {
  const cycle = new URLSearchParams(location.search).get("cycle") === "1";
  const line = useCycle(CYCLE, cycle && frame === 1);
  switch (frame) {
    case 2:
      return (
        <Scene>
          <div className="ov-stack">
            <AgentCard agent={HENRY} line="Henry's AI employee is reading your email" />
            <AgentCard agent={PRIYA} line="Priya's AI employee is checking your calendar" />
          </div>
        </Scene>
      );
    case 3:
      return (
        <Scene>
          <AgentCard agent={HENRY} line="Henry's AI employee is using Chrome on your Mac" />
        </Scene>
      );
    case 4:
      return (
        <WebScene>
          <AgentCard agent={HENRY} line="Henry's AI employee is asking about Northwind" />
        </WebScene>
      );
    default:
      return (
        <Scene>
          <AgentCard agent={HENRY} line={line} />
        </Scene>
      );
  }
}
