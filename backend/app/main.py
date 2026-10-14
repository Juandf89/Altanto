"""Aplicación FastAPI de la beta: anónima, con límite por IP y registro de eventos."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app import __version__
from app.api.v1 import router as router_v1
from app.cache import build_cache
from app.captura import ServicioCaptura
from app.problemas import manejar_http, manejar_validacion
from app.config import Settings, get_settings
from app.db import get_session_factory
from app.middleware import OperacionMiddleware
from app.models import Base
from app.ratelimit import LimitadorIP
from scrapers.fuentes import construir_fuentes

logger = logging.getLogger(__name__)

DESCRIPCION = """
API pública de seguimiento legislativo (Cámara de Representantes y Senado). **Beta sin cuentas.**

* Toda la API es anónima y limita las solicitudes por IP (HTTP 429).
* Los datos vienen de fuentes públicas; se actualizan de lunes a viernes. Cada proyecto expone la
  fecha de su última captura.
* `/v1/resumen-diario` entrega el JSON diario para servicios (sin pantalla).
* Errores en formato RFC 7807 (`application/problem+json`). Contrato: openapi.yaml 0.2.0 del Product Lead.
"""


def create_app(
    settings: Settings | None = None, session_factory=None, cache=None, fuentes=None, ejecutor=None
) -> FastAPI:
    settings = settings or get_settings()
    factory = session_factory or get_session_factory()
    cache = cache or build_cache(settings.redis_url)
    fuentes = fuentes if fuentes is not None else construir_fuentes(settings)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if settings.app_env == "dev" and settings.database_url.startswith("sqlite"):
            Base.metadata.create_all(factory.kw["bind"])  # comodidad de desarrollo; en prod, Alembic
        app.state.captura.recuperar_huerfanas()
        yield
        app.state.captura.cerrar()

    app = FastAPI(
        title="Operador Legislativo API (beta)",
        version=__version__,
        description=DESCRIPCION,
        docs_url="/docs",
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.session_factory = factory
    app.state.cache = cache
    app.state.limitador = LimitadorIP(
        cache,
        {
            "general": settings.rate_limit_general_por_min,
            "costoso": settings.rate_limit_costoso_por_min,
            "captura": settings.rate_limit_captura_por_min,
        },
    )
    app.state.captura = ServicioCaptura(factory, cache, fuentes, settings, ejecutor=ejecutor)
    app.add_exception_handler(StarletteHTTPException, manejar_http)
    app.add_exception_handler(RequestValidationError, manejar_validacion)

    app.add_middleware(OperacionMiddleware)
    if settings.cors_origin_list:  # último en agregarse = más externo: también cubre las respuestas 429
        app.add_middleware(
            CORSMiddleware, allow_origins=settings.cors_origin_list, allow_methods=["GET", "POST"], allow_headers=["*"]
        )

    app.include_router(router_v1)

    @app.get("/health", tags=["Operación"], include_in_schema=False)
    def health(request: Request):
        estado = {"status": "ok", "db": True, "cache": True}
        try:
            with factory() as db:
                db.execute(text("SELECT 1"))
        except Exception:  # noqa: BLE001
            estado.update(status="degradado", db=False)
        ping = getattr(cache, "ping", None)
        if ping is not None and not ping():
            estado.update(status="degradado", cache=False)
        return JSONResponse(estado, status_code=200 if estado["status"] == "ok" else 503)

    return app


app = create_app()
