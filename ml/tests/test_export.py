"""Score-contract tests for data/scores/quote_risk.json."""

from __future__ import annotations

import json
import math
import re
from datetime import datetime, timezone
from pathlib import Path

import pytest

from quote_risk.data import load_quotes, resolve_csv
from quote_risk.export import (
    ExportContractError,
    build_export,
    load_export,
    load_export_text,
    resolve_computed_at,
    validate_export,
)
from quote_risk.splits import TEST_FIT_CUTOFF, eligible_training
from quote_risk.worktype import fit_worktype

REPO = Path(__file__).resolve().parents[2]
EXPORT = REPO / "data" / "scores" / "quote_risk.json"
PROVENANCE = REPO / "data" / "scores" / "quote_risk.provenance.json"
ISO_UTC = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")


def test_build_export_uses_injected_clock(q):
    rows = [q("a", "2026-01-01", "2026-01-05"), q("b", "2026-01-02", "2026-01-03")]
    payload = build_export(rows, lambda x: 0.25, "worktype_ranking", "2026-12-19T12:00:00Z")
    assert set(payload) == {"a", "b"}
    assert payload["a"] == {"score": 0.25, "model": "worktype_ranking", "computed_at": "2026-12-19T12:00:00Z"}


def test_build_export_accepts_datetime_utc(q):
    rows = [q("a", "2026-01-01", "2026-01-05")]
    stamp = datetime(2026, 12, 19, 13, 0, 0, tzinfo=timezone.utc)
    payload = build_export(rows, lambda x: 0.5, "catboost", stamp)
    assert payload["a"]["computed_at"] == "2026-12-19T13:00:00Z"


def test_computed_at_rejects_naive_or_bad_strings(q):
    with pytest.raises(ExportContractError):
        resolve_computed_at("2026-12-19T12:00:00")  # no timezone
    with pytest.raises(Exception):
        resolve_computed_at("not-a-date")


def test_build_export_rejects_bad_scores(q):
    row = q("a", "2026-01-01", "2026-01-05")
    with pytest.raises(ExportContractError):
        build_export([row], lambda x: float("nan"), "worktype_ranking", "2026-12-19T12:00:00Z")
    with pytest.raises(ExportContractError):
        build_export([row], lambda x: 1.2, "worktype_ranking", "2026-12-19T12:00:00Z")
    with pytest.raises(ExportContractError):
        build_export([row], lambda x: -0.01, "worktype_ranking", "2026-12-19T12:00:00Z")
    with pytest.raises(ExportContractError):
        build_export([row], lambda x: float("inf"), "worktype_ranking", "2026-12-19T12:00:00Z")


def test_build_export_rejects_blank_and_duplicate_ids(q):
    with pytest.raises(ExportContractError):
        build_export([q("  ", "2026-01-01", "2026-01-05")], lambda x: 0.5, "worktype_ranking", "2026-12-19T12:00:00Z")
    with pytest.raises(ExportContractError):
        build_export(
            [q("a", "2026-01-01", "2026-01-05"), q("a", "2026-01-02", "2026-01-05")],
            lambda x: 0.5,
            "worktype_ranking",
            "2026-12-19T12:00:00Z",
        )


def test_load_export_text_rejects_duplicate_keys():
    text = '{"a":{"score":0.5,"model":"worktype_ranking","computed_at":"2026-12-19T12:00:00Z"},' \
           '"a":{"score":0.6,"model":"worktype_ranking","computed_at":"2026-12-19T12:00:00Z"}}'
    with pytest.raises(ExportContractError):
        load_export_text(text)


def test_validate_export_rejects_extra_fields_and_bad_types():
    good = {"a": {"score": 0.5, "model": "worktype_ranking", "computed_at": "2026-12-19T12:00:00Z"}}
    validate_export(good)
    bad_extra = {"a": {"score": 0.5, "model": "worktype_ranking", "computed_at": "2026-12-19T12:00:00Z", "montant": 1}}
    with pytest.raises(ExportContractError):
        validate_export(bad_extra)
    bad_model = {"a": {"score": 0.5, "model": "random_forest", "computed_at": "2026-12-19T12:00:00Z"}}
    with pytest.raises(ExportContractError):
        validate_export(bad_model)
    bad_time = {"a": {"score": 0.5, "model": "worktype_ranking", "computed_at": "19/12/2026 12:00"}}
    with pytest.raises(ExportContractError):
        validate_export(bad_time)
    bad_bool = {"a": {"score": True, "model": "worktype_ranking", "computed_at": "2026-12-19T12:00:00Z"}}
    with pytest.raises(ExportContractError):
        validate_export(bad_bool)
    bad_bound = {"a": {"score": 1.01, "model": "worktype_ranking", "computed_at": "2026-12-19T12:00:00Z"}}
    with pytest.raises(ExportContractError):
        validate_export(bad_bound)


def test_real_export_contract():
    path, _ = resolve_csv()
    quotes = load_quotes(path)
    payload = load_export(EXPORT)  # duplicate-key rejecting parser
    summary = validate_export(payload, expected_ids=[x.devis_id for x in quotes])
    assert summary["rows"] == 4864
    assert summary["models"] == ["worktype_ranking"]
    assert len(summary["computed_at"]) == 1
    stamp = summary["computed_at"][0]
    assert ISO_UTC.match(stamp)
    parsed = datetime.fromisoformat(stamp.replace("Z", "+00:00"))
    assert parsed.tzinfo is not None
    assert 0.0 <= summary["score_min"] <= summary["score_max"] <= 1.0
    assert summary["distinct_scores"] == 12
    # every key is a real devis_id and nothing else is exported
    for key, entry in payload.items():
        assert set(entry) == {"score", "model", "computed_at"}
        assert entry["model"] == "worktype_ranking"
        assert math.isfinite(entry["score"]) and 0 <= entry["score"] <= 1
        assert key.strip() == key and key


def test_real_export_matches_the_frozen_worktype_model():
    """Parity: exported scores equal the frozen work-type model recomputed."""
    path, _ = resolve_csv()
    quotes = load_quotes(path)
    payload = load_export(EXPORT)
    tuning = json.loads((REPO / "ml" / "results" / "validation_tuning.json").read_text())
    m = float(tuning["selected"]["worktype_smoothing"])
    model = fit_worktype(quotes, TEST_FIT_CUTOFF, m)
    assert len(eligible_training(quotes, TEST_FIT_CUTOFF)) == 4083
    for x in quotes:
        assert abs(payload[x.devis_id]["score"] - round(model.score_one(x), 6)) < 1e-12
    # demo case is present, static and not special-cased
    assert payload["DV26-01439"]["score"] == round(model.score_one(next(x for x in quotes if x.devis_id == "DV26-01439")), 6)


def test_provenance_is_separate_and_has_no_row_data():
    prov = json.loads(PROVENANCE.read_text())
    assert prov["artifact"] == "data/scores/quote_risk.json"
    assert prov["model"] == "worktype_ranking"
    assert prov["scoring"]["is_calibrated_probability"] is False
    assert "rates" in prov["scoring"]
    text = PROVENANCE.read_text()
    assert "client_ref" not in text
    assert "montant_ht" not in text
    assert "date_reponse" not in text
