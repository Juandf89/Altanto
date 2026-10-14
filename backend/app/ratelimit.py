"""Límite de solicitudes anónimas por IP (RF-AUT-02), ventana fija de 60 s."""

from __future__ import annotations

import ipaddress
import logging
from dataclasses import dataclass

from starlette.requests import Request

logger = logging.getLogger(__name__)

VENTANA_SEG = 60


@dataclass(frozen=True)
class Decision:
    permitida: bool
    limite: int
    restantes: int
    reintentar_en: int


class LimitadorIP:
    def __init__(self, cache, limites: dict[str, int]) -> None:
        self._cache = cache
        self._limites = limites

    def alcance(self, metodo: str, ruta: str) -> str:
        if metodo == "POST" and ruta.rstrip("/") == "/v1/proyectos/captura":
            return "captura"
        if ruta.startswith("/v1/proyectos/export") or "/documentos" in ruta:
            return "costoso"
        return "general"

    def evaluar(self, ip: str, metodo: str, ruta: str) -> Decision:
        alcance = self.alcance(metodo, ruta)
        limite = self._limites[alcance]
        clave = f"rl:{alcance}:{ip}"
        try:
            n = self._cache.incr_window(clave, VENTANA_SEG)
        except Exception:  # noqa: BLE001 - si falla la caché, se prefiere disponibilidad
            logger.exception("Límite de solicitudes: fallo de la caché; se permite la solicitud")
            return Decision(True, limite, limite, 0)
        if n > limite:
            return Decision(False, limite, 0, max(1, self._cache.ttl(clave)))
        return Decision(True, limite, limite - n, 0)


def ip_cliente(request: Request, proxies_confianza: list[str]) -> str:
    """IP real del visitante. X-Forwarded-For solo se acepta si la conexión viene de un proxy
    de confianza; se toma la última dirección que no sea de un proxy de confianza."""
    directa = request.client.host if request.client else "0.0.0.0"
    if directa not in proxies_confianza:
        return directa
    xff = request.headers.get("x-forwarded-for", "")
    candidatos = [p.strip() for p in xff.split(",") if p.strip()]
    for candidato in reversed(candidatos):
        if candidato in proxies_confianza:
            continue
        try:
            ipaddress.ip_address(candidato)
        except ValueError:
            continue
        return candidato
    return directa
