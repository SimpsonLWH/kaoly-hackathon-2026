import { useEffect, useState } from "react";
import { ChipSet } from "./chip-set";
import { go } from "./router";
import { Section } from "./shell";
import "./chip-set.css";
import "./team-page.css";
import "./billing-check.css";

// "Was this billed?": pick any completed job and the Billing chaser answers from the invoice and contract records.

interface Job { id: string; date: string; branch: "paris" | "lyon"; work_type: string; machine: string }
interface Answer {
  id: string;
  answer: "invoiced" | "contract" | "on_list" | "nothing_to_bill" | "unknown";
  headline: string;
  detail: string;
  chips: { label: string }[];
}

const BRANCH = { paris: "Paris", lyon: "Lyon" } as const;
const BRANCH_OPTIONS = [
  { value: "paris", label: "Paris" },
  { value: "lyon", label: "Lyon" },
] as const;
const day = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function BillingCheck() {
  const [q, setQ] = useState("");
  const [date, setDate] = useState("");
  const [branch, setBranch] = useState<"paris" | "lyon" | "">("");
  const [type, setType] = useState("");
  const [types, setTypes] = useState<string[]>([]);
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<Job | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim());
    if (date) p.set("date", date);
    if (branch) p.set("branch", branch);
    if (type) p.set("type", type);
    const t = setTimeout(() => {
      fetch(`/api/billing/completed?${p}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((r) => {
          setJobs(r.jobs);
          setTotal(r.total);
          setTypes(r.types ?? []);
          setError("");
        })
        .catch((e: Error) => e.name !== "AbortError" && setError("The job list did not load. Try again in a moment."));
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, date, branch, type]);

  async function ask(job: Job) {
    setPicked(job);
    setAnswer(null);
    setAsking(true);
    try {
      const r = await fetch(`/api/billing/check/${encodeURIComponent(job.id)}`);
      setAnswer(await r.json());
    } catch {
      setAnswer({ id: job.id, answer: "unknown", headline: "I could not check this job just now. Try again.", detail: "", chips: [] });
    } finally {
      setAsking(false);
    }
  }

  return (
    <Section title="Billing chaser" bare>
      <div className="team-page bc-page">
        <h1 className="team-page-title">Was this billed?</h1>
        <p className="bc-lede">
          Pick a finished job. I check it against every invoice and maintenance contract.{" "}
          <button type="button" className="text-action" onClick={() => go({ name: "job", id: "thread_billing" })}>
            Back to my thread
          </button>
        </p>

        {picked && (
          <section className={`bc-answer bc-${answer?.answer ?? "asking"}`} aria-live="polite">
            <p className="bc-question">
              Was this billed? {picked.work_type}, {picked.machine.toLowerCase()}, {BRANCH[picked.branch]}, {day(picked.date)}
            </p>
            {asking || !answer ? (
              <p className="bc-headline">Checking the records…</p>
            ) : (
              <>
                <p className="bc-headline">{answer.headline}</p>
                {answer.detail && <p className="bc-detail">{answer.detail}</p>}
                {answer.chips.length > 0 && (
                  <div className="chip-set" aria-label="Records I checked">
                    {answer.chips.map((c, i) => (
                      <span key={i} className="chip-toggle on">
                        {c.label}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        <div className="bc-filters">
          <input
            className="bc-input"
            type="search"
            placeholder="Oven, dishwasher, leak check…"
            aria-label="Search completed jobs"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <input className="bc-input bc-date" type="date" aria-label="Job date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <ChipSet
          label="Branch"
          options={BRANCH_OPTIONS}
          value={branch ? [branch] : []}
          onChange={(v, on) => setBranch(on ? v : "")}
        />
        <ChipSet
          label="Work type"
          options={types.map((t) => ({ value: t, label: t }))}
          value={type ? [type] : []}
          onChange={(v, on) => setType(on ? v : "")}
        />

        {error && <p className="bc-detail">{error}</p>}
        {jobs && (
          <>
            <p className="bc-count">
              {total === 0 ? "No completed jobs match." : total > jobs.length ? `Newest ${jobs.length} of ${total.toLocaleString("en-GB")} completed jobs` : `${total} completed jobs`}
            </p>
            <ul className="bc-list">
              {jobs.map((j) => (
                <li key={j.id} className={picked?.id === j.id ? "on" : undefined}>
                  <span className="bc-when">{day(j.date)}</span>
                  <span className="bc-what">
                    {j.work_type} · {j.machine}
                  </span>
                  <span className="bc-where">{BRANCH[j.branch]}</span>
                  <button type="button" className="chip-toggle" aria-label={`Was this billed? ${j.work_type}, ${day(j.date)}`} onClick={() => ask(j)} disabled={asking && picked?.id === j.id}>
                    Check
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Section>
  );
}
