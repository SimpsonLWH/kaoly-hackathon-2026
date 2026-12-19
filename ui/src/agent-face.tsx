import { Component, type ReactNode, useEffect, useState } from "react";
import { createVisi, Visi, type VisiStore } from "visi-react";
import { type FaceKey, type Mood, useMood } from "./agent-mood";

// A live face for an AI employee (visi-react), in the slot and size of its mascot picture. Each employee has its own figure
// in the warm tan and brown of the mascot. The face follows the employee's real state (agent-mood.ts). visi draws still
// frames when the system asks for reduced motion. Without WebGL, past the live-face budget, or on any error, the mascot
// picture shows instead.

type Look = { figure: "visitor" | "lantern" | "keeper" | "sprout"; stops: string[] };

// Crown to body. Tom keeps the bean's tan and cream; the others are its neighbours: caramel, terracotta, olive tan.
const LOOKS: Record<FaceKey, Look> = {
  tom: { figure: "visitor", stops: ["#d9ab8a", "#c08a6a", "#a8735a", "#e9d6c0", "#7a4e36"] },
  billing: { figure: "lantern", stops: ["#dcae74", "#c9934f", "#ad7a3e", "#eedcbc", "#7d5428"] },
  dispatch: { figure: "keeper", stops: ["#cf9078", "#b8735a", "#9c5d47", "#ecd5c6", "#6e3d2c"] },
  parts: { figure: "sprout", stops: ["#bfab7c", "#a99566", "#8d7a50", "#e6dcc2", "#5f5233"] },
};

// The feeling each mood shows, and the turn visi's activity for that mood gives the colours (listening +40, thinking
// -40, speaking -20 degrees). Each feeling's colours are turned back by that much first, so the face stays tan.
const MOOD_FEELING = { idle: "neutral", happy: "delighted", working: "curious", waiting: "calm", talking: "warm" } as const;
const ACTIVITY_TURN: Record<(typeof MOOD_FEELING)[Mood], number> = {
  neutral: 0,
  delighted: 0,
  curious: 40,
  calm: -40,
  warm: 20,
};

// Every feeling gets the character's colours, so a feeling visi picks while easing between two is tan too.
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

// visi drifts every colour round the wheel a little all the time; muted colours keep that drift subtle.
const MUTE = 0.45;

function makeVisi(key: FaceKey): VisiStore {
  const { figure, stops } = LOOKS[key];
  const feelings: Record<string, string[]> = {};
  for (const [f, turn] of Object.entries(ACTIVITY_TURN)) feelings[f] = stops.map((h) => turnedHex(h, turn, MUTE));
  for (const f of OTHER_FEELINGS) feelings[f] = stops.map((h) => turnedHex(h, 0, MUTE));
  return createVisi({ figure, restingMood: "neutral", spikiness: 0.15, ballWhileWorking: false, colours: { feelings } });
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
  else if (mood === "waiting") v.listen();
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
      <Visi visi={v} framing={size > 64 ? "bust" : "face"} label={label} />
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
