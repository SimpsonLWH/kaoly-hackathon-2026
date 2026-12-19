import { AbsoluteFill, Easing, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FACE_COLOR, FACE_OF, StillFace, type FaceKey } from "./face";
import { agents, ceo, counter, eur, humans, n, parts, quote, tomVisits } from "./data";

// The 15-second preview: Motion Remix title (0-3 s), the team and org chart (3-7 s), Tom's quote flow (7-12 s),
// Motion Remix close (12-15 s). Every number comes from data/snapshot.json.

const FPS = 30;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

function useSpring(at: number, damping = 16) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - at, fps, config: { damping, mass: 0.8 } });
}

const DUTY: Record<FaceKey, string> = {
  tom: "Prepares repair quotes",
  billing: "Chases unbilled work",
  dispatch: "Books the technician",
  parts: "Finds parts in stock",
};

function TeamCard({ id, i, at }: { id: string; i: number; at?: number }) {
  const f = useCurrentFrame();
  const s = useSpring(at ?? 4 + i * 9, at !== undefined && at > 60 ? 9 : 16);
  const face = FACE_OF[id];
  const a = agents.find((e) => e.id === id)!;
  const c = FACE_COLOR[face];
  return (
    <div className="chart-card chart-card-agent" style={{ ["--accent" as string]: c, width: 400, opacity: s, transform: `translateY(${(1 - s) * 80}px) scale(${0.9 + 0.1 * s})` }}>
      <div className="chart-card-main" style={{ padding: 18, gap: 18 }}>
        <span className="chart-mark-tile" style={{ width: 84, height: 84, borderRadius: 20 }}>
          <StillFace face={face} size={66} t={f / FPS} />
        </span>
        <div>
          <div style={{ font: "600 27px/1.15 var(--font)" }}>{a.name}</div>
          <div style={{ font: "500 19px/1.3 var(--font)", color: c, marginTop: 4 }}>{DUTY[face]}</div>
        </div>
      </div>
    </div>
  );
}

const TEAM_ORDER = ["Direction", "Commerce", "Service client", "Technique", "Installation", "Planification", "Logistique", "Finance", "Bureau d'études", "RH", "Informatique", "Qualité"];
const TEAM_EN: Record<string, string> = {
  Direction: "Leadership", Commerce: "Sales", "Service client": "Support", Technique: "Technicians", Installation: "Installation",
  Planification: "Planning", Logistique: "Logistics", Finance: "Finance", "Bureau d'études": "Engineering", RH: "People", Informatique: "IT", Qualité: "Quality",
};
const AI_TEAM: Record<string, FaceKey> = { Commerce: "tom", Finance: "billing", Planification: "dispatch", Logistique: "parts" };

