import { useEffect, useState } from "react";
import { AgentFace } from "./agent-face";
import { faceKeyOf } from "./agent-mood";
import { go } from "./router";
import { Section } from "./shell";
import { Button } from "./ui";
import "./team-page.css";
import "./work-doc.css";

// A document an AI employee wrote as its first task (GET /api/docs/<id>): title, one line, a table from the records,
// drafted messages (never sent), and the files the rows come from. Approving marks the plan approved and nothing else.

type Draft = { label: string; lang: string; text: string };
type Doc = {
  id: string;
  owner: string;
  title: string;
  summary: string;
  table: { columns: string[]; rows: string[][]; note?: string };
  drafts: Draft[];
  sources: { file: string; key?: string }[];
  approval_id: string;
  on_approve: string;
  state: "pending" | "approved" | "rejected";
  created_at: string;
};

const OWNER_NAME: Record<string, string> = {
  emp_collections_01: "Collections assistant",
  emp_renewals_01: "Renewals assistant",
  emp_parts_01: "Parts coordinator",
};

const FILE_LABEL: Record<string, string> = {
  "finance/factures_idf_sage.csv": "Paris invoices",
  "finance/factures_lyon_ebp.csv": "Lyon invoices",
  "contrats/contrats_maintenance.csv": "Maintenance contracts",
  "interventions/interventions_planifiees.csv": "Planned jobs",
};

export function WorkDocPage({ id }: { id: string }) {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    fetch(`/api/docs/${encodeURIComponent(id)}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => setDoc(j.doc))
      .catch(() => setProblem("This document is not here. It may have been cleared."));
  useEffect(() => {
    void load();
  }, [id]);

  const approve = async () => {
    if (!doc) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/approvals/${encodeURIComponent(doc.approval_id)}/approve`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      if (!r.ok) throw new Error();
      await load();
    } catch {
      setProblem("The approval did not go through. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const face = doc ? faceKeyOf(doc.owner) : null;
  const files = doc ? [...new Set(doc.sources.map((s) => s.file))] : [];
  return (
    <Section title="Document" bare>
      <div className="team-page work-doc">
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        {!doc && !problem && <p className="empty">Loading…</p>}
        {doc && (
          <>
            <div className="work-doc-by">
              {face && <AgentFace face={face} size={32} fallback={null} />}
              <span>
                {OWNER_NAME[doc.owner] ?? "AI employee"} · {new Date(doc.created_at).toISOString().slice(0, 10)}
              </span>
            </div>
            <h1 className="team-page-title">{doc.title}</h1>
            <p className="team-lede">{doc.summary}</p>
            <div className="work-doc-actions">
              {doc.state === "pending" ? (
                <Button kind="primary" disabled={busy} onClick={approve}>
                  {busy ? "Approving…" : "Approve the plan"}
                </Button>
              ) : (
                <span className="work-doc-state">Plan {doc.state}</span>
              )}
              <a className="work-doc-pdf" href={`/api/docs/${encodeURIComponent(doc.id)}/pdf`}>
                Download PDF
              </a>
            </div>
            <p className="work-doc-note">{doc.on_approve}</p>
            <div className="work-doc-scroll">
              <table className="work-doc-table">
                <thead>
                  <tr>
                    {doc.table.columns.map((c) => (
                      <th key={c} scope="col">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {doc.table.rows.map((r) => (
                    <tr key={r[0]}>
                      {r.map((v, i) => (
                        <td key={doc.table.columns[i]}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {doc.table.note && <p className="work-doc-note">{doc.table.note}</p>}
            {doc.drafts.map((d) => (
              <section key={d.label} className="work-doc-draft" aria-label={d.label}>
                <h2>
                  {d.label} <span className="work-doc-tag">Draft · not sent</span>
                </h2>
                <p lang={d.lang}>{d.text}</p>
              </section>
            ))}
            <div className="work-doc-sources" aria-label="Sources">
              {files.map((f) => (
                <span key={f} className="work-doc-chip">
                  {FILE_LABEL[f] ?? f.split("/").pop()} · {doc.sources.filter((s) => s.file === f).length} rows
                </span>
              ))}
            </div>
            <Button kind="secondary" onClick={() => go({ name: "team", tab: "org" })}>
              See the org chart
            </Button>
          </>
        )}
      </div>
    </Section>
  );
}
