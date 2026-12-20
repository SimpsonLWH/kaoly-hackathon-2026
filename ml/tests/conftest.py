"""Shared fixtures: put ml/ on sys.path and expose small synthetic quotes."""

from __future__ import annotations

import sys
from datetime import date
from pathlib import Path

import pytest

ML_ROOT = Path(__file__).resolve().parents[1]
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))

from quote_risk.data import Quote  # noqa: E402


def make_quote(
    devis_id: str,
    request: str,
    send: str = "",
    objet: str = "Réparation lourde",
    agence: str = "Gennevilliers",
    origine: str = "entrant",
    statut: str = "sans_reponse",
    montant_ht: str = "100.0",
    date_reponse: str = "",
) -> Quote:
    return Quote(
        devis_id=devis_id,
        agence=agence,
        date_demande=request,
        date_envoi=send,
        origine=origine,
        objet=objet,
        montant_ht=montant_ht,
        statut=statut,
        date_reponse=date_reponse,
    )


@pytest.fixture
def q():
    return make_quote
