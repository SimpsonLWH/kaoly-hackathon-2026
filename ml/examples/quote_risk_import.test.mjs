import test from 'node:test';
import assert from 'node:assert/strict';

import {
  attachQuoteRisk,
  loadQuoteRisk,
  lookupQuoteRisk,
  validateQuoteRisk,
} from './quote_risk_import.mjs';

const scores = loadQuoteRisk();
const ids = Object.keys(scores);

test('export satisfies the score contract', () => {
  assert.deepEqual(validateQuoteRisk(scores), []);
  assert.equal(ids.length, 4864);
  for (const id of ids) {
    const entry = scores[id];
    assert.equal(entry.model, 'worktype_ranking');
    assert.ok(Number.isFinite(entry.score) && entry.score >= 0 && entry.score <= 1);
    assert.match(entry.computed_at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  }
  // scores are ranked signals: top work type above the lowest
  assert.ok(Math.max(...ids.map((i) => scores[i].score)) > Math.min(...ids.map((i) => scores[i].score)));
});

test('a real exported id resolves to a stored quote.risk', () => {
  const entry = lookupQuoteRisk(scores, 'DV26-01439');
  assert.ok(entry, 'DV26-01439 must be present in the static export');
  assert.equal(entry, scores['DV26-01439']);
  assert.equal(typeof entry.score, 'number');
  assert.equal(entry.model, 'worktype_ranking');
});

test('attaching quote.risk leaves quote.state untouched', () => {
  const quote = { devis_id: 'DV26-01439', state: 'ready_for_review' };
  const snapshot = JSON.stringify(quote);
  const withRisk = attachQuoteRisk(quote, scores);
  assert.equal(withRisk.state, 'ready_for_review');
  assert.equal(quote.state, 'ready_for_review');
  assert.equal(JSON.stringify(quote), snapshot, 'input quote must not be mutated');
  assert.deepEqual(withRisk.risk, scores['DV26-01439']);
  assert.ok(withRisk.risk.score >= 0 && withRisk.risk.score <= 1);
  // quote.state and quote.risk are independent: a high score never changes state
  assert.notEqual(withRisk.state, 'blocked_chasing');
});

test('a synthetic new devis_id yields no score (Not scored, not the mean)', () => {
  assert.equal(lookupQuoteRisk(scores, 'DV99-99999'), null);
  const quote = { devis_id: 'DV99-99999', state: 'ready_for_review' };
  const withRisk = attachQuoteRisk(quote, scores);
  assert.equal(withRisk.risk, null);
  assert.equal(withRisk.state, 'ready_for_review');
  const priorMean = 0.8319862845946608;
  assert.notEqual(withRisk.risk, priorMean);
});

test('blank ids and prototype keys do not resolve', () => {
  assert.equal(lookupQuoteRisk(scores, ''), null);
  assert.equal(lookupQuoteRisk(scores, '   '), null);
  assert.equal(lookupQuoteRisk(scores, 'toString'), null);
  assert.equal(lookupQuoteRisk(scores, 'constructor'), null);
  assert.equal(lookupQuoteRisk(scores, undefined), null);
});

test('sampling exported ids never mutates quote.state', () => {
  const sample = ids.filter((_, i) => i % 97 === 0).slice(0, 50);
  assert.ok(sample.length > 0);
  for (const id of sample) {
    const before = { devis_id: id, state: 'ready_for_review' };
    const after = attachQuoteRisk(before, scores);
    assert.equal(after.state, 'ready_for_review');
    assert.equal(after.risk.score, scores[id].score);
  }
});
