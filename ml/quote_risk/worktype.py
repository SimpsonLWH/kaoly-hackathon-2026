"""Work-type ranking baseline.

Smoothed late rates fitted on the eligible earlier training rows only:

    rate(t) = (late_t + m * prior) / (n_t + m)

with prior = train-wide late rate of the same eligible rows. Types that are
missing from training or absent from the quote use the frozen train-wide
rate (prior); the holdout rate is never consulted.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date

from .data import Quote
from .labels import LATE, ONTIME, outcome
from .splits import eligible_training


@dataclass(frozen=True)
class WorkTypeModel:
    rates: dict[str, float]
    prior: float
    smoothing: float
    n_train: int
    n_late: int
    cutoff: date
    counts: dict[str, tuple[int, int]] = field(default_factory=dict)

    def score_one(self, q: Quote) -> float:
        """Smoothed late rate for the quote's work type, else the frozen prior."""
        return self.rates.get(q.objet.strip(), self.prior)


def fit_worktype(quotes: list[Quote], cutoff: date, smoothing: float) -> WorkTypeModel:
    """Fit smoothed late rates on rows eligible at `cutoff` (maturity purged)."""
    rows = eligible_training(quotes, cutoff)
    n = len(rows)
    n_late = sum(1 for r in rows if outcome(r) == LATE)
    prior = n_late / n if n else 0.0

    counts: dict[str, list[int]] = {}
    for r in rows:
        key = r.objet.strip()
        c = counts.setdefault(key, [0, 0])
        c[1] += 1
        if outcome(r) == LATE:
            c[0] += 1

    rates = {
        k: (l + smoothing * prior) / (cnt + smoothing) if (cnt + smoothing) > 0 else prior
        for k, (l, cnt) in counts.items()
    }
    return WorkTypeModel(
        rates=rates,
        prior=prior,
        smoothing=smoothing,
        n_train=n,
        n_late=n_late,
        cutoff=cutoff,
        counts={k: (v[0], v[1]) for k, v in counts.items()},
    )


def score_many(model: WorkTypeModel, quotes: list[Quote]) -> dict[str, float]:
    return {q.devis_id: model.score_one(q) for q in quotes}
