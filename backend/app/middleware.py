"""Middleware: límite por IP (429) y registro de eventos de operación (RF-CMP-01).

El registro (tabla registro_evento) guarda acción, ruta sin cadena de consulta, IP y resultado. No guarda
parámetros de búsqueda ni cuerpos de solicitud (RF-CMP-11: datos de uso solo para operar). La IP se
anonimiza a los 30 días (D13-15; tasks/anonimizar_eventos.py) y el resto del registro se conserva.
"""

from __future__ import annotations

import logging

from starlette.concurrency import run_in_threadpool
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

from app.models import RegistroEvento
from app.problemas import respuesta_problema
from app.ratelimit import ip_cliente

logger = logging.getLogger(__name__)

RUTAS_SIN_REGISTRO = ("/health", "/docs", "/redoc", "/openapi.json", "/favicon.ico")


class OperacionMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        ruta = request.url.path
        estado = request.app.state
        ip = ip_cliente(request, estado.settings.trusted_proxy_list)

        if ruta.startswith("/v1"):
            decision = await run_in_threadpool(estado.limitador.evaluar, ip, request.method, ruta)
            if not decision.permitida:
                await run_in_threadpool(self._registrar, estado, request, ruta, ip, "limitado", 429)
                return respuesta_problema(
                    429,
                    f"Superaste el límite de solicitudes. Reintenta en {decision.reintentar_en} segundos.",
                    ruta,
                    {"Retry-After": str(decision.reintentar_en)},
                )

        respuesta = await call_next(request)

        if not ruta.startswith(RUTAS_SIN_REGISTRO):
            resultado = "ok" if respuesta.status_code < 400 else "error"
            await run_in_threadpool(self._registrar, estado, request, ruta, ip, resultado, respuesta.status_code)
        return respuesta

    @staticmethod
    def _registrar(estado, request: Request, ruta: str, ip: str, resultado: str, codigo: int) -> None:
        try:
            with estado.session_factory() as db:
                db.add(
                    RegistroEvento(
                        accion=f"{request.method} {ruta}"[:100],
                        objeto=ruta[:500],
                        ip=ip[:45],
                        resultado=f"{resultado} {codigo}",
                    )
                )
                db.commit()
        except Exception:  # noqa: BLE001 - registrar nunca debe romper la solicitud
            logger.exception("No se pudo registrar el evento de operación")
