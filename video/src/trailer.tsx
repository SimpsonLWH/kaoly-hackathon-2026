import type React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Camera } from "./kit/camera";
import { ease } from "./kit/motion";
import { FACE_COLOR, StillFace } from "./face";
import { billEverything, counter, eur, fact, n, parts, waiting } from "./data";
import { ApprovalCard, CourtPiece, PIECES } from "./cards";
import { OrgChart, QuoteScene } from "./preview";
import { EmailScene, Grain, Letters, Shot } from "./cinetic30";
import snap from "../data/snapshot.json";

// 30-second trailer: hook, twelve feature beats on the music's beat grid, end card. Motion Library moves: one fixed
// caption line with a swapping word (rhythm), small type in negative space, data beats, confirmation pops, push-ins,
// whips, a breath beat before the end card. Every number comes from data/snapshot.json.

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const BPM = 105;
const B = (k: number) => Math.round((k * 60 * 30) / BPM);
const MUSIC_START_S = 0.16 + 17 * (60 / BPM);
const HOOK = B(4);
const BEAT = 60; // 3.5 beats per feature
const END = B(46);
const dispatchApi = (snap as unknown as { api: Record<string, any> }).api;

function usePop(at: number, damping = 10) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - at, fps, config: { damping, mass: 0.6 } });
}

function Big({ children, size = 120, at = 4 }: { children: React.ReactNode; size?: number; at?: number }) {
  const s = usePop(at, 14);
  return <div style={{ font: `600 ${size}px/1.05 var(--font)`, letterSpacing: "-0.02em", opacity: Math.min(1, s), transform: `translateY(${(1 - s) * 50}px)`, fontVariantNumeric: "tabular-nums", textAlign: "center" }}>{children}</div>;
}
function Sub({ children, at = 14 }: { children: React.ReactNode; at?: number }) {
  const s = usePop(at, 16);
  return <div style={{ font: "500 40px/1.2 var(--font)", color: "var(--text-secondary)", opacity: Math.min(1, s), transform: `translateY(${(1 - s) * 20}px)`, textAlign: "center", marginTop: 18 }}>{children}</div>;
}
const Center = ({ children }: { children: React.ReactNode }) => <AbsoluteFill className="stage" style={{ alignItems: "center", justifyContent: "center", background: "transparent" }}>{children}</AbsoluteFill>;
const Ahead = ({ by, children }: { by: number; children: React.ReactNode }) => <Sequence from={-by} layout="none">{children}</Sequence>;

function Team() {
  const f = useCurrentFrame();
  const faces = ["tom", "billing", "dispatch", "parts"] as const;
  return (
    <Center>
      <div style={{ display: "flex", gap: 60 }}>
        {faces.map((k, i) => {
          const s = usePop(2 + i * 5, 9);
          return <div key={k} style={{ transform: `translateY(${(1 - s) * 120}px) scale(${s})` }}><StillFace face={k} size={220} t={f / 30} /></div>;
        })}
      </div>
    </Center>
  );
}

function Org() {
  return (
    <AbsoluteFill className="stage" style={{ alignItems: "center", justifyContent: "center", background: "transparent" }}>
      <div style={{ transform: "scale(1.05)" }}>
        <Ahead by={40}>
          <OrgChart hireAt={72} />
        </Ahead>
      </div>
    </AbsoluteFill>
  );
}

function Quote() {
  return (
    <Ahead by={72}>
      <QuoteScene />
    </Ahead>
  );
}

function Email() {
  return (
    <Ahead by={36}>
      <EmailScene />
    </Ahead>
  );
}

const SAID = "€1.94M is already billed and overdue.";
function Voice() {
  const f = useCurrentFrame();
  const s = usePop(0, 11);
  const typed = Math.round(interpolate(f, [14, 50], [0, SAID.length], clamp));
  return (
    <Center>
      <div className="card" style={{ width: 760, padding: 40, borderRadius: 32, display: "flex", flexDirection: "column", alignItems: "center", gap: 22, transform: `scale(${0.85 + 0.15 * Math.min(1, s)})`, opacity: Math.min(1, s) }}>
        <div style={{ transform: `scale(${1 + 0.04 * Math.abs(Math.sin(f / 3))})` }}>
          <StillFace face="billing" size={170} t={f / 30} />
        </div>
        <div style={{ font: "600 36px/1 var(--font)" }}>Billing chaser</div>
        <div style={{ font: "400 22px/1 var(--font)", color: "var(--text-tertiary)" }}>Voice call · Gabe</div>
        <div style={{ display: "flex", gap: 6, height: 60, alignItems: "center" }}>
          {Array.from({ length: 24 }, (_, i) => (
            <span key={i} style={{ width: 8, borderRadius: 4, background: FACE_COLOR.billing, height: 10 + 46 * Math.abs(Math.sin(f / 2.5 + i * 0.7)) * (0.4 + 0.6 * Math.abs(Math.sin(i * 1.3))) }} />
          ))}
        </div>
        <div style={{ font: "400 28px/1.3 var(--font)", minHeight: 40 }}>{SAID.slice(0, typed)}</div>
      </div>
    </Center>
  );
}

