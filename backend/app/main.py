from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import socketio
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy import select

from app.api.containers import containers_router
from app.api.routes import router as api_router
from app.core.config import settings
from app.core.rate_limit import limiter
from app.core.security import hash_password
from app.db.models import User
from app.db.session import SessionLocal, init_db

sio = socketio.AsyncServer(async_mode="asgi", cors_allowed_origins=settings.cors_origin_list)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    init_db()
    if settings.allow_demo_seed:
        with SessionLocal() as db:
            if not db.scalar(select(User).where(User.username == "webos")):
                db.add(
                    User(
                        username="webos",
                        display_name="WebOS Demo",
                        password_hash=hash_password("webos-demo-pass"),
                    )
                )
                db.commit()
    yield


app = FastAPI(
    title="WebOS v2.5 API",
    version="2.5.0",
    description="Hardened FastAPI sync, auth, VFS, MCP gateway, and Docker container orchestrator for WebOS v2.5",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)  # type: ignore[arg-type]

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next) -> Response:  # type: ignore[no-untyped-def]
    response: Response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data: blob: https:; connect-src 'self' ws: wss:; frame-ancestors 'none';"
    )
    return response


# Mount both /api/v1 and /api compatibility alias
app.include_router(api_router, prefix="/api/v1")
app.include_router(containers_router, prefix="/api/v1")
app.include_router(api_router, prefix="/api")
app.include_router(containers_router, prefix="/api")

socket_app = socketio.ASGIApp(sio, other_asgi_app=app, socketio_path="ws")
