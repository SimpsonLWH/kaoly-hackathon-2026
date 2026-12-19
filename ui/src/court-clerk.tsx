import { useEffect, useRef, useState } from "react";
import { CASES, type StageState as Stage, type StageAction as Action } from "./court-cases";
import "./court.css";

const wide = matchMedia("(min-width: 980px)");
const PREVIEW_WIDTH = 1440;

type HireResult = { hire?: { trigger?: { evidence?: { count?: number; in_building?: number } } } };

function savedCode(): string {
  try {
    return localStorage.getItem("court:clerk-code") || localStorage.getItem("court:code") || "";
  } catch {
    return "";
  }
}

export function CourtClerk() {
  const [code, setCode] = useState(savedCode);
  const [stage, setStage] = useState<Stage | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(wide.matches);
  const previewRef = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(1);
  const [choosing, setChoosing] = useState(false);
  const [path, setPath] = useState("");
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [origin, setOrigin] = useState<{ count: number; inBuilding: number } | null>(null);
  const ready = /^[0-9]{4}$/.test(code);
  const flow = CASES.find((c) => c.n === stage?.demo);
  const step = stage?.step ?? 0;
  const next = flow?.steps[step + 1];
  const disabled = !ready || busy;
  const live = stage?.mode === "live";
  const browserDisabled = disabled || !live || !!flow;
  const target = path.trim().startsWith("/") ? path.trim() : `/${path.trim()}`;

  useEffect(() => {
    // A CSS-hidden court would still execute commands on phones.
    const update = () => setPreview(wide.matches);
    wide.addEventListener("change", update);
    return () => wide.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const aside = previewRef.current;
    if (!preview || !aside) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(entry.contentRect.width / PREVIEW_WIDTH);
    });
    observer.observe(aside);
    return () => observer.disconnect();
  }, [preview]);

  useEffect(() => {
    try {
      localStorage.setItem("court:clerk-code", code);
    } catch {
      // Only a convenience.
    }
    setStage(null);
    setChoosing(false);
    if (!ready) return;
    let live = true;
    const tick = () =>
      fetch(`/api/court/state?code=${code}`, { cache: "no-store" })
        .then((r) => r.json() as Promise<{ state: Stage }>)
        .then((d) => live && d.state && setStage((old) => old && old.rev >= d.state.rev ? old : d.state))
        .catch(() => undefined);
    void tick();
    const id = setInterval(tick, 2000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [code, ready]);

  async function send(action: Action, extra?: { n?: number; path?: string; text?: string }) {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/court/state", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, action, ...extra }),
      });
      if (!r.ok) throw new Error("The court screen did not answer. Check the code.");
      setStage(((await r.json()) as { state: Stage }).state);
      if (action === "prompt") setPrompt("");
      if (action === "case" || action === "open") setChoosing(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function hire() {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/hire", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ employee_id: "emp_parts_01" }),
      });
      if (!r.ok) throw new Error("The hire did not go through.");
      const ev = ((await r.json()) as HireResult).hire?.trigger?.evidence;
      setOrigin({ count: ev?.count ?? 43, inBuilding: ev?.in_building ?? 15 });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
      return;
    }
    await send("hire");
  }

  async function resetHires() {
    if (!confirm("Reset hires for the stage? The Parts coordinator goes back to \"The next hire\" and the hire vote starts again. Quotes, approvals and invoices stay.")) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/court/reset-hires", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (!r.ok) throw new Error("Reset did not go through. Check the code and open the court screen first.");
      setOrigin(null);
      setNotice("Hires reset. The Parts coordinator is the next hire again.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const pieceLabel = !stage
    ? "…"
    : stage.piece === 0
      ? "Bench only"
      : stage.piece > 5
        ? "Plan accepted"
        : `Piece ${stage.piece} of 5`;

  return (
    <div className="clerk-wrap">
      <main className="clerk">
        <header>
          <h1>Clerk</h1>
          <label className="clerk-code">
            Court code
            <input
              inputMode="numeric"
              disabled={busy}
              maxLength={4}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="1234"
            />
          </label>
        </header>
        {ready && stage && (
          <button className="clerk-court" disabled={busy || !live} onClick={() => send("toggle")}>
            {live ? "← COURT ROOM" : "COURT ROOM · ON SCREEN"}
          </button>
        )}
        {ready && stage && (
          <p className="clerk-now">
            {pieceLabel} · showing {live ? flow ? "the live app" : stage.url || "/" : "the court"}
          </p>
        )}
        {error && <p className="clerk-error" role="alert">{error}</p>}
        {flow && (
          <section className="clerk-flow">
            <div className="clerk-progress">
              <strong>Case {flow.n} · {flow.name}</strong>
              <span>step {step + 1} of {flow.steps.length}</span>
            </div>
            <p>Now: {flow.steps[step]?.label}</p>
            {next ? <button className="clerk-main" disabled={disabled || !live} onClick={() => send("step")}>
              <span>NEXT</span>
              <strong>{next.label}</strong>
              <small>{next.note}</small>
            </button> : <p>Case complete · pick another case</p>}
            <div className="clerk-row">
              <button disabled={disabled || !live} onClick={() => send("again")}>AGAIN</button>
              <button disabled={disabled} onClick={() => send("toggle")}>{live ? "← COURT ROOM" : "RESUME CASE"}</button>
              <button disabled={disabled} aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>CHANGE CASE</button>
            </div>
          </section>
        )}
        {(!flow || choosing) && <section className="clerk-cases" aria-label="Cases">{CASES.map((c) => (
          <button key={c.n} className="clerk-case" aria-current={flow === c ? "step" : undefined}
            disabled={disabled} onClick={() => send("case", { n: c.n })}>
            <span>PIÈCE {c.n}</span> {c.name}
            <small>{c.problem}</small>
          </button>
        ))}</section>}
        <section>
          <label htmlFor="clerk-path">Open page</label>
          <form onSubmit={(e) => { e.preventDefault(); void send("open", { path: target }); }}>
            <input id="clerk-path" placeholder="/quotes/waiting" maxLength={120} value={path}
              onChange={(e) => setPath(e.target.value)} autoCapitalize="none" spellCheck={false} />
            <button disabled={disabled || target.startsWith("//") || target.includes("\\") || target.length > 120}>GO</button>
          </form>
          <div className="clerk-row">
            <button disabled={browserDisabled} onClick={() => send("back")}>← Back</button>
            <button disabled={browserDisabled} onClick={() => send("reload")}>↻ Reload</button>
            <button disabled={disabled} onClick={() => send("open", { path: "/home" })}>⌂ Home</button>
          </div>
        </section>
        <section>
          <label htmlFor="clerk-prompt">Send prompt</label>
          <form onSubmit={(e) => { e.preventDefault(); void send("prompt", { text: prompt }); }}>
            <input id="clerk-prompt" placeholder="What's slowing us down?" maxLength={500} value={prompt}
              disabled={busy} onChange={(e) => setPrompt(e.target.value)} />
            <button disabled={browserDisabled || !prompt.trim()}>SEND</button>
          </form>
          <button className="clerk-approve" disabled={browserDisabled} onClick={() => send("approve")}>
            APPROVE DOC <small>clicks the page's approve button</small>
          </button>
          {browserDisabled && !disabled && <p>Open a page to use the browser controls.</p>}
        </section>
        <details className="clerk-more">
          <summary>More tools</summary>
          <div className="clerk-buttons">
            <button disabled={!ready || busy || (stage?.piece ?? 0) > 5} onClick={() => send("next")}>
              {(stage?.piece ?? 0) >= 5 ? "PLAN ACCEPTÉ" : "NEXT PIECE"}
            </button>
            {!flow && <button disabled={!ready || busy} onClick={() => send("toggle")}>
              {live ? "← COURT ROOM" : "SHOW LIVE APP"}
            </button>}
            <button disabled={!ready || busy} onClick={() => send("lapse")}>
              TIME-LAPSE
            </button>
            <button disabled={!ready || busy} onClick={hire}>
              TRIGGER HIRE
            </button>
            <button className="clerk-reset" disabled={!ready || busy} onClick={() => send("reset")}>
              RESET SCENE
            </button>
            <button className="clerk-reset" disabled={!ready || busy} onClick={resetHires}>
              RESET HIRES FOR STAGE
            </button>
          </div>
          {origin && (
            <section className="clerk-origin">
              <h2>Why we hired the Parts coordinator</h2>
              <p>
                <strong>{origin.count}</strong> jobs stuck waiting for parts.
              </p>
              <p>
                For <strong>{origin.inBuilding}</strong> of them, the part is already in the building.
              </p>
            </section>
          )}
          {notice && <p className="clerk-now">{notice}</p>}
          <p className="clerk-help">Reset scene changes only the court screen. Reset hires removes hires and votes, nothing else.</p>
        </details>
      </main>
      <aside className="clerk-preview" ref={previewRef}>
        {preview && (
          <div className="clerk-preview-box">
            <iframe
              key={ready ? code : ""}
              data-clerk-code={ready ? code : undefined}
              src="/court?preview=1"
              title="Court preview"
              style={{ width: PREVIEW_WIDTH, height: 900, transform: `scale(${scale})`, transformOrigin: "top left", border: 0 }}
            />
          </div>
        )}
      </aside>
    </div>
  );
}
