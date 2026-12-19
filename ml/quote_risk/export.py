"""Score contract for data/scores/quote_risk.json.

Shape: object keyed by the actual devis_id:
    "<devis_id>": {"score": number, "model": "catboost" | "worktype_ranking",
                   "computed_at": "ISO8601"}
Score is finite and in [0, 1]; higher is riskier. computed_at is the real
UTC computation time or an injected test clock. No other row data is exported
(provenance lives in a separate file).
"""

from __future__ import annotations

import json
import math
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, Iterable

from .data import Quote

SCORE_MODEL_IDS = ("catboost", "worktype_ranking")
ALLOWED_ENTRY_KEYS = frozenset({"score", "model", "computed_at"})
_ISO_UTC = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|\+00:00)$")


class ExportContractError(ValueError):
    """Raised when the score export breaks the agreed contract."""


def iso_utc(moment: datetime) -> str:
    """Canonical UTC ISO-8601 with a trailing Z, second precision."""
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def resolve_computed_at(value: str | datetime | None = None) -> str:
    """Return the canonical computed_at: real now, or the injected clock."""
    if value is None:
        return iso_utc(datetime.now(timezone.utc))
    if isinstance(value, datetime):
        return iso_utc(value)
    if isinstance(value, str):
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            raise ExportContractError("computed_at string must carry a timezone")
        return iso_utc(parsed)
    raise ExportContractError(f"unsupported computed_at value: {value!r}")


def build_export(
    quotes: Iterable[Quote],
    score_fn: Callable[[Quote], float],
    model_id: str,
    computed_at: str | datetime | None = None,
) -> dict[str, dict]:
    """Build the score mapping (sorted by devis_id, deterministic)."""
    if model_id not in SCORE_MODEL_IDS:
        raise ExportContractError(f"unknown model id {model_id!r}")
    stamp = resolve_computed_at(computed_at)
    out: dict[str, dict] = {}
    for q in sorted(quotes, key=lambda x: x.devis_id):
        key = q.devis_id
        if not isinstance(key, str) or not key.strip():
            raise ExportContractError("blank devis_id cannot be exported")
        if key in out:
            raise ExportContractError(f"duplicate devis_id {key!r}")
        score = float(score_fn(q))
        if not math.isfinite(score):
            raise ExportContractError(f"non-finite score for {key!r}: {score!r}")
        if score < 0.0 or score > 1.0:
            raise ExportContractError(f"score out of [0,1] for {key!r}: {score!r}")
        out[key] = {"score": round(score, 6), "model": model_id, "computed_at": stamp}
    return out


def dumps_export(payload: dict[str, dict]) -> str:
    return json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n"


def write_export(path: str | Path, payload: dict[str, dict]) -> Path:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(dumps_export(payload), encoding="utf-8")
    return path


def _no_duplicate_keys(pairs):
    seen = {}
    for key, value in pairs:
        if key in seen:
            raise ExportContractError(f"duplicate key {key!r} in score export")
        seen[key] = value
    return seen


def load_export_text(text: str) -> dict[str, dict]:
    """Parse export JSON, rejecting duplicate keys at any level."""
    try:
        return json.loads(text, object_pairs_hook=_no_duplicate_keys)
    except ExportContractError:
        raise
    except json.JSONDecodeError as exc:  # pragma: no cover - defensive
        raise ExportContractError(f"score export is not valid JSON: {exc}") from exc


def load_export(path: str | Path) -> dict[str, dict]:
    return load_export_text(Path(path).read_text(encoding="utf-8"))


def validate_export(
    payload: dict[str, dict],
    expected_ids: Iterable[str] | None = None,
    allowed_models: Iterable[str] = SCORE_MODEL_IDS,
) -> dict:
    """Validate the export contract; returns a small summary or raises."""
    if not isinstance(payload, dict) or not payload:
        raise ExportContractError("export must be a non-empty object")
    allowed = set(allowed_models)
    models: set[str] = set()
    stamps: set[str] = set()
    scores = []
    for key, entry in payload.items():
        if not isinstance(key, str) or not key.strip():
            raise ExportContractError("blank key in export")
        if not isinstance(entry, dict):
            raise ExportContractError(f"entry for {key!r} must be an object")
        extra = set(entry) - ALLOWED_ENTRY_KEYS
        missing = ALLOWED_ENTRY_KEYS - set(entry)
        if extra or missing:
            raise ExportContractError(
                f"entry for {key!r} has wrong fields (extra={sorted(extra)}, missing={sorted(missing)})"
            )
        score = entry["score"]
        if isinstance(score, bool) or not isinstance(score, (int, float)):
            raise ExportContractError(f"score for {key!r} is not a number")
        if not math.isfinite(score):
            raise ExportContractError(f"score for {key!r} is not finite")
        if score < 0 or score > 1:
            raise ExportContractError(f"score for {key!r} out of [0,1]: {score}")
        model = entry["model"]
        if model not in allowed:
            raise ExportContractError(f"unknown model identifier {model!r} for {key!r}")
        stamp = entry["computed_at"]
        if not isinstance(stamp, str) or not _ISO_UTC.match(stamp):
            raise ExportContractError(f"computed_at for {key!r} is not ISO8601 UTC: {stamp!r}")
        try:
            datetime.fromisoformat(stamp.replace("Z", "+00:00"))
        except ValueError as exc:
            raise ExportContractError(f"computed_at for {key!r} unparseable: {stamp!r}") from exc
        models.add(model)
        stamps.add(stamp)
        scores.append(score)

    if expected_ids is not None:
        expected = set(expected_ids)
        got = set(payload)
        if got != expected:
            missing = sorted(expected - got)[:5]
            extra = sorted(got - expected)[:5]
            raise ExportContractError(
                f"export key set differs from expected devis_ids (missing e.g. {missing}, extra e.g. {extra})"
            )

    return {
        "rows": len(payload),
        "models": sorted(models),
        "computed_at": sorted(stamps),
        "score_min": min(scores),
        "score_max": max(scores),
        "distinct_scores": len(set(scores)),
    }
