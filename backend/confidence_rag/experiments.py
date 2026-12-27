"""Experiment runner for proposal section 6.10.

Workflow (thresholds and calibration come from validation data only):

1. run        Run systems on a dataset; writes results.jsonl plus claim/answer sheets to label.
2. (label)    Fill the ``label`` column of claims.csv and ``correct`` column of answers.csv by hand.
3. calibrate  Fit a calibrator on labelled *validation* claims -> calibrator.json.
4. tune       Select decision thresholds on labelled *validation* claims -> policy.json (frozen).
5. score      Re-run on the test split with the frozen files, label, and compute metrics.
   ragtruth   Benchmark claim verification on RAGTruth's human span annotations.
"""

import argparse
import csv
import json
import re
import sys
import tempfile
from collections import defaultdict
from pathlib import Path
from typing import Any

from confidence_rag.calibration import (
    Calibrator,
    brier_score,
    expected_calibration_error,
    fit_isotonic,
    fit_temperature,
    reliability_bins,
)
from confidence_rag.claims import Claim
from confidence_rag.embeddings import embedder_from_env
from confidence_rag.evaluation import bootstrap_ci, percentile, precision_recall_f1, risk_coverage
from confidence_rag.generation import generator_from_env, load_env_file
from confidence_rag.ingest import DEFAULT_CHUNK_WORDS, DEFAULT_OVERLAP_WORDS, chunk_page_text
from confidence_rag.pipeline import SYSTEMS, Pipeline, RunLog
from confidence_rag.policy import CONFLICT_PRECEDENCE_MODES, Thresholds
from confidence_rag.store import DocumentStore, cosine
from confidence_rag.verification import lexical_relevance, nli_from_env, verify_claims

BACKEND_DIR = Path(__file__).resolve().parents[1]
CLAIM_COLUMNS = [
    "run_name", "question_id", "split", "system", "run_id", "claim_id", "claim", "predicted_status",
    "raw_score", "confidence", "relevance", "entailment", "max_contradiction", "evidence", "label",
]
ANSWER_COLUMNS = [
    "run_name", "question_id", "split", "system", "run_id", "answerable", "answered", "outcome",
    "answer", "reference_answer", "correct",
]
LABELS = {"supported", "unsupported", "contradicted"}


def _read_jsonl(path: Path) -> list[dict[str, Any]]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def _write_csv(path: Path, columns: list[str], rows: list[dict[str, Any]]) -> None:
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows)


def _read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def _float(value: Any) -> float | None:
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _load_thresholds(path: Path | None) -> Thresholds:
    return Thresholds.load(path) if path and path.is_file() else Thresholds()


# --------------------------------------------------------------------------- run
def _claim_rows(run_name: str, item: dict[str, Any], result: dict[str, Any]) -> list[dict[str, Any]]:
    rows = []
    for claim in result["claims"]:
        best = claim.get("best") or {}
        contradictions = [a["contradiction"] for a in claim.get("contradicting", [])] + [best.get("contradiction") or 0]
        rows.append(
            {
                "run_name": run_name,
                "question_id": item["id"],
                "split": item.get("split", "test"),
                "system": result["system"],
                "run_id": result["run_id"],
                "claim_id": claim["id"],
                "claim": claim["text"],
                "predicted_status": claim["status"],
                "raw_score": claim.get("raw_score"),
                "confidence": claim.get("confidence"),
                "relevance": best.get("relevance"),
                "entailment": best.get("entailment"),
                "max_contradiction": max(contradictions),
                "evidence": f"{best['source_name']} p.{best['page_number']}" if best else "",
                "label": "",
            }
        )
    return rows


