"""SQLAlchemy engine and session management."""

from __future__ import annotations

from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings

_engine: Engine | None = None
_SessionLocal: sessionmaker[Session] | None = None


def _normalize_db_url(url: str) -> str:
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+psycopg://", 1)
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg://", 1)
    return url


def init_db(database_url: str | None = None) -> None:
    """Initialize SQLAlchemy engine & sessionmaker once."""
    global _engine, _SessionLocal
    raw_url = (database_url or get_settings().database_url).strip()
    if not raw_url:
        _engine = None
        _SessionLocal = None
        return

    norm_url = _normalize_db_url(raw_url)
    kwargs: dict = {"pool_pre_ping": True}
    if norm_url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}
    else:
        kwargs["pool_size"] = 3
        kwargs["max_overflow"] = 2

    _engine = create_engine(norm_url, **kwargs)
    _SessionLocal = sessionmaker(bind=_engine, autoflush=False, autocommit=False, expire_on_commit=False)
    from app.services.reports import clear_schema_cache

    clear_schema_cache()


def get_engine() -> Engine | None:
    return _engine


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped SQLAlchemy session."""
    if _SessionLocal is None:
        init_db()
    if _SessionLocal is None:
        raise RuntimeError("DATABASE_URL is not configured.")
    db = _SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_db_health() -> bool:
    """Return True if database accepts a lightweight SELECT 1."""
    if _engine is None:
        init_db()
    if _engine is None:
        return False
    try:
        with _engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False
