import type { ComponentType } from "react";
import { AbsoluteFill, Composition, Still, useCurrentFrame } from "remotion";
import "./fonts";
import "./ui.css";
import { Preview, PREVIEW_FRAMES } from "./preview";
import { Cinetic30, CINETIC_FRAMES } from "./cinetic30";
import { Trailer, TRAILER_FRAMES } from "./trailer";
import { ApprovalCard, Bottlenecks, CourtSet, EmailThread, OrgChart, QuoteCard, TeamCards, WikiCard } from "./cards";

// One still per product card, at 1920x1080 on the app's page colour. These feed the print stack of the preview edit.
const STILLS: [string, ComponentType, number][] = [
  ["team", TeamCards, 1.45],
  ["org", () => <OrgChart />, 1],
  ["quote", () => <QuoteCard />, 1.2],
  ["approval", ApprovalCard, 1.05],
  ["court", CourtSet, 1.12],
  ["wiki", WikiCard, 1.3],
  ["email", EmailThread, 1.2],
  ["bottlenecks", Bottlenecks, 1.1],
];

function Board({ C, scale }: { C: ComponentType; scale: number }) {
  return (
    <AbsoluteFill className="stage" style={{ alignItems: "center", justifyContent: "center", background: "var(--surface-page)" }}>
      <div style={{ transform: `scale(${scale})` }}>
        <C />
      </div>
    </AbsoluteFill>
  );
}

// All the stills as one frame each, so one render writes the whole set (remotion render --sequence).
function StillSheet() {
  const f = useCurrentFrame();
  const [, C, scale] = STILLS[Math.min(f, STILLS.length - 1)];
  return <Board C={C} scale={scale} />;
}

export function Root() {
  return (
    <>
      {STILLS.map(([id, C, scale]) => (
        <Still key={id} id={`still-${id}`} component={() => <Board C={C} scale={scale} />} width={1920} height={1080} />
      ))}
      <Composition id="Trailer" component={Trailer} durationInFrames={TRAILER_FRAMES} fps={30} width={1920} height={1080} />
      <Composition id="Cinetic30" component={Cinetic30} durationInFrames={CINETIC_FRAMES} fps={30} width={1920} height={1080} />
      <Composition id="Preview" component={Preview} durationInFrames={PREVIEW_FRAMES} fps={30} width={1920} height={1080} />
      <Composition id="StillSheet" component={StillSheet} durationInFrames={STILLS.length} fps={30} width={1920} height={1080} />
    </>
  );
}
