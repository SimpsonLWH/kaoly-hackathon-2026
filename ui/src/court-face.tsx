import { Component, type ReactNode, useState } from "react";
import { createVisi, Visi } from "visi-react";

// A visi face for one member of the court bench. Each has its own shape and a muted judicial colour.
// Without WebGL, or on any error, a plain disc with the initial shows instead.

export type BenchKey = "presidente" | "dorval" | "tribunal";

const LOOKS: Record<BenchKey, { figure: "sentinel" | "warden" | "sprout"; spikiness: number; stops: string[] }> = {
  presidente: { figure: "sentinel", spikiness: 0.05, stops: ["#a8505e", "#8c3a48", "#6e2a36", "#d9a3ab", "#4f1c26"] },
  dorval: { figure: "warden", spikiness: 0.2, stops: ["#5a6f9c", "#3f5482", "#2c3e66", "#a9b6d4", "#1d2a49"] },
  tribunal: { figure: "sprout", spikiness: 0.1, stops: ["#8a96a3", "#6b7785", "#525d6a", "#c4cbd3", "#3a434d"] },
};

const FEELINGS = ["neutral", "delighted", "curious", "calm", "warm", "unsure", "startled", "angry", "deflated", "docile", "disdainful"];

function webglOk(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Live({ who, label }: { who: BenchKey; label: string }) {
  const [v] = useState(() => {
    const { figure, spikiness, stops } = LOOKS[who];
    const feelings: Record<string, string[]> = {};
    for (const f of FEELINGS) feelings[f] = stops;
    return createVisi({ figure, restingMood: "neutral", spikiness, ballWhileWorking: false, colours: { feelings } });
  });
  return <Visi visi={v} framing="face" label={label} />;
}

export function CourtFace({ who, label, size }: { who: BenchKey; label: string; size: number }) {
  const [ok] = useState(webglOk);
  const fallback = (
    <span className="court-face-disc" style={{ background: LOOKS[who].stops[2] }} aria-label={label} role="img">
      {label.replace(/^(La |L'|Le )/, "").charAt(0)}
    </span>
  );
  return (
    <span className="court-face" style={{ width: size, height: size }}>
      {ok ? (
        <Boundary fallback={fallback}>
          <Live who={who} label={label} />
        </Boundary>
      ) : (
        fallback
      )}
    </span>
  );
}
