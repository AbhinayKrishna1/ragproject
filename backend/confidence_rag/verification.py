"""Evidence matching, NLI verification, confidence and conflict detection (proposal 6.6, 6.7, 6.9)."""

import os
import re
import threading
from collections.abc import Callable
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Protocol

from confidence_rag.calibration import Calibrator
from confidence_rag.claims import Claim
from confidence_rag.embeddings import select_torch_device
from confidence_rag.policy import (
    CLAIM_CONTRADICTED,
    SUPPORTED,
    UNAVAILABLE,
    UNRESOLVED,
    UNVERIFIED,
    Thresholds,
)
from confidence_rag.retrieval import tokenize

STOPWORDS = frozenset(
    "a an the of to in on for and or is are was were be been by with as at from that this it its "
    "their they them can may must will shall should not no do does did has have had per each any all".split()
)


class NLIError(Exception):
    pass


class NLIModel(Protocol):
    name: str

    def predict(self, pairs: list[tuple[str, str]]) -> list[dict[str, float]]:
        """(premise, hypothesis) pairs -> {"entailment", "neutral", "contradiction"} probabilities."""
        ...


class LocalNLIModel:
    """A sequence-classification NLI model folder (e.g. cross-encoder/nli-deberta-v3-base)."""

    def __init__(self, model_path: Path, batch_size: int = 16) -> None:
        self.model_path = Path(model_path).expanduser()
        self.name = f"local:{self.model_path.name}"
        self.batch_size = batch_size
        self._lock = threading.Lock()
        self._model: Any = None
        self._tokenizer: Any = None
        self._labels: dict[int, str] = {}
        self._device: str = "cpu"

    def _load(self) -> None:
        if self._model is not None:
            return
        if not (self.model_path / "config.json").is_file():
            raise NLIError(f"No NLI model found at {self.model_path}")
        try:
            from transformers import AutoModelForSequenceClassification, AutoTokenizer
        except ImportError as error:
            raise NLIError("transformers is not installed") from error
        device = select_torch_device()
        model = AutoModelForSequenceClassification.from_pretrained(self.model_path).to(device).eval()
        labels = {}
        for index, label in model.config.id2label.items():
            name = str(label).lower()
            for canonical in ("entailment", "neutral", "contradiction"):
                if name.startswith(canonical[:5]):
                    labels[int(index)] = canonical
        if sorted(labels.values()) != ["contradiction", "entailment", "neutral"]:
            raise NLIError(f"Model labels {model.config.id2label} are not entailment/neutral/contradiction")
        self._device = device
        self._tokenizer = AutoTokenizer.from_pretrained(self.model_path)
        self._model, self._labels = model, labels

    def predict(self, pairs: list[tuple[str, str]]) -> list[dict[str, float]]:
        if not pairs:
            return []
        import torch

        with self._lock:
            self._load()
            results: list[dict[str, float]] = []
            for start in range(0, len(pairs), self.batch_size):
                batch = pairs[start : start + self.batch_size]
                encoded = self._tokenizer(
                    [premise for premise, _ in batch],
                    [hypothesis for _, hypothesis in batch],
                    padding=True,
                    truncation="only_first",
                    max_length=512,
                    return_tensors="pt",
                )
                encoded = {k: v.to(self._device) for k, v in encoded.items()}
                with torch.no_grad():
                    probabilities = self._model(**encoded).logits.softmax(-1).cpu().tolist()
                for row in probabilities:
                    results.append({self._labels[i]: float(p) for i, p in enumerate(row)})
            return results


def nli_from_env() -> NLIModel | None:
    path = os.environ.get("NLI_MODEL_PATH", "").strip()
    return LocalNLIModel(Path(path)) if path and Path(path).expanduser().is_dir() else None


def lexical_relevance(claim: str, passage: str) -> float:
    """Fraction of the claim's content words found in the passage, in [0, 1]."""
    claim_terms = {t for t in tokenize(claim) if t not in STOPWORDS}
    if not claim_terms:
        return 0.0
    return len(claim_terms & set(tokenize(passage))) / len(claim_terms)