def command_run(args: argparse.Namespace) -> int:
    load_env_file(BACKEND_DIR / ".env")
    dataset_path = Path(args.dataset)
    items = _read_jsonl(dataset_path)
    if args.split:
        items = [item for item in items if item.get("split", "test") == args.split]
    systems = args.systems.split(",")
    unknown = set(systems) - set(SYSTEMS)
    if unknown:
        raise SystemExit(f"Unknown systems: {', '.join(sorted(unknown))}")

    generator = generator_from_env()
    if generator is None:
        print("warning: no LLM configured; answers will be 'disabled'", file=sys.stderr)
    calibrator = None if args.no_calibrate else (
        Calibrator.load(Path(args.calibrator)) if args.calibrator and Path(args.calibrator).is_file() else None
    )
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    run_name = args.name or out.name
    stores: dict[str, tuple[Pipeline, tempfile.TemporaryDirectory]] = {}
    embedder, nli = embedder_from_env(), nli_from_env()
    results_file = (out / "results.jsonl").open("w", encoding="utf-8")
    claim_rows, answer_rows = [], []
    try:
        for number, item in enumerate(items, start=1):
            documents = item.get("documents", [])
            key = json.dumps(documents, sort_keys=True)
            if key not in stores:
                folder = tempfile.TemporaryDirectory()
                store = DocumentStore(
                    Path(folder.name),
                    embedder,
                    chunk_words=getattr(args, "chunk_words", DEFAULT_CHUNK_WORDS),
                    overlap_words=getattr(args, "overlap_words", DEFAULT_OVERLAP_WORDS),
                )
                for document in documents:
                    spec = {"path": document} if isinstance(document, str) else document
                    path = (dataset_path.parent / spec["path"]).resolve()
                    store.add(
                        path.name,
                        path.read_bytes(),
                        version=spec.get("version"),
                        effective_date=spec.get("effective_date"),
                        owner=spec.get("owner"),
                        org_scope=spec.get("org_scope"),
                        priority=spec.get("priority"),
                    )
                thresholds = _load_thresholds(Path(args.policy) if args.policy else None)
                if getattr(args, "conflict_precedence", None):
                    thresholds.conflict_precedence = args.conflict_precedence
                pipeline = Pipeline(store, generator, nli, thresholds,
                                    calibrator, RunLog(out / "runs.jsonl"))
                stores[key] = (pipeline, folder)
            pipeline = stores[key][0]
            for system in systems:
                result = pipeline.run(
                    item["question"],
                    system=system,
                    top_k=args.top_k,
                    retrieval=args.retrieval,
                    org_scope=item.get("org_scope"),
                    min_similarity=getattr(args, "min_similarity", 0.0) or None,
                    claim_method=args.claim_method,
                    calibrate=not args.no_calibrate,
                    selective=not args.no_selective,
                    extract_baseline_claims=True,
                )
                result.update(question_id=item["id"], split=item.get("split", "test"), run_name=run_name,
                              category=item.get("category"), relevant=item.get("relevant", []),
                              answerable=item.get("answerable", True))
                results_file.write(json.dumps(result, ensure_ascii=False) + "\n")
                claim_rows += _claim_rows(run_name, item, result)
                answer_rows.append(
                    {
                        "run_name": run_name, "question_id": item["id"], "split": item.get("split", "test"),
                        "system": system, "run_id": result["run_id"], "answerable": int(item.get("answerable", True)),
                        "answered": int(result["answered"]),
                        "outcome": (result["decision"] or {}).get("outcome", result["answer"]["status"]),
                        "answer": result["answer"]["text"], "reference_answer": item.get("reference_answer", ""),
                        "correct": "",
                    }
                )
            print(f"[{number}/{len(items)}] {item['id']}", file=sys.stderr)
    finally:
        results_file.close()
        for pipeline_obj, folder in stores.values():
            pipeline_obj.store.close()
            folder.cleanup()
    _write_csv(out / "claims.csv", CLAIM_COLUMNS, claim_rows)
    _write_csv(out / "answers.csv", ANSWER_COLUMNS, answer_rows)
    print(f"Wrote {out / 'results.jsonl'}, claims.csv ({len(claim_rows)} claims) and answers.csv.")
    print("Label claims.csv 'label' (supported/unsupported/contradicted) and answers.csv 'correct' (1/0).")
    return 0


# ------------------------------------------------------------- calibrate / tune
def _validation_claims(path: Path) -> list[dict[str, str]]:
    rows = [
        row for row in _read_csv(path)
        if row["system"] == "verified" and row["split"] == "validation"
        and row["label"].strip().lower() in LABELS and _float(row["raw_score"]) is not None
    ]
    if len(rows) < 10:
        raise SystemExit(f"Need at least 10 labelled validation claims from the verified system; found {len(rows)}.")
    return rows


