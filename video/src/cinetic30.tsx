import type React from "react";
import { AbsoluteFill, Audio, Sequence, getInputProps, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Camera } from "./kit/camera";
import { ease } from "./kit/motion";
import { FACE_COLOR, StillFace } from "./face";
import { eur, quote } from "./data";
import { QuoteScene, Sweep, TeamHireCaptions, TeamHireScene } from "./preview";

// The 30-second cut, all Remotion, built with the Cinetic kit's camera and motion curves (src/kit, MIT). Script, one line per shot:
// Brévane can't hire anyone. / Four AI employees join; the parts gap gets a hire. / Tom turns a freezer request into
// a €250.42 quote a person approves. / The quote goes out on the same email thread, PDF attached. / €250 a month each.
// / So it hires software.

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const REPLY = `Here is your quote. The total excluding VAT is ${eur(quote.valueCents)}. To accept, reply “I accept”.`;

export function EmailScene({ frozen = false }: { frozen?: boolean }) {
  const live = useCurrentFrame();
  const f = frozen ? LEAD * 2 : live;
  const { fps } = useVideoConfig();
  const win = spring({ frame: f - 2, fps, config: { damping: 12 } });
  const cc = spring({ frame: f - 18, fps, config: { damping: 8 } });
  const reply = spring({ frame: f - 40, fps, config: { damping: 11 } });
  const typed = Math.round(interpolate(f, [44, 80], [0, REPLY.length], clamp));
  const pdf = spring({ frame: f - 84, fps, config: { damping: 8 } });
  const sent = spring({ frame: f - 98, fps, config: { damping: 10 } });
  const row = { display: "flex", gap: 14, font: "400 22px/1.4 var(--font)", color: "var(--text-secondary)" } as const;
  return (
    <AbsoluteFill className="stage" style={{ alignItems: "center", justifyContent: "center" }}>
      <div className="card" style={{ position: "relative", width: 1300, padding: "36px 48px", borderRadius: 28, opacity: Math.min(1, win), transform: `translateY(${(1 - win) * 60}px)`, overflow: "hidden" }}>
        <Sweep at={86} width={1300} />
        <div style={{ font: "600 36px/1.2 var(--font)" }}>Repair quote please</div>
        <div style={{ ...row, marginTop: 14 }}>
          <span style={{ width: 60 }}>Cc</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "4px 14px 4px 6px", borderRadius: 999, background: `color-mix(in srgb, ${FACE_COLOR.tom} 12%, #fff)`, color: "var(--text-primary)", fontWeight: 500, transform: `scale(${cc})`, transformOrigin: "left center" }}>
            <StillFace face="tom" size={30} /> tom@brevane.pemblo.com
          </span>
        </div>
        <div style={{ display: "flex", gap: 20, padding: "24px 0", borderBottom: "1px solid var(--line-hairline)", marginTop: 18, borderTop: "1px solid var(--line-hairline)" }}>
          <span style={{ width: 60, height: 60, borderRadius: 99, background: "var(--surface-raised)", display: "grid", placeItems: "center", font: "600 24px var(--font)", flex: "none" }}>C</span>
          <div>
            <div style={{ font: "600 24px/1.2 var(--font)" }}>Customer</div>
            <div style={{ font: "400 24px/1.45 var(--font)", color: "var(--text-secondary)", marginTop: 6 }}>{quote.request}</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 20, paddingTop: 24, opacity: reply, transform: `translateY(${(1 - reply) * 40}px)` }}>
          <StillFace face="tom" size={60} t={f / 30} />
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ font: "600 24px/1.2 var(--font)" }}>Tom</span>
              <span style={{ font: "400 19px/1.2 var(--font)", color: "var(--text-tertiary)" }}>Reply on the same thread</span>
            </div>
            <div style={{ font: "400 24px/1.45 var(--font)", color: "var(--text-primary)", marginTop: 6, minHeight: 70 }}>
              {REPLY.slice(0, typed)}
              {typed < REPLY.length && <span style={{ opacity: Math.floor(f / 6) % 2 ? 0 : 1 }}>|</span>}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 18 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 18px", borderRadius: 14, border: "1px solid var(--line-hover)", background: "#fff", transform: `scale(${pdf})`, transformOrigin: "left center", boxShadow: "0 6px 18px rgb(0 0 0 / 0.08)" }}>
                <span style={{ width: 40, height: 48, borderRadius: 6, background: "#c4462a", color: "#fff", display: "grid", placeItems: "center", font: "700 13px var(--font)" }}>PDF</span>
                <div>
                  <div style={{ font: "600 20px/1.2 var(--font)" }}>Repair quote</div>
                  <div style={{ font: "400 17px/1.2 var(--font)", color: "var(--text-tertiary)" }}>{eur(quote.valueCents)} excl. VAT</div>
                </div>
              </div>
              <span className="chip" style={{ fontSize: 19, background: "#dcefdc", color: "#22662e", opacity: sent, transform: `translateX(${(1 - sent) * -16}px)` }}>✓ Sent by email</span>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

