# Quote-risk scorer — Kaoly 2026 (`kaoly-2026-hackathon-ml`)

Ranks the risk that a quote takes **more than two calendar days to send**.
Scores are ranking signals, not calibrated probabilities. The scorer does not
change `quote.state`, does not send or chase anything, and does not diagnose
the delay.

**Status: `worktype_ranking` ships. CatBoost did not earn its place on the
locked replay.** The exported score file is
`data/scores/quote_risk.json` (4,864 rows, 12 distinct work-type rates).

| | |
|---|---|
| Branch / worktree | `kaoly-2026-hackathon-ml` off team base `c0ddcc0` (origin/main) |
| Deliverable | `data/scores/quote_risk.json` + `quote_risk.provenance.json` |
| Model | `worktype_ranking` (smoothed work-type late rate, m=5, fit at 2026-08-12 cutoff) |
| Replay | 104 fully observable daily snapshots, 891 filled slots |
| Headline | work-type 8.70 late picks / 10 vs CatBoost 8.60 vs oldest-first 8.61 |
| CatBoost verdict | failed the pre-set rule: paired delta −0.09, CI [−0.20, +0.03], 1/3 slices positive |

---

## 1. Commands that were actually run

Working directory: `kaoly-hackathon-2026-ml/` (git worktree of
`SimpsonLWH/kaoly-hackathon-2026`).

```sh
# isolated env (Python 3.15 has no CatBoost wheel, so Homebrew Python 3.11)
/opt/homebrew/bin/python3.11 -m venv .venv
.venv/bin/pip install numpy pandas catboost pytest      # -> ml/requirements.txt
# numpy 2.4.6, pandas 3.1.2, catboost 1.2.10, pytest 9.2.0

.venv/bin/python ml/scripts/audit_data.py               # ~0.1 s
.venv/bin/python ml/scripts/run_validation_tuning.py    # ~11 s (bounded grid, 18 CatBoost fits)
.venv/bin/python ml/scripts/run_locked_replay.py        # ~1.3 s
.venv/bin/python ml/scripts/build_export.py             # ~0.5 s  (--computed-at for a test clock)
.venv/bin/python -m pytest ml/tests -q                  # 48 passed, ~1.1 s
node --test ml/examples/quote_risk_import.test.mjs       # 6 passed, ~65 ms
node ml/examples/quote_risk_import.mjs                   # sample lookup (safe output)
```

or everything at once: `bash ml/scripts/run_all.sh`.

**Pinned data / path override.** `quote_risk/data.py` pins commit
`c15718258f037136489e2aea5a8225390ad3687d` and sha256
`101300712b790538ecf1715ba0bd82baf62ffb6ecee8caadbe94289c86d3cc40`
(4,864 rows). Default source is `data/commerce/devis.csv` in this repo
(verified: **hash matches the pin**). Override with an explicit path or
`KAOLY_DEVIS_CSV=/path/to/devis.csv`; a hash mismatch is an error, and if no
local copy matches the pinned URL is fetched and re-verified (`fetch_pinned`).

Timings from this run: start 12:22 CET, audit 12:29, validation tuning 12:34,
locked replay 12:36, export 12:42, tests 12:44. Total ≈ 22 min.

---

## 2. Data audit (recomputed, not hard-coded)

`ml/results/data_audit.json`

| Check | Value |
|---|---:|
| Rows / unique `devis_id` / duplicate IDs | 4,864 / 4,864 / 0 |
| Missing request date / malformed request / malformed sent / negative intervals | 0 / 0 / 0 / 0 |
| Sent rows | 4,830 |
| Late (`(sent − request).days > 2`) / on-time | **3,996 / 834** → **82.73 %** late |
| Unsent rows (`a_envoyer`) | 34 |
| … known late (deadline ended on/before export) | 27 |
| … censored / unknown (deadline after export) | 7 |
| All known labels: late / total | 4,023 / 4,857 → 82.83 % |
| Delay days min / max / same-day / exactly 2 / exactly 3 | 0 / 117 / 46 / 490 / 495 |

