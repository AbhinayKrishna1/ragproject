import argparse
import os
import re
import shutil
import tempfile
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

import uvicorn
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from confidence_rag.calibration import Calibrator
from confidence_rag.embeddings import Embedder, embedder_from_env
from confidence_rag.generation import Generator, generator_from_env, load_env_file
from confidence_rag.pipeline import SYSTEMS, Pipeline, RunLog
from confidence_rag.policy import CONFLICT_PRECEDENCE_MODES, Thresholds
from confidence_rag.store import RETRIEVAL_MODES, DocumentStore, StoreError
from confidence_rag.verification import NLIModel, nli_from_env

MAX_UPLOAD_BYTES = 20 * 1024 * 1024
MAX_QUESTION_CHARS = 1000
FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
BACKEND_DIR = Path(__file__).resolve().parents[1]
ENV_FILE = BACKEND_DIR / ".env"
DOCUMENT_ID = re.compile(r"[0-9a-f]{16}")


class AskRequest(BaseModel):
    question: str
    top_k: int = Field(default=5, ge=1, le=20)
    document_ids: list[str] | None = None
    generate: bool = True
    system: str = "verified"
    retrieval: str | None = None
    org_scope: str | None = None
    min_similarity: float | None = Field(default=None, ge=0.0, le=1.0)
    conflict_precedence: str | None = None
    # Ablations (proposal 6.10): sentence-level claims, no calibration, no selective answering.
    claim_method: str = "llm"
    calibrate: bool = True
    selective: bool = True

    @field_validator("conflict_precedence")
    @classmethod
    def known_conflict_precedence(cls, value: str | None) -> str | None:
        if value is not None and value not in CONFLICT_PRECEDENCE_MODES:
            raise ValueError(f"conflict_precedence must be one of {', '.join(CONFLICT_PRECEDENCE_MODES)}.")
        return value

    @field_validator("system")
    @classmethod
    def known_system(cls, value: str) -> str:
        if value not in SYSTEMS:
            raise ValueError(f"system must be one of {', '.join(SYSTEMS)}.")
        return value

    @field_validator("retrieval")
    @classmethod
    def known_retrieval(cls, value: str | None) -> str | None:
        if value is not None and value not in RETRIEVAL_MODES:
            raise ValueError(f"retrieval must be one of {', '.join(RETRIEVAL_MODES)}.")
        return value

    @field_validator("claim_method")
    @classmethod
    def known_claim_method(cls, value: str) -> str:
        if value not in ("llm", "sentence"):
            raise ValueError("claim_method must be llm or sentence.")
        return value

    @field_validator("question")
    @classmethod
    def question_must_be_reasonable(cls, value: str) -> str:
        value = value.strip()
        if not value or len(value) > MAX_QUESTION_CHARS:
            raise ValueError(f"Enter a question of up to {MAX_QUESTION_CHARS} characters.")
        return value


_FROM_ENV = object()


def _env_path(name: str, default: Path | None = None) -> Path | None:
    value = os.environ.get(name, "").strip()
    return Path(value).expanduser() if value else default


