"""Errores en formato RFC 7807 (application/problem+json), como exige openapi.yaml 0.2.0."""

from __future__ import annotations

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

TITULOS = {
    400: "Solicitud inválida",
    403: "No disponible para esta fuente",
    404: "Recurso inexistente",
    405: "Método no permitido",
    422: "Parámetros inválidos",
    429: "Límite de solicitudes excedido",
    500: "Error interno",
    502: "El portal de origen no respondió",
    503: "Servicio no disponible por ahora",
}


def respuesta_problema(
    status: int, detalle: str | None = None, instancia: str | None = None, headers: dict[str, str] | None = None
) -> JSONResponse:
    cuerpo = {"type": "about:blank", "title": TITULOS.get(status, "Error"), "status": status}
    if detalle:
        cuerpo["detail"] = detalle
    if instancia:
        cuerpo["instance"] = instancia
    return JSONResponse(cuerpo, status_code=status, media_type="application/problem+json", headers=headers)


async def manejar_http(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    detalle = exc.detail if isinstance(exc.detail, str) and exc.detail != "Not Found" else None
    return respuesta_problema(exc.status_code, detalle, request.url.path, dict(exc.headers or {}))


async def manejar_validacion(request: Request, exc: RequestValidationError) -> JSONResponse:
    partes = []
    for e in exc.errors()[:5]:
        campo = ".".join(str(p) for p in e["loc"] if p not in ("query", "body", "path"))
        partes.append(f"{campo}: {e['msg']}" if campo else e["msg"])
    return respuesta_problema(422, "; ".join(partes) or None, request.url.path)
