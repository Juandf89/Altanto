"""Motor y sesiones de SQLAlchemy. Producción: MySQL 8.0 (D13-21); SQLite solo para desarrollo y pruebas."""

from __future__ import annotations

import hashlib
from collections.abc import Iterator

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import get_settings


def _sha2(texto: str | None, bits: int) -> str | None:
    """Imita SHA2(x, 256) de MySQL para las columnas generadas cuando el motor es SQLite."""
    if texto is None:
        return None
    return hashlib.sha256(str(texto).encode("utf-8")).hexdigest()


def make_engine(url: str) -> Engine:
    if url.startswith("sqlite"):
        kwargs: dict = {"connect_args": {"check_same_thread": False}}
        if ":memory:" in url or url in ("sqlite://", "sqlite:///"):
            kwargs["poolclass"] = StaticPool
        engine = create_engine(url, **kwargs)

        @event.listens_for(engine, "connect")
        def _preparar_sqlite(dbapi_conn, _):  # pragma: no cover - ajuste de SQLite
            dbapi_conn.execute("PRAGMA foreign_keys=ON")
            dbapi_conn.create_function("SHA2", 2, _sha2, deterministic=True)

        return engine

    engine = create_engine(url, pool_pre_ping=True, pool_recycle=1800, pool_size=5, max_overflow=5)
    if engine.dialect.name == "mysql":

        @event.listens_for(engine, "connect")
        def _preparar_mysql(dbapi_conn, _):  # pragma: no cover - requiere MySQL
            # El esquema guarda DATETIME(6) en UTC y usa CURRENT_TIMESTAMP(6): la sesión debe estar en UTC.
            with dbapi_conn.cursor() as cur:
                cur.execute("SET time_zone = '+00:00'")

    return engine


def make_session_factory(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(bind=engine, expire_on_commit=False)


_engine: Engine | None = None
_factory: sessionmaker[Session] | None = None


def get_session_factory() -> sessionmaker[Session]:
    global _engine, _factory
    if _factory is None:
        _engine = make_engine(get_settings().database_url)
        _factory = make_session_factory(_engine)
    return _factory


def session_scope() -> Iterator[Session]:
    with get_session_factory()() as session:
        yield session
