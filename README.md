# Verity: Confidence-Aware RAG for Claim-Level Hallucination Detection

Verity implements the M.Tech proposal *Confidence-Aware RAG for Claim-Level
Hallucination Detection and Selective Answering*. Upload PDFs, ask a question,
and the system retrieves evidence, drafts an answer from it, splits the answer
into atomic claims, checks each claim against the evidence with an NLI model,
and then decides: **Verified**, **Partially supported**, **Contradicted**, or
**Abstain**.

Every model-backed stage is pluggable. If a component is not configured, the
app says so (BM25-only retrieval, "verification unavailable") instead of
pretending. Support scores are heuristic until a calibrator is fitted on
labelled validation claims, and the UI labels them "uncalibrated" until then.

## Layout

| Folder | Stack | Purpose |
| --- | --- | --- |
| [backend/](backend) | Python, FastAPI, PyMuPDF, Qdrant, Transformers | API, pipeline, experiment harness, unit tests |
| [frontend/](frontend) | React, Vite | The user interface |
| [e2e/](e2e) | Playwright | End-to-end tests driving the real UI and API |

## Setup

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
(cd frontend && npm install)
(cd e2e && npm install && npx playwright install chromium)
```

## Proposal-to-code map

| Proposal section | Module | Notes |
| --- | --- | --- |
| 6.2 Ingestion and chunking | [ingest.py](backend/confidence_rag/ingest.py), [store.py](backend/confidence_rag/store.py) | PyMuPDF; ~180-word chunks with 40-word overlap; content-hash IDs; version and effective-date metadata |
| 6.3 Hybrid retrieval | [embeddings.py](backend/confidence_rag/embeddings.py), [vector_index.py](backend/confidence_rag/vector_index.py), [retrieval.py](backend/confidence_rag/retrieval.py) | Dense (Qdrant, cosine) + BM25, fused with reciprocal rank fusion; access-filtered by document |
| 6.4 Grounded generation | [generation.py](backend/confidence_rag/generation.py) | Temperature 0, `[n]` citations, `INSUFFICIENT_EVIDENCE`, versioned prompts |
| 6.5 Claim extraction | [claims.py](backend/confidence_rag/claims.py) | LLM JSON extraction, with a sentence-splitting fallback |
| 6.6 Evidence verification | [verification.py](backend/confidence_rag/verification.py) | NLI (premise = passage, hypothesis = claim); support score Cᵢ = Rᵢ × Eᵢ; separate contradiction check; cross-document conflicts |
| 6.7 Calibration | [calibration.py](backend/confidence_rag/calibration.py) | Isotonic or temperature (Platt) scaling; Brier score, ECE, reliability bins |
| 6.8 Selective answering | [policy.py](backend/confidence_rag/policy.py) | Four outcomes; thresholds tuned on validation, then frozen in `policy.json` |
| 6.9 Baselines and logging | [pipeline.py](backend/confidence_rag/pipeline.py) | `llm_only`, `rag`, `verified`; JSONL run log with configuration and per-stage timings |
| 6.10 Evaluation | [evaluation.py](backend/confidence_rag/evaluation.py), [experiments.py](backend/confidence_rag/experiments.py) | Coverage, accuracy, unsupported-claim rate, P/R/F1, risk-coverage/AURC, Recall@K, latency, bootstrap CIs, RAGTruth |

## LLM configuration

Answers are generated through any OpenAI-compatible chat API. Create
`backend/.env` from the template (it is git-ignored) and add your key:

```bash
cp backend/.env.example backend/.env   # then set LLM_API_KEY=...
```

| `LLM_PROVIDER` | Default model | Key from |
| --- | --- | --- |
| `openai` | `gpt-4o-mini` | platform.openai.com |
| `gemini` | `gemini-3.5-flash-lite` | aistudio.google.com |
| `groq` | `llama-3.1-8b-instant` | console.groq.com |
| `openrouter` | `openai/gpt-4o-mini` | openrouter.ai |

`LLM_MODEL`, `LLM_FALLBACK_MODELS`, and `LLM_BASE_URL` override the defaults (`gemini` automatically falls back across other Flash models on HTTP 429). Restart the API after
editing `.env`. The key stays on the server and is never sent to the browser.
Only the top retrieved passages for each question are sent to the provider.
Decoding uses temperature 0; record the provider and model version for every
experiment. The model must cite passages as `[n]` and reply
`INSUFFICIENT_EVIDENCE` when the passages do not answer the question; citations
to non-existent passages are discarded.

## Local models (embeddings and NLI)

The embedding model and the NLI verifier run locally from folders. Hugging Face
downloads are blocked on the corporate network, so download them on another
network (home Wi-Fi or Google Colab) and copy them into `models/`:

```bash
pip install -U "huggingface_hub[cli]"
huggingface-cli download sentence-transformers/all-MiniLM-L6-v2 --local-dir models/all-MiniLM-L6-v2
huggingface-cli download cross-encoder/nli-deberta-v3-base   --local-dir models/nli-deberta-v3-base
```

Then add these lines to `backend/.env` (paths are relative to `backend/`) and restart the API:

```bash
EMBEDDING_PROVIDER=local
EMBEDDING_MODEL_PATH=../models/all-MiniLM-L6-v2
NLI_MODEL_PATH=../models/nli-deberta-v3-base
```

`EMBEDDING_PROVIDER=api` uses an OpenAI-compatible `/embeddings` endpoint
instead. The sidebar's **Pipeline** panel and `GET /api/health` show which
components are active. DeBERTa-base runs on CPU on an 8 GB Mac, but slowly; a
smaller NLI cross-encoder is a valid ablation.

## Run (development)

Start the API and the UI in two terminals:

```bash
cd backend && ../.venv/bin/python -m confidence_rag.api      # http://127.0.0.1:8000
cd frontend && npm run dev                                   # http://127.0.0.1:5173
```

Open http://127.0.0.1:5173. Vite proxies `/api` to the backend
(override with `BACKEND_URL`). Interactive API docs are at
http://127.0.0.1:8000/docs.

## Run (single process)

```bash
cd frontend && npm run build
cd ../backend && ../.venv/bin/python -m confidence_rag.api   # serves the built UI and API on :8000
```

## API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Status of the LLM, retrieval modes, NLI, calibration, thresholds and prompt versions |
| GET | `/api/documents` | List uploaded documents |
| POST | `/api/documents` | Upload a PDF (multipart `file`, max 20 MB; optional `version`, `effective_date` as YYYY-MM-DD) |
| DELETE | `/api/documents/{id}` | Remove a document |
| POST | `/api/ask` | `{question, system?, retrieval?, claim_method?, calibrate?, selective?, top_k?, document_ids?}` returns `evidence`, `answer`, `claims`, `decision`, `answered`, `timings_ms` and `config`; every call is appended to `backend/runs/runs.jsonl` |

Documents are held in memory and in a temporary folder for the lifetime of the
server. Scanned PDFs without a text layer need OCR first.

## Tests

```bash
cd backend && ../.venv/bin/python -m unittest discover -s tests -v
cd e2e && npm test        # starts the API and UI itself
```

The command-line retrieval baseline is still available:
`cd backend && ../.venv/bin/python -m confidence_rag.cli --help`.

## Experiments (proposal 6.10)

A dataset is JSONL, one question per line. Document paths are relative to the
dataset file:

```json
{"id": "q1", "split": "validation", "question": "How many days of annual leave?",
 "documents": ["pdfs/hr-policy.pdf", {"path": "pdfs/hr-2024.pdf", "version": "v2", "effective_date": "2024-04-01"}],
 "relevant": [{"document": "hr-policy.pdf", "page": 1}],
 "answerable": true, "reference_answer": "20 days"}