Reconciliation with the prior check: 4,864 rows ✓, 4,830 with send dates ✓,
34 unsent ✓, 3,996/4,830 late = 82.7 % ✓. From 2026-08-12: **761** quotes
requested (15.65 % of rows; 727 sent) → 583 late (80.2 %), **71/81** late
`Installation chambre froide / cuisine complète`, **106/157** late
`Contrat de maintenance` ✓ — this reproduces the prior cutoff, so the locked
test starts **2026-08-12** by request date.

**Label rule.** Late = `(date_envoi − date_demande).days > 2` on the local
calendar dates as written; exactly two days is not late (not a 48-hour clock).
`date_envoi − date_demande` is never negative in the data.

**Observation cutoff.** The export is dated 2026-12-01 and contains events
dated 2026-12-01 (6 sends, 1 request), so the snapshot covers the whole export
date. An unsent quote is a known late only when `request_date + 2 <=
2026-12-01`; later deadlines are censored/unknown and are **never** counted as
on-time. 7 rows (requested 2026-11-30 ×6, 2026-12-01 ×1) are censored.

**Trailing-day sensitivity** (drop the last request days):

| Drop request dates ≥ | rows | late | on-time | unknown | late rate (known) |
|---|---:|---:|---:|---:|---:|
| 2026-12-01 | 4,863 | 4,023 | 834 | 6 | 82.83 % |
| 2026-11-30 | 4,855 | 4,023 | 832 | 0 | 82.86 % |
| 2026-11-29 | 4,854 | 4,022 | 832 | 0 | 82.86 % |
| 2026-11-26 | 4,841 | 4,009 | 832 | 0 | 82.81 % |

The known late rate moves by ≤ 0.05 pp — the trailing days do not change the
picture.

---

## 3. Splits and label maturity

Split by **whole request dates** (no shuffle):

| Split | Request dates | Rows (all) |
|---|---|---:|
| train | 2024-12-02 → 2026-04-30 | 3,424 |
| validation | 2026-05-01 → 2026-08-11 | 679 |
| **test (locked)** | **2026-08-12 → 2026-12-01** | **761** |

**Maturity gap.** A quote requested on day `d` is late iff it is unsent after
day `d+2`, so at the start of cutoff day `C` its label is only observable for
`d + 2 < C` → **request date ≤ C − 3**. Every fit uses only those rows
(`eligible_training`).

- validation fit cutoff 2026-05-01 → eligible request ≤ 2026-04-28 (**3,405 rows**)
- test fit cutoff 2026-08-12 → eligible request ≤ 2026-08-09 (**4,083 rows**)

The model evaluated on the locked window is the frozen artifact fitted at the
test cutoff (train + validation rows, nothing later). **No refit was done after
the replay.** The exported file is that same frozen artifact: test-window
quotes are its held-out scores; earlier quotes are in-sample (static historical
lookup). `ml/RELEASE_RULE.md` records the release rule, written before the
locked replay was run.

---

## 4. Features (intake only)

Used: `objet` (work type), `agence` (branch), `origine` (source) and
request-calendar features from `date_demande` — `request_month`,
`request_weekday`, `request_day`.

Never used: `montant_ht` (final price), `statut`, `date_reponse`,
`date_envoi`, `redige_par`, `intervention_liee`, `client_ref`.

