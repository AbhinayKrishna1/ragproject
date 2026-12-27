import json
import tempfile
import unittest
from pathlib import Path

from confidence_rag.calibration import (
    brier_score,
    expected_calibration_error,
    fit_isotonic,
    fit_temperature,
)
from confidence_rag.claims import Claim, extract_claims, parse_claims_json, sentence_claims
from confidence_rag.generation import GenerationError
from confidence_rag.policy import (
    ABSTAIN,
    CONTRADICTED,
    PARTIALLY_SUPPORTED,
    VERIFIED,
    Thresholds,
    decide,
)
from confidence_rag.verification import verify_claims


class RuleNLI:
    """Entails when every claim word is in the premise; contradicts on a listed number clash."""

    name = "rule-nli"

    def __init__(self, contradictions: dict[str, str] | None = None) -> None:
        self.contradictions = contradictions or {}
        self.calls: list[tuple[str, str]] = []

    def predict(self, pairs):
        self.calls.extend(pairs)
        output = []
        for premise, hypothesis in pairs:
            if any(a in hypothesis and b in premise for a, b in self.contradictions.items()):
                output.append({"entailment": 0.02, "neutral": 0.08, "contradiction": 0.9})
            elif all(word in premise.lower() for word in hypothesis.lower().rstrip(".").split()):
                output.append({"entailment": 0.95, "neutral": 0.04, "contradiction": 0.01})
            else:
                output.append({"entailment": 0.05, "neutral": 0.9, "contradiction": 0.05})
        return output


def passage(
    text: str,
    document: str = "doc-a",
    page: int = 1,
    effective_date: str | None = None,
    version: str | None = None,
    priority: int | None = None,
) -> dict:
    return {
        "chunk_id": f"{document}-{page}-{len(text)}",
        "document_id": document,
        "source_name": f"{document}.pdf",
        "page_number": page,
        "version": version,
        "effective_date": effective_date,
        "priority": priority,
        "text": text,
    }


class ClaimExtractionTests(unittest.TestCase):
    def test_sentence_claims_strip_hedges_filler_and_duplicates(self) -> None:
        answer = (
            "According to the documents, employees receive twenty days of annual leave [1]. "
            "Employees receive twenty days of annual leave [1]. Travel needs manager approval [2][7]. "
            "I hope this helps!"
        )
        claims = sentence_claims(answer, evidence_count=2)
        self.assertEqual(
            [(c.text, c.citations) for c in claims],
            [("Employees receive twenty days of annual leave.", [1]), ("Travel needs manager approval.", [2])],
        )

    def test_parses_structured_output_inside_code_fences(self) -> None:
        raw = '```json\n{"claims": [{"text": "Employees receive 20 days of annual leave", "citations": [1]},' \
              ' {"text": "Unused leave can be carried forward", "citations": [3]}]}\n```'
        claims = parse_claims_json(raw, evidence_count=2)
        self.assertEqual([c.text for c in claims], ["Employees receive 20 days of annual leave", "Unused leave can be carried forward"])
        self.assertEqual(claims[1].citations, [])

    def test_falls_back_to_sentences_when_llm_output_is_unusable(self) -> None:
        class Broken:
            model = "broken"

            def complete(self, system, prompt, max_tokens=400):
                raise GenerationError("down")

        claims, method = extract_claims("Leave is twenty days [1].", 1, Broken())
        self.assertEqual((method, [c.text for c in claims]), ("sentence-fallback", ["Leave is twenty days."]))

    def test_completeness_check_recovers_dropped_factual_sentence(self) -> None:
        class PartialExtractor:
            model = "partial"

            def complete(self, system, prompt, max_tokens=400):
                return '{"claims": [{"text": "Employees receive 20 days of annual leave", "citations": [1]}]}'

        answer = "Employees receive 20 days of annual leave [1]. Probation lasts 3 months [2]."
        claims, method = extract_claims(answer, 2, PartialExtractor(), method="llm")
        self.assertEqual(method, "llm")
        self.assertEqual([c.id for c in claims], ["c1", "c2"])
        self.assertEqual(
            [c.text for c in claims],
            ["Employees receive 20 days of annual leave", "Probation lasts 3 months."],
        )

    def test_completeness_check_avoids_duplicating_paraphrased_claims(self) -> None:
        class FullExtractor:
            model = "full"

            def complete(self, system, prompt, max_tokens=400):
                return (
                    '{"claims": ['
                    '{"text": "Employees receive 20 days annual leave.", "citations": [1]},'
                    '{"text": "Unused leave carries forward up to 10 days.", "citations": [1]}'
                    ']}'
                )

        answer = "Employees receive 20 days of annual leave and unused leave carries forward up to 10 days [1]."
        claims, method = extract_claims(answer, 1, FullExtractor(), method="llm")
        self.assertEqual(method, "llm")
        self.assertEqual(len(claims), 2)


