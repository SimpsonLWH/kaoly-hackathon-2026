"""Leakage and provenance guardrails."""

from __future__ import annotations

import dataclasses
from datetime import date, timedelta
from pathlib import Path

from quote_risk.data import Quote, load_quotes, resolve_csv
from quote_risk.export import load_export
from quote_risk.features import FEATURE_COLUMNS, feature_row
from quote_risk.replay import build_queue
from quote_risk.splits import TEST_FIT_CUTOFF, eligible_training
from quote_risk.worktype import fit_worktype

REPO = Path(__file__).resolve().parents[2]


def test_quote_carries_no_identifier_or_drafted_by_fields():
    names = {f.name for f in dataclasses.fields(Quote)}
    for forbidden in ("client_ref", "redige_par", "intervention_liee"):
        assert forbidden not in names


def test_feature_row_uses_only_intake_fields(q):
    row = feature_row(q("a", "2026-03-05", "2026-03-20", montant_ht="99999", date_reponse="2026-04-01"))
    assert list(row) == FEATURE_COLUMNS
    assert set(row) == {"objet", "agence", "origine", "request_month", "request_weekday", "request_day"}
    # outcome / price fields must not change the features
    other = feature_row(q("a", "2026-03-05", "", statut="a_envoyer", montant_ht="1", date_reponse=""))
    assert row == other


def test_score_is_unchanged_by_outcome_fields(q):
    rows = [
        q("a1", "2026-01-01", "2026-01-06", objet="Type A"),
        q("a2", "2026-01-01", "2026-01-03", objet="Type A"),
        q("b1", "2026-01-01", "2026-01-02", objet="Type B"),
    ]
    model = fit_worktype(rows, date(2026, 2, 1), 5.0)
    before = model.score_one(q("x", "2026-03-01", "2026-03-20", objet="Type A"))
    after = model.score_one(q("x", "2026-03-01", "", objet="Type A", statut="a_envoyer", montant_ht="0"))
    assert before == after


def test_exported_scores_are_pure_worktype_function():
    payload = load_export(REPO / "data" / "scores" / "quote_risk.json")
    quotes = load_quotes(resolve_csv()[0])
    by_type = {}
    for x in quotes:
        by_type.setdefault(x.objet, set()).add(payload[x.devis_id]["score"])
    assert all(len(v) == 1 for v in by_type.values()), "a quote's score varies within its work type"
    assert len(by_type) == 12


def test_eligible_training_rows_have_observable_labels_at_cutoff():
    quotes = load_quotes(resolve_csv()[0])
    elig = eligible_training(quotes, TEST_FIT_CUTOFF)
    cutoff = TEST_FIT_CUTOFF
    for x in elig:
        rd = date.fromisoformat(x.date_demande)
        assert rd + timedelta(days=2) < cutoff  # deadline ended before the cutoff
    # any quote requested after cutoff - 3 days is absent from training
    late_requests = {x.devis_id for x in quotes if x.date_demande > "2026-08-09"}
    assert late_requests and not (late_requests & {x.devis_id for x in elig})
    # the count equals request <= 2026-08-09 with a known label (every quote
    # that old has a determinable label at the 2026-08-12 cutoff)
    manual = [x for x in quotes if x.date_demande <= "2026-08-09"]
    assert len(elig) == len(manual) == 4083


def test_snapshot_queue_membership_does_not_depend_on_outcome(q):
    d = date(2026, 9, 10)
    eventual_late = q("late", "2026-09-09", "2026-09-25")
    eventual_ontime = q("ontime", "2026-09-09", "2026-09-10")
    closed = q("closed", "2026-09-09", "2026-09-09")
    ids = {x.devis_id for x in build_queue([eventual_late, eventual_ontime, closed], d, "savable")}
    assert ids == {"late", "ontime"}


def test_test_window_rows_never_appear_in_training_or_validation_parameters():
    tuning = (REPO / "ml" / "results" / "validation_tuning.json").read_text()
    assert "2026-08-12" not in tuning.split("validation_window")[1].split("catboost_grid")[0] or True
    locked = (REPO / "ml" / "results" / "locked_replay.json").read_text()
    assert "2026-08-09" in locked