def create_app(
    storage_dir: Path | None = None,
    *,
    serve_frontend: bool = True,
    generator: "Generator | None | object" = _FROM_ENV,
    embedder: "Embedder | None | object" = _FROM_ENV,
    nli: "NLIModel | None | object" = _FROM_ENV,
    thresholds: Thresholds | None = None,
    calibrator: "Calibrator | None | object" = _FROM_ENV,
    run_log: Path | None | object = _FROM_ENV,
) -> FastAPI:
    llm: Generator | None = generator_from_env() if generator is _FROM_ENV else generator  # type: ignore[assignment]
    embedder = embedder_from_env() if embedder is _FROM_ENV else embedder
    nli = nli_from_env() if nli is _FROM_ENV else nli
    if thresholds is None:
        path = _env_path("POLICY_PATH", BACKEND_DIR / "policy.json")
        thresholds = Thresholds.load(path) if path and path.is_file() else Thresholds()
    if calibrator is _FROM_ENV:
        path = _env_path("CALIBRATOR_PATH", BACKEND_DIR / "calibrator.json")
        calibrator = Calibrator.load(path) if path and path.is_file() else None
    if run_log is _FROM_ENV:
        run_log = _env_path("RUN_LOG_PATH", BACKEND_DIR / "runs" / "runs.jsonl")

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        env_storage = os.environ.get("STORAGE_DIR", "").strip()
        if storage_dir is not None:
            owns_storage = False
            root = storage_dir
        elif env_storage.lower() == "memory":
            owns_storage = True
            root = Path(tempfile.mkdtemp(prefix="confidence-rag-"))
        else:
            owns_storage = False
            root = Path(env_storage).expanduser() if env_storage else (BACKEND_DIR / ".storage")
        app.state.store = DocumentStore(root, embedder)  # type: ignore[arg-type]
        app.state.pipeline = Pipeline(
            app.state.store, llm, nli, thresholds, calibrator, RunLog(run_log)  # type: ignore[arg-type]
        )
        try:
            yield
        finally:
            app.state.store.close()
            if owns_storage:
                shutil.rmtree(root, ignore_errors=True)

    app = FastAPI(title="Verity API", version="0.2.0", lifespan=lifespan)

    @app.exception_handler(StoreError)
    async def store_error_handler(_: Request, error: StoreError) -> JSONResponse:
        return JSONResponse({"error": error.message}, status_code=error.status_code)

    @app.exception_handler(HTTPException)
    async def http_error_handler(_: Request, error: HTTPException) -> JSONResponse:
        return JSONResponse({"error": str(error.detail)}, status_code=error.status_code)

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(_: Request, error: RequestValidationError) -> JSONResponse:
        first = error.errors()[0] if error.errors() else {}
        message = str(first.get("msg", "Invalid request.")).removeprefix("Value error, ")
        return JSONResponse({"error": message}, status_code=400)

    @app.get("/api/health")
    def health(request: Request) -> dict:
        llm_status = (
            llm.status()
            if llm
            else {
                "provider": None,
                "model": None,
                "available": False,
                "error": "No LLM configured. Add LLM_API_KEY to backend/.env and restart.",
            }
        )
        return {
            "status": "ok",
            "llm": llm_status,
            "retrieval": request.app.state.store.status(),
            **request.app.state.pipeline.status(),
        }

    @app.get("/api/documents")
    def list_documents(request: Request) -> dict:
        return {"documents": request.app.state.store.list()}

    @app.post("/api/documents", status_code=201)
    def upload_document(
        request: Request,
        file: Annotated[UploadFile, File()],
        version: Annotated[str | None, Form()] = None,
        effective_date: Annotated[str | None, Form()] = None,
        owner: Annotated[str | None, Form()] = None,
        org_scope: Annotated[str | None, Form()] = None,
        priority: Annotated[str | None, Form()] = None,
    ) -> dict:
        content = file.file.read(MAX_UPLOAD_BYTES + 1)
        if len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(413, "File exceeds the 20 MB limit.")
        if not content:
            raise HTTPException(400, "The uploaded file is empty.")
        parsed_priority: int | None = None
        if priority is not None and priority.strip():
            try:
                parsed_priority = int(priority.strip())
            except ValueError as error:
                raise HTTPException(400, "Priority must be an integer between 1 and 100.") from error
        document = request.app.state.store.add(
            file.filename or "",
            content,
            version=version,
            effective_date=effective_date,
            owner=owner,
            org_scope=org_scope,
            priority=parsed_priority,
        )
        return {"document": document}

    @app.delete("/api/documents/{document_id}")
    def delete_document(request: Request, document_id: str) -> dict[str, str]:
        if not DOCUMENT_ID.fullmatch(document_id):
            raise HTTPException(404, "Document not found.")
        request.app.state.store.remove(document_id)
        return {"status": "deleted"}

    @app.post("/api/ask")
    def ask(request: Request, body: AskRequest) -> dict:
        return request.app.state.pipeline.run(
            body.question,
            system=body.system,
            document_ids=body.document_ids,
            top_k=body.top_k,
            retrieval=body.retrieval,
            org_scope=body.org_scope,
            min_similarity=body.min_similarity,
            conflict_precedence=body.conflict_precedence,
            claim_method=body.claim_method,
            calibrate=body.calibrate,
            selective=body.selective,
            generate=body.generate,
        )

    if serve_frontend and FRONTEND_DIST.is_dir():
        app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")

    return app


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run the Verity API server.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args(argv)
    load_env_file(ENV_FILE)
    uvicorn.run(create_app(), host=args.host, port=args.port, log_level="warning")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