export function OrgChart({ hireAt }: { hireAt?: number }) {
  const f = useCurrentFrame();
  const teams = TEAM_ORDER.map((t) => ({ t, size: humans.filter((h) => h.service === t).length })).filter((x) => x.size);
  const W = 1760, colW = W / teams.length, top = 110, row = 250;
  const draw = interpolate(f, [22, 46], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const glow = interpolate(f, [52, 64], [0, 1], clamp);
  const pulse = 0.75 + 0.25 * Math.sin(f / 6);
  const headIn = useSpring(16, 10);
  return (
    <div style={{ position: "relative", width: W, height: 440 }}>
      <svg width={W} height={440} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {teams.map((x, i) => {
          const cx = colW * i + colW / 2;
          const d = `M ${W / 2} ${top} V ${top + 60} H ${cx} V ${row}`;
          return <path key={x.t} d={d} fill="none" stroke="#c9c9c9" strokeWidth={2} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />;
        })}
      </svg>
      <div className="card" style={{ position: "absolute", left: W / 2 - 170, top: 0, width: 340, padding: "16px 20px", borderRadius: 16, opacity: headIn, transform: `scale(${0.9 + 0.1 * headIn})`, boxShadow: "0 4px 18px rgb(0 0 0 / 0.08)" }}>
        <div style={{ font: "600 24px/1.2 var(--font)" }}>{ceo.name}</div>
        <div style={{ font: "400 18px/1.3 var(--font)", color: "var(--text-tertiary)" }}>CEO · {n(humans.length)} people</div>
      </div>
      {teams.map((x, i) => {
        const cx = colW * i + colW / 2;
        const at = interpolate(f, [34 + i * 1.5, 44 + i * 1.5], [0, 1], clamp);
        const ai = AI_TEAM[x.t];
        return (
          <div key={x.t} style={{ position: "absolute", left: cx - colW / 2 + 6, top: row, width: colW - 12, opacity: at, transform: `translateY(${(1 - at) * 16}px)`, textAlign: "center" }}>
            <div className="card" style={{ padding: "10px 6px", borderRadius: 14, boxShadow: "0 1px 2px rgb(0 0 0 / 0.04)" }}>
              <div style={{ font: "600 16px/1.2 var(--font)", whiteSpace: "nowrap", overflow: "hidden" }}>{TEAM_EN[x.t]}</div>
              <div style={{ font: "500 15px/1.2 var(--font)", color: "var(--text-tertiary)" }}>{x.size}</div>
            </div>
            {ai === "parts" && hireAt !== undefined && <GapToHire hireAt={hireAt} />}
            {ai && !(ai === "parts" && hireAt !== undefined) && (
              <div style={{ marginTop: 14, display: "inline-flex", padding: 8, borderRadius: 18, background: `color-mix(in srgb, ${FACE_COLOR[ai]} 12%, #fff)`, border: `1.5px solid color-mix(in srgb, ${FACE_COLOR[ai]} 45%, transparent)`, opacity: glow, transform: `scale(${0.6 + 0.4 * glow})`, boxShadow: `0 0 ${40 * glow * pulse}px color-mix(in srgb, ${FACE_COLOR[ai]} 70%, transparent)` }}>
                <StillFace face={ai} size={52} t={f / FPS} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// A dashed gap under Logistics ("43 jobs wait for a part") that turns into the Parts coordinator on the hire frame.
function GapToHire({ hireAt }: { hireAt: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const gapIn = interpolate(f, [50, 60], [0, 1], clamp);
  const hire = spring({ frame: f - hireAt, fps, config: { damping: 11, mass: 0.7 } });
  const burst = interpolate(f, [hireAt, hireAt + 24], [0, 1], clamp);
  const pulse = 0.75 + 0.25 * Math.sin(f / 6);
  const c = FACE_COLOR.parts;
  return (
    <div style={{ position: "relative", marginTop: 14, height: 120, display: "flex", justifyContent: "center" }}>
      {f < hireAt + 6 && (
        <div style={{ position: "absolute", top: 0, width: 132, padding: "10px 8px", borderRadius: 16, border: "2px dashed #d27d06", background: "#fdf4e4", color: "#8d4b09", font: "600 15px/1.25 var(--font)", opacity: gapIn * (1 - interpolate(f, [hireAt, hireAt + 6], [0, 1], clamp)), transform: `scale(${0.9 + 0.1 * gapIn})` }}>
          {parts.awaiting} jobs wait for a part
        </div>
      )}
      {f >= hireAt && (
        <>
          <span style={{ position: "absolute", top: 34 - 60 * burst, width: 120 * burst + 10, height: 120 * burst + 10, borderRadius: 999, border: `3px solid ${c}`, opacity: 1 - burst }} />
          <div style={{ display: "inline-flex", padding: 8, borderRadius: 18, background: `color-mix(in srgb, ${c} 12%, #fff)`, border: `1.5px solid color-mix(in srgb, ${c} 45%, transparent)`, transform: `scale(${hire})`, boxShadow: `0 0 ${44 * pulse}px color-mix(in srgb, ${c} 75%, transparent)`, height: "fit-content" }}>
            <StillFace face="parts" size={52} t={f / FPS} />
          </div>
        </>
      )}
    </div>
  );
}

// The two captions of the hire shot, outside the camera so a push-in never crops them.
export function TeamHireCaptions({ hireAt }: { hireAt: number }) {
  const f = useCurrentFrame();
  const cap = interpolate(f, [hireAt + 30, hireAt + 42], [0, 1], clamp);
  const hired = interpolate(f, [hireAt + 4, hireAt + 14], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <div style={{ position: "absolute", bottom: 60, font: "600 36px/1 var(--font)", opacity: Math.max(hired - cap, 0), transform: `translateY(${(1 - hired) * 12}px)`, color: FACE_COLOR.parts }}>
        Hired: Parts coordinator
      </div>
      <div style={{ position: "absolute", bottom: 60, font: "600 36px/1 var(--font)", opacity: cap, transform: `translateY(${(1 - cap) * 12}px)` }}>
        {agents.length} AI employees. Headcount unchanged.
      </div>
    </AbsoluteFill>
  );
}

export function TeamHireScene({ hireAt }: { hireAt: number }) {
  return (
    <AbsoluteFill className="stage" style={{ alignItems: "center", paddingTop: 70 }}>
      <div style={{ display: "flex", gap: 24 }}>
        {agents.map((a, i) => (
          <TeamCard key={a.id} id={a.id} i={i} at={FACE_OF[a.id] === "parts" ? hireAt + 2 : 4 + i * 9} />
        ))}
      </div>
      <div style={{ marginTop: 70 }}>
        <OrgChart hireAt={hireAt} />
      </div>
    </AbsoluteFill>
  );
}

function TeamScene() {
  const f = useCurrentFrame();
  const cap = interpolate(f, [92, 104], [0, 1], clamp);
  return (
    <AbsoluteFill className="stage" style={{ alignItems: "center", paddingTop: 70 }}>
      <div style={{ display: "flex", gap: 24 }}>
        {agents.map((a, i) => (
          <TeamCard key={a.id} id={a.id} i={i} />
        ))}
      </div>
      <div style={{ marginTop: 70 }}>
        <OrgChart />
      </div>
      <div style={{ position: "absolute", bottom: 60, font: "600 34px/1 var(--font)", opacity: cap, transform: `translateY(${(1 - cap) * 12}px)` }}>
        {agents.length} AI employees joined. Headcount unchanged.
      </div>
    </AbsoluteFill>
  );
}

const ASK = "Our bakery freezer died";
const STEPS = ["Read the request", `Checked the price list and ${n(tomVisits)} past visits`, "Found the likely part: door seal", `Quote ready for review: ${eur(quote.valueCents)}`];
const LINE_EN = ["Travel, flat fee", "Labour, 1.5 h", "Door seal"];

// A band of light that crosses a card once, starting on frame `at`.
export function Sweep({ at, width = 900 }: { at: number; width?: number }) {
  const f = useCurrentFrame();
  const p = interpolate(f, [at, at + 18], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  if (p <= 0 || p >= 1) return null;
  return <span style={{ position: "absolute", top: -40, bottom: -40, left: -300 + (width + 600) * p, width: 160, transform: "skewX(-18deg)", background: "linear-gradient(90deg, transparent, rgb(255 255 255 / 0.85), transparent)", pointerEvents: "none", zIndex: 5, mixBlendMode: "screen" }} />;
}

function Cursor({ x, y, press }: { x: number; y: number; press: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bounce = f >= 121 ? 1 + 0.12 * Math.sin((f - 121) * 0.9) * Math.exp(-(f - 121) / 5) : 1;
  void fps;
  return (
    <svg width={34} height={34} viewBox="0 0 24 24" style={{ position: "absolute", left: x, top: y, transform: `scale(${(1 - 0.15 * press) * bounce})`, filter: "drop-shadow(0 2px 4px rgb(0 0 0 / 0.3))" }}>
      <path d="M4 2l16 9-7 2-3 7z" fill="#1a1a16" stroke="#fff" strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}

export function QuoteScene() {
  const f = useCurrentFrame();
  const typed = Math.round(interpolate(f, [4, 34], [0, ASK.length], clamp));
  const sent = f >= 38;
  const bubble = useSpring(38);
  const card = useSpring(64, 10);
  const fly = interpolate(f, [82, 98], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const landed = f >= 98;
  const landPop = landed ? 1 + 0.08 * Math.exp(-(f - 98) / 3) * Math.cos((f - 98) * 0.9) : 1;
  const cx = interpolate(f, [100, 116], [1700, 1395], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const cy = interpolate(f, [100, 116], [1000, 668], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const press = interpolate(f, [117, 120, 124], [0, 1, 0], clamp);
  const ripple = interpolate(f, [118, 136], [0, 1], clamp);
  const approved = f >= 121;
  const roll = interpolate(f, [124, 146], [counter.pipelineCents - quote.valueCents, counter.pipelineCents], { ...clamp, easing: Easing.out(Easing.cubic) });
  const pill = useSpring(122);
  return (
    <AbsoluteFill className="stage">
      {/* Thread panel */}
      <div className="card" style={{ position: "absolute", left: 90, top: 90, width: 820, height: 900, borderRadius: 28, padding: 36, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, paddingBottom: 22, borderBottom: "1px solid var(--line-hairline)" }}>
          <StillFace face="tom" size={56} t={f / FPS} />
          <div>
            <div style={{ font: "600 28px/1.2 var(--font)" }}>Tom</div>
            <div style={{ font: "400 19px/1.3 var(--font)", color: "var(--text-tertiary)" }}>Repair quotes</div>
          </div>
        </div>
        <div style={{ flex: 1, paddingTop: 26, display: "flex", flexDirection: "column", gap: 16 }}>
          {sent && (
            <div style={{ alignSelf: "flex-end", maxWidth: 560, padding: "16px 22px", borderRadius: "22px 22px 6px 22px", background: "var(--text-primary)", color: "var(--text-on-primary)", font: "500 26px/1.35 var(--font)", opacity: bubble, transform: `translateY(${(1 - bubble) * 24}px)` }}>
              {ASK}
            </div>
          )}
          {STEPS.map((s, i) => {
            const at = interpolate(f, [46 + i * 9, 54 + i * 9], [0, 1], clamp);
            const done = f > 54 + i * 9 + 6;
            return (
              <div key={s} style={{ display: "flex", alignItems: "center", gap: 14, opacity: at, transform: `translateX(${(1 - at) * -20}px)`, font: "400 23px/1.35 var(--font)", color: "var(--text-secondary)" }}>
                <span style={{ width: 28, height: 28, borderRadius: 99, display: "grid", placeItems: "center", background: done ? FACE_COLOR.tom : "var(--surface-raised)", color: "#fff", font: "700 16px var(--font)" }}>{done ? "✓" : ""}</span>
                {s}
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "16px 20px", borderRadius: 18, border: "1px solid var(--line-hover)", font: "400 26px/1.3 var(--font)" }}>
          <span style={{ flex: 1, color: typed || sent ? "var(--text-primary)" : "var(--text-tertiary)" }}>
            {sent ? "" : typed ? ASK.slice(0, typed) : "Message Tom"}
            {!sent && <span style={{ opacity: Math.floor(f / 8) % 2 ? 0 : 1 }}>|</span>}
          </span>
          <span style={{ width: 46, height: 46, borderRadius: 99, display: "grid", placeItems: "center", background: typed === ASK.length && !sent ? "var(--text-primary)" : "var(--surface-raised)", color: "#fff", font: "700 22px var(--font)", transform: `scale(${f >= 35 && f < 40 ? 0.88 : 1})` }}>↑</span>
        </div>
      </div>

      {/* Quote card */}
      <div className="card" style={{ position: "absolute", left: 980, top: 210, width: 850, padding: 38, borderRadius: 28, opacity: Math.min(1, card), transform: `translateY(${(1 - card) * 120}px)`, overflow: "hidden" }}>
        <Sweep at={104} />
        <Sweep at={122} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ font: "600 30px/1.2 var(--font)" }}>Repair quote · freezer cold room</div>
          <span className="chip" style={{ fontSize: 19, background: approved ? "#dcefdc" : "var(--accent-needs-you)", color: approved ? "#22662e" : "var(--text-on-amber)", transform: `scale(${approved ? interpolate(f, [121, 124, 126], [0.6, 1.08, 1], clamp) : 1})` }}>{approved ? "Approved" : "Needs you"}</span>
        </div>
        <div style={{ marginTop: 24, borderTop: "1px solid var(--line-hairline)" }}>
          {quote.lines.map((l, i) => {
            const at = interpolate(f, [70 + i * 5, 78 + i * 5], [0, 1], clamp);
            return (
              <div key={l.label} style={{ display: "flex", justifyContent: "space-between", padding: "14px 0", borderBottom: "1px solid var(--line-hairline)", font: "400 24px/1.3 var(--font)", opacity: at, transform: `translateX(${(1 - at) * 24}px)` }}>
                <span>{LINE_EN[i]}</span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>{eur(Math.round(l.qty * l.unit_cents))}</span>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 20 }}>
          <span style={{ font: "500 22px/1 var(--font)", color: "var(--text-secondary)" }}>Total excl. VAT</span>
          <span style={{ font: "600 66px/1 var(--font)", fontVariantNumeric: "tabular-nums", opacity: landed ? 1 : 0, display: "inline-block", transform: `scale(${landPop})`, transformOrigin: "right center" }}>{eur(quote.valueCents)}</span>
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
          {["2026 rate card", `${n(tomVisits)} past visits`, "Parts catalogue"].map((c, i) => (
            <span key={c} className="chip" style={{ fontSize: 18, opacity: interpolate(f, [90 + i * 4, 98 + i * 4], [0, 1], clamp) }}>{c}</span>
          ))}
        </div>
        <div style={{ position: "relative", marginTop: 26, overflow: "hidden", borderRadius: 14, boxShadow: f >= 118 ? `0 0 0 ${3 * Math.max(0, 1 - (f - 118) / 16)}px #7fd38a, 0 0 ${60 * Math.max(0, 1 - (f - 118) / 18)}px rgb(80 200 110 / ${0.9 * Math.max(0, 1 - (f - 118) / 18)})` : undefined }}>
          <div className="btn btn-primary" style={{ fontSize: 24, width: "100%", transform: `scale(${1 - 0.03 * press})`, background: approved ? "#2f7a3b" : undefined }}>
            {approved ? "Approved" : "Approve the quote"}
          </div>
          {ripple > 0 && ripple < 1 && (
            <span style={{ position: "absolute", left: 415 - 400 * ripple, top: 30 - 400 * ripple, width: 800 * ripple, height: 800 * ripple, borderRadius: 999, background: "rgb(255 255 255 / 0.35)", opacity: 1 - ripple }} />
          )}
        </div>
      </div>

      {/* Home counter */}
      <div className="card" style={{ position: "absolute", left: 1290, top: 80, padding: "14px 24px", borderRadius: 18, display: "flex", gap: 14, alignItems: "baseline", opacity: pill, transform: `translateY(${(1 - pill) * -20}px)` }}>
        <span style={{ font: "500 20px/1 var(--font)", color: "var(--text-secondary)" }}>Quotes approved</span>
        <span style={{ font: "600 36px/1 var(--font)", fontVariantNumeric: "tabular-nums" }}>{eur(Math.round(roll))}</span>
      </div>

      {fly > 0 && !landed && (
        <span style={{ position: "absolute", left: 402 + (1555 - 402) * fly, top: 460 + (520 - 460) * fly - 120 * Math.sin(Math.PI * fly), font: `600 ${23 + (66 - 23) * fly}px/1 var(--font)`, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", filter: `blur(${3 * Math.sin(Math.PI * fly)}px)`, whiteSpace: "nowrap" }}>
          {eur(quote.valueCents)}
        </span>
      )}
      {f >= 121 && (
        <div style={{ position: "absolute", left: 1450, top: 330, padding: "10px 26px", border: "5px solid #2f7a3b", borderRadius: 14, color: "#2f7a3b", font: "700 46px/1 var(--font)", letterSpacing: "0.12em", transform: `rotate(-9deg) scale(${interpolate(f, [121, 125, 128], [1.7, 0.95, 1], clamp)})`, opacity: interpolate(f, [121, 123], [0, 0.92], clamp), mixBlendMode: "multiply" }}>
          APPROVED
        </div>
      )}
      {f >= 98 && <Cursor x={cx} y={cy} press={press} />}
    </AbsoluteFill>
  );
}

export const PREVIEW_FRAMES = 15 * FPS;

export function Preview() {
  return (
    <AbsoluteFill style={{ background: "#ECEBE6" }}>
      <Sequence durationInFrames={90}>
        <OffthreadVideo src={staticFile("remix/opening.mp4")} />
      </Sequence>
      <Sequence from={90} durationInFrames={120}>
        <TeamScene />
      </Sequence>
      <Sequence from={210} durationInFrames={150}>
        <QuoteScene />
      </Sequence>
      <Sequence from={360} durationInFrames={90}>
        <OffthreadVideo src={staticFile("remix/closing.mp4")} />
      </Sequence>
    </AbsoluteFill>
  );
}
