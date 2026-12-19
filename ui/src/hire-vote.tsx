import { useEffect, useState } from "react";
import { castFor, mascotUrl } from "./agent-accent";
import { AgentFace } from "./agent-face";
import { faceKeyOf } from "./agent-mood";
import { go } from "./router";
import { Button } from "./ui";
import "./team-page.css";
import "./team-chart.css";
import "./hire-vote.css";

// The hire vote: three choke points found in the data, each with the role it calls for. Each visitor votes once; the
// tally refreshes every 2 seconds. "Close vote and hire" hires the winner (POST /api/hire/vote/close).

type ChoiceKey = "parts" | "collections" | "renewals";
type Choice = { key: ChoiceKey; headline: string; role: string; employee_id: string; watches: string; method: string };
type Spec = { employee_id: string; name: string; role: string; why: string; watches: string; first_task: string };
type Closed = { winner: ChoiceKey; tally: Record<ChoiceKey, number>; spec?: Spec };
type State = { choices: Choice[]; tally: Record<ChoiceKey, number>; my_vote: ChoiceKey | null; closed: Closed | null };

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    credentials: "include",
    headers: { accept: "application/json", ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

function Face({ id, size }: { id: string; size: number }) {
  const face = faceKeyOf(id);
  const img = <img src={face ? `/faces/${face}.png` : mascotUrl(castFor({ character: "bean" }).slug)} alt="" width={size} height={size} />;
  return (
    <span className="chart-face" style={{ width: size, height: size }} aria-hidden="true">
      {face ? <AgentFace face={face} size={size} fallback={img} /> : img}
    </span>
  );
}

export function HireVote() {
  const [state, setState] = useState<State | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<"vote" | "close" | null>(null);

  useEffect(() => {
    let live = true;
    const load = () =>
      call<State>("/api/hire/vote")
        .then((s) => live && (setState(s), setProblem(null)))
        .catch(() => live && setProblem("The vote did not load. Trying again."));
    load();
    const t = setInterval(load, 2000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);

  const vote = async (choice: ChoiceKey) => {
    setBusy("vote");
    try {
      setState(await call<State>("/api/hire/vote", { choice }));
    } catch {
      setProblem("Your vote did not go through. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const close = async () => {
    setBusy("close");
    try {
      await call("/api/hire/vote/close", {});
      setState(await call<State>("/api/hire/vote"));
    } catch {
      setProblem("The hire did not go through. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const total = state ? Object.values(state.tally).reduce((a, b) => a + b, 0) : 0;
  const closed = state?.closed ?? null;
  const spec = closed?.spec;

  return (
    <main className="section-main">
      <div className="team-page hire-vote">
        <h1 className="team-page-title">Who should Brévane hire next?</h1>
        <p className="hire-lede">
          Brévane can't hire anyone, so it hires software. Its records show three places where work is stuck. One vote
          each.
        </p>
        {problem && <p className="hire-problem">{problem}</p>}
        {!state && !problem && <p className="team-empty">Loading the vote…</p>}
        {state && (
          <ol className="hire-choices">
            {state.choices.map((c) => {
              const n = state.tally[c.key] ?? 0;
              const pct = total ? Math.round((n / total) * 100) : 0;
              const mine = state.my_vote === c.key;
              const won = closed?.winner === c.key;
              return (
                <li key={c.key} className={`chart-card hire-choice${mine ? " hire-mine" : ""}${won ? " hire-won" : ""}`}>
                  <div className="hire-choice-top">
                    <Face id={c.employee_id} size={48} />
                    <div className="chart-node-text">
                      <span className="chart-node-name">{c.role}</span>
                      {!spec && <span className="chart-node-role">{c.watches}</span>}
                    </div>
                  </div>
                  <p className="hire-headline">{c.headline}</p>
                  <div className="hire-bar" aria-hidden="true">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                  <div className="hire-count">
                    {n} vote{n === 1 ? "" : "s"}
                    {total ? ` · ${pct}%` : ""}
                    {won && <span className="chart-chip-note"> · Hired</span>}
                  </div>
                  {!closed &&
                    (state.my_vote ? (
                      <span className="chart-chip-note">{mine ? "Your vote" : ""}</span>
                    ) : (
                      <Button kind="primary" disabled={busy !== null} onClick={() => vote(c.key)}>
                        Vote for {c.role}
                      </Button>
                    ))}
                </li>
              );
            })}
          </ol>
        )}
        {state && !closed && (
          <div className="hire-close">
            <span className="chart-note">
              {total} vote{total === 1 ? "" : "s"} so far · updates every 2 seconds
            </span>
            <Button kind="secondary" disabled={busy !== null} onClick={close}>
              {busy === "close" ? "Hiring…" : "Close vote and hire"}
            </Button>
          </div>
        )}
        {spec && (
          <section className="chart-card hire-spec" aria-label="New hire">
            <div className="hire-choice-top">
              <Face id={spec.employee_id} size={64} />
              <div className="chart-node-text">
                <span className="chart-node-name">{spec.name} joined the team</span>
                <span className="chart-node-role">AI employee · {spec.role}</span>
              </div>
            </div>
            <dl className="hire-dl">
              <dt>Why hired</dt>
              <dd>{spec.why}</dd>
              <dt>What it watches</dt>
              <dd>{spec.watches}</dd>
              <dt>First task</dt>
              <dd>{spec.first_task}</dd>
            </dl>
            <Button kind="secondary" onClick={() => go({ name: "team", tab: "org" })}>
              See the org chart
            </Button>
          </section>
        )}
      </div>
    </main>
  );
}
