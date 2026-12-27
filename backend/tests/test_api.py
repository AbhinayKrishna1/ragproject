import json
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from confidence_rag.api import create_app
from confidence_rag.generation import INSUFFICIENT, GenerationError


def build_pdf(pages: list[list[str]]) -> bytes:
    objects = ["<< /Type /Catalog /Pages 2 0 R >>"]
    kids = " ".join(f"{4 + index * 2} 0 R" for index in range(len(pages)))
    objects.append(f"<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>")
    objects.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    for index, lines in enumerate(pages):
        objects.append(
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Contents {5 + index * 2} 0 R /Resources << /Font << /F1 3 0 R >> >> >>"
        )
        stream = "\n".join(
            f"BT /F1 12 Tf 50 {740 - row * 18} Td ({line}) Tj ET" for row, line in enumerate(lines)
        )
        objects.append(f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream")

    output = "%PDF-1.4\n"
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(output))
        output += f"{number} 0 obj\n{body}\nendobj\n"
    xref = len(output)
    output += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n"
    output += "".join(f"{offset:010d} 00000 n \n" for offset in offsets)
    output += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n"
    return output.encode("latin-1")


POLICY = build_pdf(
    [
        ["Employees receive twenty days of annual leave each year."],
        ["Travel expenses require written manager approval."],
    ]
)


def make_app(storage: Path, generator, **overrides):
    options = dict(serve_frontend=False, generator=generator, embedder=None, nli=None, calibrator=None, run_log=None)
    return create_app(storage, **{**options, **overrides})


class FakeGenerator:
    model = "fake-llm"

    def __init__(self, reply: str = "", error: str | None = None) -> None:
        self.reply = reply
        self.error = error
        self.prompts: list[str] = []

    def status(self) -> dict:
        return {"provider": "fake", "model": self.model, "available": self.error is None}

    def complete(self, system: str, prompt: str, max_tokens: int = 400) -> str:
        self.prompts.append(prompt)
        if self.error:
            raise GenerationError(self.error)
        return self.reply


class ApiTestCase(unittest.TestCase):
    generator = None

    def setUp(self) -> None:
        self._storage = tempfile.TemporaryDirectory()
        self.addCleanup(self._storage.cleanup)
        app = make_app(Path(self._storage.name), self.generator)
        self.client = TestClient(app)
        self.client.__enter__()
        self.addCleanup(self.client.__exit__, None, None, None)

    def upload(self, name: str = "policy.pdf", content: bytes = POLICY):
        return self.client.post("/api/documents", files={"file": (name, content, "application/pdf")})


class ApiTests(ApiTestCase):

    def test_upload_then_ask_returns_cited_evidence(self) -> None:
        document = self.upload().json()["document"]
        self.assertEqual(document["pages"], 2)

        response = self.client.post("/api/ask", json={"question": "annual leave days"})

        self.assertEqual(response.status_code, 200)
        top = response.json()["evidence"][0]
        self.assertEqual((top["source_name"], top["page_number"]), ("policy.pdf", 1))
        self.assertEqual(top["relative_score"], 1.0)

    def test_rejects_files_that_are_not_pdfs(self) -> None:
        self.assertEqual(self.upload("notes.txt", b"hello").status_code, 415)
        self.assertEqual(self.upload("fake.pdf", b"plain text").status_code, 415)

    def test_ask_validates_input_and_requires_documents(self) -> None:
        self.assertEqual(self.client.post("/api/ask", json={"question": "   "}).status_code, 400)
        self.assertEqual(
            self.client.post("/api/ask", json={"question": "leave", "top_k": 99}).status_code, 400
        )
        self.assertEqual(self.client.post("/api/ask", json={"question": "leave"}).status_code, 400)

    def test_delete_removes_document(self) -> None:
        document_id = self.upload().json()["document"]["id"]

        self.assertEqual(self.client.delete(f"/api/documents/{document_id}").status_code, 200)
        self.assertEqual(self.client.get("/api/documents").json()["documents"], [])
        self.assertEqual(self.client.delete(f"/api/documents/{document_id}").status_code, 404)

    def test_answer_is_disabled_without_a_generator(self) -> None:
        self.upload()
        answer = self.client.post("/api/ask", json={"question": "annual leave"}).json()["answer"]
        self.assertEqual(answer["status"], "disabled")