Work-type availability: `objet` is populated on all 4,864 quote rows (the
request record's work type) while outcome fields are missing where expected
(`date_envoi` 34, `date_reponse` 2,091) — it is the type the quote desk sees
when it records a request. The live inbound email → CSV work-category mapping
is **not verified** (Ash's note), so a new/unmatched `devis_id` gets **no
score** and the app shows "Not scored". Missing or unseen work types in either
scorer fall back to the frozen **train-wide late rate** (prior 0.8320 at the
test cutoff) — never a holdout rate, never a mean baked into a missing lookup.

`run_replay` hands scorers an **intake view** (outcome-bearing fields blanked)
so no scorer can read `date_envoi` by accident.

---

## 5. Models

**Work-type ranking (shipped).** Smoothed late rate fitted on eligible earlier
training rows only:

    rate(t) = (late_t + m · prior) / (n_t + m),  prior = train-wide late rate, m = 5

Validation grid chose m = 5 (m ∈ {0,5,10,20,40,80}; mean snapshot late/10:
8.8082 / **8.8189** / 8.8189 / 8.8189 / 8.8189 / 8.7976; ties resolved to the
smaller m). Locked-window rates (m=5, 4,083 eligible rows, 3,397 late):

| work type | n | late | score |
|---|---:|---:|---:|
| Remplacement chambre froide positive | 18 | 18 | 0.963475 |
| Remplacement cellule de refroidissement | 26 | 25 | 0.940643 |
| Remplacement saladette / table réfrigérée | 58 | 55 | 0.939047 |
| Remplacement vitrine réfrigérée | 203 | 181 | 0.890192 |
| Remplacement armoire réfrigérée | 101 | 90 | 0.888301 |
| Remplacement groupe de condensation | 29 | 26 | 0.887057 |
| Installation chambre froide / cuisine complète | 425 | 370 | 0.870139 |
| Remplacement équipement | 1,236 | 1,068 | 0.863948 |
| Réparation lourde | 665 | 572 | 0.859940 |
| Extension / ajout matériel | 502 | 429 | 0.854359 |
| Remplacement chambre froide négative | 23 | 19 | 0.827140 |
| Contrat de maintenance | 797 | 544 | 0.683491 |

Runs without CatBoost (pure Python). Missing/unseen → prior 0.831986.

**CatBoost.** `CatBoostClassifier` 1.2.10, Logloss, seed 42, thread_count 4,
categorical inputs `objet`, `agence`, `origine` + numeric calendar features.
Bounded validation-only grid: iterations {200,400,800} × depth {3,4,6} ×
learning_rate {0.05,0.10} = 18 fits (≤ 1.04 s each). Best validation:
**iterations 200, depth 6, lr 0.05** → val mean 8.8508 late/10 vs work-type
8.8189 (a +0.03 edge on validation that did not survive the locked window).

**Oldest-first.** Sort by request date, then `devis_id`. Same ID tie-break as
the score rankers. ties in score → oldest request date → `devis_id`.

---

## 6. Locked replay design

- **Snapshots**: daily at start of day D, D = 2026-08-14 … 2026-12-01
  (110 candidate days; **105** had a non-empty queue).
- **Start-of-day convention**: at D only dates < D are known; a quote is
  *open* if it has no send date or `date_envoi >= D` (a send on D is not yet
  known).
- **Eligible ("savable") queue at D**: open quotes requested on **D−2 or D−1**
  — still inside the two-calendar-day on-time window. (Quotes requested earlier
  and still open are already past their deadline; see the saturation check.)
- **Budget**: every ranker gets the identical quote IDs and
  `min(10, queue size)` slots per snapshot; ties break on oldest request date
  then `devis_id`.
- **No outcome filtering**: the queue is built only from request/send dates
  known at D. Censored outcomes stay in the queue and are reported separately.
- **Main comparison** = the 104 snapshots whose queue has no unknown outcome
  (the only censored snapshot, 2026-12-01, is reported separately).

Queue coverage (fully observable): 104 snapshots · 891 slots · 1,422 queue
memberships · queue size 1–29 · 744 distinct queue quotes · queue late rate
85.02 % (1,209 late / 213 on-time).

---

## 7. Results — locked window (request dates ≥ 2026-08-12)

### Main: fully observable snapshots (104 snapshots, 891 filled slots)

| Ranker | late picks | on-time | unknown | late picks / 10 filled slots (pooled) | mean per snapshot | distinct quotes picked | repeated picks |
|---|---:|---:|---:|---:|---:|---:|---:|
| **work-type ranking (shipped)** | **775** | 116 | 0 | **8.70** | **8.69** | 547 | 344 |
| CatBoost | 766 | 125 | 0 | 8.60 | 8.60 | 549 | 342 |
| oldest-first | 767 | 124 | 0 | 8.61 | 8.61 | 664 | 227 |

**Paired CatBoost − work-type** (per snapshot, late picks per 10):
mean **−0.087**, median 0.0, min −1.0, max +1.0; CatBoost better in 7
snapshots, work-type better in 16, tied in 81.
95 % **ISO-week block bootstrap** (17 blocks, 2000 reps, seed 20261219):
[**−0.196, +0.034**], P(delta ≤ 0) = 0.93. Sensitivity with 14-day blocks:
[−0.178, +0.010].

**Stability across time slices** (fully observable, equal-count thirds):

| Slice | Dates | Snapshots | work-type | CatBoost | oldest-first | CB − WT |
|---|---|---:|---:|---:|---:|---:|
| 1 | 2026-08-14 → 2026-09-19 | 35 | 9.14 | 8.92 | 9.08 | −0.20 |
| 2 | 2026-09-20 → 2026-10-24 | 34 | 8.94 | 8.81 | 8.81 | −0.12 |
| 3 | 2026-10-25 → 2026-11-30 | 35 | 7.93 | 8.00 | 7.86 | +0.06 |

(per slice: late picks per 10 filled slots, pooled.)

### All snapshots incl. the censored one (105 snapshots, 899 slots)

| Ranker | late | on-time | unknown | per 10 (pooled) | mean per snapshot |
|---|---:|---:|---:|---:|---:|
| work-type ranking | 776 | 117 | 6 | 8.63 | 8.62 |
| CatBoost | 767 | 126 | 6 | 8.53 | 8.53 |
| oldest-first | 768 | 125 | 6 | 8.54 | 8.54 |

Censored snapshot 2026-12-01: queue 8 (1 late, 1 on-time, **6 unknown**); all
three rankers pick the same 8. Counting those unknowns as late would put
work-type at 8.70 upper bound — it cannot flip the verdict. Excluding them
from the denominator gives the same ordering.

### Saturation check only: all-open backlog queue

If the queue is every open quote regardless of age (requested < D, not sent
before D), 110 snapshots × 10 slots = 1,100: work-type 9.78, CatBoost 9.68,
oldest-first 10.00 per 10. That queue is ~98 % already past deadline, so the
"late pick" metric is saturated and cannot discriminate — not used for the
decision.

**What these numbers do not say.** Repeated picks (344 of 891 slots repeat a
quote already picked on an earlier snapshot) are **not** independent choices
and **not** throughput: same-budget ranking of a replayed queue is all this
measures. Picking more at-risk quotes is not proof of faster sends, throughput
or revenue. `quote.risk` is independent of `quote.state`.

---

## 8. Release rule and decision

Rule fixed before the locked replay (`ml/RELEASE_RULE.md`): CatBoost ships only
if **all** hold on the fully observable snapshots — (a) mean paired delta ≥
+0.50 per ten, (b) positive in ≥ 2 of 3 slices, (c) 95 % ISO-week bootstrap
lower bound > 0, (d) export contract tests pass.

Observed: (a) −0.087 ✗, (b) 1 of 3 ✗, (c) −0.196 ✗, (d) pass ✓ →
**`worktype_ranking` ships**. CatBoost tied/underperformed work-type and
oldest-first, with a noisy, non-positive lift.

---

## 9. Score contract and provenance

`data/scores/quote_risk.json` — object keyed by the actual `devis_id`:

```json
{"DV26-01439":{"computed_at":"2026-12-19T11:43:47Z","model":"worktype_ranking","score":0.888301}}
```

- 4,864 keys (= all real `devis_id`), no blank/duplicate keys, no extra fields.
- `score` finite in [0, 1]; higher is riskier; 12 distinct values (one per work
  type). Not a calibrated probability.
- `model` = `worktype_ranking` for every row (allowed: `catboost` |
  `worktype_ranking`).
- `computed_at` = actual UTC computation time (2026-12-19T11:43:47Z); an
  injected clock (`--computed-at`) is supported for tests.
- Provenance/version is separate: `data/scores/quote_risk.provenance.json`
  (model version `quote-risk-worktype-v1`, data url + commit + sha256, the
  smoothing/prior/counts/rates, the evaluation summary, no per-row data).
- **Static historical lookup, not a live classifier.** Test-window scores are
  held-out; earlier rows are in-sample. The demo case **DV26-01439**
  (Gennevilliers, requested 2026-10-02, `a_envoyer`, no send date) is
  deliberately kept out of the sent-label evaluation: its stored score
  (0.888301) is a **precomputed replay**, not a fresh live classification.
  A newly obtained technician reply is live/simulated as appropriate, not
  historical evidence.

### App import step (no Python at runtime)

`ml/examples/quote_risk_import.mjs` is a dependency-free helper (no build
step). It is the isolated native example because this repo has no Next.js app
surface yet (the repo at `c0ddcc0` contains docs/analysis only):

```js
import { loadQuoteRisk, attachQuoteRisk } from './ml/examples/quote_risk_import.mjs';
const scores = loadQuoteRisk('data/scores/quote_risk.json');   // validates the contract
const quote = { devis_id: 'DV26-01439', state: 'ready_for_review' };
const next = attachQuoteRisk(quote, scores);                    // next.risk = stored entry | null
// unmatched id -> risk null -> show "Not scored" (never the training mean)
```

It never touches `quote.state` and the input object is not mutated. On a real
Next.js/Vercel route the same JSON can simply be imported/`readFileSync` and
looked up by `devis_id`; no API, migration or Python runtime is needed.

Sample lookup output (`node ml/examples/quote_risk_import.mjs`):

```json
{"rows":4864,"demo_quote_risk":{"computed_at":"2026-12-19T11:43:47Z","model":"worktype_ranking","score":0.888301},
 "demo_quote_state":"ready_for_review","synthetic_new_id":null,"synthetic_label":"Not scored"}
```

---

## 10. Tests — what they prove

`pytest ml/tests -q` → 48 passed. `node --test ml/examples/quote_risk_import.test.mjs`
→ 6 passed.

| Area | Test |
|---|---|
| calendar boundaries | `test_two_days_is_not_late_three_is`, `test_unsent_deadline_boundary_against_export_snapshot` |
| censoring / never a negative | `test_unknown_is_never_turned_into_a_negative`, `test_missing_dates_are_invalid_or_censored_not_negative` |
| audit reconciliation | `test_audit_on_pinned_data_reproduces_prior_check`, `test_trailing_day_sensitivity_is_reported` |
| delayed labels / maturity purge | `test_eligible_training_purges_last_two_request_days`, `test_delayed_label_availability`, `test_eligible_training_rows_have_observable_labels_at_cutoff` |
| split / snapshot leakage | `test_no_test_row_ever_enters_training_q`, `test_snapshot_queue_membership_does_not_depend_on_outcome`, `test_feature_row_uses_only_intake_fields`, `test_score_is_unchanged_by_outcome_fields` |
| same-date handling | `test_queue_includes_only_earlier_request_dates`, `test_queue_treats_send_dates_on_the_decision_day_as_not_yet_known` |
| deterministic ties | `test_ties_break_on_oldest_request_date_then_devis_id`, `test_oldest_first_uses_same_id_tiebreak`, `test_replay_is_deterministic_with_mixed_scores_and_ties` |
| replay queue & budget equality | `test_budget_equality_and_no_duplicate_picks_on_real_locked_replay`, `test_ranking_respects_slots_and_identical_queue_ids` |
| unknown outcomes reported | `test_unknown_outcomes_are_reported_not_dropped` |
| export uniqueness / bounds / timestamps / model id | `test_real_export_contract`, `test_validate_export_rejects_extra_fields_and_bad_types`, `test_load_export_text_rejects_duplicate_keys`, `test_build_export_uses_injected_clock` |
| export ↔ model parity | `test_real_export_matches_the_frozen_worktype_model` |
| unseen/missing category path | `test_unseen_or_missing_work_type_uses_frozen_prior`, `test_catboost_unseen_work_type_falls_back_to_prior` |
| CatBoost offline inference → same schema | `test_catboost_offline_inference_into_export_schema`, `test_catboost_on_real_data_runs_offline_into_the_same_schema`, `test_catboost_fixed_seed_is_deterministic` |
| Node: real id resolves, state untouched, new id → null | `quote_risk_import.test.mjs` (6 tests) |

No email was sent; no external side effect was made by the tests.

---

## 11. Papers → decisions (verified at primary sources)

1. **Prokhorenkova, Gusev, Vorobev, Dorogush, Gulin (2018).** *CatBoost:
   unbiased boosting with categorical features.* NeurIPS 31.
   https://proceedings.neurips.cc/paper/2018/hash/14491b756b3a51daac41c24863285549-Abstract.html
   (arXiv:1706.09516). Read: ordered boosting + ordered target statistics for
   categorical features, designed to remove a prediction shift/target leakage.
   → **Decision:** tried CatBoost with the verified intake categoricals
   (`objet`, `agence`, `origine`) so its ordered target statistics handle them,
   but ordered encoding is **not** protection against temporal leakage: that
   comes from the date split, the C−3 maturity purge and the as-of-D queue.
   The locked replay then said CatBoost adds nothing, so it did not ship.
2. **Teinemaa, Dumas, La Rosa, Maggi (2019).** *Outcome-Oriented Predictive
   Process Monitoring: Review and Benchmark.* ACM TKDD 13(2), art. 17.
   https://doi.org/10.1145/3301300 (arXiv:1707.06766). Read: outcome-oriented
   monitoring predicts a case outcome at a snapshot from only the information
   available then, and methods must be benchmarked against simple baselines on
   identical tasks. → **Decision:** every snapshot uses only request-time
   fields and start-of-day knowledge (no send date, status, amount, or
   response), and CatBoost is benchmarked against simple rankings (work-type,
   oldest-first) on the identical queue and budget.
3. **Tashman (2000).** *Out-of-sample tests of forecasting accuracy: an
   analysis and review.* International Journal of Forecasting 16(4), 437–450.
   https://www.sciencedirect.com/science/article/pii/S0169207000000650. Read:
   rolling-origin evaluation — fit only on data up to each origin and test on
   what follows. → **Decision:** chronological split by whole request dates,
   validation-only tuning at the 2026-05-01 origin, frozen artifact fitted at
   the 2026-08-12 origin using only labels known then (request ≤ 08-09), locked
   test window after it.

---

## 12. Devin review (lowest-cost covered model, read-only)

Ran in this worktree: `devin --model swe-2-1-medium --permission-mode smart`
(free covered model; no new spend/account). Prompt + reply archived outside
the repo at `Kaoly/.devin-ml-review/`. Scope: `ml/quote_risk/replay.py`,
`labels.py`, `splits.py`, `ml/tests/test_replay.py`, `test_labels.py`,
`test_splits.py` only; no network, no edits, no raw rows.

Findings verified and fixed here:
- scorers received full `Quote` objects (outcome fields visible) → now
  `run_replay` hands them **intake-only views** (`intake_view`), outcomes read
  from originals only after picks are fixed.
- unsent vs sent export-date inconsistency → boundary made consistent with the
  export date covering 2026-12-01: unsent known late iff `request + 2 <=
  2026-12-01` (27 known late, 7 censored; numbers updated end-to-end).
- `audit(..., export_date=...)` ignored its argument in two places → fixed;
  `late_rate_since_cutoff` now divides by valid sent outcomes only.
- ISO-week blocks still share a thin overlap (Saturday requests span
  Sun/Mon) → added 14-day-block bootstrap sensitivity ([−0.178, +0.010]).
- two weak tests (vacuous unknown assertion; constant-score determinism) →
  rewritten with a deterministic censored fixture and mixed scores with ties.

No off-by-one was found in the D−2/D−1 queue window or the C−3 maturity
cutoff (Devin's confirmation, verified by the tests).

---

## 13. Limitations (short)

- Scores are **ranking signals**, not probabilities; no calibration is claimed.
- Ranking evaluation only: repeated picks are not independent; no claim of
  faster sends, throughput, revenue or cause.
- Features are deliberately thin (no customer, equipment, contract, backlog or
  workload data — point-in-time availability not proven).
- The eligible "savable" queue (requested D−2 or D−1, still open) is a
  design choice: the all-open backlog is saturated (~98 % already late) and
  cannot compare rankers; that saturation is reported above.
- The export is a static lookup; the live inbound email → `objet` mapping is
  not verified (new/unmatched IDs → "Not scored").
- The export contains in-sample scores for pre-2026-08-10 quotes and held-out
  scores for test-window quotes. It is not a fresh live classifier.
- Only one locked window (one season); slice stability is reported.

## 14. What runs locally / what is ready / what was not built

- **Runs locally**: everything in §1 (Python 3.11 venv; Node 26 for the
  import helper).
- **Ready for Ash**: `data/scores/quote_risk.json` + provenance; import helper
  and lookup semantics (`quote.risk`, missing → `null` → "Not scored");
  no Python needed on Vercel.
- **Not built / not deployed**: no API, no migrations, no frontend edits,
  no live inference inside the Next.js app, no new-intake scorer (no verified
  request-type mapping), no deploy, no merge. No cloud compute, no new accounts
  or spend. Devin was used for review only (free covered model).