function Billing() {
  const f = useCurrentFrame();
  const v = Math.round(interpolate(f, [4, 30], [0, 484], { ...clamp, easing: ease.out }));
  return (
    <Center>
      <Big size={170}>{n(v)} visits</Big>
      <Sub>never invoiced · {/€[\d,]+\.\d\d/.exec(billEverything.finding)?.[0]} excl. VAT</Sub>
    </Center>
  );
}

function Dispatch() {
  const f = useCurrentFrame();
  const groups = dispatchApi.dispatch?.double_bookings?.groups as number | undefined;
  return (
    <Center>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(10, 56px)", gap: 10, marginBottom: 40 }}>
        {Array.from({ length: 40 }, (_, i) => {
          const hot = i % 3 === 0 && i < 30;
          const on = interpolate(f, [2 + i * 0.6, 8 + i * 0.6], [0, 1], clamp);
          return <span key={i} style={{ height: 56, borderRadius: 12, background: hot && f > 26 ? "#f6dcd6" : "var(--surface-raised)", border: hot && f > 26 ? "2px solid #c4462a" : "1px solid var(--line-hover)", opacity: on, transform: `scale(${0.6 + 0.4 * on})` }} />;
        })}
      </div>
      <Big size={96} at={18}>{groups ?? 20} double bookings found</Big>
    </Center>
  );
}

function Parts() {
  return (
    <Center>
      <StillFace face="parts" size={150} />
      <div style={{ height: 30 }} />
      <Big size={130} at={6}>{parts.inStock} parts</Big>
      <Sub at={16}>already in the building · {parts.awaiting} jobs were waiting</Sub>
    </Center>
  );
}

function DeadQuotes() {
  const f = useCurrentFrame();
  const swap = f >= 30;
  const s = usePop(30, 10);
  return (
    <Center>
      {!swap ? (
        <>
          <Big size={130}>{waiting.count} quotes never sent</Big>
          <Sub>{eur(waiting.totalCents)} face value</Sub>
        </>
      ) : (
        <div style={{ transform: `scale(${0.8 + 0.2 * Math.min(1, s)}) translateY(${(1 - s) * 80}px)` }}>
          <ApprovalCard />
        </div>
      )}
    </Center>
  );
}

function Brain() {
  const f = useCurrentFrame();
  const strike = interpolate(f, [20, 32], [0, 1], { ...clamp, easing: ease.out });
  const data = usePop(30, 12);
  return (
    <Center>
      <div style={{ position: "relative", font: "italic 400 80px/1.1 Georgia, serif" }}>
        “We bill everything.”
        <span style={{ position: "absolute", left: 0, top: "52%", height: 8, width: `${strike * 100}%`, background: "#c4462a", borderRadius: 4 }} />
      </div>
      <div style={{ marginTop: 40, opacity: Math.min(1, data), transform: `translateY(${(1 - data) * 30}px)`, font: "600 52px/1.2 var(--font)" }}>
        Data: 484 visits with no invoice
      </div>
    </Center>
  );
}

function Court() {
  const f = useCurrentFrame();
  return (
    <Center>
      <div style={{ display: "flex", gap: 30 }}>
        {PIECES.slice(2, 5).map((p, i) => {
          const at = 2 + i * 8;
          const k = interpolate(f, [at, at + 5, at + 8], [1.8, 0.95, 1], clamp);
          return <CourtPiece key={p.n} p={p} width={440} style={{ opacity: f >= at ? 1 : 0, transform: `scale(${k}) rotate(${[-3, 1, 3][i]}deg)` }} />;
        })}
      </div>
    </Center>
  );
}

function Counter() {
  const f = useCurrentFrame();
  const v = interpolate(f, [4, 40], [0, counter.pipelineCents], { ...clamp, easing: ease.out });
  return (
    <Center>
      <div style={{ font: "500 40px/1 var(--font)", color: "var(--text-secondary)", marginBottom: 24 }}>Quotes approved</div>
      <Big size={180} at={0}>{eur(Math.round(v))}</Big>
    </Center>
  );
}