class VerificationTests(unittest.TestCase):
    evidence = [
        passage("Employees receive twenty days of annual leave each year."),
        passage("Employees receive twenty days of annual leave each year."),
        passage("Travel expenses require written manager approval.", page=2),
    ]

    def verify(self, texts, evidence=None, nli=None, thresholds=None):
        claims = [Claim(f"c{i}", text, [1]) for i, text in enumerate(texts, start=1)]
        return verify_claims(
            claims, evidence or self.evidence, nli or RuleNLI({"thirty": "twenty"}), thresholds=thresholds or Thresholds()
        )

    def test_supported_claim_scores_relevance_times_entailment(self) -> None:
        [result] = self.verify(["Employees receive twenty days of annual leave"])
        self.assertEqual(result.status, "supported")
        self.assertAlmostEqual(result.raw_score, result.best.relevance * result.best.entailment, places=3)
        self.assertIsNone(result.confidence)

    def test_duplicate_passages_are_assessed_once(self) -> None:
        nli = RuleNLI()
        [result] = self.verify(["Employees receive twenty days of annual leave"], nli=nli)
        premises = [premise for premise, _ in nli.calls]
        self.assertEqual(len(premises), len(set(premises)))
        self.assertEqual(len(result.supporting), 1)

    def test_contradiction_is_reported_even_with_high_relevance(self) -> None:
        [result] = self.verify(["Employees receive thirty days of annual leave"])
        self.assertEqual(result.status, "contradicted")
        self.assertGreater(result.contradicting[0].relevance, 0.5)

    def test_unrelated_claim_is_unresolved_and_missing_model_is_unavailable(self) -> None:
        [unresolved] = self.verify(["Parking is free on weekends"])
        self.assertEqual(unresolved.status, "unresolved")
        claims = [Claim("c1", "Leave is twenty days", [1])]
        [unavailable] = verify_claims(claims, self.evidence, None, thresholds=Thresholds())
        self.assertEqual(unavailable.status, "verification_unavailable")

    def test_cross_document_conflict_is_unresolved_unless_precedence_is_configured(self) -> None:
        evidence = [
            passage("Employees receive twenty days of annual leave.", "old", effective_date="2023-01-01"),
            passage("Employees receive thirty days of annual leave.", "new", effective_date="2025-01-01"),
        ]
        nli = RuleNLI({"twenty": "thirty"})
        [result] = self.verify(["Employees receive twenty days of annual leave"], evidence, nli)
        self.assertEqual((result.status, result.conflict["resolution"]), ("contradicted", "unresolved"))

        by_date = Thresholds(conflict_precedence="effective_date")
        [result] = self.verify(["Employees receive twenty days of annual leave"], evidence, nli, by_date)
        self.assertEqual((result.status, result.conflict["authoritative"]), ("contradicted", "new.pdf (effective 2025-01-01)"))

    def test_version_and_priority_conflict_precedence(self) -> None:
        evidence = [
            passage("Employees receive twenty days of annual leave.", "old", version="v1", priority=1),
            passage("Employees receive thirty days of annual leave.", "new", version="v2", priority=10),
        ]
        nli = RuleNLI({"twenty": "thirty", "thirty": "twenty"})
        [by_ver] = self.verify(
            ["Employees receive thirty days of annual leave"], evidence, nli, Thresholds(conflict_precedence="version")
        )
        self.assertEqual((by_ver.status, by_ver.conflict["resolution"]), ("supported", "supported"))
        self.assertEqual(by_ver.conflict["authoritative"], "new.pdf (version v2)")

        [by_prio] = self.verify(
            ["Employees receive twenty days of annual leave"], evidence, nli, Thresholds(conflict_precedence="priority")
        )
        self.assertEqual((by_prio.status, by_prio.conflict["resolution"]), ("contradicted", "contradicted"))
        self.assertEqual(by_prio.conflict["authoritative"], "new.pdf (priority 10)")

    def test_sentence_window_nli_finds_entailed_sentence_inside_long_chunk(self) -> None:
        class LongNeutralNLI(RuleNLI):
            def predict(self, pairs):
                out = []
                for premise, hypothesis in pairs:
                    if len(premise.split()) > 25:
                        out.append({"entailment": 0.01, "neutral": 0.98, "contradiction": 0.01})
                    else:
                        out.extend(super().predict([(premise, hypothesis)]))
                return out

        long_chunk = passage(
            "Section 1: Overview of company travel and miscellaneous office reimbursements across global branches. "
            "Employees receive a yearly professional learning stipend of 750 USD for approved technical courses. "
            "All invoices for hardware must be archived by the finance operations team every quarter."
        )
        claim = Claim("c1", "Employees receive a yearly professional learning stipend of 750 USD.", [1])
        [with_windows] = verify_claims([claim], [long_chunk], LongNeutralNLI(), thresholds=Thresholds(), sentence_windows=True)
        [chunk_only] = verify_claims([claim], [long_chunk], LongNeutralNLI(), thresholds=Thresholds(), sentence_windows=False)
        self.assertEqual(with_windows.status, "supported")
        self.assertGreaterEqual(with_windows.best.entailment, 0.9)
        self.assertEqual(chunk_only.status, "unresolved")


