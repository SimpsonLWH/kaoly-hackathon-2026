// Plain functional page. Styling comes later; keep data access in lib/ and API routes.
import { loadIndex, readManifest, findQuote } from "@/lib/data";
import { getStore, getStoreInfo } from "@/lib/store";
import { listEmployees } from "@/lib/seed";
import { readCounters } from "@/lib/store/events";
import { HireButton } from "@/components/HireButton";

export const dynamic = "force-dynamic";

const eur = (c: number | null | undefined) =>
  c === null || c === undefined ? "n/a" : (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

export default async function Home() {
  const employees = await listEmployees(getStore(), loadIndex("staff"));
  const ai = employees.filter((e) => e.kind === "ai");
  const humans = employees.filter((e) => e.kind === "human");
  const manifest = readManifest();
  const counters = await readCounters(getStore(), null);
  const q = findQuote("DV26-01439");

  return (
    <main>
      <h1>Brévane AI team</h1>
      <p>Synthetic company data. Store: {getStoreInfo().kind}.</p>

      <p>
        <a href="/case/new">Ask Tom (bakery freezer)</a> · <a href="/approvals">Approvals</a> · <a href="/feed">Feed</a> ·{" "}
        <a href="/billing">Billing</a> · <a href="/present">Presenter</a>
      </p>
      <HireButton />

      <h2>AI employees</h2>
      <ul>
        {ai.map((e) => (
          <li key={e.id}>
            {e.name} ({e.role}) [{e.status}]: {e.origin_story}
          </li>
        ))}
      </ul>

      <h2>Human staff</h2>
      <p>
        {humans.length} current staff: {humans.filter((h) => h.branch === "paris").length} Paris,{" "}
        {humans.filter((h) => h.branch === "lyon").length} Lyon. Source: rh/salaries.csv.
      </p>

      <h2>Counters (all visitors, HT)</h2>
      <ul>
        {Object.entries(counters.all).map(([k, v]) => (
          <li key={k}>{k}: {eur(v)}</li>
        ))}
      </ul>

      <h2>Example record</h2>
      {q ? (
        <p>
          {q.id}: {q.work_type}, {eur(q.amount_cents)} HT, status {q.status}, customer {q.customer_id}. Source:{" "}
          {q.src.file} key {q.src.key}.
        </p>
      ) : (
        <p>DV26-01439 not found in index.</p>
      )}

      <h2>Data index</h2>
      <ul>
        {Object.entries(manifest.counts).map(([k, v]) => (
          <li key={k}>{k}: {v} records</li>
        ))}
      </ul>

      <p>
        APIs: <a href="/api/feed">/api/feed</a>, <a href="/api/employees">/api/employees</a>,{" "}
        <a href="/api/approvals">/api/approvals</a>, <a href="/api/counter">/api/counter</a>,{" "}
        <a href="/api/session">/api/session</a>
      </p>
    </main>
  );
}
