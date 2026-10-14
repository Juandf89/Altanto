from __future__ import annotations

import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.cache import MemoryCache
from app.captura import EjecutorEnLinea
from app.config import Settings
from app.db import make_engine, make_session_factory
from app.main import create_app
from app.models import Base
from scrapers.fuentes import construir_fuentes
from scrapers.portal import Fuente, cargar_config
from tests.htmlgen import FetcherFalso

RAIZ = Path(__file__).resolve().parents[1]


@pytest.fixture
def settings(tmp_path) -> Settings:
    return Settings(
        app_env="test",
        database_url="sqlite://",
        redis_url=None,
        rate_limit_general_por_min=1000,
        rate_limit_costoso_por_min=1000,
        rate_limit_captura_por_min=1000,
        documentos_dir=str(tmp_path / "docs"),
        scrapers_config_dir=str(RAIZ / "scrapers" / "config"),
        scraper_delay_seg=0,
    )


@pytest.fixture
def session_factory():
    """SQLite en memoria por defecto; MySQL real si TEST_DATABASE_URL está definida.

    Con MySQL el esquema se recrea por prueba (¡usar una base desechable!).
    """
    url = os.environ.get("TEST_DATABASE_URL")
    engine = make_engine(url or "sqlite://")
    if url:
        Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield make_session_factory(engine)
    if url:
        Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def db(session_factory):
    with session_factory() as s:
        yield s


def fuente_senado(paginas: dict) -> tuple[Fuente, FetcherFalso]:
    fetcher = FetcherFalso(paginas)
    return Fuente(cargar_config(RAIZ / "scrapers" / "config" / "senado.yaml"), fetcher), fetcher


@pytest.fixture
def crear_cliente(settings, session_factory):
    def _crear(fuentes=None, **cambios) -> TestClient:
        cfg = settings.model_copy(update=cambios)
        app = create_app(
            cfg,
            session_factory=session_factory,
            cache=MemoryCache(),
            fuentes=fuentes or {},
            ejecutor=EjecutorEnLinea(),
        )
        return TestClient(app)

    return _crear


@pytest.fixture
def client(crear_cliente) -> TestClient:
    return crear_cliente()


__all__ = ["construir_fuentes"]
