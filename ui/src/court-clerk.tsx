import { useEffect, useState } from "react";
import { CASES, type StageState as Stage, type StageAction as Action } from "./court-cases";
import "./court.css";

// The clerk console (/clerk): big buttons for a phone. It drives the court screen through /api/court/state,
// using the code the court screen shows. Not linked from anywhere.

type HireResult = { hire?: { trigger?: { evidence?: { count?: number; in_building?: number } } } };

function savedCode(): string {
  try {
    return localStorage.getItem("court:clerk-code") ?? "";
  } catch {
    return "";
  }
}

export function CourtClerk() {
  const [code, setCode] = useState(savedCode);
  const [stage, setStage] = useState<Stage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [origin, setOrigin] = useState<{ count: number; inBuilding: number } | null>(null);
  const ready = /^[0-9]{4}$/.test(code);
  const flow = CASES.find((c) => c.n === stage?.demo);
  const step = stage?.step ?? 0;
  const next = flow?.steps[step + 1];

  useEffect(() => {
    try {
      localStorage.setItem("court:clerk-code", code);
    } catch {
      // Only a convenience.
    }
    setStage(null);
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

  async function send(action: Action, n?: number) {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/court/state", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, action, n }),
      });
      if (!r.ok) throw new Error("The court screen did not answer. Check the code.");
      setStage(((await r.json()) as { state: Stage }).state);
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
    <main className="clerk">
      <h1>Clerk</h1>
      <label className="clerk-code">
        Code on the court screen
        <input
          inputMode="numeric"
          disabled={busy}
          maxLength={4}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
          placeholder="1234"
        />
      </label>
      {ready && stage && (
        <p className="clerk-now">
          {pieceLabel} · showing {stage.mode === "scene" ? "the court" : "the live app"}
        </p>
      )}
      {error && <p className="clerk-error" role="alert">{error}</p>}
      <div className="clerk-buttons">
        {flow && (
          <section className="clerk-flow">
            <strong>Case {flow.n} · {flow.name} · step {step + 1} of {flow.steps.length}</strong>
            <p>{flow.steps[step]?.note}</p>
            {stage?.mode === "live" && <>
              {next && <button className="clerk-main" disabled={busy} onClick={() => send("step")}>
                NEXT STEP <small>{next.label}</small>
              </button>}
              <button disabled={busy} onClick={() => send("again")}>AGAIN</button>
            </>}
            <button disabled={busy} onClick={() => send("toggle")}>
              {stage?.mode === "live" ? "SHOW SCENE" : "RESUME CASE"}
            </button>
          </section>
        )}
        {CASES.map((c) => (
          <button key={c.n} className="clerk-case" aria-current={flow === c ? "step" : undefined}
            disabled={!ready || busy} onClick={() => send("case", c.n)}>
            <span>PIÈCE {c.n}</span> {c.name}
            <small>{c.problem}</small>
          </button>
        ))}
        <button disabled={!ready || busy || (stage?.piece ?? 0) > 5} onClick={() => send("next")}>
          {(stage?.piece ?? 0) >= 5 ? "PLAN ACCEPTÉ" : "NEXT PIECE"}
        </button>
        {!flow && <button disabled={!ready || busy} onClick={() => send("toggle")}>
          {stage?.mode === "live" ? "SHOW SCENE" : "SHOW LIVE APP"}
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
    </main>
  );
}
