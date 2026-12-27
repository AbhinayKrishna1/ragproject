"""Confidence calibration and calibration metrics (proposal 6.7).

The raw support score C_i = R_i x E_i is a heuristic. A calibrator fitted on labelled
*validation* claims maps it to an estimated probability that the claim is supported.
Until a calibrator is fitted, the system reports the raw score and labels it uncalibrated.
"""

import json
import math
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

EPSILON = 1e-6


def _logit(p: float) -> float:
    p = min(max(p, EPSILON), 1 - EPSILON)
    return math.log(p / (1 - p))


def _sigmoid(x: float) -> float:
    return 1 / (1 + math.exp(-x)) if x >= 0 else math.exp(x) / (1 + math.exp(x))


@dataclass
class Calibrator:
    method: str  # isotonic | temperature
    params: dict[str, Any]
    fitted_on: int = 0
    notes: dict[str, Any] = field(default_factory=dict)

    def __call__(self, score: float) -> float:
        if self.method == "temperature":
            return _sigmoid(self.params["a"] * _logit(score) + self.params["b"])
        thresholds, values = self.params["x"], self.params["y"]
        if score <= thresholds[0]:
            return values[0]
        if score >= thresholds[-1]:
            return values[-1]
        for index in range(1, len(thresholds)):
            if score <= thresholds[index]:
                x0, x1 = thresholds[index - 1], thresholds[index]
                y0, y1 = values[index - 1], values[index]
                return y0 if x1 == x0 else y0 + (y1 - y0) * (score - x0) / (x1 - x0)
        return values[-1]

    def to_dict(self) -> dict[str, Any]:
        return {"method": self.method, "params": self.params, "fitted_on": self.fitted_on, "notes": self.notes}

    def save(self, path: Path) -> None:
        path.write_text(json.dumps(self.to_dict(), indent=2))

    @classmethod
    def load(cls, path: Path) -> "Calibrator":
        data = json.loads(path.read_text())
        return cls(data["method"], data["params"], data.get("fitted_on", 0), data.get("notes", {}))


def _check(scores: list[float], labels: list[int]) -> None:
    if len(scores) != len(labels) or not scores:
        raise ValueError("Need the same, non-zero number of scores and labels")
    if set(labels) - {0, 1}:
        raise ValueError("Labels must be 0 or 1")


def fit_isotonic(scores: list[float], labels: list[int]) -> Calibrator:
    """Pool-adjacent-violators: a monotone non-decreasing step function."""
    _check(scores, labels)
    grouped: dict[float, list[float]] = {}
    for x, y in zip(scores, labels):
        entry = grouped.get(x)
        if entry is None:
            grouped[x] = [float(y), 1.0]
        else:
            entry[0] += float(y)
            entry[1] += 1.0
    blocks: list[list[float]] = []  # [sum_y, weight, min_x, max_x]
    for x in sorted(grouped):
        total_y, count = grouped[x]
        blocks.append([total_y, count, x, x])
        while len(blocks) > 1 and blocks[-2][0] / blocks[-2][1] >= blocks[-1][0] / blocks[-1][1]:
            total, weight, _, high = blocks.pop()
            blocks[-1][0] += total
            blocks[-1][1] += weight
            blocks[-1][3] = high
    xs, ys = [], []
    for total, weight, low, high in blocks:
        xs += [low, high]
        ys += [total / weight] * 2
    return Calibrator("isotonic", {"x": xs, "y": ys}, fitted_on=len(scores))


def fit_temperature(scores: list[float], labels: list[int], steps: int = 2000, lr: float = 0.1) -> Calibrator:
    """Platt-style scaling on the logit of the raw score: p = sigmoid(a * logit(s) + b)."""
    _check(scores, labels)
    xs = [_logit(s) for s in scores]
    a, b = 1.0, 0.0
    n = len(xs)
    for _ in range(steps):
        grad_a = grad_b = 0.0
        for x, y in zip(xs, labels):
            error = _sigmoid(a * x + b) - y
            grad_a += error * x
            grad_b += error
        a -= lr * grad_a / n
        b -= lr * grad_b / n
    return Calibrator("temperature", {"a": a, "b": b}, fitted_on=n)


def brier_score(probabilities: list[float], labels: list[int]) -> float:
    _check(probabilities, labels)
    return sum((p - y) ** 2 for p, y in zip(probabilities, labels)) / len(labels)


def reliability_bins(probabilities: list[float], labels: list[int], bins: int = 10) -> list[dict[str, float]]:
    _check(probabilities, labels)
    buckets: list[list[tuple[float, int]]] = [[] for _ in range(bins)]
    for p, y in zip(probabilities, labels):
        buckets[min(int(p * bins), bins - 1)].append((p, y))
    return [
        {
            "low": index / bins,
            "high": (index + 1) / bins,
            "count": len(bucket),
            "mean_confidence": sum(p for p, _ in bucket) / len(bucket),
            "accuracy": sum(y for _, y in bucket) / len(bucket),
        }
        for index, bucket in enumerate(buckets)
        if bucket
    ]


def expected_calibration_error(probabilities: list[float], labels: list[int], bins: int = 10) -> float:
    n = len(labels)
    return sum(
        b["count"] / n * abs(b["accuracy"] - b["mean_confidence"])
        for b in reliability_bins(probabilities, labels, bins)
    )
