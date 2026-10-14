"""Alerta interna al equipo si un scraper falla dos días seguidos (RF-ALT-06).

El canal de destino no está definido en el SRS. Mientras tanto la alerta se escribe en el log
con nivel ERROR y, si ALERTA_INTERNA_WEBHOOK_URL está configurada, se envía como JSON
{"text": ...} (formato compatible con webhooks entrantes de Slack y similares).
"""

from __future__ import annotations

import datetime as dt
import logging

import requests
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.festivos import es_dia_habil, extras_desde
from app.models import EjecucionScraping
from app.tiempo import a_bogota

logger = logging.getLogger(__name__)


def dias_habiles_desde(ultimo_exito: dt.date, hoy: dt.date) -> int:
    """Días hábiles (lunes a viernes sin festivos, D13-19) transcurridos después de `ultimo_exito`,
    hasta `hoy` inclusive."""
    extras = extras_desde(get_settings().dias_sin_corrida_extra)
    n, dia = 0, ultimo_exito
    while dia < hoy:
        dia += dt.timedelta(days=1)
        if es_dia_habil(dia, extras):
            n += 1
    return n


def evaluar_fuente(db: Session, fuente: str, hoy: dt.date) -> str | None:
    """Devuelve el mensaje de alerta, o None si la fuente está sana."""
    ejecuciones = [
        e
        for e in db.scalars(
            select(EjecucionScraping)
            .where(EjecucionScraping.disparador == "programado", EjecucionScraping.objetivo == "proyectos")
            .order_by(EjecucionScraping.iniciada_at.desc())
            .limit(60)
        )
        if (e.parametros or {}).get("fuente") == fuente
    ][:30]
    if not ejecuciones:
        return None

    por_dia: dict[dt.date, list[str]] = {}
    for e in ejecuciones:
        por_dia.setdefault(a_bogota(e.iniciada_at).date(), []).append(e.estado)
    dias = sorted(por_dia, reverse=True)[:2]
    if len(dias) == 2 and all(set(por_dia[d]) <= {"fallida"} for d in dias):
        return (
            f"El scraper '{fuente}' falló dos días de corrida seguidos "
            f"({dias[1].isoformat()} y {dias[0].isoformat()})."
        )

    exitosas = [a_bogota(e.iniciada_at).date() for e in ejecuciones if e.estado == "completada"]
    if not exitosas:
        return f"El scraper '{fuente}' no tiene ninguna ejecución exitosa registrada."
    atraso = dias_habiles_desde(max(exitosas), hoy)
    if atraso >= 2:
        return f"El scraper '{fuente}' lleva {atraso} días hábiles sin una ejecución exitosa."
    return None


def enviar(mensaje: str) -> None:
    logger.error("ALERTA INTERNA: %s", mensaje)
    url = get_settings().alerta_interna_webhook_url
    if not url:
        return
    try:
        requests.post(url, json={"text": f"[Operador Legislativo] {mensaje}"}, timeout=10)
    except requests.RequestException:
        logger.exception("No se pudo enviar la alerta interna al webhook")
