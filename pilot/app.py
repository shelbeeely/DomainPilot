import json
import os
import secrets
import sqlite3
from datetime import date
from pathlib import Path
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, HttpUrl
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .core import audit, command, initialize, state, transaction


class Command(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    action: str = Field(max_length=24)
    domain: str = Field("", max_length=253)
    key: str = Field("", max_length=80)
    confirm: bool = Field(False, strict=True)
    stopped: bool = Field(True, strict=True)
    due: date | None = None
    retrieved: date | None = None
    cents: int | None = Field(None, gt=0, le=100000000, strict=True)
    future: int | None = Field(None, gt=0, le=100000000, strict=True)
    ref: str = Field("", max_length=120)
    text: str = Field("", max_length=2000)
    task: int | None = Field(None, gt=0, strict=True)
    budget: int = Field(3, ge=1, le=10, strict=True)
    url: HttpUrl | None = None
    confidence: Literal["low", "medium", "high"] = "low"
    kind: Literal["observation", "estimate", "hypothesis"] = "hypothesis"
    records: list[dict] = Field(default_factory=list, max_length=1000)


def create(path, seed, owner, viewer=""):
    if len(owner) < 24 or (viewer and (viewer == owner or len(viewer) < 24)):
        raise ValueError("Use distinct tokens of at least 24 characters")
    initialize(path, seed)
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])

    @app.middleware("http")
    async def secure(request, call_next):
        response = await call_next(request)
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"
        )
        response.headers["Cache-Control"] = "no-store"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    def role(authorization: str = Header("")):
        for label, token in [("owner", owner), ("viewer", viewer)]:
            if token and secrets.compare_digest(
                authorization.encode(), ("Bearer " + token).encode()
            ):
                return label
        raise HTTPException(401, "Invalid access key")

    @app.get("/api/state")
    def read(user: Annotated[str, Depends(role)]):
        with transaction(path) as db:
            return dict(state(db), role=user)

    @app.post("/api/command")
    def write(c: Command, user: Annotated[str, Depends(role)]):
        if user != "owner":
            raise HTTPException(403, "Owner required")
        try:
            with transaction(path) as db:
                return {"result": command(db, c)}
        except (
            ValueError,
            KeyError,
            TypeError,
            AttributeError,
            sqlite3.IntegrityError,
        ) as exc:
            reason = (
                str(exc)
                if type(exc) is ValueError
                else "Invalid input or duplicate record"
            )
            with transaction(path) as db:
                audit(db, "denied", [c.action, reason])
            raise HTTPException(400, reason) from exc

    app.mount("/", StaticFiles(directory="web", html=True))
    return app


def factory():
    path = Path(os.getenv("DP_DB", "data/pilot.sqlite"))
    path.parent.mkdir(exist_ok=True, parents=True)
    seed = json.loads(Path(os.getenv("DP_SEED", "example.json")).read_text())
    return create(path, seed, os.environ["DP_OWNER"], os.getenv("DP_VIEWER", ""))
