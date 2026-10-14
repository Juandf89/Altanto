"""Calendario de días hábiles (D13-19): la tarea programada no corre en festivos nacionales.

Los festivos se calculan por regla (Ley 51 de 1983, «ley Emiliani»): fijos, trasladados al lunes
siguiente y dependientes de la Semana Santa. La regla es del redactor y NO está verificada contra el
calendario oficial: confirmar cada año y, si difiere, agregar las fechas en DIAS_SIN_CORRIDA_EXTRA.
"""

from __future__ import annotations

import datetime as dt
from functools import lru_cache

FIJOS = [(1, 1), (5, 1), (7, 20), (8, 7), (12, 8), (12, 25)]
AL_LUNES = [(1, 6), (3, 19), (6, 29), (8, 15), (10, 12), (11, 1), (11, 11)]
# Días desde el Domingo de Pascua; los tres últimos se trasladan al lunes siguiente.
SEMANA_SANTA = [-3, -2]
PASCUA_AL_LUNES = [39, 60, 68]


def domingo_de_pascua(ano: int) -> dt.date:
    """Algoritmo gregoriano anónimo (Meeus/Jones/Butcher)."""
    a, b, c = ano % 19, ano // 100, ano % 100
    d, e = b // 4, b % 4
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = c // 4, c % 4
    ell = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * ell) // 451
    mes = (h + ell - 7 * m + 114) // 31
    dia = (h + ell - 7 * m + 114) % 31 + 1
    return dt.date(ano, mes, dia)


def _siguiente_lunes(dia: dt.date) -> dt.date:
    """El mismo día si es lunes; si no, el lunes siguiente."""
    return dia + dt.timedelta(days=(7 - dia.weekday()) % 7)


@lru_cache(maxsize=32)
def festivos_nacionales(ano: int) -> frozenset[dt.date]:
    dias = {dt.date(ano, m, d) for m, d in FIJOS}
    dias |= {_siguiente_lunes(dt.date(ano, m, d)) for m, d in AL_LUNES}
    pascua = domingo_de_pascua(ano)
    dias |= {pascua + dt.timedelta(days=n) for n in SEMANA_SANTA}
    dias |= {_siguiente_lunes(pascua + dt.timedelta(days=n)) for n in PASCUA_AL_LUNES}
    return frozenset(dias)


def extras_desde(texto: str) -> frozenset[dt.date]:
    fechas = set()
    for trozo in texto.split(","):
        trozo = trozo.strip()
        if trozo:
            fechas.add(dt.date.fromisoformat(trozo))
    return frozenset(fechas)


def es_dia_habil(dia: dt.date, extras: frozenset[dt.date] = frozenset()) -> bool:
    """Lunes a viernes que no sea festivo nacional ni una fecha extra de la configuración."""
    return dia.weekday() < 5 and dia not in festivos_nacionales(dia.year) and dia not in extras