// Kinetic type on paper: letters rise in a fast stagger, with a blur that clears and a slight overshoot on landing.
export function Letters({ text, start, size = 104, weight = 500, stagger = 1.1, focus }: { text: string; start: number; size?: number; weight?: number; stagger?: number; focus?: { from: number; to: number; at: number } }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", font: `${weight} ${size}px/1.1 var(--font)`, letterSpacing: "-0.02em", color: "var(--text-primary)", whiteSpace: "pre" }}>
      {[...text].map((ch, i) => {
        const s = spring({ frame: f - start - i * stagger, fps, config: { damping: 11, mass: 0.6 } });
        const k = Math.min(1, s);
        const inFocus = focus && i >= focus.from && i < focus.to;
        const soft = inFocus ? interpolate(f, [focus.at, focus.at + 10], [1, 0], clamp) : 0;
        const lift = inFocus ? interpolate(f, [focus.at, focus.at + 4, focus.at + 12], [0, -10, 0], clamp) : 0;
        return (
          <span key={i} style={{ display: "inline-block", opacity: k * (1 - 0.45 * soft), color: inFocus && f >= focus.at ? FACE_COLOR.tom : undefined, transform: `translateY(${(1 - s) * size * 0.6 + lift}px) rotate(${(1 - k) * 8}deg) scale(${1 + 0.06 * soft})`, filter: `blur(${(1 - k) * 10 + soft * 5}px)` }}>
            {ch}
          </span>
        );
      })}
    </div>
  );
}

function OpeningScene() {
  const f = useCurrentFrame();
  const out = interpolate(f, [90, 103], [0, 1], clamp);
  return (
    <AbsoluteFill className="stage" style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ opacity: 1 - out, transform: `translateY(${-out * 30}px)`, filter: `blur(${out * 6}px)` }}>
        <Letters text="Brévane can't hire anyone." start={0} focus={{ from: 8, to: 13, at: 52 }} />
      </div>
    </AbsoluteFill>
  );
}

