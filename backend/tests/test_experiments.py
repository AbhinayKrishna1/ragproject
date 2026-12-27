import csv
import json
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
from unittest import mock

from confidence_rag import experiments
from confidence_rag.evaluation import precision_recall_f1, risk_coverage
from test_api import POLICY, FakeGenerator, HashEmbedder
from test_verification import RuleNLI


class MetricTests(unittest.TestCase):
    def test_precision_recall_f1(self) -> None:
        result = precision_recall_f1([True, True, False, False], [True, False, True, False])
        self.assertEqual((result["precision"], result["recall"], result["f1"]), (0.5, 0.5, 0.5))

    def test_risk_coverage_answers_highest_scores_first(self) -> None:
        result = risk_coverage([0.9, 0.2, 0.8, 0.1], [True, False, True, False])
        self.assertEqual([p["risk"] for p in result["curve"]], [0.0, 0.0, 1 / 3, 0.5])
        self.assertAlmostEqual(result["aurc"], (0 + 0 + 1 / 3 + 0.5) / 4)


class ExperimentWorkflowTests(unittest.TestCase):
    def quiet(self, argv: list[str]) -> str:
        output = StringIO()
        with redirect_stdout(output), redirect_stderr(StringIO()):
            self.assertEqual(experiments.main(argv), 0)
        return output.getvalue()

    def test_run_label_calibrate_tune_and_score(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "policy.pdf").write_bytes(POLICY)
            items = [
                {"id": f"q{i}", "question": "How much annual leave?", "documents": ["policy.pdf"],
                 "relevant": [{"document": "policy.pdf", "page": 1}], "split": "validation" if i < 6 else "test"}
                for i in range(8)
            ]
            (root / "data.jsonl").write_text("\n".join(json.dumps(item) for item in items))
            replies = ["Employees receive twenty days of annual leave each year [1].",
                       "Employees receive thirty days of annual leave each year [1]."]
            generator = FakeGenerator(replies[0])
            original = generator.complete

            def alternate(system, prompt, max_tokens=400):
                generator.reply = replies[(len(generator.prompts) // 2) % 2]  # same reply for both systems
                return original(system, prompt, max_tokens)

            generator.complete = alternate
            with mock.patch.object(experiments, "generator_from_env", return_value=generator), \
                 mock.patch.object(experiments, "nli_from_env", return_value=RuleNLI({"thirty": "twenty"})), \
                 mock.patch.object(experiments, "embedder_from_env", return_value=None):
                self.quiet(["run", "--dataset", str(root / "data.jsonl"), "--out", str(root / "out"),
                            "--systems", "rag,verified", "--claim-method", "sentence"])

            claims_path, answers_path = root / "out" / "claims.csv", root / "out" / "answers.csv"
            with claims_path.open() as handle:
                claims = list(csv.DictReader(handle))
            self.assertEqual({c["system"] for c in claims}, {"rag", "verified"})
            for claim in claims:  # A human labeller marks the "thirty days" claims as contradicted.
                claim["label"] = "contradicted" if "thirty" in claim["claim"] else "supported"
            experiments._write_csv(claims_path, experiments.CLAIM_COLUMNS, claims)
            with answers_path.open() as handle:
                answers = list(csv.DictReader(handle))
            for answer in answers:
                answer["correct"] = "0" if "thirty" in answer["answer"] else "1"
            experiments._write_csv(answers_path, experiments.ANSWER_COLUMNS, answers)

            extra = [dict(claims[-1], run_id=f"x{i}", split="validation") for i in range(6)]
            experiments._write_csv(claims_path, experiments.CLAIM_COLUMNS, claims + extra)
            self.quiet(["calibrate", "--claims", str(claims_path), "--out", str(root / "cal.json")])
            self.quiet(["tune", "--claims", str(claims_path), "--conflict-precedence", "effective_date",
                        "--out", str(root / "policy.json")])
            policy = json.loads((root / "policy.json").read_text())
            self.assertFalse(policy["provisional"])
            self.assertEqual(policy["conflict_precedence"], "effective_date")

            report = json.loads(self.quiet(["score", "--results", str(root / "out" / "results.jsonl"),
                                            "--claims", str(claims_path), "--answers", str(answers_path),
                                            "--split", "test"]))
            verified, rag = report["verified"], report["rag"]
            self.assertEqual(verified["hallucination_detection"]["f1"], 1.0)
            self.assertEqual(verified["unsupported_claim_rate"], 0.0)
            self.assertEqual(rag["unsupported_claim_rate"], 0.5)
            self.assertEqual((verified["coverage"], rag["coverage"]), (0.5, 1.0))
            self.assertEqual(verified["recall_at_k"], 1.0)
            self.assertIn("verification", verified["latency_ms"])

    def test_ragtruth_uses_embedder_and_reports_calibration_metrics(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            sources = root / "sources.jsonl"
            responses = root / "responses.jsonl"
            sources.write_text(json.dumps({
                "source_id": "s1",
                "task_type": "QA",
                "source_info": {"question": "How much leave?", "passages": "Employees receive twenty days of annual leave."},
            }) + "\n")
            responses.write_text(json.dumps({
                "id": "r1",
                "source_id": "s1",
                "split": "test",
                "response": "Employees receive twenty days of annual leave. Employees receive thirty days of annual leave.",
                "labels": [{"start": 47, "end": 93, "label_type": "Evident Conflict"}],
            }) + "\n")
            out_dir = root / "out"
            with mock.patch.object(experiments, "nli_from_env", return_value=RuleNLI({"thirty": "twenty"})), \
                 mock.patch.object(experiments, "embedder_from_env", return_value=HashEmbedder()):
                self.quiet([
                    "ragtruth",
                    "--sources", str(sources),
                    "--responses", str(responses),
                    "--split", "test",
                    "--out", str(out_dir),
                ])
            metrics = json.loads((out_dir / "ragtruth_metrics.json").read_text())
            self.assertEqual(metrics["embedder"], "hash-embedder")
            self.assertIn("calibration", metrics)
            self.assertIn("brier_raw", metrics["calibration"])
            self.assertIn("ece", metrics["calibration"])
            self.assertIn("contradiction_detection", metrics)
            self.assertEqual(metrics["contradiction_detection"]["f1"], 1.0)


if __name__ == "__main__":
    unittest.main()
