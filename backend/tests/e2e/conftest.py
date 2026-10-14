from __future__ import annotations

from pathlib import Path

import pytest
import yaml
from fastapi.testclient import TestClient

from app.cache import MemoryCache
from app.captura import EjecutorEnLinea
from app.main import create_app
from scrapers.fuentes import construir_fuentes
from tasks import run_programada
from tests.e2e.portal_falso import PortalFalso

RAIZ = Path(__file__).resolve().parents[2]
USER_AGENT = "OperadorLegislativoBot/0.1 (e2e)"


@pytest.fixture
def portal(monkeypatch):
    # Evita que un proxy del entorno (HTTP_PROXY) intercepte el tráfico a localhost.
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    monkeypatch.setenv("no_proxy", "127.0.0.1")
    p = PortalFalso().start()
    yield p
    p.stop()


@pytest.fixture
def ajustes(settings, portal, tmp_path):
    """Settings que apuntan a una copia del YAML del Senado cuya base_url es el portal falso."""
    carpeta = tmp_path / "cfg"
    carpeta.mkdir()
    cfg = yaml.safe_load((RAIZ / "scrapers" / "config" / "senado.yaml").read_text(encoding="utf-8"))
    cfg["base_url"] = portal.url
    cfg["verificado"] = True  # solo en esta copia temporal; los YAML del repo siguen en false
    (carpeta / "senado.yaml").write_text(yaml.safe_dump(cfg, allow_unicode=True), encoding="utf-8")
    return settings.model_copy(
        update={
            "scrapers_config_dir": str(carpeta),
            "scraper_user_agent": USER_AGENT,
            "scraper_delay_seg": 0,
            "alcance_proyectos": "todos",
        }
    )


@pytest.fixture
def fuentes(ajustes):
    f = construir_fuentes(ajustes)
    assert list(f) == ["senado"]  # solo el Senado: no se toca ninguna red externa
    return f


@pytest.fixture
def correr(session_factory, ajustes, fuentes):
    """Ejecuta la corrida programada completa (ETL, cambios, resumen y alerta interna)."""

    def _correr(baseline: bool = False, settings=None):
        return run_programada.ejecutar_todo(
            session_factory, fuentes, settings or ajustes, baseline=baseline, notificar=lambda m: None
        )

    return _correr


@pytest.fixture
def api(ajustes, session_factory, fuentes) -> TestClient:
    return TestClient(
        create_app(
            ajustes, session_factory=session_factory, cache=MemoryCache(), fuentes=fuentes, ejecutor=EjecutorEnLinea()
        )
    )
