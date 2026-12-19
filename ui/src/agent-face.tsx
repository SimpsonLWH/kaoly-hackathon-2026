import { Component, type ReactNode, useEffect, useState } from "react";
import { createVisi, Visi, type VisiStore } from "visi-react";
import { type FaceKey, type Mood, useMood } from "./agent-mood";
import "./agent-face.css";

// A live face for an AI employee (visi-react), in the slot and size of its mascot picture. Each employee has its own figure
// with its own shape and colour. The face follows the employee's real state (agent-mood.ts). visi draws still
// frames when the system asks for reduced motion. Without WebGL, past the live-face budget, or on any error, the mascot
// picture shows instead.

type Look = { figure: "sprout" | "flame" | "sentinel" | "warden"; spikiness: number; stops: string[] };

// Crown to body. Each employee has its own head shape, spikes and colour, so no two look alike: Tom a round coral head,
// Billing chaser a spiky gold drop, Dispatch a smooth teal block, Parts coordinator a green dome.
const LOOKS: Record<FaceKey, Look> = {
  tom: { figure: "sprout", spikiness: 0.15, stops: ["#ff9a6b", "#ff7a4d", "#f2603a", "#ffd2b8", "#c4462a"] },
  billing: { figure: "flame", spikiness: 0.55, stops: ["#ffd84d", "#ffc21f", "#f2a900", "#fff0b3", "#c98a00"] },
  dispatch: { figure: "sentinel", spikiness: 0.05, stops: ["#4fd6e0", "#1fb8c9", "#0f97b0", "#b8f0f2", "#0b6e86"] },
  parts: { figure: "warden", spikiness: 0.3, stops: ["#8ee07a", "#5cc94a", "#3fae3a", "#d4f5c6", "#2a7f2e"] },
};

// The feeling each mood shows, and the turn visi's activity for that mood gives the colours (listening +40, thinking
// -40, speaking -20 degrees). Each feeling's colours are turned back by that much first, so the face keeps its colour.
const MOOD_FEELING = { idle: "neutral", happy: "delighted", working: "curious", waiting: "calm", talking: "warm", listening: "calm" } as const;
const ACTIVITY_TURN: Record<(typeof MOOD_FEELING)[Mood], number> = {
  neutral: 0,
  delighted: 0,
  curious: 40,
  calm: -40,
  warm: 20,
};

// Every feeling gets the character's colours, so a feeling visi picks while easing between two keeps the colour too.
const OTHER_FEELINGS = ["unsure", "startled", "angry", "deflated", "docile", "disdainful"] as const;

/** A hex colour turned round the YIQ wheel by `degrees`, as visi turns colours, and its saturation lowered by `mute`. */
function turnedHex(hex: string, degrees: number, mute: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const i = (0.596 * r - 0.274 * g - 0.322 * b) * (1 - mute);
  const q = (0.211 * r - 0.523 * g + 0.312 * b) * (1 - mute);
  const a = (degrees * Math.PI) / 180;
  const i2 = Math.cos(a) * i - Math.sin(a) * q;
  const q2 = Math.sin(a) * i + Math.cos(a) * q;
  const c = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${c(y + 0.956 * i2 + 0.621 * q2)}${c(y - 0.272 * i2 - 0.647 * q2)}${c(y - 1.106 * i2 + 1.703 * q2)}`;
}

// visi drifts every colour round the wheel a little all the time; a little muting keeps the drift from reading as a new colour.
const MUTE = 0.1;

function makeVisi(key: FaceKey): VisiStore {
  const { figure, spikiness, stops } = LOOKS[key];
  const feelings: Record<string, string[]> = {};
  for (const [f, turn] of Object.entries(ACTIVITY_TURN)) feelings[f] = stops.map((h) => turnedHex(h, turn, MUTE));
  for (const f of OTHER_FEELINGS) feelings[f] = stops.map((h) => turnedHex(h, 0, MUTE));
  return createVisi({ figure, restingMood: "neutral", spikiness, ballWhileWorking: false, colours: { feelings } });
}

// Each face holds a WebGL context and browsers keep about 16, so only this many faces are live at once.
const LIVE_BUDGET = 10;
let live = 0;

let webgl: boolean | undefined;
function hasWebGL(): boolean {
  if (webgl === undefined) {
    try {
      const gl = document.createElement("canvas").getContext("webgl");
      webgl = Boolean(gl);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

function apply(v: VisiStore, mood: Mood): void {
  const feeling = MOOD_FEELING[mood];
  if (mood === "talking") v.speak();
  else if (mood === "working") v.think();
  else if (mood === "waiting" || mood === "listening") v.listen();
  else v.idle();
  if (mood === "idle") v.feel(null);
  else if (mood === "happy") v.feel(feeling, { hold: 2.5 });
  else v.feel(feeling, { settleMotion: true });
}

class FaceBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    // The mascot picture shows instead; nothing else depends on the face.
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function LiveFace({ face, size, label }: { face: FaceKey; size: number; label: string }) {
  const [v] = useState(() => makeVisi(face));
  const mood = useMood(face);
  useEffect(() => apply(v, mood), [v, mood]);
  return (
    <span className="agent-face" style={{ display: "block", width: size, height: size, flex: "none" }}>
      <Visi visi={v} framing="face" label={label} />
    </span>
  );
}

/** The live face for `face`, or `fallback` (the mascot picture) when it cannot be drawn. */
export function AgentFace({
  face,
  size,
  fallback,
  label = "AI employee",
}: {
  face: FaceKey;
  size: number;
  fallback: ReactNode;
  label?: string;
}) {
  const [slot, setSlot] = useState(false);
  useEffect(() => {
    if (!hasWebGL() || live >= LIVE_BUDGET) return;
    live += 1;
    setSlot(true);
    return () => {
      live -= 1;
    };
  }, []);
  if (!slot) return <>{fallback}</>;
  return (
    <FaceBoundary fallback={fallback}>
      <LiveFace face={face} size={size} label={label} />
    </FaceBoundary>
  );
}