def command_calibrate(args: argparse.Namespace) -> int:
    rows = _validation_claims(Path(args.claims))
    scores = [float(row["raw_score"]) for row in rows]
    labels = [int(row["label"].strip().lower() == "supported") for row in rows]
    calibrator = (fit_isotonic if args.method == "isotonic" else fit_temperature)(scores, labels)
    calibrated = [calibrator(score) for score in scores]
    calibrator.notes = {
        "split": "validation",
        "brier_raw": brier_score(scores, labels),
        "brier_calibrated": brier_score(calibrated, labels),
        "ece_raw": expected_calibration_error(scores, labels),
        "ece_calibrated": expected_calibration_error(calibrated, labels),
        "warning": "In-sample values; report calibration on the test split with `score`.",
    }
    calibrator.save(Path(args.out))
    print(json.dumps(calibrator.notes, indent=2))
    return 0


def command_tune(args: argparse.Namespace) -> int:
    rows = _validation_claims(Path(args.claims))
    calibrator = Calibrator.load(Path(args.calibrator)) if args.calibrator else None
    scores = [calibrator(float(r["raw_score"])) if calibrator else float(r["raw_score"]) for r in rows]
    hallucinated = [r["label"].strip().lower() != "supported" for r in rows]
    grid = [round(0.05 * step, 2) for step in range(1, 20)]

    def support_f1(threshold: float) -> float:
        return precision_recall_f1([s < threshold for s in scores], hallucinated)["f1"]

    support = max(grid, key=lambda t: (support_f1(t), -abs(t - 0.5)))
    thresholds = _load_thresholds(Path(args.base) if args.base else None)
    thresholds.support = support
    selection = {"support": {"f1": support_f1(support), "n": len(rows)}}

    contradiction_scores = [_float(r["max_contradiction"]) or 0.0 for r in rows]
    contradicted = [r["label"].strip().lower() == "contradicted" for r in rows]
    if any(contradicted):
        def contradiction_f1(threshold: float) -> float:
            return precision_recall_f1([s >= threshold for s in contradiction_scores], contradicted)["f1"]

        thresholds.contradiction = max(grid, key=lambda t: (contradiction_f1(t), -abs(t - 0.5)))
        selection["contradiction"] = {"f1": contradiction_f1(thresholds.contradiction)}
    thresholds.provisional = False
    if getattr(args, "conflict_precedence", None):
        thresholds.conflict_precedence = args.conflict_precedence
    Path(args.out).write_text(
        json.dumps({**thresholds.to_dict(), "selection": {**selection, "split": "validation",
                    "calibrated": bool(calibrator)}}, indent=2)
    )
    print(json.dumps({**thresholds.to_dict(), "selection": selection}, indent=2))
    return 0


# -------------------------------------------------------------------- score
def _recall_at_k(result: dict[str, Any]) -> float | None:
    relevant = {(r["document"], int(r["page"])) for r in result.get("relevant", [])}
    if not relevant or not result["evidence"]:
        return None
    retrieved = {(e["source_name"], e["page_number"]) for e in result["evidence"]}
    return len(relevant & retrieved) / len(relevant)


def _answer_score(result: dict[str, Any]) -> float:
    claims = result["claims"]
    if not claims or any(c["status"] == "contradicted" for c in claims):
        return 0.0
    return min((c["confidence"] if c.get("confidence") is not None else c.get("raw_score") or 0.0) for c in claims)


