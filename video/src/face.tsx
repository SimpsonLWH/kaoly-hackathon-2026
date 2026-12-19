import type { ReactNode } from "react";
import { Img, staticFile } from "remotion";

// Still faces with role badges, copied from ui/src/agent-face.tsx (StillFace + RoleBadge). WebGL faces do not render
// headless, so the video uses the drawn snapshots in ui/public/faces.
export type FaceKey = "tom" | "billing" | "dispatch" | "parts";

export const FACE_OF: Record<string, FaceKey> = {
  emp_tom_01: "tom",
  emp_billing_01: "billing",
  emp_dispatch_01: "dispatch",
  emp_parts_01: "parts",
};

// Body colour of each face (LOOKS[face].stops[2] in agent-face.tsx).
export const FACE_COLOR: Record<FaceKey, string> = { tom: "#f2603a", billing: "#f2a900", dispatch: "#0f97b0", parts: "#3fae3a" };

const ICON: Record<FaceKey, ReactNode> = {
  tom: <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />,
  billing: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15 8.6a4 4 0 1 0 0 6.8M7.5 10.6h5M7.5 13.4h5" />
    </>
  ),
  dispatch: <path d="M4 6h16v14H4zM4 10.5h16M8.5 3.5v5M15.5 3.5v5" />,
  parts: (
    <>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="6.5" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
    </>
  ),
};

// The idle move of each badge icon (agent-face.css keyframes), as a transform for time t in seconds. One beat per `period`.
export function badgeMove(face: FaceKey, t: number, period = 1.6): string {
  const p = (t % period) / period;
  const seg = (a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));
  if (face === "tom") {
    const k = [0, -22, 18, -10, 0];
    const i = Math.min(3, Math.floor(seg(0.7, 0.94) * 4));
    const f = seg(0.7, 0.94) * 4 - i;
    return `rotate(${p < 0.7 ? 0 : k[i] + (k[i + 1] - k[i]) * f}deg)`;
  }
  if (face === "billing") return `rotateY(${360 * seg(0.6, 1)}deg)`;
  if (face === "dispatch") return `rotateX(${80 * Math.sin(Math.PI * seg(0.6, 0.95))}deg)`;
  return `rotate(${180 * seg(0.5, 1)}deg)`;
}

export function RoleBadge({ face, size, spin = 0, move }: { face: FaceKey; size: number; spin?: number; move?: string }) {
  const d = Math.max(14, Math.round(size * 0.34));
  return (
    <span className="agent-badge" style={{ width: d, height: d, background: FACE_COLOR[face] }}>
      <svg viewBox="0 0 24 24" width={Math.round(d * 0.62)} height={Math.round(d * 0.62)} fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" style={{ transform: move ?? `rotate(${spin}deg)`, transformOrigin: face === "dispatch" ? "50% 20%" : "50% 50%" }}>
        {ICON[face]}
      </svg>
    </span>
  );
}

export function StillFace({ face, size, spin, t }: { face: FaceKey; size: number; spin?: number; t?: number }) {
  const bob = t === undefined ? 0 : Math.sin(t * 2.4 + face.length) * size * 0.04;
  return (
    <span style={{ position: "relative", display: "inline-block", width: size, height: size, flex: "none", perspective: 60 }}>
      <Img src={staticFile(`faces/${face}.png`)} width={size} height={size} style={{ display: "block", objectFit: "contain", transform: `translateY(${bob}px)` }} />
      <RoleBadge face={face} size={size * 1.4} spin={spin} move={t === undefined ? undefined : badgeMove(face, t)} />
    </span>
  );
}
