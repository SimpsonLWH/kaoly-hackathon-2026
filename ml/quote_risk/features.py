"""Intake-only features for the quote-risk scorer.

Only fields a quote desk has when the request is recorded are used:
work type (objet), branch (agence), source (origine) and request-calendar
features derived from date_demande.

Never used: montant_ht (final price), statut, date_reponse, date_envoi,
redige_par, intervention_liee, client_ref, or anything derived from them.
"""

from __future__ import annotations

from datetime import date

from .data import Quote, request_date

CAT_FEATURES = ("objet", "agence", "origine")
NUM_FEATURES = ("request_month", "request_weekday", "request_day")
FEATURE_COLUMNS = list(CAT_FEATURES) + list(NUM_FEATURES)


def calendar_features(d: date) -> dict[str, int]:
    """Request-calendar features known on the request date."""
    return {
        "request_month": d.month,
        "request_weekday": d.weekday(),  # Monday=0
        "request_day": d.day,
    }


def feature_row(q: Quote) -> dict:
    """Raw feature row (categoricals stay strings for CatBoost)."""
    rd = request_date(q)
    if rd is None:
        raise ValueError(f"quote {q.devis_id!r} has no valid request date")
    row = {
        "objet": q.objet.strip(),
        "agence": q.agence.strip(),
        "origine": q.origine.strip(),
    }
    row.update(calendar_features(rd))
    return row