class PolicyTests(unittest.TestCase):
    def test_outcomes(self) -> None:
        t = Thresholds()
        self.assertEqual(decide("generated", ["supported", "supported"], t).outcome, VERIFIED)
        self.assertEqual(decide("generated", ["supported", "unresolved"], t).outcome, PARTIALLY_SUPPORTED)
        self.assertEqual(decide("generated", ["supported", "contradicted"], t).outcome, CONTRADICTED)
        self.assertEqual(decide("generated", ["supported", "unresolved", "unresolved"], t).outcome, ABSTAIN)
        self.assertEqual(decide("generated", ["verification_unavailable"], t).outcome, ABSTAIN)
        self.assertEqual(decide("insufficient_evidence", [], t).outcome, ABSTAIN)

    def test_thresholds_round_trip_ignores_unknown_keys(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "policy.json"
            path.write_text(json.dumps({"support": 0.7, "provisional": False, "comment": "tuned"}))
            loaded = Thresholds.load(path)
        self.assertEqual((loaded.support, loaded.provisional), (0.7, False))


class CalibrationTests(unittest.TestCase):
    scores = [0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9, 0.95, 0.5]
    labels = [0, 0, 1, 0, 1, 0, 1, 1, 1, 0]

    def test_isotonic_is_monotone_and_reduces_brier_on_training_data(self) -> None:
        calibrator = fit_isotonic(self.scores, self.labels)
        mapped = [calibrator(s) for s in sorted(self.scores)]
        self.assertEqual(mapped, sorted(mapped))
        self.assertLessEqual(
            brier_score([calibrator(s) for s in self.scores], self.labels), brier_score(self.scores, self.labels)
        )

    def test_temperature_scaling_learns_a_sharper_mapping_for_underconfident_scores(self) -> None:
        scores = [0.4] * 20 + [0.6] * 20
        labels = [0] * 19 + [1] + [1] * 19 + [0]
        calibrator = fit_temperature(scores, labels)
        self.assertGreater(calibrator(0.6), 0.85)
        self.assertLess(calibrator(0.4), 0.15)

    def test_ece_matches_a_hand_computed_value(self) -> None:
        # Bin 0.8-0.9: confidence 0.8, accuracy 0.5 -> gap 0.3 over all 4 samples.
        self.assertAlmostEqual(expected_calibration_error([0.8] * 4, [1, 1, 0, 0]), 0.3)

    def test_isotonic_pools_tied_scores_before_merging(self) -> None:
        scores = [0.0] * 10 + [0.8] * 10
        labels = [0, 0] + [1] * 8 + [1] * 10
        iso = fit_isotonic(scores, labels)
        temp = fit_temperature(scores, labels)
        self.assertAlmostEqual(iso(0.0), 0.8, places=5)
        self.assertLessEqual(
            brier_score([iso(s) for s in scores], labels),
            brier_score([temp(s) for s in scores], labels) + 1e-6,
        )


class LocalModelLoadingTests(unittest.TestCase):
    """Builds tiny random models on disk to exercise the real loaders without downloads."""

    @classmethod
    def setUpClass(cls) -> None:
        try:
            from transformers import BertConfig, BertForSequenceClassification, BertModel, BertTokenizerFast
        except ImportError:
            raise unittest.SkipTest("transformers is not installed")
        cls.folder = tempfile.TemporaryDirectory()
        root = Path(cls.folder.name)
        vocab = root / "vocab.txt"
        vocab.write_text("\n".join(["[PAD]", "[UNK]", "[CLS]", "[SEP]", "[MASK]", "leave", "days", "twenty"]))
        config = dict(vocab_size=8, hidden_size=16, num_hidden_layers=1, num_attention_heads=2, intermediate_size=16)
        for name in ("nli", "embedder"):
            BertTokenizerFast(vocab_file=str(vocab)).save_pretrained(root / name)
        labels = {0: "CONTRADICTION", 1: "ENTAILMENT", 2: "NEUTRAL"}
        BertForSequenceClassification(BertConfig(**config, num_labels=3, id2label=labels)).save_pretrained(root / "nli")
        BertModel(BertConfig(**config)).save_pretrained(root / "embedder")
        cls.root = root

    @classmethod
    def tearDownClass(cls) -> None:
        cls.folder.cleanup()

    def test_nli_model_returns_named_probabilities(self) -> None:
        from confidence_rag.verification import LocalNLIModel

        model = LocalNLIModel(self.root / "nli")
        self.assertEqual(model.predict([]), [])
        [probabilities] = model.predict([("twenty days leave", "leave days")])
        self.assertEqual(set(probabilities), {"entailment", "neutral", "contradiction"})
        self.assertAlmostEqual(sum(probabilities.values()), 1.0, places=5)

    def test_embedder_returns_unit_vectors(self) -> None:
        from confidence_rag.embeddings import LocalTransformerEmbedder

        embedder = LocalTransformerEmbedder(self.root / "embedder")
        self.assertEqual(embedder.embed([]), [])
        vectors = embedder.embed(["leave days", "twenty"])
        self.assertEqual(len(vectors), 2)
        self.assertAlmostEqual(sum(v * v for v in vectors[0]), 1.0, places=5)


if __name__ == "__main__":
    unittest.main()