class GenerationApiTests(unittest.TestCase):
    def ask(self, generator: FakeGenerator, question: str = "How much annual leave?") -> dict:
        with tempfile.TemporaryDirectory() as storage:
            app = make_app(Path(storage), generator)
            with TestClient(app) as client:
                client.post("/api/documents", files={"file": ("policy.pdf", POLICY, "application/pdf")})
                return client.post("/api/ask", json={"question": question}).json()

    def test_generates_grounded_answer_and_keeps_only_valid_citations(self) -> None:
        generator = FakeGenerator("Employees get twenty days of annual leave [1][9].")
        result = self.ask(generator)

        self.assertEqual(result["answer"]["status"], "generated")
        self.assertEqual(result["answer"]["model"], "fake-llm")
        self.assertEqual(result["answer"]["citations"], [1])
        self.assertIn("[1] (policy.pdf, p. 1)", generator.prompts[0])
        self.assertIn("twenty days of annual leave", generator.prompts[0])

    def test_reports_insufficient_evidence(self) -> None:
        result = self.ask(FakeGenerator(INSUFFICIENT))
        self.assertEqual(result["answer"]["status"], "insufficient_evidence")
        self.assertEqual(result["answer"]["text"], "")

    def test_skips_the_llm_when_nothing_was_retrieved(self) -> None:
        generator = FakeGenerator("should not be called")
        result = self.ask(generator, "quasar nebula")
        self.assertEqual(result["answer"]["status"], "insufficient_evidence")
        self.assertEqual(generator.prompts, [])

    def test_falls_back_to_evidence_when_llm_is_unavailable(self) -> None:
        result = self.ask(FakeGenerator(error="Could not reach Ollama."))
        self.assertEqual(result["answer"]["status"], "unavailable")
        self.assertEqual(result["answer"]["error"], "Could not reach Ollama.")
        self.assertEqual(result["evidence"][0]["page_number"], 1)


class HashEmbedder:
    """Deterministic bag-of-words vectors so Qdrant search can run without a model."""

    name = "hash-embedder"

    def __init__(self) -> None:
        self.calls: list[list[str]] = []

    def embed(self, texts):
        import math
        import re

        self.calls.append(list(texts))
        vectors = []
        for text in texts:
            vector = [0.0] * 64
            for word in re.findall(r"[a-z]+", text.lower()):
                vector[sum(map(ord, word)) % 64] += 1.0
            norm = math.sqrt(sum(v * v for v in vector)) or 1.0
            vectors.append([v / norm for v in vector])
        return vectors


class VerifiedPipelineTests(unittest.TestCase):
    def setUp(self) -> None:
        from test_verification import RuleNLI

        storage = tempfile.TemporaryDirectory()
        self.addCleanup(storage.cleanup)
        self.log = Path(storage.name) / "runs.jsonl"
        self.generator = FakeGenerator()
        self.embedder = HashEmbedder()
        app = make_app(
            Path(storage.name), self.generator, nli=RuleNLI({"thirty": "twenty"}),
            embedder=self.embedder, run_log=self.log,
        )
        self.client = TestClient(app)
        self.client.__enter__()
        self.addCleanup(self.client.__exit__, None, None, None)
        self.client.post("/api/documents", files={"file": ("policy.pdf", POLICY, "application/pdf")})
        self.upload_calls = len(self.embedder.calls)

    def ask(self, reply: str, **options) -> dict:
        self.generator.reply = reply
        return self.client.post("/api/ask", json={"question": "How much annual leave?", **options}).json()

    def test_supported_answer_is_verified_and_logged(self) -> None:
        result = self.ask("Employees receive twenty days of annual leave each year [1].")

        self.assertEqual(result["retrieval_mode"], "hybrid")
        self.assertEqual(result["decision"]["outcome"], "VERIFIED")
        self.assertTrue(result["answered"])
        [claim] = result["claims"]
        self.assertEqual((claim["status"], claim["best"]["page_number"]), ("supported", 1))
        self.assertGreater(claim["best"]["relevance"], 0)
        logged = json.loads(self.log.read_text().splitlines()[-1])
        self.assertEqual(logged["config"]["prompt_version"], "answer-v1")
        self.assertEqual(logged["config"]["nli"], "rule-nli")
        self.assertIn("verification", logged["timings_ms"])

    def test_contradicted_answer_is_not_presented_as_answered(self) -> None:
        result = self.ask("Employees receive thirty days of annual leave each year [1].")
        self.assertEqual(result["decision"]["outcome"], "CONTRADICTED")
        self.assertFalse(result["answered"])
        self.assertTrue(self.ask("Employees receive thirty days of annual leave each year [1].", selective=False)["answered"])

    def test_baselines_skip_verification(self) -> None:
        rag = self.ask("Employees receive twenty days of annual leave [1].", system="rag")
        self.assertEqual((rag["claims"], rag["decision"]), ([], None))

        llm_only = self.ask("Twenty days.", system="llm_only")
        self.assertEqual((llm_only["evidence"], llm_only["retrieval_mode"]), ([], None))
        self.assertNotIn("Evidence passages", self.generator.prompts[-1])

    def test_bm25_mode_and_health_report_components(self) -> None:
        self.assertEqual(self.ask("x", retrieval="bm25")["retrieval_mode"], "bm25")
        health = self.client.get("/api/health").json()
        self.assertEqual(health["retrieval"]["available_modes"], ["bm25", "dense", "hybrid"])
        self.assertTrue(health["nli"]["available"])
        self.assertTrue(health["thresholds"]["provisional"])

    def test_upload_and_dense_search_do_not_double_embed(self) -> None:
        self.assertEqual(self.upload_calls, 1)
        self.embedder.calls.clear()
        self.ask("Employees receive twenty days of annual leave [1].", system="rag", retrieval="dense")
        self.assertEqual(len(self.embedder.calls), 1)


