"""Offline experiments with synthetic aggregate data. No I/O or payment capability."""

import hashlib
import random
from dataclasses import dataclass

FACTORS = (
    "demand",
    "competitive_gap",
    "search",
    "revenue",
    "affordability",
    "maintainability",
    "simplicity",
    "speed",
    "domain_fit",
    "brand_fit",
    "compliance",
    "diversification",
)


def score(ratings):
    """Higher is better. An incomplete assessment cannot be ranked."""
    if set(ratings) != set(FACTORS) or any(
        type(v) is not int or not 1 <= v <= 5 for v in ratings.values()
    ):
        raise ValueError("Rate all factors from 1 through 5")
    if ratings["compliance"] < 4:
        return None
    return round(100 * sum(ratings.values()) / (5 * len(FACTORS)), 1)


def arm(experiment, synthetic_id):
    payload = f"{len(experiment)}:{experiment}:{synthetic_id}".encode()
    return ("control", "variant")[hashlib.sha256(payload).digest()[0] % 2]


@dataclass(frozen=True)
class Sample:
    visitors: int
    qualified: int
    clicks: int
    conversions: int
    gross: int
    received: int
    refunds: int
    variable: int
    minutes: int

    def __post_init__(self):
        if any(type(v) is not int or v < 0 for v in vars(self).values()):
            raise ValueError("Nonnegative integer metrics required")
        if (
            max(self.clicks, self.conversions) > self.qualified
            or self.qualified > self.visitors
        ):
            raise ValueError("Count unique sessions per cohort")

    def metrics(self):
        net = self.received - self.refunds - self.variable
        return {
            "net": net,
            "rpv": net / self.visitors if self.visitors else None,
            "ctr": self.clicks / self.qualified if self.qualified else None,
            "conversion": self.conversions / self.qualified if self.qualified else None,
        }


def evaluate(control, variant, *, budget, closed=False):
    """One final look. Conversion superiority alone cannot select a winner."""
    if type(budget) is not int or budget < 0:
        raise ValueError("Invalid budget")
    if control.variable + variant.variable > budget:
        return "stop and roll back"
    if (
        not closed
        or min(control.qualified, variant.qualified) < 200
        or min(control.conversions, variant.conversions) < 10
    ):
        return "insufficient evidence"
    rng = random.Random(17)

    def draw(s):
        return rng.betavariate(1 + s.conversions, 1 + s.qualified - s.conversions)

    p = sum(draw(variant) > draw(control) for _ in range(10000)) / 10000
    if p > 0.975 and variant.metrics()["rpv"] > control.metrics()["rpv"]:
        return "review variant"
    if p < 0.025 and control.metrics()["rpv"] > variant.metrics()["rpv"]:
        return "retain control"
    return "inconclusive"