function ClosingScene({ hit }: { hit: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const faces = ["tom", "billing", "dispatch", "parts"] as const;
  const punch = f >= hit ? 1 + 0.22 * Math.exp(-(f - hit) / 5) * Math.cos((f - hit) * 0.7) : 1;
  const ring = interpolate(f, [hit, hit + 20], [0, 1], clamp);
  const sign = interpolate(f, [hit + 2, hit + 14], [0, 1], clamp);
  return (
    <AbsoluteFill className="stage" style={{ alignItems: "center", justifyContent: "center", gap: 44 }}>
      <Letters text="So it hires software." start={2} />
      <div style={{ position: "relative", display: "flex", gap: 26, transform: `scale(${punch})` }}>
        {f >= hit && ring < 1 && <span style={{ position: "absolute", left: "50%", top: "50%", width: 600 * ring + 100, height: 600 * ring + 100, marginLeft: -(300 * ring + 50), marginTop: -(300 * ring + 50), borderRadius: 999, border: "3px solid var(--text-primary)", opacity: 1 - ring }} />}
        {faces.map((k, i) => {
          const s = spring({ frame: f - 24 - i * 3, fps, config: { damping: 16 } });
          return (
            <div key={k} style={{ opacity: Math.min(1, s), transform: `translateY(${(1 - s) * 40}px) scale(${0.7 + 0.3 * s})` }}>
              <StillFace face={k} size={84} t={f / 30} />
            </div>
          );
        })}
      </div>
      <div style={{ font: "500 32px/1 var(--font)", color: "var(--text-secondary)", opacity: sign, transform: `translateY(${(1 - sign) * 12}px)` }}>Team Edina · kaoly-brevane.vercel.app</div>
    </AbsoluteFill>
  );
}

function PriceScene() {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const faces = ["tom", "billing", "dispatch", "parts"] as const;
  const l1 = spring({ frame: f - 17, fps, config: { damping: 12 } });
  const l2 = spring({ frame: f - 34, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill className="stage" style={{ alignItems: "center", justifyContent: "center", gap: 40 }}>
      <div style={{ display: "flex", gap: 34 }}>
        {faces.map((k, i) => {
          const s = spring({ frame: f - i * 4, fps, config: { damping: 16 } });
          return (
            <div key={k} style={{ transform: `translateY(${(1 - s) * 60}px) scale(${s})` }}>
              <StillFace face={k} size={120} t={f / 30} />
            </div>
          );
        })}
      </div>
      <div style={{ font: "600 64px/1.1 var(--font)", opacity: l1, transform: `translateY(${(1 - l1) * 20}px)` }}>€250/month per software subscription</div>
      <div style={{ font: "500 34px/1.2 var(--font)", color: "var(--text-secondary)", opacity: l2, transform: `translateY(${(1 - l2) * 14}px)` }}>€9,000/year for three, under the €10k figure</div>
    </AbsoluteFill>
  );
}

const click = (from: number, vol = 0.7) => (
  <Sequence from={from} durationInFrames={20}>
    <Audio src={staticFile("audio/click.wav")} volume={vol} />
  </Sequence>
);
const typing = (from: number, dur: number) => (
  <Sequence from={from} durationInFrames={dur}>
    <Audio src={staticFile("audio/typing.wav")} startFrom={30 * 12} volume={0.35} />
  </Sequence>
);

// Whip: the outgoing shot leaves fast to the left with blur, the incoming one lands from the right already moving.
export function Shot({ dur, children, whipIn = true, whipOut = true }: { dur: number; children: React.ReactNode; whipIn?: boolean; whipOut?: boolean }) {
  const f = useCurrentFrame();
  const inP = whipIn ? 1 - interpolate(f, [0, 8], [0, 1], { ...clamp, easing: ease.out }) : 0;
  const outP = whipOut ? interpolate(f, [dur - 7, dur], [0, 1], { ...clamp, easing: ease.in }) : 0;
  const x = inP * 700 - outP * 900;
  const blur = inP * 18 + outP * 22;
  return <AbsoluteFill style={{ transform: `translateX(${x}px) scale(${1 + 0.06 * (inP + outP)})`, filter: blur > 0.2 ? `blur(${blur}px)` : undefined }}>{children}</AbsoluteFill>;
}

// Cinetic "resolution cut": the old view collapses into coarse blocks over 7 frames, the cut lands on the coarsest grid,
// and the new view recovers detail over 10 frames. `edge` is the absolute cut frame.
function Pixelate({ edge, children, side }: { edge: number; children: React.ReactNode; side: "out" | "in" }) {
  // DOM layers cannot be resampled to a coarse grid in the browser renderer, so the collapse is a blur-and-exposure
  // ramp over the same frames (7 out, 10 in) with the cut on the peak.
  const f = useCurrentFrame();
  const p = side === "out" ? interpolate(f, [edge - 7, edge], [0, 1], { ...clamp, easing: ease.in }) : interpolate(f, [edge, edge + 10], [1, 0], { ...clamp, easing: ease.out });
  return <AbsoluteFill style={{ filter: p > 0.01 ? `blur(${14 * p}px) brightness(${1 + 0.35 * p})` : undefined }}>{children}</AbsoluteFill>;
}

// Cinetic "open a seam": the outgoing shot splits along a horizontal seam and the halves drive apart; the incoming shot
// is already inside the gap. Local frames: the seam opens over `dur` frames from `start`.
function Seam({ start, dur = 12, children, next }: { start: number; dur?: number; children: React.ReactNode; next: React.ReactNode }) {
  const f = useCurrentFrame();
  const p = interpolate(f, [start, start + dur], [0, 1], { ...clamp, easing: ease.inOut });
  if (p <= 0) return <AbsoluteFill>{children}</AbsoluteFill>;
  const d = 560 * p;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${1.08 - 0.08 * p})` }}>{next}</AbsoluteFill>
      <AbsoluteFill style={{ clipPath: "inset(0 0 50% 0)", transform: `translateY(${-d}px)`, filter: `blur(${6 * p}px)`, boxShadow: "0 20px 40px rgb(0 0 0 / 0.2)" }}>{children}</AbsoluteFill>
      <AbsoluteFill style={{ clipPath: "inset(50% 0 0 0)", transform: `translateY(${d}px)`, filter: `blur(${6 * p}px)` }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
}

// Cinetic "moving bands": the outgoing shot leaves in vertical bands that start a few frames apart and travel at full
// blur; the incoming shot shows through behind them.
function Bands({ start, children, next, n = 6 }: { start: number; children: React.ReactNode; next: React.ReactNode; n?: number }) {
  const f = useCurrentFrame();
  if (f < start) return <AbsoluteFill>{children}</AbsoluteFill>;
  return (
    <AbsoluteFill>
      <AbsoluteFill>{next}</AbsoluteFill>
      {Array.from({ length: n }, (_, i) => {
        const p = interpolate(f, [start + i * 2, start + i * 2 + 14], [0, 1], { ...clamp, easing: ease.in });
        const l = (100 / n) * i;
        return (
          <AbsoluteFill key={i} style={{ clipPath: `inset(0 ${100 - l - 100 / n}% 0 ${l}%)`, transform: `translateY(${-1200 * p}px)`, filter: `blur(${16 * p}px)`, opacity: 1 - p * 0.3 }}>
            {children}
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
}

export function Grain() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, opacity: 0.07, mixBlendMode: "multiply" }}>
        <filter id="g">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={f % 24} />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#g)" />
      </svg>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgb(20 20 16 / 0.07) 100%)" }} />
    </AbsoluteFill>
  );
}

// The beat grid of the music (105 bpm, measured by Cinetic's shortlist): one beat = 120/7 frames at 30 fps. The track
// starts on a beat, so every scene change and key reveal below sits on B(n).
const BPM = 105;
const B = (n: number) => Math.round((n * 60 * 30) / BPM);
const MUSIC_START_S = 0.16 + 17 * (60 / BPM); // first beat after the track's established point (9.33 s)
const T = { open: 0, team: B(6), quote: B(18), email: B(30), price: B(40), close: B(46), end: 900 };
const HIRE = B(13) - B(6); // the hire lands on beat 13
const LEAD = 8; // shots enter already in progress, so a whip never lands on an empty page
const HIT = B(50) - B(46); // the end-card hit lands on beat 50

// Match cut: the team shot ends diving into Tom's face; the quote shot opens pulling out of Tom's face in the thread.
const TOM_CARD = { x: 184 - 960, y: 130 - 540 };
const TOM_THREAD = { x: 154 - 960, y: 154 - 540 };

export const CINETIC_FRAMES = T.end;

const EMAIL_KEYS = [{ f: 0, zoom: 1.08, ry: -6, rx: 3 }, { f: 30, zoom: 1, ry: 0, rx: 0, curve: ease.out }, { f: 60, zoom: 1.06, x: 0, y: 40, ry: 3 }, { f: 84, zoom: 1.16, x: -200, y: 140, ry: -2, curve: ease.inOut }, { f: 172, zoom: 1.22, x: -215, y: 150, ry: 3 }];

function EmailShot() {
  return (
    <Camera keys={EMAIL_KEYS}>
      <Sequence from={-LEAD * 2} layout="none">
        <EmailScene />
      </Sequence>
    </Camera>
  );
}

// The first frame of the email shot, shown inside the seam while the quote shot splits open.
function EmailOpening() {
  return (
    <Camera cam={{ zoom: 1.08, ry: -6, rx: 3 }}>
      <EmailFrozen />
    </Camera>
  );
}

function EmailFrozen() {
  return <EmailScene frozen />;
}

function ClosingShot() {
  return (
    <Camera keys={[{ f: 0, zoom: 1.14, ry: -6 }, { f: HIT, zoom: 1, ry: 0, curve: ease.out }, { f: T.end - T.close, zoom: 0.99 }]}>
      <ClosingScene hit={HIT} />
    </Camera>
  );
}

export function Cinetic30() {
  const f = useCurrentFrame();
  const hitAt = T.close + HIT;
  const musicVol = interpolate(f, [0, 10, hitAt - 14, hitAt - 4, hitAt, T.end - 20, T.end], [0, 0.6, 0.6, 0.25, 0.7, 0.6, 0], clamp);
  const teamDur = T.quote - T.team;
  const quoteDur = T.email - T.quote;
  return (
    <AbsoluteFill style={{ background: "#FDFDFC" }}>
      <Sequence from={T.open} durationInFrames={T.team}>
        <Shot dur={T.team} whipIn={false}>
          <Camera keys={[{ f: 0, zoom: 1.12, ry: -6, rx: 3 }, { f: T.team, zoom: 1, ry: 4, rx: -2, curve: ease.glide }]}>
            <OpeningScene />
          </Camera>
        </Shot>
      </Sequence>
      <Sequence from={T.team} durationInFrames={teamDur}>
        <Shot dur={teamDur} whipOut={false}>
          <Pixelate edge={teamDur} side="out">
            <Camera keys={[{ f: 0, zoom: 1.14, ry: -7, rx: 2, x: -60 }, { f: 26, zoom: 1.02, ry: -1, x: -30, curve: ease.out }, { f: 60, zoom: 1.1, ry: 4, rx: -2, x: 40, y: 50 }, { f: HIRE - 10, zoom: 1.06, ry: 3, rx: -1, x: 20, y: 30 }, { f: HIRE + 8, zoom: 1.35, x: 75, y: 60, curve: ease.inOut }, { f: HIRE + 34, zoom: 1.42, x: 80, y: 60, ry: -3 }, { f: HIRE + 52, zoom: 1.02, ry: 3, curve: ease.inOut }, { f: teamDur - 14, zoom: 1.08, ry: 1, x: -120, y: -60 }, { f: teamDur, zoom: 3.2, x: TOM_CARD.x, y: TOM_CARD.y, curve: ease.in }]}>
              <Sequence from={-LEAD} layout="none">
                <TeamHireScene hireAt={HIRE + LEAD} />
              </Sequence>
            </Camera>
            <AbsoluteFill className="stage" style={{ background: "transparent", opacity: interpolate(f - T.team, [teamDur - 16, teamDur - 8], [1, 0], clamp) }}>
              <TeamHireCaptions hireAt={HIRE} />
            </AbsoluteFill>
          </Pixelate>
        </Shot>
      </Sequence>
      <Sequence from={T.quote} durationInFrames={quoteDur}>
        <Seam start={quoteDur - 12} next={<EmailOpening />}>
          <Pixelate edge={0} side="in">
            <Camera keys={[{ f: 0, zoom: 3, x: TOM_THREAD.x, y: TOM_THREAD.y }, { f: 16, zoom: 1.12, x: -380, y: 60, ry: -3, curve: ease.out }, { f: 46, zoom: 1.05, x: -260, y: 20, ry: 2 }, { f: 66, zoom: 1, x: 0, y: 0, ry: 0, curve: ease.inOut }, { f: 92, zoom: 1.04, ry: 3, rx: 1 }, { f: 118, zoom: 1.2, x: 420, y: 0, ry: -2, curve: ease.inOut }, { f: 150, zoom: 1.25, x: 430, y: -10, ry: 2 }, { f: quoteDur, zoom: 1.1, x: 300, y: -40, ry: 5, curve: ease.inOut }]}>
              <QuoteScene />
            </Camera>
          </Pixelate>
        </Seam>
      </Sequence>
      <Sequence from={T.email} durationInFrames={T.price - T.email}>
        <Shot dur={T.price - T.email} whipIn={false}>
          <EmailShot />
        </Shot>
      </Sequence>
      <Sequence from={T.price} durationInFrames={T.close - T.price}>
        <Bands start={T.close - T.price - 12} next={<Sequence from={T.close - T.price}><ClosingShot /></Sequence>}>
          <Shot dur={T.close - T.price} whipOut={false}>
            <Camera keys={[{ f: 0, zoom: 1.12, ry: 7 }, { f: 26, zoom: 1, ry: 0, curve: ease.out }, { f: T.close - T.price, zoom: 1.07, ry: -4, rx: 2 }]}>
              <PriceScene />
            </Camera>
          </Shot>
        </Bands>
      </Sequence>
      <Sequence from={T.close} durationInFrames={T.end - T.close}>
        <ClosingShot />
      </Sequence>
      <Grain />

      {getInputProps().music !== false && <Audio src={staticFile("audio/music.mp3")} startFrom={Math.round(MUSIC_START_S * 30)} volume={musicVol} />}
      {click(T.team + HIRE, 0.8)}
      {typing(T.quote + 4, 30)}
      {click(T.quote + 37)}
      {click(T.quote + 118, 0.9)}
      {click(T.email + 18 - LEAD * 2, 0.5)}
      {typing(T.email + 44 - LEAD * 2, 36)}
      {click(T.email + 84 - LEAD * 2, 0.8)}
      {click(T.close + HIT, 1)}
    </AbsoluteFill>
  );
}
