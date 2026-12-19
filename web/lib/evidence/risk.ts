// Deterministic work-type risk ranking for quote requests.
// Risk = anticipated delay (request-to-send above a threshold), using only intake-visible features.
// Never uses montant_ht, statut, date_envoi or date_reponse of the request being ranked.
import { daysBetween, toIsoDate, type Row } from "./parse";

export interface QuoteIntake {
  id: string;
  branch: string; // agence
  work_type: string; // objet
  origin: string; // origine
  requested_at: string; // ISO date
  linked_visit: boolean;
}

export interface WorkTypeBaseline {
  as_of: string;
  threshold_days: number;
  prior_rate: number;
  smoothing: number;
  eligible: number;
  by_work_type: Record<string, { n: number; late: number; rate: number }>;
}

export interface RankedQuote {
  id: string;
  rank: number;
  score: number; // smoothed historical late rate for this work type, 0..1
  model: "worktype_ranking";
  work_type: string;
  basis: { n: number; late: number };
  age_days: number;
}

/** Keep only the fields visible at intake. */
export function intakeFromDevisRow(r: Row): QuoteIntake {
  return {
    id: r.devis_id,
    branch: r.agence,
    work_type: r.objet,
    origin: r.origine,
    requested_at: toIsoDate(r.date_demande)!,
    linked_visit: (r.intervention_liee ?? "") !== "",
  };
}

/**
 * Build late rates per work type from history known at `asOf`.
 * Eligible rows: requested at least `thresholdDays` before asOf, so their outcome is known at asOf.
 * Late: not sent within thresholdDays (a send on or after asOf counts as unknown at asOf, so as unsent).
 */
export function buildWorkTypeBaseline(history: Row[], asOf: string, thresholdDays = 7, smoothing = 10): WorkTypeBaseline {
  const counts: Record<string, { n: number; late: number }> = {};
  let n = 0;
  let late = 0;
  for (const r of history) {
    const req = toIsoDate(r.date_demande);
    if (!req || daysBetween(req, asOf) < thresholdDays) continue;
    const sent = toIsoDate(r.date_envoi);
    const knownSent = sent && sent < asOf ? sent : null;
    const isLate = !knownSent || daysBetween(req, knownSent) > thresholdDays;
    const c = (counts[r.objet] ??= { n: 0, late: 0 });
    c.n++;
    n++;
    if (isLate) {
      c.late++;
      late++;
    }
  }
  const prior = n ? late / n : 0;
  const by_work_type: WorkTypeBaseline["by_work_type"] = {};
  for (const [k, c] of Object.entries(counts)) by_work_type[k] = { ...c, rate: (c.late + prior * smoothing) / (c.n + smoothing) };
  return { as_of: asOf, threshold_days: thresholdDays, prior_rate: prior, smoothing, eligible: n, by_work_type };
}

/**
 * Rank open quote requests by work-type risk. Highest score first.
 * Ties: older request first, then id. Unknown work types get the prior rate.
 */
export function rankQuoteRisk(quotes: QuoteIntake[], baseline: WorkTypeBaseline, now: string = baseline.as_of): RankedQuote[] {
  const scored = quotes.map((q) => {
    const b = baseline.by_work_type[q.work_type];
    return {
      id: q.id,
      score: b ? b.rate : baseline.prior_rate,
      model: "worktype_ranking" as const,
      work_type: q.work_type,
      basis: { n: b?.n ?? 0, late: b?.late ?? 0 },
      age_days: daysBetween(q.requested_at, now),
      requested_at: q.requested_at,
    };
  });
  scored.sort((a, b) => b.score - a.score || a.requested_at.localeCompare(b.requested_at) || a.id.localeCompare(b.id));
  return scored.map(({ requested_at: _r, ...s }, i) => ({ ...s, rank: i + 1 }));
}

export interface TopKEvaluation {
  train_as_of: string;
  test_from: string;
  test_to: string;
  threshold_days: number;
  k: number;
  eligible: number;
  late_rate_all: number;
  late_in_top_k: number;
  precision_at_k: number;
}

/**
 * Chronological check: freeze the baseline at trainAsOf, rank requests made in [testFrom, testTo),
 * count confirmed late cases (send delay > threshold, or never sent) in the top k slots.
 */
export function evaluateTopK(rows: Row[], trainAsOf: string, testFrom: string, testTo: string, k = 10, thresholdDays = 7): TopKEvaluation {
  const baseline = buildWorkTypeBaseline(rows, trainAsOf, thresholdDays);
  const test = rows.filter((r) => {
    const d = toIsoDate(r.date_demande);
    return d !== null && d >= testFrom && d < testTo;
  });
  const isLate = (r: Row) => {
    const sent = toIsoDate(r.date_envoi);
    return !sent || daysBetween(toIsoDate(r.date_demande)!, sent) > thresholdDays;
  };
  const lateById = new Map(test.map((r) => [r.devis_id, isLate(r)]));
  const ranked = rankQuoteRisk(test.map(intakeFromDevisRow), baseline, testFrom).slice(0, k);
  const lateTop = ranked.filter((r) => lateById.get(r.id)).length;
  const lateAll = [...lateById.values()].filter(Boolean).length;
  return {
    train_as_of: trainAsOf,
    test_from: testFrom,
    test_to: testTo,
    threshold_days: thresholdDays,
    k,
    eligible: test.length,
    late_rate_all: test.length ? lateAll / test.length : 0,
    late_in_top_k: lateTop,
    precision_at_k: ranked.length ? lateTop / ranked.length : 0,
  };
}

/** Ranking of quotes still to send (statut a_envoyer) at the snapshot, plus the chronological check. */
export function buildRiskReport(devis: Row[], snapshot: string) {
  const baseline = buildWorkTypeBaseline(devis, snapshot);
  const open = devis.filter((r) => r.statut === "a_envoyer").map(intakeFromDevisRow);
  return {
    model: "worktype_ranking" as const,
    features: ["objet (work type)"],
    excluded_features: ["montant_ht", "statut", "date_envoi", "date_reponse"],
    baseline,
    ranked_a_envoyer: rankQuoteRisk(open, baseline, snapshot),
    evaluation: evaluateTopK(devis, "2026-06-01", "2026-06-01", "2026-09-01"),
    catboost: "not evaluated; baseline shipped",
  };
}
