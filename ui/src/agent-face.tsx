import { Component, type ReactNode, useEffect, useState } from "react";
import { createVisi, Visi, type VisiStore } from "visi-react";
import { type FaceKey, type Mood, useMood } from "./agent-mood";
import "./agent-face.css";

// A live face for an AI employee (visi-react), in the slot and size of its mascot picture. Each employee has its own figure
// with its own shape and colour. The face follows the employee's real state (agent-mood.ts). visi draws still
// frames when the system asks for reduced motion. Without WebGL, past the live-face budget, or on any error, the mascot
// picture shows instead.

type Look = { figure: "sprout" | "flame" | "sentinel" | "warden" | "keeper" | "lantern"; spikiness: number; stops: string[] };

// Crown to body. Each employee has its own head shape, spikes and colour, so no two look alike: Tom a round coral head,
// Billing chaser a spiky gold drop, Dispatch a smooth teal block, Parts coordinator a green dome.
const LOOKS: Record<FaceKey, Look> = {
  tom: { figure: "sprout", spikiness: 0.15, stops: ["#ff9a6b", "#ff7a4d", "#f2603a", "#ffd2b8", "#c4462a"] },
  billing: { figure: "flame", spikiness: 0.55, stops: ["#ffd84d", "#ffc21f", "#f2a900", "#fff0b3", "#c98a00"] },
  dispatch: { figure: "sentinel", spikiness: 0.05, stops: ["#4fd6e0", "#1fb8c9", "#0f97b0", "#b8f0f2", "#0b6e86"] },
  parts: { figure: "warden", spikiness: 0.3, stops: ["#8ee07a", "#5cc94a", "#3fae3a", "#d4f5c6", "#2a7f2e"] },
  // Roles the hire vote can add: Collections assistant a violet keeper, Renewals assistant a blue lantern.
  collections: { figure: "keeper", spikiness: 0.2, stops: ["#c3a6ff", "#a07cf5", "#7f56e0", "#e6dbff", "#5a37b0"] },
  renewals: { figure: "lantern", spikiness: 0.1, stops: ["#8fb8ff", "#5f95f5", "#3a73e0", "#d6e4ff", "#2550a8"] },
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

// The role badge: a small circle in the employee's colour with a white line icon, bottom right of the face, so each face
// says who it is. Tom quotes repairs (wrench), Billing chaser chases invoices (euro coin), Dispatch books visits (calendar),
// Parts coordinator finds parts (gear). The icon moves every few seconds, faster while working (agent-face.css).
const ROLE: Record<FaceKey, { name: string; icon: ReactNode }> = {
  tom: {
    name: "wrench",
    icon: (
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    ),
  },
  billing: {
    name: "coin",
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M15 8.6a4 4 0 1 0 0 6.8M7.5 10.6h5M7.5 13.4h5" />
      </>
    ),
  },
  dispatch: { name: "calendar", icon: <path d="M4 6h16v14H4zM4 10.5h16M8.5 3.5v5M15.5 3.5v5" /> },
  parts: {
    name: "gear",
    icon: (
      <>
        <circle cx="12" cy="12" r="3" />
        <circle cx="12" cy="12" r="6.5" />
        <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
      </>
    ),
  },
  // Collections assistant chases payment (receipt), Renewals assistant renews contracts (circling arrows).
  collections: { name: "receipt", icon: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3" /> },
  renewals: { name: "renew", icon: <path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4" /> },
};

function RoleBadge({ face, size, working }: { face: FaceKey; size: number; working: boolean }) {
  const d = Math.max(14, Math.round(size * 0.34));
  const role = ROLE[face];
  return (
    <span
      className="agent-badge"
      data-role={role.name}
      data-working={working ? "" : undefined}
      aria-hidden="true"
      style={{ width: d, height: d, background: LOOKS[face].stops[2] }}
    >
      <svg
        viewBox="0 0 24 24"
        width={Math.round(d * 0.62)}
        height={Math.round(d * 0.62)}
        fill="none"
        stroke="#fff"
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {role.icon}
      </svg>
    </span>
  );
}

function LiveFace({ face, size, label, badge }: { face: FaceKey; size: number; label: string; badge: boolean }) {
  const [v] = useState(() => makeVisi(face));
  const mood = useMood(face);
  useEffect(() => apply(v, mood), [v, mood]);
  return (
    <span
      className="agent-face"
      style={{ display: "block", position: "relative", width: size, height: size, flex: "none" }}
    >
      <Visi visi={v} framing="face" label={label} />
      {badge && <RoleBadge face={face} size={size} working={mood === "working"} />}
    </span>
  );
}

/** The live face for `face`, or `fallback` (the mascot picture) when it cannot be drawn. */
export function AgentFace({
  face,
  size,
  fallback,
  label = "AI employee",
  badge = true,
}: {
  face: FaceKey;
  size: number;
  fallback: ReactNode;
  label?: string;
  /** The role badge on the face; off only where the face stands alone as decoration. */
  badge?: boolean;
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
      <LiveFace face={face} size={size} label={label} badge={badge} />
    </FaceBoundary>
  );
}

/** The employee's own colour (the face's body colour), for their name in lists. */
export function faceColor(face: FaceKey): string {
  return LOOKS[face].stops[2] as string;
}

/** A still face with its role badge: the drawn picture, no WebGL slot. For long lists where many faces show at once. */
export function StillFace({ face, size, badge = true }: { face: FaceKey; size: number; badge?: boolean }) {
  return (
    <span className="agent-still" style={{ position: "relative", display: "inline-block", width: size, height: size }} aria-hidden="true">
      <img src={`/faces/${face}.png`} alt="" width={size} height={size} style={{ display: "block", objectFit: "contain" }} />
      {badge && <RoleBadge face={face} size={size * 1.4} working={false} />}
    </span>
  );
}