const FEATURES: [string, () => React.ReactElement][] = [
  ["4 AI employees", Team],
  ["Hire for the gap", Org],
  ["Quotes in seconds", Quote],
  ["Real email", Email],
  ["Talk to your team", Voice],
  ["Money nobody billed", Billing],
  ["Scheduling", Dispatch],
  ["Parts found", Parts],
  ["Dead quotes revived", DeadQuotes],
  ["The truth in the data", Brain],
  ["Built for the court plan", Court],
  ["Every euro tracked", Counter],
];

// One fixed caption line, top centre, where only the words change (Motion Library: fixed line, one swapping word).
function Caption({ text }: { text: string }) {
  const f = useCurrentFrame();
  const s = interpolate(f, [0, 6], [0, 1], { ...clamp, easing: ease.out });
  return (
    <AbsoluteFill style={{ alignItems: "center", pointerEvents: "none" }}>
      <div className="stage" style={{ marginTop: 56, padding: "12px 26px", borderRadius: 999, background: "var(--text-primary)", color: "var(--text-on-primary)", font: "600 34px/1 var(--font)", opacity: s, transform: `translateY(${(1 - s) * -16}px)` }}>{text}</div>
    </AbsoluteFill>
  );
}

function Hook() {
  return (
    <Center>
      <Letters text="Brévane can't hire anyone." start={0} focus={{ from: 8, to: 13, at: 36 }} />
    </Center>
  );
}

function EndCard() {
  const f = useCurrentFrame();
  const swap = 46;
  const s = usePop(swap, 10);
  const sign = interpolate(f, [swap + 14, swap + 24], [0, 1], clamp);
  return (
    <Center>
      {f < swap - 4 ? (
        <Letters text="So it hires software." start={0} />
      ) : (
        <>
          <div style={{ font: "600 96px/1.1 var(--font)", letterSpacing: "-0.02em", textAlign: "center", transform: `scale(${0.7 + 0.3 * Math.min(1.2, s)})`, opacity: Math.min(1, s) }}>Come see Ash and Lewis<br />to see more.</div>
          <div style={{ marginTop: 36, font: "500 32px/1 var(--font)", color: "var(--text-secondary)", opacity: sign }}>Team Edina · kaoly-brevane.vercel.app</div>
        </>
      )}
    </Center>
  );
}

const click = (from: number, vol = 0.6) => (
  <Sequence from={from} durationInFrames={20}>
    <Audio src={staticFile("audio/click.wav")} volume={vol} />
  </Sequence>
);

export const TRAILER_FRAMES = 900;

export function Trailer() {
  const f = useCurrentFrame();
  const breath = END + 42;
  const musicVol = interpolate(f, [0, 8, breath - 10, breath - 2, breath + 2, 880, 900], [0, 0.65, 0.65, 0.25, 0.7, 0.6, 0], clamp);
  return (
    <AbsoluteFill style={{ background: "#FDFDFC" }}>
      <Sequence durationInFrames={HOOK}>
        <Shot dur={HOOK} whipIn={false}>
          <Camera keys={[{ f: 0, zoom: 1.15, ry: -6 }, { f: HOOK, zoom: 1, ry: 3, curve: ease.glide }]}>
            <Hook />
          </Camera>
        </Shot>
      </Sequence>
      {FEATURES.map(([cap, C], i) => {
        const from = HOOK + i * BEAT;
        const dir = i % 2 ? 1 : -1;
        return (
          <Sequence key={cap} from={from} durationInFrames={BEAT}>
            <Shot dur={BEAT}>
              <Camera keys={[{ f: 0, zoom: 1.1, ry: 5 * dir, x: 30 * dir }, { f: 14, zoom: 1, ry: 0, x: 0, curve: ease.out }, { f: BEAT, zoom: 1.06, ry: -3 * dir, rx: 1.5, curve: ease.glide }]}>
                <C />
              </Camera>
              <Caption text={cap} />
            </Shot>
          </Sequence>
        );
      })}
      <Sequence from={END} durationInFrames={900 - END}>
        <Shot dur={900 - END} whipOut={false}>
          <Camera keys={[{ f: 0, zoom: 1.12, ry: -5 }, { f: 46, zoom: 1.02, ry: 0, curve: ease.out }, { f: 111, zoom: 1, curve: ease.out }]}>
            <EndCard />
          </Camera>
        </Shot>
      </Sequence>
      <Grain />
      <Audio src={staticFile("audio/music.mp3")} startFrom={Math.round(MUSIC_START_S * 30)} volume={musicVol} />
      {FEATURES.map((_, i) => click(HOOK + i * BEAT, 0.35))}
      {click(HOOK + 2 * BEAT + 45, 0.9)}
      {click(breath, 1)}
    </AbsoluteFill>
  );
}
