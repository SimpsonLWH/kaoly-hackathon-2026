import { AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Camera, drift } from "./kit/camera";
import { ease } from "./kit/motion";
import { FACE_COLOR, StillFace } from "./face";
import { eur, quote } from "./data";
import { QuoteScene, TeamHireCaptions, TeamHireScene } from "./preview";

// The 30-second cut, all Remotion, built with the Cinetic kit's camera and motion curves (src/kit, MIT). Script, one line per shot:
// Brévane can't hire anyone. / Four AI employees join; the parts gap gets a hire. / Tom turns a freezer request into
// a €250.42 quote a person approves. / The quote goes out on the same email thread, PDF attached. / €250 a month each.
// / So it hires software.

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const T = { open: 0, team: 90, quote: 300, email: 480, price: 690, close: 810, end: 900 };
const HIRE = 140; // frame inside the team shot

const REPLY = `Here is your quote. The total excluding VAT is ${eur(quote.valueCents)}. To accept, reply “I accept”.`;

function EmailScene() {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const win = spring({ frame: f - 2, fps, config: { damping: 16 } });
  const cc = spring({ frame: f - 22, fps, config: { damping: 10 } });
  const reply = spring({ frame: f - 50, fps, config: { damping: 15 } });
  const typed = Math.round(interpolate(f, [62, 120], [0, REPLY.length], clamp));
  const pdf = spring({ frame: f - 126, fps, config: { damping: 11 } });
  const sent = spring({ frame: f - 150, fps, config: { damping: 13 } });
  const row = { display: "flex", gap: 14, font: "400 22px/1.4 var(--font)", color: "var(--text-secondary)" } as const;
  return (
    <AbsoluteFill className="stage" style={{ alignItems: "center", justifyContent: "center" }}>
      <div className="card" style={{ width: 1300, padding: "36px 48px", borderRadius: 28, opacity: win, transform: `translateY(${(1 - win) * 60}px)` }}>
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

// Clean kinetic type on paper: words rise one by one with a short blur that clears on arrival (Cinetic landBlur).
function Words({ text, start, size = 92, gap = 5, weight = 500 }: { text: string; start: number; size?: number; gap?: number; weight?: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", gap: size * 0.26, font: `${weight} ${size}px/1.1 var(--font)`, letterSpacing: "-0.02em", color: "var(--text-primary)" }}>
      {text.split(" ").map((w, i) => {
        const s = spring({ frame: f - start - i * gap, fps, config: { damping: 20, mass: 0.7 } });
        return (
          <span key={i} style={{ display: "inline-block", opacity: s, transform: `translateY(${(1 - s) * size * 0.5}px)`, filter: `blur(${(1 - s) * 8}px)` }}>
            {w}
          </span>
        );
      })}
    </div>
  );
}

function OpeningScene() {
  const f = useCurrentFrame();
  const out = interpolate(f, [78, 90], [0, 1], clamp);
  return (
    <AbsoluteFill className="stage" style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ opacity: 1 - out, transform: `translateY(${-out * 30}px)`, filter: `blur(${out * 6}px)` }}>
        <Words text="Brévane can't hire anyone." start={6} size={104} gap={6} />
      </div>
    </AbsoluteFill>
  );
}

function ClosingScene() {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const faces = ["tom", "billing", "dispatch", "parts"] as const;
  const sign = interpolate(f, [40, 54], [0, 1], clamp);
  return (
    <AbsoluteFill className="stage" style={{ alignItems: "center", justifyContent: "center", gap: 44 }}>
      <Words text="So it hires software." start={2} size={104} gap={5} />
      <div style={{ display: "flex", gap: 26 }}>
        {faces.map((k, i) => {
          const s = spring({ frame: f - 24 - i * 3, fps, config: { damping: 13 } });
          return (
            <div key={k} style={{ opacity: s, transform: `translateY(${(1 - s) * 30}px) scale(${0.8 + 0.2 * s})` }}>
              <StillFace face={k} size={72} t={f / 30} />
            </div>
          );
        })}
      </div>
      <div style={{ font: "500 30px/1 var(--font)", color: "var(--text-secondary)", opacity: sign, transform: `translateY(${(1 - sign) * 10}px)` }}>Team Edina · kaoly-brevane.vercel.app</div>
    </AbsoluteFill>
  );
}

