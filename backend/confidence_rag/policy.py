"""Selective answering and decision policy (proposal 6.8)."""

import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

VERIFIED = "VERIFIED"
PARTIALLY_SUPPORTED = "PARTIALLY_SUPPORTED"
CONTRADICTED = "CONTRADICTED"
ABSTAIN = "ABSTAIN"

# Claim-level statuses (distinct from the three NLI labels and the answer outcomes).
SUPPORTED = "supported"
CLAIM_CONTRADICTED = "contradicted"
UNRESOLVED = "unresolved"
UNVERIFIED = "unverified"
UNAVAILABLE = "verification_unavailable"
CONFLICT_PRECEDENCE_MODES = ("none", "effective_date", "version", "priority")


@dataclass
class Thresholds:
    support: float = 0.5  # minimum (calibrated, else raw) support score for "supported"
    entailment: float = 0.5  # minimum P(entailment) for a passage to count as supporting
    contradiction: float = 0.5  # minimum P(contradiction) for a passage to count as contradicting
    min_relevance: float = 0.3  # contradicting evidence must be at least this relevant
    min_supported_fraction: float = 0.5  # below this the answer abstains instead of partial
    conflict_precedence: str = "none"  # none | effective_date | version | priority
    provisional: bool = True  # False once selected on validation data

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    def save(self, path: Path) -> None:
        path.write_text(json.dumps(self.to_dict(), indent=2))

    @classmethod
    def load(cls, path: Path) -> "Thresholds":
        data = json.loads(path.read_text())
        known = cls.__dataclass_fields__
        return cls(**{key: value for key, value in data.items() if key in known})


@dataclass
class Decision:
    outcome: str
    reason: str
    supported: int = 0
    contradicted: int = 0
    unresolved: int = 0
    total: int = 0

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def decide(answer_status: str, claim_statuses: list[str], thresholds: Thresholds) -> Decision:
    if answer_status == "insufficient_evidence":
        return Decision(ABSTAIN, "The documents do not contain enough evidence to answer.")
    if answer_status != "generated":
        return Decision(ABSTAIN, "No answer could be generated, so nothing was verified.")
    total = len(claim_statuses)
    if total == 0:
        return Decision(ABSTAIN, "The answer contained no verifiable factual claims.")
    if UNAVAILABLE in claim_statuses:
        return Decision(ABSTAIN, "Verification could not be completed (NLI model unavailable).", total=total)

    supported = claim_statuses.count(SUPPORTED)
    contradicted = claim_statuses.count(CLAIM_CONTRADICTED)
    unresolved = total - supported - contradicted
    counts = {"supported": supported, "contradicted": contradicted, "unresolved": unresolved, "total": total}
    if contradicted:
        return Decision(CONTRADICTED, f"{contradicted} of {total} claims conflict with relevant evidence.", **counts)
    if supported == total:
        return Decision(VERIFIED, f"All {total} claims are supported by the cited evidence.", **counts)
    if supported / total >= thresholds.min_supported_fraction:
        return Decision(
            PARTIALLY_SUPPORTED, f"{supported} of {total} claims are supported; {unresolved} remain unresolved.", **counts
        )
    return Decision(ABSTAIN, f"Only {supported} of {total} claims are supported by the evidence.", **counts)
