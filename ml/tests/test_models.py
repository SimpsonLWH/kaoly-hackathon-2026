"""Model tests: smoothing, unseen-category fallback, CatBoost export path."""

from __future__ import annotations

import json
from datetime import date
from pathlib import Path

import pytest

from quote_risk.catboost_model import fit_catboost
from quote_risk.data import load_quotes, resolve_csv
from quote_risk.export import build_export, validate_export
from quote_risk.splits import TEST_FIT_CUTOFF
from quote_risk.worktype import fit_worktype

REPO = Path(__file__).resolve().parents[2]
CUTOFF = date(2026, 2, 1)


def _synthetic(q):
    rows = []
    # type A: 3 late of 4; type B: 1 late of 4; type C: 0 late of 2
    for i, send in enumerate(["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-02"]):
        rows.append(q(f"A{i}", "2026-01-01", send, objet="Type A"))
    for i, send in enumerate(["2026-01-06", "2026-01-02", "2026-01-02", "2026-01-03"]):
        rows.append(q(f"B{i}", "2026-01-01", send, objet="Type B"))
    for i, send in enumerate(["2026-01-02", "2026-01-03"]):
        rows.append(q(f"C{i}", "2026-01-01", send, objet="Type C"))
    return rows


def test_worktype_smoothing_formula(q):
    rows = _synthetic(q)
    model = fit_worktype(rows, CUTOFF, smoothing=5.0)
    assert model.n_train == 10
    assert model.n_late == 4
    prior = 0.4
    assert model.prior == pytest.approx(prior)
    # A: 3 late / 4, B: 1/4, C: 0/2
    assert model.rates["Type A"] == pytest.approx((3 + 5 * prior) / (4 + 5))
    assert model.rates["Type B"] == pytest.approx((1 + 5 * prior) / (4 + 5))
    assert model.rates["Type C"] == pytest.approx((0 + 5 * prior) / (2 + 5))
    raw = fit_worktype(rows, CUTOFF, smoothing=0.0)
    assert raw.rates["Type A"] == pytest.approx(0.75)
    assert raw.rates["Type C"] == pytest.approx(0.0)


def test_unseen_or_missing_work_type_uses_frozen_prior(q):
    rows = _synthetic(q)
    model = fit_worktype(rows, CUTOFF, smoothing=5.0)
    unseen = q("u", "2026-01-01", "", objet="Type jamais vu")
    missing = q("m", "2026-01-01", "", objet="   ")
    assert model.score_one(unseen) == model.prior
    assert model.score_one(missing) == model.prior
    # the prior is the training mean, not any holdout quantity
    assert model.prior == pytest.approx(0.4)


def _catboost_rows(q):
    """220 synthetic rows with a learnable pattern and calendar spread."""
    rows = []
    types = ["Remplacement équipement", "Contrat de maintenance", "Réparation lourde"]
    for i in range(220):
        day = 1 + (i % 25)
        month = 1 + (i // 25) % 6
        req = f"2026-{month:02d}-{day:02d}"
        t = types[i % 3]
        # type 0 mostly late, type 1 mixed, type 2 mostly on time
        if t == types[0]:
            late = (i % 10) < 8
        elif t == types[1]:
            late = (i % 2) == 0
        else:
            late = (i % 10) < 2
        send = "2026-12-20" if late else None  # late rows: date beyond cutoff window
        if late:
            send = "2026-12-20"
        else:
            # two days after the request
            from datetime import timedelta

            send = (date.fromisoformat(req) + timedelta(days=2)).isoformat()
        rows.append(
            q(
                f"CB{i:03d}",
                req,
                send,
                objet=t,
                agence="Gennevilliers" if i % 4 else "Vénissieux",
                origine="entrant" if i % 2 else "commercial",
            )
        )
    return rows


def test_catboost_unseen_work_type_falls_back_to_prior(q):
    rows = _catboost_rows(q)
    model = fit_catboost(rows, date(2026, 7, 1), {"iterations": 30, "depth": 3, "learning_rate": 0.1})
    queue = [
        q("known", "2026-06-01", "", objet="Remplacement équipement"),
        q("new", "2026-06-01", "", objet="Catégorie inconnue"),
    ]
    scores = model.score_many(queue)
    assert scores["new"] == model.prior
    assert 0.0 <= scores["known"] <= 1.0
    assert scores["known"] != model.prior


def test_catboost_offline_inference_into_export_schema(q):
    rows = _catboost_rows(q)
    model = fit_catboost(rows, date(2026, 7, 1), {"iterations": 30, "depth": 3, "learning_rate": 0.1})
    queue = rows[:15] + [q("unseen-1", "2026-06-01", "", objet="Nouveau type")]
    scores = model.score_many(queue)
    payload = build_export(queue, lambda x: scores[x.devis_id], "catboost", "2026-12-19T12:00:00Z")
    summary = validate_export(payload, expected_ids=[x.devis_id for x in queue])
    assert summary["models"] == ["catboost"]
    assert payload["unseen-1"]["score"] == round(model.prior, 6)


def test_catboost_fixed_seed_is_deterministic(q):
    rows = _catboost_rows(q)
    params = {"iterations": 30, "depth": 3, "learning_rate": 0.1}
    a = fit_catboost(rows, date(2026, 7, 1), params)
    b = fit_catboost(rows, date(2026, 7, 1), params)
    queue = rows[:20]
    assert a.score_many(queue) == b.score_many(queue)


def test_catboost_on_real_data_runs_offline_into_the_same_schema():
    """Genuine offline CatBoost inference with the frozen validation params."""
    path, _ = resolve_csv()
    quotes = load_quotes(path)
    tuning = json.loads((REPO / "ml" / "results" / "validation_tuning.json").read_text())
    params = tuning["selected"]["catboost_params"]
    model = fit_catboost(quotes, TEST_FIT_CUTOFF, params)
    sample = quotes[:40]
    scores = model.score_many(sample)
    assert all(0.0 <= s <= 1.0 for s in scores.values())
    payload = build_export(sample, lambda x: scores[x.devis_id], "catboost", "2026-12-19T12:00:00Z")
    summary = validate_export(payload, expected_ids=[x.devis_id for x in sample])
    assert summary["models"] == ["catboost"]
    assert summary["rows"] == 40
