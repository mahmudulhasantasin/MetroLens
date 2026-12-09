"""FastAPI application entrypoint."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.api.v1 import health
from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.errors import SafeExceptionMiddleware, error_response, register_exception_handlers
from app.core.logging import configure_logging
from app.core.rate_limit import limiter
from app.db.session import init_db
from app.services.detection import get_detector

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    configure_logging(settings.log_level)
    init_db(settings.database_url)
    if settings.detection_provider != "onnx" and settings.gemini_api_key.strip():
        logger.info(
            "Vision LLM provider configured (%s, model=%s)",
            settings.detection_provider,
            settings.gemini_model,
        )
    if settings.detection_provider != "llm":
        try:
            get_detector().load()
        except Exception:
            # Keep app alive so /ready reports model_loaded=false if neither LLM nor ONNX is ready.
            logger.exception("Failed to preload ONNX detection model during startup")
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="MetroLens API",
        version="1.0.0",
        description="MetroLens — See Your City. Improve Your City. AI-Powered Urban Intelligence Platform.",
        docs_url="/docs" if settings.docs_enabled else None,
        redoc_url="/redoc" if settings.docs_enabled else None,
        openapi_url="/openapi.json" if settings.docs_enabled else None,
        lifespan=lifespan,
    )

    app.state.limiter = limiter
    app.add_middleware(SlowAPIMiddleware)
    app.add_middleware(SafeExceptionMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.exception_handler(RateLimitExceeded)
    async def rate_limit_handler(_request, exc: RateLimitExceeded):
        return error_response(429, "RATE_LIMITED", f"Rate limit exceeded: {exc.detail}")

    register_exception_handlers(app)
    app.include_router(health.router)
    app.include_router(api_router)
    return app


app = create_app()
