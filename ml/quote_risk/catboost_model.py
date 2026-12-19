"""Compact CatBoost classifier over verified intake features.

Categorical inputs: work type (objet), branch (agence), source (origine).
Numeric inputs: request calendar (month, weekday, day of month).

A quote whose work type is missing or unseen in the training rows falls back
to the frozen train-wide late rate (the same prior the work-type ranking
uses) instead of a category-encoding guess. Scores are ranking signals; they
are only called probabilities if calibration is demonstrated (it is not).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

import pandas as pd
from catboost import CatBoostClassifier, Pool

from .data import Quote
from .features import CAT_FEATURES, FEATURE_COLUMNS, NUM_FEATURES, feature_row
from .labels import LATE, ONTIME, outcome
from .splits import eligible_training

SEED = 42
THREAD_COUNT = 4  # capped on the M3 Pro CPU

DEFAULT_PARAMS = {
    "loss_function": "Logloss",
    "eval_metric": "Logloss",
    "random_seed": SEED,
    "thread_count": THREAD_COUNT,
    "allow_writing_files": False,
    "verbose": False,
}


def _frame(quotes: list[Quote]) -> pd.DataFrame:
    return pd.DataFrame([feature_row(q) for q in quotes], columns=FEATURE_COLUMNS)


def _labels(quotes: list[Quote]) -> list[int]:
    out = []
    for q in quotes:
        o = outcome(q)
        if o == LATE:
            out.append(1)
        elif o == ONTIME:
            out.append(0)
        else:  # pragma: no cover - eligible_training already filters
            raise ValueError(f"quoting row {q.devis_id} has no usable label ({o})")
    return out


@dataclass
class CatBoostModel:
    booster: CatBoostClassifier
    known_work_types: frozenset[str]
    prior: float
    params: dict
    cutoff: date
    n_train: int
    n_late: int

    def score_many(self, quotes: list[Quote]) -> dict[str, float]:
        """Predict for every quote; missing/unseen work type -> frozen prior."""
        out: dict[str, float] = {}
        known = []
        for q in quotes:
            if q.objet.strip() in self.known_work_types:
                known.append(q)
            else:
                out[q.devis_id] = self.prior
        if known:
            pool = Pool(_frame(known), cat_features=list(CAT_FEATURES))
            proba = self.booster.predict_proba(pool)[:, 1]
            for q, p in zip(known, proba):
                out[q.devis_id] = float(p)
        return out


def fit_catboost(
    quotes: list[Quote], cutoff: date, params: dict
) -> CatBoostModel:
    """Fit on rows eligible at `cutoff` (maturity purged), with fixed seed."""
    rows = eligible_training(quotes, cutoff)
    n = len(rows)
    n_late = sum(1 for r in rows if outcome(r) == LATE)
    prior = n_late / n if n else 0.0
    known = frozenset(r.objet.strip() for r in rows)

    full = dict(DEFAULT_PARAMS)
    full.update(params)

    pool = Pool(
        _frame(rows),
        label=_labels(rows),
        cat_features=list(CAT_FEATURES),
    )
    model = CatBoostClassifier(**full)
    model.fit(pool)

    return CatBoostModel(
        booster=model,
        known_work_types=known,
        prior=prior,
        params=dict(full),
        cutoff=cutoff,
        n_train=n,
        n_late=n_late,
    )
