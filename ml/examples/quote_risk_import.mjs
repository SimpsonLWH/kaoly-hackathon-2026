/**
 * Dependency-free import helper for data/scores/quote_risk.json.
 *
 * Contract: object keyed by the actual devis_id, value
 *   { "score": number, "model": "catboost" | "worktype_ranking",
 *     "computed_at": "ISO8601" }
 * Score is finite in [0, 1]; higher is riskier.
 *
 * `attachQuoteRisk` sets quote.risk to the matching stored entry, or to
 * `null` when the devis_id is not scored (the app shows "Not scored"; it
 * must NOT fall back to the training mean). It never touches quote.state.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const SCORE_MODELS = new Set(['catboost', 'worktype_ranking']);
export const ENTRY_KEYS = ['computed_at', 'model', 'score'];
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

export function defaultExportPath() {
  return path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '..',
    '..',
    'data',
    'scores',
    'quote_risk.json',
  );
}

/** Return a list of contract problems (empty array when valid). */
export function validateQuoteRisk(scores) {
  const problems = [];
  if (scores === null || typeof scores !== 'object' || Array.isArray(scores)) {
    return ['export is not a JSON object'];
  }
  for (const [key, entry] of Object.entries(scores)) {
    if (typeof key !== 'string' || key.trim() === '') problems.push(`blank key ${JSON.stringify(key)}`);
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
      problems.push(`${key}: entry is not an object`);
      continue;
    }
    const keys = Object.keys(entry).sort();
    if (keys.join(',') !== ENTRY_KEYS.join(',')) problems.push(`${key}: wrong fields ${keys.join(',')}`);
    if (typeof entry.score !== 'number' || !Number.isFinite(entry.score)) problems.push(`${key}: score not finite`);
    else if (entry.score < 0 || entry.score > 1) problems.push(`${key}: score out of [0,1]`);
    if (!SCORE_MODELS.has(entry.model)) problems.push(`${key}: unknown model ${entry.model}`);
    if (typeof entry.computed_at !== 'string' || !ISO_UTC.test(entry.computed_at)) {
      problems.push(`${key}: computed_at not ISO8601 UTC`);
    }
    if (problems.length > 50) break;
  }
  return problems;
}

/** Load and validate the score export. */
export function loadQuoteRisk(file = defaultExportPath()) {
  const scores = JSON.parse(readFileSync(file, 'utf8'));
  const problems = validateQuoteRisk(scores);
  if (problems.length) throw new Error(`quote_risk.json contract errors: ${problems.slice(0, 5).join('; ')}`);
  return scores;
}

/** Lookup by real devis_id. Returns the stored entry or null - never a mean. */
export function lookupQuoteRisk(scores, devisId) {
  if (typeof devisId !== 'string' || devisId.trim() === '') return null;
  if (!Object.prototype.hasOwnProperty.call(scores, devisId)) return null;
  return scores[devisId] ?? null;
}

/**
 * Pure: return a new quote object with `risk` attached (or null -> "Not scored").
 * quote.state is copied through untouched; the input object is not mutated.
 */
export function attachQuoteRisk(quote, scores) {
  const id = quote.devis_id ?? quote.id;
  const entry = lookupQuoteRisk(scores, id);
  return { ...quote, risk: entry ?? null };
}

// Friendly sample when run directly:  node ml/examples/quote_risk_import.mjs
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const scores = loadQuoteRisk();
  const demo = attachQuoteRisk({ devis_id: 'DV26-01439', state: 'ready_for_review' }, scores);
  const missing = attachQuoteRisk({ devis_id: 'DV99-99999', state: 'ready_for_review' }, scores);
  console.log(
    JSON.stringify(
      {
        rows: Object.keys(scores).length,
        demo_quote_risk: demo.risk,
        demo_quote_state: demo.state,
        synthetic_new_id: missing.risk,
        synthetic_label: missing.risk === null ? 'Not scored' : 'scored',
      },
      null,
      2,
    ),
  );
}