def _summarize_system(results, claims, answers) -> dict[str, Any]:
    n = len(results)
    answered = [r for r in results if r["answered"]]
    metrics: dict[str, Any] = {"questions": n, "coverage": len(answered) / n if n else 0.0}
    metrics["abstention_rate"] = 1 - metrics["coverage"]

    correctness = {a["run_id"]: a["correct"].strip() for a in answers if a["correct"].strip() in {"0", "1"}}
    judged = [r for r in answered if r["run_id"] in correctness]
    if judged:
        metrics["answer_accuracy"] = sum(correctness[r["run_id"]] == "1" for r in judged) / len(judged)
        metrics["answer_accuracy_ci95"] = bootstrap_ci(
            [[correctness[r["run_id"]] == "1"] for r in judged], lambda xs: sum(xs) / len(xs)
        )

    labelled = [c for c in claims if c["label"].strip().lower() in LABELS]
    answered_ids = {r["run_id"] for r in answered}
    accepted = [c for c in labelled if c["run_id"] in answered_ids]
    if accepted:
        def ucr(rows):
            return sum(c["label"].strip().lower() != "supported" for c in rows) / len(rows)

        by_question = defaultdict(list)
        for c in accepted:
            by_question[c["run_id"]].append(c)
        metrics["unsupported_claim_rate"] = ucr(accepted)
        metrics["unsupported_claim_rate_ci95"] = bootstrap_ci(list(by_question.values()), ucr)
        metrics["accepted_claims"] = len(accepted)

    verified = [c for c in labelled if c["predicted_status"] not in ("not_checked", "verification_unavailable")]
    if verified:
        truth = [c["label"].strip().lower() != "supported" for c in verified]
        predicted = [c["predicted_status"] != "supported" for c in verified]
        metrics["hallucination_detection"] = precision_recall_f1(predicted, truth)
        groups = defaultdict(list)
        for c in verified:
            groups[c["run_id"]].append((c["predicted_status"] != "supported", c["label"].strip().lower() != "supported"))
        metrics["hallucination_detection"]["f1_ci95"] = bootstrap_ci(
            list(groups.values()), lambda xs: precision_recall_f1([p for p, _ in xs], [t for _, t in xs])["f1"]
        )
        metrics["contradiction_detection"] = precision_recall_f1(
            [c["predicted_status"] == "contradicted" for c in verified],
            [c["label"].strip().lower() == "contradicted" for c in verified],
        )
        probabilities = [
            _float(c["confidence"]) if _float(c["confidence"]) is not None else _float(c["raw_score"]) or 0.0
            for c in verified
        ]
        supported = [int(not t) for t in truth]
        metrics["calibration"] = {
            "score": "calibrated" if any(_float(c["confidence"]) is not None for c in verified) else "raw R*E",
            "brier": brier_score(probabilities, supported),
            "ece": expected_calibration_error(probabilities, supported),
            "bins": reliability_bins(probabilities, supported),
        }

    generated = [r for r in results if r["answer"]["status"] == "generated" and r["run_id"] in correctness]
    if generated and results[0]["system"] == "verified":
        metrics["risk_coverage"] = risk_coverage(
            [_answer_score(r) for r in generated], [correctness[r["run_id"]] == "1" for r in generated]
        )

    recalls = [value for r in results if (value := _recall_at_k(r)) is not None]
    if recalls:
        metrics["recall_at_k"] = sum(recalls) / len(recalls)

    latency = defaultdict(list)
    for r in results:
        for stage, ms in r["timings_ms"].items():
            latency[stage].append(ms)
    metrics["latency_ms"] = {
        stage: {"mean": sum(v) / len(v), "p50": percentile(v, 0.5), "p95": percentile(v, 0.95)}
        for stage, v in latency.items()
    }
    return metrics


def command_score(args: argparse.Namespace) -> int:
    results = _read_jsonl(Path(args.results))
    claims = _read_csv(Path(args.claims)) if args.claims else []
    answers = _read_csv(Path(args.answers)) if args.answers else []
    if args.split:
        results = [r for r in results if r.get("split") == args.split]
    report = {}
    for system in sorted({r["system"] for r in results}):
        rows = [r for r in results if r["system"] == system]
        ids = {r["run_id"] for r in rows}
        report[system] = _summarize_system(
            rows, [c for c in claims if c["run_id"] in ids], [a for a in answers if a["run_id"] in ids]
        )
    text = json.dumps(report, indent=2)
    if args.out:
        Path(args.out).write_text(text)
    print(text)
    return 0


# ----------------------------------------------------------------- RAGTruth
def _ragtruth_source(record: dict[str, Any]) -> str:
    info = record["source_info"]
    if isinstance(info, dict) and "passages" in info:
        return f"Question: {info.get('question', '')}\n{info['passages']}"
    return info if isinstance(info, str) else json.dumps(info, ensure_ascii=False)


def _sentences_with_offsets(text: str) -> list[tuple[int, int, str]]:
    spans = []
    for match in re.finditer(r"[^.!?\n]+[.!?]*", text):
        sentence = match.group(0).strip()
        if len(sentence.split()) >= 3:
            offset = text.index(sentence, match.start())
            spans.append((offset, offset + len(sentence), sentence))
    return spans