@dataclass
class EvidenceAssessment:
    evidence_index: int  # 1-based, matches the [n] citation numbers
    document_id: str
    source_name: str
    page_number: int
    version: str | None
    effective_date: str | None
    relevance: float  # R_i
    entailment: float  # E_i
    neutral: float
    contradiction: float
    raw_score: float  # R_i x E_i
    priority: int | None = None


@dataclass
class ClaimResult:
    id: str
    text: str
    citations: list[int]
    status: str
    raw_score: float | None = None
    confidence: float | None = None  # calibrated probability, only when a calibrator is fitted
    best: EvidenceAssessment | None = None
    supporting: list[EvidenceAssessment] = field(default_factory=list)
    contradicting: list[EvidenceAssessment] = field(default_factory=list)
    conflict: dict[str, Any] | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _normalized(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def _select_candidates(
    claim: Claim, evidence: list[dict[str, Any]], relevance: Callable[[str, dict[str, Any]], float], limit: int
) -> list[tuple[int, float]]:
    scored = [(index, relevance(claim.text, item)) for index, item in enumerate(evidence, start=1)]
    by_relevance = sorted(scored, key=lambda pair: -pair[1])[:limit]
    cited = [pair for pair in scored if pair[0] in claim.citations]
    chosen: list[tuple[int, float]] = []
    seen_text: set[str] = set()
    for index, score in cited + by_relevance:
        # Duplicate passages are not independent corroboration: keep one copy.
        key = _normalized(evidence[index - 1]["text"])
        if key not in seen_text:
            seen_text.add(key)
            chosen.append((index, score))
    return chosen


def _version_key(version: str | None) -> tuple[int, ...] | None:
    if not version:
        return None
    parts = re.findall(r"\d+", version)
    return tuple(int(p) for p in parts) if parts else None


def _resolve_by_key(
    supporting: list[EvidenceAssessment],
    involved: list[EvidenceAssessment],
    key_fn: Callable[[EvidenceAssessment], Any],
    label_fn: Callable[[EvidenceAssessment], str],
) -> tuple[str, str] | None:
    keys = [key_fn(a) for a in involved]
    if any(k is None for k in keys):
        return None
    best_idx = max(range(len(involved)), key=lambda i: keys[i])
    best_key = keys[best_idx]
    if len({involved[i].document_id for i, k in enumerate(keys) if k == best_key}) != 1:
        return None
    winner = involved[best_idx]
    return ("supported" if winner in supporting else "contradicted"), label_fn(winner)


def _resolve_conflict(
    supporting: list[EvidenceAssessment], contradicting: list[EvidenceAssessment], thresholds: Thresholds
) -> dict[str, Any] | None:
    support_docs = {a.document_id for a in supporting}
    contra_docs = {a.document_id for a in contradicting}
    if not support_docs or not contra_docs or support_docs == contra_docs:
        return None
    involved = supporting + contradicting
    conflict: dict[str, Any] = {
        "documents": sorted({f"{a.source_name} p.{a.page_number}" for a in involved}),
        "resolution": "unresolved",
        "authoritative": None,
    }
    rules: dict[str, tuple[Callable[[EvidenceAssessment], Any], Callable[[EvidenceAssessment], str]]] = {
        "effective_date": (lambda a: a.effective_date or None, lambda a: f"{a.source_name} (effective {a.effective_date})"),
        "version": (lambda a: _version_key(a.version), lambda a: f"{a.source_name} (version {a.version})"),
        "priority": (lambda a: a.priority, lambda a: f"{a.source_name} (priority {a.priority})"),
    }
    rule = rules.get(thresholds.conflict_precedence)
    if rule is not None:
        resolved = _resolve_by_key(supporting, involved, rule[0], rule[1])
        if resolved is not None:
            conflict["resolution"], conflict["authoritative"] = resolved
    return conflict


def _premise_windows(text: str, claim: str, max_windows: int = 3) -> list[str]:
    """Focus long multi-sentence chunks on the most relevant 1-2 sentence windows."""
    segments = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\s*-{5,}\s*", text.strip()) if s.strip()]
    sentences = [s for s in segments if len(s.split()) >= 4]
    if len(sentences) <= 1:
        return [text]

    candidates = list(sentences) + [f"{sentences[i]} {sentences[i + 1]}" for i in range(len(sentences) - 1)]
    ranked = sorted(candidates, key=lambda w: (-lexical_relevance(claim, w), len(w)))
    chosen: list[str] = []
    seen: set[str] = set()
    for window in ranked:
        key = _normalized(window)
        if key and key not in seen:
            seen.add(key)
            chosen.append(window)
            if len(chosen) >= max_windows - 1:
                break
    full_key = _normalized(text)
    if full_key not in seen:
        chosen.append(text)
    return chosen


def _aggregate_window_probs(probs: list[dict[str, float]]) -> dict[str, float]:
    best_ent = max(probs, key=lambda p: p["entailment"])
    best_con = max(probs, key=lambda p: p["contradiction"])
    return best_con if best_con["contradiction"] > best_ent["entailment"] else best_ent


def verify_claims(
    claims: list[Claim],
    evidence: list[dict[str, Any]],
    nli: NLIModel | None,
    *,
    thresholds: Thresholds,
    calibrator: Calibrator | None = None,
    relevance: Callable[[str, dict[str, Any]], float] | None = None,
    candidates_per_claim: int = 3,
    sentence_windows: bool = True,
) -> list[ClaimResult]:
    relevance = relevance or (lambda claim, item: lexical_relevance(claim, item["text"]))
    if nli is None:
        return [ClaimResult(c.id, c.text, c.citations, UNAVAILABLE) for c in claims]

    plans = [_select_candidates(claim, evidence, relevance, candidates_per_claim) for claim in claims]
    window_groups = [
        [
            _premise_windows(evidence[index - 1]["text"], claim.text)
            if sentence_windows
            else [evidence[index - 1]["text"]]
            for index, _ in plan
        ]
        for claim, plan in zip(claims, plans)
    ]
    pairs = [
        (premise, claim.text)
        for claim, groups in zip(claims, window_groups)
        for windows in groups
        for premise in windows
    ]
    try:
        predictions = iter(nli.predict(pairs)) if pairs else iter(())
    except NLIError:
        return [ClaimResult(c.id, c.text, c.citations, UNAVAILABLE) for c in claims]

    results = []
    for claim, plan, groups in zip(claims, plans, window_groups):
        if not plan:
            results.append(ClaimResult(claim.id, claim.text, claim.citations, UNVERIFIED))
            continue
        assessments = []
        for (index, rel), windows in zip(plan, groups):
            window_probs = [next(predictions) for _ in windows]
            probabilities = _aggregate_window_probs(window_probs)
            item = evidence[index - 1]
            rel = min(max(rel, 0.0), 1.0)
            assessments.append(
                EvidenceAssessment(
                    evidence_index=index,
                    document_id=item["document_id"],
                    source_name=item["source_name"],
                    page_number=item["page_number"],
                    version=item.get("version"),
                    effective_date=item.get("effective_date"),
                    priority=item.get("priority"),
                    relevance=round(rel, 4),
                    entailment=round(probabilities["entailment"], 4),
                    neutral=round(probabilities["neutral"], 4),
                    contradiction=round(probabilities["contradiction"], 4),
                    raw_score=round(rel * probabilities["entailment"], 4),
                )
            )
        best = max(assessments, key=lambda a: a.raw_score)
        confidence = round(calibrator(best.raw_score), 4) if calibrator else None
        decision_score = confidence if confidence is not None else best.raw_score
        supporting = [
            a for a in assessments if a.entailment >= thresholds.entailment and a.relevance >= thresholds.min_relevance
        ]
        # Contradiction is checked on its own signal, never averaged away by high relevance.
        contradicting = [
            a
            for a in assessments
            if a.contradiction >= thresholds.contradiction
            and a.contradiction > a.entailment
            and a.relevance >= thresholds.min_relevance
        ]
        conflict = _resolve_conflict(supporting, contradicting, thresholds)
        if conflict and conflict["resolution"] == "supported":
            status = SUPPORTED
        elif contradicting:
            status = CLAIM_CONTRADICTED
        elif decision_score >= thresholds.support and supporting:
            status = SUPPORTED
        else:
            status = UNRESOLVED
        results.append(
            ClaimResult(
                claim.id, claim.text, claim.citations, status, best.raw_score, confidence,
                best, supporting, contradicting, conflict,
            )
        )
    return results