function PriceScene() {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const faces = ["tom", "billing", "dispatch", "parts"] as const;
  const l1 = spring({ frame: f - 18, fps, config: { damping: 18 } });
  const l2 = spring({ frame: f - 44, fps, config: { damping: 18 } });
  return (
    <AbsoluteFill className="stage" style={{ alignItems: "center", justifyContent: "center", gap: 40 }}>
      <div style={{ display: "flex", gap: 34 }}>
        {faces.map((k, i) => {
          const s = spring({ frame: f - i * 4, fps, config: { damping: 12 } });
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

export const CINETIC_FRAMES = T.end;

export function Cinetic30() {
  const f = useCurrentFrame();
  const musicVol = interpolate(f, [0, 20, T.end - 45, T.end], [0, 0.55, 0.55, 0], clamp);
  return (
    <AbsoluteFill style={{ background: "#FDFDFC" }}>
      <Sequence from={T.open} durationInFrames={T.team}>
        <Camera cam={{ zoom: 1 + 0.04 * (f / 90) }}>
          <OpeningScene />
        </Camera>
      </Sequence>
      <Sequence from={T.team} durationInFrames={T.quote - T.team}>
        <Camera keys={[{ f: 0, zoom: 1.08 }, { f: 90, zoom: 1, curve: ease.out }, { f: HIRE - 10, zoom: 1 }, { f: HIRE + 12, zoom: 1.35, x: 75, y: 60, curve: ease.inOut }, { f: HIRE + 40, zoom: 1.35, x: 75, y: 60 }, { f: 205, zoom: 1.02, curve: ease.inOut }]}>
          <TeamHireScene hireAt={HIRE} />
        </Camera>
        <AbsoluteFill className="stage" style={{ background: "transparent" }}>
          <TeamHireCaptions hireAt={HIRE} />
        </AbsoluteFill>
      </Sequence>
      <Sequence from={T.quote} durationInFrames={T.email - T.quote}>
        <Camera keys={[{ f: 0, zoom: 1.05 }, { f: 40, zoom: 1, curve: ease.out }, { f: 95, zoom: 1 }, { f: 125, zoom: 1.18, x: 420, y: 0, curve: ease.inOut }, { f: 180, zoom: 1.22, x: 420, y: 0 }]}>
          <QuoteScene />
        </Camera>
      </Sequence>
      <Sequence from={T.email} durationInFrames={T.price - T.email}>
        <Camera keys={[{ f: 0, zoom: 0.96, ry: -4 }, { f: 60, zoom: 1, ry: 0, curve: ease.out }, { f: 120, zoom: 1.04 }, { f: 160, zoom: 1.15, x: -200, y: 140, curve: ease.inOut }, { f: 210, zoom: 1.18, x: -200, y: 150 }]}>
          <EmailScene />
        </Camera>
      </Sequence>
      <Sequence from={T.price} durationInFrames={T.close - T.price}>
        <Camera cam={drift(f - T.price, 120)}>
          <PriceScene />
        </Camera>
      </Sequence>
      <Sequence from={T.close} durationInFrames={T.end - T.close}>
        <Camera cam={{ zoom: 1.03 - 0.03 * Math.min(1, (f - T.close) / 45) }}>
          <ClosingScene />
        </Camera>
      </Sequence>

      <Audio src={staticFile("audio/music.mp3")} startFrom={Math.round(9.33 * 30)} volume={musicVol} />
      {click(T.team + HIRE, 0.8)}
      {typing(T.quote + 4, 30)}
      {click(T.quote + 37)}
      {click(T.quote + 118, 0.9)}
      {click(T.email + 22, 0.5)}
      {typing(T.email + 62, 58)}
      {click(T.email + 126, 0.8)}
    </AbsoluteFill>
  );
}