def command_ragtruth(args: argparse.Namespace) -> int:
    load_env_file(BACKEND_DIR / ".env")
    nli = nli_from_env()
    if nli is None:
        raise SystemExit("RAGTruth evaluation needs an NLI model; set NLI_MODEL_PATH.")
    embedder = None if getattr(args, "lexical_only", False) else embedder_from_env()
    sources = {r["source_id"]: r for r in _read_jsonl(Path(args.sources))}
    responses = [r for r in _read_jsonl(Path(args.responses)) if r["split"] == args.split]
    if args.task_types:
        allowed = set(args.task_types.split(","))
        responses = [r for r in responses if sources[r["source_id"]]["task_type"] in allowed]
    responses = responses[: args.limit] if args.limit else responses
    thresholds = _load_thresholds(Path(args.policy) if args.policy else None)
    calibrator = Calibrator.load(Path(args.calibrator)) if args.calibrator else None

    rows, by_task = [], defaultdict(lambda: ([], []))
    for number, response in enumerate(responses, start=1):
        source = sources[response["source_id"]]
        evidence = [
            {"chunk_id": f"{source['source_id']}-{i}", "document_id": source["source_id"],
             "source_name": f"ragtruth-{source['source_id']}", "page_number": 1, "text": text}
            for i, text in enumerate(chunk_page_text(_ragtruth_source(source)))
        ]
        units = _sentences_with_offsets(response["response"])
        claims = [Claim(f"s{i}", sentence, []) for i, (_, _, sentence) in enumerate(units, start=1)]
        relevance = None
        if embedder is not None and evidence and claims:
            ev_vecs = dict(zip((e["chunk_id"] for e in evidence), embedder.embed([e["text"] for e in evidence])))
            cl_vecs = dict(zip((c.text for c in claims), embedder.embed([c.text for c in claims])))

            def relevance(claim_text: str, item: dict[str, Any]) -> float:
                cv = cl_vecs.get(claim_text)
                ev = ev_vecs.get(item["chunk_id"])
                if cv is not None and ev is not None:
                    return max(0.0, cosine(cv, ev))
                return lexical_relevance(claim_text, item["text"])

        results = verify_claims(
            claims, evidence, nli, thresholds=thresholds, calibrator=calibrator, relevance=relevance
        )
        for (start, end, sentence), result in zip(units, results):
            labels = [l for l in response["labels"] if l["start"] < end and l["end"] > start]
            label = "contradicted" if any("Conflict" in l["label_type"] for l in labels) else (
                "unsupported" if labels else "supported")
            best = result.best
            rows.append({
                "run_name": "ragtruth", "question_id": response["id"], "split": args.as_split or args.split,
                "system": "verified", "run_id": response["id"], "claim_id": result.id, "claim": sentence,
                "predicted_status": result.status, "raw_score": result.raw_score, "confidence": result.confidence,
                "relevance": best.relevance if best else None, "entailment": best.entailment if best else None,
                "max_contradiction": max([a.contradiction for a in result.contradicting] + [best.contradiction if best else 0]),
                "evidence": source["task_type"], "label": label,
            })
            task_predicted, task_truth = by_task[source["task_type"]]
            task_predicted.append(result.status != "supported")
            task_truth.append(label != "supported")
        print(f"[{number}/{len(responses)}] response {response['id']}", file=sys.stderr)

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    _write_csv(out / "ragtruth_claims.csv", CLAIM_COLUMNS, rows)
    predicted = [p for task in by_task.values() for p in task[0]]
    truth = [t for task in by_task.values() for t in task[1]]
    contradiction_detection = precision_recall_f1(
        [r["predicted_status"] == "contradicted" for r in rows],
        [r["label"] == "contradicted" for r in rows],
    )
    scored = [r for r in rows if r["raw_score"] is not None]
    calibration_report = None
    if scored:
        raw_scores = [float(r["raw_score"]) for r in scored]
        probs = [float(r["confidence"]) if r["confidence"] is not None else float(r["raw_score"]) for r in scored]
        supported = [int(r["label"] == "supported") for r in scored]
        calibration_report = {
            "score": "calibrated" if calibrator else "raw R*E",
            "brier_raw": brier_score(raw_scores, supported),
            "ece_raw": expected_calibration_error(raw_scores, supported),
            "brier": brier_score(probs, supported),
            "ece": expected_calibration_error(probs, supported),
            "bins": reliability_bins(probs, supported),
        }
    report = {
        "unit": "sentence (labelled hallucinated if it overlaps an annotated span)",
        "split": args.split, "responses": len(responses), "nli": nli.name,
        "embedder": embedder.name if embedder else "lexical",
        "thresholds": thresholds.to_dict(), "calibrated": bool(calibrator),
        "overall": precision_recall_f1(predicted, truth),
        "contradiction_detection": contradiction_detection,
        "calibration": calibration_report,
        "by_task": {task: precision_recall_f1(p, t) for task, (p, t) in by_task.items()},
    }
    (out / "ragtruth_metrics.json").write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="confidence_rag.experiments", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)

    run = sub.add_parser("run", help="run systems on a JSONL dataset")
    run.add_argument("--dataset", required=True)
    run.add_argument("--out", required=True)
    run.add_argument("--name")
    run.add_argument("--split", help="only run items of this split (train/validation/test)")
    run.add_argument("--systems", default="llm_only,rag,verified")
    run.add_argument("--top-k", type=int, default=5)
    run.add_argument("--chunk-words", type=int, default=DEFAULT_CHUNK_WORDS)
    run.add_argument("--overlap-words", type=int, default=DEFAULT_OVERLAP_WORDS)
    run.add_argument("--min-similarity", type=float, default=0.0)
    run.add_argument("--retrieval", choices=["bm25", "dense", "hybrid"])
    run.add_argument("--claim-method", choices=["llm", "sentence"], default="llm")
    run.add_argument("--policy", help="frozen policy.json")
    run.add_argument("--calibrator", help="calibrator.json")
    run.add_argument("--no-calibrate", action="store_true", help="ablation: ignore the calibrator")
    run.add_argument("--no-selective", action="store_true", help="ablation: always show the answer")
    run.add_argument("--conflict-precedence", choices=list(CONFLICT_PRECEDENCE_MODES),
                     help="override conflict precedence rule in policy")
    run.set_defaults(handler=command_run)

    calibrate = sub.add_parser("calibrate", help="fit a calibrator on labelled validation claims")
    calibrate.add_argument("--claims", required=True)
    calibrate.add_argument("--method", choices=["isotonic", "temperature"], default="isotonic")
    calibrate.add_argument("--out", default=str(BACKEND_DIR / "calibrator.json"))
    calibrate.set_defaults(handler=command_calibrate)

    tune = sub.add_parser("tune", help="select thresholds on labelled validation claims")
    tune.add_argument("--claims", required=True)
    tune.add_argument("--calibrator")
    tune.add_argument("--base", help="existing policy.json to start from")
    tune.add_argument("--conflict-precedence", choices=list(CONFLICT_PRECEDENCE_MODES),
                      help="set conflict precedence rule in saved policy")
    tune.add_argument("--out", default=str(BACKEND_DIR / "policy.json"))
    tune.set_defaults(handler=command_tune)

    score = sub.add_parser("score", help="compute metrics from results and labelled sheets")
    score.add_argument("--results", required=True)
    score.add_argument("--claims")
    score.add_argument("--answers")
    score.add_argument("--split")
    score.add_argument("--out")
    score.set_defaults(handler=command_score)

    ragtruth = sub.add_parser("ragtruth", help="sentence-level verification benchmark on RAGTruth")
    ragtruth.add_argument("--responses", required=True)
    ragtruth.add_argument("--sources", required=True)
    ragtruth.add_argument("--split", default="test")
    ragtruth.add_argument("--as-split", help="name written to the CSV, e.g. validation for a train subset")
    ragtruth.add_argument("--task-types", help="comma list of QA,Summary,Data2txt")
    ragtruth.add_argument("--limit", type=int)
    ragtruth.add_argument("--policy")
    ragtruth.add_argument("--calibrator")
    ragtruth.add_argument("--lexical-only", action="store_true", help="use lexical overlap instead of embeddings for R_i")
    ragtruth.add_argument("--out", required=True)
    ragtruth.set_defaults(handler=command_ragtruth)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    return args.handler(args)


if __name__ == "__main__":
    raise SystemExit(main(argv=None))
