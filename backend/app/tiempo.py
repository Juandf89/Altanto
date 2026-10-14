"""Utilidades de tiempo. Todo se guarda en UTC; se presenta en la zona horaria de Bogotá."""

from __future__ import annotations

import datetime as dt
from zoneinfo import ZoneInfo

from app.config import get_settings


def zona() -> ZoneInfo:
    return ZoneInfo(get_settings().timezone)


def ahora_utc() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def a_utc(valor: dt.datetime) -> dt.datetime:
    """Convierte a UTC con zona. Un valor sin zona (SQLite) se interpreta como UTC."""
    if valor.tzinfo is None:
        return valor.replace(tzinfo=dt.timezone.utc)
    return valor.astimezone(dt.timezone.utc)


def a_bogota(valor: dt.datetime) -> dt.datetime:
    return a_utc(valor).astimezone(zona())


def iso_bogota(valor: dt.datetime | None) -> str | None:
    return None if valor is None else a_bogota(valor).isoformat(timespec="seconds")


def hoy_bogota() -> dt.date:
    return ahora_utc().astimezone(zona()).date()


def limites_dia_utc(dia: dt.date) -> tuple[dt.datetime, dt.datetime]:
    """Inicio y fin (UTC) del día calendario en Bogotá."""
    inicio = dt.datetime.combine(dia, dt.time.min, tzinfo=zona())
    fin = inicio + dt.timedelta(days=1)
    return inicio.astimezone(dt.timezone.utc), fin.astimezone(dt.timezone.utc)
