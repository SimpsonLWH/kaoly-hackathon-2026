// Historical replay of real quotes (commerce/devis.csv) in bounded batches.
// Every event is simulated:true, mode historical_replay, session_id null (public, sanitized: IDs and amounts only).
// Each row is processed once per run (setIfAbsent per row). Each batch is claimed once, so two runners cannot double-count.
// The live quote path never waits for this.
import type { Store } from "../contract";
import { eurosToCents, type Row } from "./csv";
import { emit, TOM } from "./feed";

export const DEFAULT_RUN = "devis-snapshot-2026-12-01";

export interface ReplayProgress {
  run_id: string;
  total: number;
  cursor: number; // next row index
  processed: number;
  sent: number;
  never_sent: number;
  status_counts: Record<string, number>;
  /** request-to-send days -> count, for an exact median without keeping every value. */
  days_hist: Record<string, number>;
  started_at: string;
  finished_at: string | null;
  median_request_to_send_days: number | null;
}

const DAY = 86_400_000;
const k = {
  progress: (run: string) => `tom:replay:${run}`,
  batch: (run: string, cursor: number) => `tom:replay:${run}:batch:${cursor}`,
  row: (run: string, id: string) => `tom:replay:${run}:row:${id}`,
};

export function histMedian(hist: Record<string, number>): number | null {
  const entries = Object.entries(hist).map(([d, n]) => [Number(d), n] as const).sort((a, b) => a[0] - b[0]);
  const total = entries.reduce((s, [, n]) => s + n, 0);
  if (!total) return null;
  const at = (i: number) => {
    let seen = 0;
    for (const [d, n] of entries) if ((seen += n) > i) return d;
    return entries[entries.length - 1][0];
  };
  return total % 2 ? at((total - 1) / 2) : (at(total / 2 - 1) + at(total / 2)) / 2;
}

export async function getReplayProgress(store: Store, runId = DEFAULT_RUN): Promise<ReplayProgress | null> {
  return store.get<ReplayProgress>(k.progress(runId));
}

/** Process the next batch. Returns the progress after the batch (unchanged if another runner holds it or the run is done). */
export async function runReplayBatch(
  store: Store,
  quotes: Row[],
  o: { runId?: string; batchSize?: number; now?: () => Date } = {},
): Promise<ReplayProgress> {
  const runId = o.runId ?? DEFAULT_RUN;
  const now = o.now ?? (() => new Date());
  const size = Math.max(1, Math.min(o.batchSize ?? 250, 1000));
  const fresh: ReplayProgress = {
    run_id: runId, total: quotes.length, cursor: 0, processed: 0, sent: 0, never_sent: 0, status_counts: {}, days_hist: {},
    started_at: now().toISOString(), finished_at: null, median_request_to_send_days: null,
  };
  if (await store.setIfAbsent(k.progress(runId), fresh)) {
    await emit(store, {
      actor: TOM, to: [], kind: "note", label: `Replay started: Tom re-reads ${quotes.length.toLocaleString("en-US")} real quotes from the 1 Dec 2026 export (historical, simulated)`,
      ref: {}, simulated: true, mode: "historical_replay", correlation_id: `replay:${runId}`, session_id: null,
      sources: [{ file: "commerce/devis.csv", key: "all rows" }],
    }, now);
  }
  const p = (await store.get<ReplayProgress>(k.progress(runId)))!;
  if (p.finished_at || p.cursor >= quotes.length) return p;
  if (!(await store.setIfAbsent(k.batch(runId, p.cursor), now().toISOString()))) return p;

  const start = p.cursor;
  const end = Math.min(quotes.length, start + size);
  const batchDays: Record<string, number> = {};
  const asOf = now().getTime();
  for (let i = start; i < end; i++) {
    const r = quotes[i];
    if (!r.devis_id || !(await store.setIfAbsent(k.row(runId, r.devis_id), true))) continue;
    p.processed++;
    p.status_counts[r.statut] = (p.status_counts[r.statut] ?? 0) + 1;
    if (r.date_envoi && r.date_demande) {
      const d = Math.round((Date.parse(r.date_envoi) - Date.parse(r.date_demande)) / DAY);
      p.sent++;
      p.days_hist[d] = (p.days_hist[d] ?? 0) + 1;
      batchDays[d] = (batchDays[d] ?? 0) + 1;
    } else if (r.statut === "a_envoyer") {
      p.never_sent++;
      const cents = eurosToCents(r.montant_ht);
      const age = Math.floor((asOf - Date.parse(r.date_demande)) / DAY);
      await emit(store, {
        actor: TOM, to: [], kind: "note",
        label: `${r.devis_id}: drafted ${cents != null ? `€${(cents / 100).toFixed(2)} HT` : "amount unavailable"} on ${r.date_demande}, never sent (${age} days as of ${now().toISOString().slice(0, 10)})`,
        ref: { quote_id: r.devis_id }, simulated: true, mode: "historical_replay", correlation_id: `replay:${runId}`, session_id: null,
        sources: [{ file: "commerce/devis.csv", key: r.devis_id, note: `statut=a_envoyer, date_envoi empty` }],
      }, now);
    }
  }
  p.cursor = end;
  const bm = histMedian(batchDays);
  await emit(store, {
    actor: TOM, to: [], kind: "note",
    label: `Replayed quotes ${start + 1}-${end} of ${quotes.length.toLocaleString("en-US")}${bm != null ? `; median request-to-send in this batch ${bm} days` : ""}`,
    ref: {}, simulated: true, mode: "historical_replay", correlation_id: `replay:${runId}`, session_id: null,
    sources: [{ file: "commerce/devis.csv", key: `rows ${start + 1}-${end}` }],
  }, now);
  if (end >= quotes.length) {
    p.finished_at = now().toISOString();
    p.median_request_to_send_days = histMedian(p.days_hist);
    await emit(store, {
      actor: TOM, to: [], kind: "note",
      label: `Replay finished: ${p.processed.toLocaleString("en-US")} quotes; median request-to-send ${p.median_request_to_send_days} days over ${p.sent.toLocaleString("en-US")} sent quotes; ${p.never_sent} drafted and never sent`,
      ref: {}, simulated: true, mode: "historical_replay", correlation_id: `replay:${runId}`, session_id: null,
      sources: [{ file: "commerce/devis.csv", key: "date_envoi - date_demande where date_envoi set" }],
    }, now);
  }
  await store.set(k.progress(runId), p);
  return p;
}