```

Split by document or source (train/validation/test) to avoid leakage. Include
unanswerable questions and multi-document contradiction cases. Then:

```bash
cd backend
PY=../.venv/bin/python
# 1. Run all three systems on the validation split
$PY -m confidence_rag.experiments run --dataset ../data/ds.jsonl --split validation --out ../experiments/val
# 2. Label claims.csv (supported / unsupported / contradicted) and answers.csv (correct = 1 or 0)
# 3. Calibrate and tune on validation only, then freeze both files
$PY -m confidence_rag.experiments calibrate --claims ../experiments/val/claims.csv --out calibrator.json
$PY -m confidence_rag.experiments tune --claims ../experiments/val/claims.csv --calibrator calibrator.json --out policy.json
# 4. Run once on the untouched test split with the frozen files, label, and score
$PY -m confidence_rag.experiments run --dataset ../data/ds.jsonl --split test --policy policy.json --calibrator calibrator.json --out ../experiments/test
$PY -m confidence_rag.experiments score --results ../experiments/test/results.jsonl \
    --claims ../experiments/test/claims.csv --answers ../experiments/test/answers.csv --out ../experiments/test/metrics.json
```

**Ablations:** `--claim-method sentence`, `--no-calibrate`, `--no-selective`,
and `--retrieval bm25|dense|hybrid`, each in a separate `--out` folder.

**RAGTruth** (MIT licence; `response.jsonl` and `source_info.jsonl` from
github.com/ParticleMedia/RAGTruth, kept in the git-ignored `data/ragtruth/`)
benchmarks claim verification against human span annotations at sentence level:

```bash
$PY -m confidence_rag.experiments ragtruth --responses ../data/ragtruth/response.jsonl \
    --sources ../data/ragtruth/source_info.jsonl --split test --task-types QA --out ../experiments/ragtruth
```

Its `ragtruth_claims.csv` uses the same columns as `claims.csv`. Run it on a
train subset with `--split train --as-split validation` to calibrate and tune
on a public benchmark.

## Limitations

- Default thresholds are provisional until tuned (`"provisional": true` in `/api/health`).
- In BM25-only mode, Rᵢ is relative to the top hit, which is a weak relevance signal.
- Sentence-level claim extraction is coarse; review LLM-extracted claims on a sample.
- NLI models are trained on general-domain data and can miss numeric or negation errors.
- Uploaded documents live in memory and are lost when the server restarts.
- Scanned PDFs need OCR first.
