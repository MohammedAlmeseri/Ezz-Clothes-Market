"""IZZ AI service (FastAPI).

Endpoints:
    GET  /health      is the service up, is OpenAI configured
    POST /assistant   one chat turn, streamed as JSON lines (status,
                      products, text deltas, done) while the model writes

Only the store's server calls this service; it sends a shared token
(AI_SERVICE_TOKEN) so the endpoint can't be used by anyone else.

Run locally:   .venv/Scripts/python -m uvicorn app:app --port 8000
On Vercel:     deploy this folder as its own project (FastAPI is detected).
"""

from __future__ import annotations

import hmac
import json
import logging
import threading
from collections.abc import AsyncIterator, Iterator
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from izz_ai import assistant, catalog
from izz_ai.config import settings


def _warm_up() -> None:
    """Load the catalogue into memory, so the first customer doesn't wait for it."""
    try:
        catalog.all_products()
    except Exception:  # noqa: BLE001 - the first chat turn will retry
        logging.getLogger("izz_ai").exception("catalogue warm-up failed")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Start warming the catalogue in the background; the service answers health checks at once."""
    if settings().supabase_url:
        threading.Thread(target=_warm_up, daemon=True).start()
    yield


app = FastAPI(title="IZZ AI", docs_url=None, redoc_url=None, lifespan=lifespan)


# -----------------------------
# Request and response shapes (validated by Pydantic)
# -----------------------------
class Message(BaseModel):
    """One chat message."""

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=600)


class AssistantRequest(BaseModel):
    """A chat turn: the visitor's language and the last messages."""

    locale: Literal["ar", "en", "tr"]
    messages: list[Message] = Field(min_length=1, max_length=12)


# -----------------------------
# Shared-token check
# -----------------------------
def require_token(authorization: str = Header(default="")) -> None:
    """Reject calls that don't carry the store's service token."""
    expected = settings().service_token
    given = authorization.removeprefix("Bearer ").strip()
    # Bytes, not str: compare_digest raises on non-ASCII text, which would be a 500 instead of a 401.
    if not expected or not hmac.compare_digest(given.encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="unauthorized")


# -----------------------------
# Routes
# -----------------------------
@app.get("/health")
def health() -> dict[str, bool]:
    """Liveness check for the launcher and monitoring."""
    return {"ok": True, "ai": settings().ai_enabled}


@app.post("/assistant", dependencies=[Depends(require_token)])
def assistant_turn(body: AssistantRequest) -> StreamingResponse:
    """Answer one turn of the shopping chat, streaming events as they happen."""
    if not settings().ai_enabled:
        raise HTTPException(status_code=503, detail="OPENAI_API_KEY is not set")

    def lines() -> Iterator[str]:
        try:
            for event in assistant.stream_answer([m.model_dump() for m in body.messages], body.locale):
                yield json.dumps(event, ensure_ascii=False) + "\n"
        except Exception:  # noqa: BLE001 - the reply has started, so report it in-band
            logging.getLogger("izz_ai").exception("assistant turn failed")
            yield json.dumps({"type": "error"}) + "\n"

    return StreamingResponse(lines(), media_type="application/x-ndjson")
