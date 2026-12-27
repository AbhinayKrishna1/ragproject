from collections.abc import Iterable


def recall_at_k(retrieved_ids: Iterable[str], relevant_ids: Iterable[str], k: int) -> float:
    if k < 1:
        raise ValueError("k must be at least 1")
    relevant = set(relevant_ids)
    if not relevant:
        raise ValueError("At least one relevant chunk ID is required")
    retrieved = set(list(retrieved_ids)[:k])
    return len(retrieved.intersection(relevant)) / len(relevant)


def precision_recall_f1(predicted: list[bool], actual: list[bool]) -> dict[str, float]:
    true_positive = sum(p and a for p, a in zip(predicted, actual, strict=True))
    predicted_positive, actual_positive = sum(predicted), sum(actual)
    precision = true_positive / predicted_positive if predicted_positive else 0.0
    recall = true_positive / actual_positive if actual_positive else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return {"precision": precision, "recall": recall, "f1": f1, "support": actual_positive, "n": len(actual)}


def risk_coverage(scores: list[float], correct: list[bool]) -> dict[str, object]:
    """Answer the highest-scoring questions first; risk = error rate among answered.

    Returns the curve and the area under it (AURC; lower is better).
    """
    if len(scores) != len(correct) or not scores:
        raise ValueError("Need the same, non-zero number of scores and correctness labels")
    order = sorted(range(len(scores)), key=lambda i: -scores[i])
    curve, errors = [], 0
    for answered, index in enumerate(order, start=1):
        errors += not correct[index]
        curve.append({"coverage": answered / len(order), "risk": errors / answered, "threshold": scores[index]})
    return {"curve": curve, "aurc": sum(point["risk"] for point in curve) / len(curve)}


def percentile(values: list[float], q: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    position = (len(ordered) - 1) * q
    low = int(position)
    high = min(low + 1, len(ordered) - 1)
    return ordered[low] + (ordered[high] - ordered[low]) * (position - low)


def bootstrap_ci(
    groups: list[list], statistic, *, samples: int = 1000, seed: int = 13, alpha: float = 0.05
) -> tuple[float, float]:
    """Percentile CI, resampling whole groups (e.g. all claims of one question) with replacement."""
    import random

    if not groups:
        return (0.0, 0.0)
    rng = random.Random(seed)
    values = []
    for _ in range(samples):
        resampled = [item for _ in groups for item in rng.choice(groups)]
        values.append(statistic(resampled))
    return (percentile(values, alpha / 2), percentile(values, 1 - alpha / 2))
