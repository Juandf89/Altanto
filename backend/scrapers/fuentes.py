"""Construcción de las fuentes (Senado, Cámara) a partir de los YAML de scrapers/config."""

from __future__ import annotations

import logging
from pathlib import Path

from app.config import Settings
from scrapers.fetcher import Fetcher
from scrapers.portal import Fuente, cargar_config

logger = logging.getLogger(__name__)

NOMBRES = ("senado", "camara")


def fetcher_desde(settings: Settings) -> Fetcher:
    return Fetcher(
        user_agent=settings.scraper_user_agent,
        delay_seg=settings.scraper_delay_seg,
        timeout_seg=settings.scraper_timeout_seg,
        reintentos=settings.scraper_reintentos,
        respetar_robots=settings.scraper_respetar_robots,
    )


def construir_fuentes(
    settings: Settings, *, permitir_no_verificado: bool = False, fetcher: Fetcher | None = None
) -> dict[str, Fuente]:
    """Fuentes habilitadas. En producción se omiten las que tienen `verificado: false`
    (selectores sin la evidencia de OL-102) salvo que se pida lo contrario."""
    fuentes: dict[str, Fuente] = {}
    comun = fetcher or fetcher_desde(settings)
    for nombre in NOMBRES:
        ruta = Path(settings.scrapers_config_dir) / f"{nombre}.yaml"
        if not ruta.exists():
            logger.warning("No existe %s; la fuente %s queda deshabilitada.", ruta, nombre)
            continue
        fuente = Fuente(cargar_config(ruta), comun)
        if not fuente.verificado and settings.app_env == "prod" and not permitir_no_verificado:
            logger.warning(
                "La fuente %s tiene verificado=false (selectores sin evidencia de OL-102); "
                "deshabilitada en producción.",
                nombre,
            )
            continue
        fuentes[nombre] = fuente
    return fuentes