class DocumentMetadataTests(ApiTestCase):
    def test_version_and_effective_date_are_stored_and_validated(self) -> None:
        response = self.client.post(
            "/api/documents",
            files={"file": ("policy.pdf", POLICY, "application/pdf")},
            data={"version": "v2", "effective_date": "2025-04-01"},
        )
        self.assertEqual(response.json()["document"]["effective_date"], "2025-04-01")
        evidence = self.client.post("/api/ask", json={"question": "annual leave"}).json()["evidence"]
        self.assertEqual(evidence[0]["version"], "v2")

        bad = self.client.post(
            "/api/documents",
            files={"file": ("policy.pdf", POLICY, "application/pdf")},
            data={"effective_date": "April 2025"},
        )
        self.assertEqual(bad.status_code, 400)

    def test_dense_retrieval_requires_an_embedder(self) -> None:
        self.upload()
        response = self.client.post("/api/ask", json={"question": "leave", "retrieval": "dense"})
        self.assertEqual(response.status_code, 409)

    def test_documents_and_vectors_persist_across_restarts(self) -> None:
        with tempfile.TemporaryDirectory() as storage:
            root = Path(storage)
            with TestClient(make_app(root, None, embedder=HashEmbedder())) as client1:
                created = client1.post(
                    "/api/documents",
                    files={"file": ("policy.pdf", POLICY, "application/pdf")},
                    data={"org_scope": "hr", "priority": "10"},
                )
                self.assertEqual(created.status_code, 201)
                self.assertEqual(created.json()["document"]["status"], "indexed")
            with TestClient(make_app(root, None, embedder=HashEmbedder())) as client2:
                docs = client2.get("/api/documents").json()["documents"]
                self.assertEqual(len(docs), 1)
                self.assertEqual((docs[0]["org_scope"], docs[0]["priority"]), ("hr", 10))
                ask = client2.post("/api/ask", json={"question": "annual leave", "retrieval": "hybrid"})
                self.assertEqual(ask.status_code, 200)
                self.assertEqual(ask.json()["evidence"][0]["source_name"], "policy.pdf")

    def test_org_scope_and_min_similarity_filtering(self) -> None:
        other_pdf = build_pdf([["Employees in engineering receive a laptop budget."]])
        self.client.post(
            "/api/documents",
            files={"file": ("hr.pdf", POLICY, "application/pdf")},
            data={"org_scope": "hr"},
        )
        self.client.post(
            "/api/documents",
            files={"file": ("eng.pdf", other_pdf, "application/pdf")},
            data={"org_scope": "eng"},
        )
        eng_only = self.client.post("/api/ask", json={"question": "annual leave laptop", "org_scope": "eng"})
        self.assertEqual([e["source_name"] for e in eng_only.json()["evidence"]], ["eng.pdf"])

        bad_prec = self.client.post("/api/ask", json={"question": "leave", "conflict_precedence": "unknown"})
        self.assertEqual(bad_prec.status_code, 400)

        with tempfile.TemporaryDirectory() as storage:
            with TestClient(make_app(Path(storage), None, embedder=HashEmbedder())) as client:
                client.post("/api/documents", files={"file": ("hr.pdf", POLICY, "application/pdf")})
                filtered = client.post(
                    "/api/ask",
                    json={"question": "quasar nebula", "retrieval": "dense", "min_similarity": 0.95},
                )
                self.assertEqual(filtered.status_code, 200)
                self.assertEqual(filtered.json()["evidence"], [])
