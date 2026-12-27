"""End-to-end pipeline for the three systems compared in the proposal (6.10).

- ``llm_only``: the LLM answers without retrieval.
- ``rag``: conventional RAG (retrieval + cited generation, no claim verification).
- ``verified``: confidence-aware RAG (claims, evidence matching, NLI, confidence, decision).

Every run is appended to a JSONL log with the model, prompt versions, thresholds and timings.
"""

import json
import threading
import time
import uuid
from collections.abc import Callable
from dataclasses import replace
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from confidence_rag.calibration import Calibrator
from confidence_rag.claims import CLAIM_PROMPT_VERSION, extract_claims
from confidence_rag.generation import (
    LLM_ONLY_PROMPT_VERSION,
    PROMPT_VERSION,
    Answer,
    Generator,
    generate_answer,
    generate_llm_only,
)
from confidence_rag.policy import PARTIALLY_SUPPORTED, VERIFIED, Decision, Thresholds, decide
from confidence_rag.store import DocumentStore, cosine
from confidence_rag.verification import NLIModel, lexical_relevance, verify_claims

SYSTEMS = ("llm_only", "rag", "verified")


class RunLog:
    def __init__(self, path: Path | None) -> None:
        self.path = path
        self._lock = threading.Lock()

    def append(self, record: dict[str, Any]) -> None:
        if self.path is None:
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self._lock, self.path.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(record, ensure_ascii=False) + "\n")


class Pipeline:
    def __init__(
        self,
        store: DocumentStore,
        generator: Generator | None,
        nli: NLIModel | None,
        thresholds: Thresholds | None = None,
        calibrator: Calibrator | None = None,
        run_log: RunLog | None = None,
    ) -> None:
        self.store = store
        self.generator = generator
        self.nli = nli
        self.thresholds = thresholds or Thresholds()
        self.calibrator = calibrator
        self.run_log = run_log or RunLog(None)

    def status(self) -> dict[str, Any]:
        return {
            "nli": {
                "model": self.nli.name if self.nli else None,
                "available": self.nli is not None,
                "error": None if self.nli else "No NLI model configured (set NLI_MODEL_PATH). Claims cannot be verified.",
            },
            "calibration": {
                "method": self.calibrator.method if self.calibrator else None,
                "fitted_on": self.calibrator.fitted_on if self.calibrator else 0,
            },
            "thresholds": self.thresholds.to_dict(),
            "prompt_versions": {"answer": PROMPT_VERSION, "claims": CLAIM_PROMPT_VERSION, "llm_only": LLM_ONLY_PROMPT_VERSION},
        }

    def _claim_relevance(self, claim_texts: list[str]) -> Callable[[str, dict[str, Any]], float]:
        vectors: dict[str, list[float]] = {}
        if self.store.embedder and not self.store.embedding_error and claim_texts:
            try:
                vectors = dict(zip(claim_texts, self.store.embedder.embed(claim_texts)))
            except Exception:
                vectors = {}

        def relevance(claim: str, item: dict[str, Any]) -> float:
            chunk_vector = self.store.chunk_vector(item["chunk_id"])
            if claim in vectors and chunk_vector:
                return max(0.0, cosine(vectors[claim], chunk_vector))
            return lexical_relevance(claim, item["text"])

        return relevance

    def run(
        self,
        question: str,
        *,
        system: str = "verified",
        document_ids: list[str] | None = None,
        top_k: int = 5,
        retrieval: str | None = None,
        org_scope: str | None = None,
        min_similarity: float | None = None,
        conflict_precedence: str | None = None,
        claim_method: str = "llm",
        calibrate: bool = True,
        selective: bool = True,
        extract_baseline_claims: bool = False,
        generate: bool = True,
    ) -> dict[str, Any]:
        if system not in SYSTEMS:
            raise ValueError(f"Unknown system {system!r}")
        thresholds = (
            replace(self.thresholds, conflict_precedence=conflict_precedence)
            if conflict_precedence
            else self.thresholds
        )
        generator = self.generator if generate else None
        timings: dict[str, float] = {}
        started = time.perf_counter()

        def timed(name: str, function: Callable[[], Any]) -> Any:
            begin = time.perf_counter()
            try:
                return function()
            finally:
                timings[name] = round((time.perf_counter() - begin) * 1000, 1)

        evidence: list[dict[str, Any]] = []
        mode = None
        if system == "llm_only":
            answer: Answer = timed("generation", lambda: generate_llm_only(generator, question))
        else:
            evidence, mode = timed(
                "retrieval",
                lambda: self.store.search(
                    question, document_ids, top_k, retrieval, org_scope=org_scope, min_similarity=min_similarity
                ),
            )
            answer = timed("generation", lambda: generate_answer(generator, question, evidence))

        claims_out: list[dict[str, Any]] = []
        used_method = None
        decision: Decision | None = None
        if answer.status == "generated" and (system == "verified" or extract_baseline_claims):
            claims, used_method = timed(
                "claim_extraction", lambda: extract_claims(answer.text, len(evidence), generator, claim_method)
            )
            if system == "verified":
                results = timed(
                    "verification",
                    lambda: verify_claims(
                        claims,
                        evidence,
                        self.nli,
                        thresholds=thresholds,
                        calibrator=self.calibrator if calibrate else None,
                        relevance=self._claim_relevance([c.text for c in claims]),
                    ),
                )
                claims_out = [result.to_dict() for result in results]
            else:
                claims_out = [{**claim.to_dict(), "status": "not_checked"} for claim in claims]
        if system == "verified":
            decision = decide(answer.status, [c["status"] for c in claims_out], thresholds)

        if decision is None:
            answered = answer.status == "generated"
        elif selective:
            answered = decision.outcome in (VERIFIED, PARTIALLY_SUPPORTED)
        else:
            answered = answer.status == "generated"
        timings["total"] = round((time.perf_counter() - started) * 1000, 1)

        result = {
            "run_id": uuid.uuid4().hex[:12],
            "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "system": system,
            "question": question,
            "retrieval_mode": mode,
            "evidence": evidence,
            "answer": answer.to_dict(),
            "claims": claims_out,
            "claim_method": used_method,
            "decision": decision.to_dict() if decision else None,
            "answered": answered,
            "selective": selective,
            "timings_ms": timings,
            "config": {
                "model": answer.model,
                "prompt_version": LLM_ONLY_PROMPT_VERSION if system == "llm_only" else PROMPT_VERSION,
                "claim_prompt_version": CLAIM_PROMPT_VERSION if used_method == "llm" else None,
                "embedder": self.store.embedder.name if self.store.embedder else None,
                "nli": self.nli.name if self.nli and system == "verified" else None,
                "calibrator": self.calibrator.method if (self.calibrator and calibrate) else None,
                "thresholds": thresholds.to_dict() if system == "verified" else None,
                "top_k": top_k,
            },
        }
        self.run_log.append(
            {**result, "evidence": [{k: e[k] for k in ("chunk_id", "page_number", "relevance")} for e in evidence]}
        )
        return result
