"""Traducción de los registros de los scrapers a los valores que exige el esquema v0.3.

El esquema fija enumerados (tipo de hito, de documento, de comisión, de participante) que los
portales no entregan con esos nombres. Las reglas de este módulo son HEURÍSTICAS DEL REDACTOR,
escritas sin evidencia de OL-102: cuando haya HTML real hay que revisarlas una por una. Lo que no
se reconoce cae en un valor neutro ('otro', 'texto_radicado', 'legal', 'congresista') y no se inventa.
"""

from __future__ import annotations

import datetime as dt
import re
import unicodedata

from scrapers.modelos import RegistroHito, RegistroProyecto, RegistroVotacion

TIPO_PROYECTO_A_DB = {"proyecto_de_ley": "proyecto_ley", "acto_legislativo": "proyecto_acto_legislativo"}
TIPO_PROYECTO_DE_DB = {v: k for k, v in TIPO_PROYECTO_A_DB.items()}


def _plano(texto: str | None) -> str:
    """Minúsculas y sin tildes para comparar textos de los portales."""
    t = unicodedata.normalize("NFD", (texto or "").lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


# --------------------------------------------------------------------------- periodo legislativo
PATRON_PERIODO = re.compile(r"^(\d{4})-(\d{4})$")


def periodo_valido(texto: str) -> bool:
    m = PATRON_PERIODO.match(texto)
    return bool(m) and int(m[2]) == int(m[1]) + 1


def periodo_de_fecha(fecha: dt.date) -> str:
    """La legislatura empieza el 20 de julio (Constitución art. 138, sin verificar en la fuente)."""
    inicio = fecha.year if (fecha.month, fecha.day) >= (7, 20) else fecha.year - 1
    return f"{inicio}-{inicio + 1}"


def periodo_legislativo(legislatura: str | None, fecha_radicacion: dt.date | None) -> str | None:
    """'2026-2027' a partir del texto del portal o, si no lo trae, de la fecha de radicación."""
    if legislatura:
        m = re.search(r"(\d{4})\D{1,4}(\d{4})", legislatura)
        if m and int(m[2]) == int(m[1]) + 1:
            return f"{m[1]}-{m[2]}"
    if fecha_radicacion:
        return periodo_de_fecha(fecha_radicacion)
    return None


# --------------------------------------------------------------------------- comisiones y participantes
_ORDINALES = r"(primera|segunda|tercera|cuarta|quinta|sexta|septima)"


def tipo_comision(nombre: str) -> str:
    n = _plano(nombre)
    if "accidental" in n:
        return "accidental"
    if re.search(rf"\b{_ORDINALES}\b", n):
        return "constitucional_permanente"
    return "legal"


_ENTIDADES = (
    "ministerio",
    "fiscalia",
    "contraloria",
    "procuraduria",
    "defensoria",
    "consejo",
    "corte",
    "registraduria",
)


def tipo_participante(nombre: str) -> str:
    n = _plano(nombre)
    if re.match(r"^(el |la )?(ministro|ministra)\b", n):
        return "ministro"
    if n.startswith(_ENTIDADES) or re.match(r"^(el |la )?(fiscal|contralor|procurador|defensor)", n):
        return "entidad"
    if "iniciativa popular" in n or "iniciativa ciudadana" in n:
        return "iniciativa_popular"
    return "congresista"


# --------------------------------------------------------------------------- documentos
def tipo_documento(tipo: str | None, titulo: str | None) -> str:
    t = _plano(f"{tipo or ''} {titulo or ''}")
    if "gaceta" in t:
        return "gaceta_congreso"
    if "ficha" in t:
        return "ficha_tecnica_acto_legislativo" if "acto legislativo" in t else "ficha_tecnica_ley"
    if "informe" in t:
        return "informe_legislativo_senado"
    return "texto_radicado"


# --------------------------------------------------------------------------- hitos y votaciones
def tipo_hito(tipo: str | None, descripcion: str | None) -> str:
    t = _plano(f"{tipo or ''} {descripcion or ''}")
    if "radic" in t:
        return "radicacion"
    if "gaceta" in t:
        return "publicacion_gaceta"
    if "repart" in t:
        return "reparto"
    if "ponencia" in t and "segundo" in t:
        return "ponencia_segundo_debate"
    if "ponencia" in t:
        return "ponencia_primer_debate"
    if "aprob" in t and ("plenaria" in t or "segundo debate" in t):
        return "aprobacion_plenaria"
    if "aprob" in t and ("comision" in t or "primer debate" in t):
        return "aprobacion_comision"
    if "concilia" in t:
        return "conciliacion"
    if "sanci" in t:
        return "sancion"
    if "archiv" in t:
        return "archivo"
    return "otro"


def resultado_votacion(texto: str | None) -> str:
    t = _plano(texto)
    if "aprob" in t:
        return "aprobado"
    if any(p in t for p in ("negad", "hundid", "rechaz", "archiv")):
        return "negado"
    return "otro"


def tipo_hito_de_votacion(instancia: str | None) -> str:
    t = _plano(instancia)
    if "plenaria" in t:
        return "aprobacion_plenaria"
    if "comision" in t:
        return "aprobacion_comision"
    return "otro"


def hitos_normalizados(reg: RegistroProyecto) -> tuple[list[dict], list[str]]:
    """Hitos listos para la tabla `hito` (con la votación del debate dentro, D13-20) y las
    advertencias de lo que no se pudo guardar (el esquema exige fecha en cada hito)."""
    advertencias: list[str] = []
    hitos: dict[tuple, dict] = {}

    def agregar(h: RegistroHito) -> None:
        if h.fecha is None:
            advertencias.append(f"hito sin fecha omitido: {h.descripcion[:80]}")
            return
        tipo = tipo_hito(h.tipo, h.descripcion)
        clave = (tipo, h.fecha, h.instancia or "")
        hitos.setdefault(
            clave,
            {
                "tipo": tipo,
                "fecha": h.fecha,
                "corporacion": reg.camara,
                "instancia": h.instancia,
                "descripcion": h.descripcion,
                "votacion_resultado": None,
                "votos_favor": None,
                "votos_contra": None,
            },
        )

    for h in reg.hitos:
        agregar(h)

    def votar(v: RegistroVotacion) -> None:
        if v.fecha is None:
            advertencias.append(f"votación sin fecha omitida: {v.instancia or 'sin instancia'}")
            return
        tipo = tipo_hito_de_votacion(v.instancia)
        destino = next(
            (h for (t, f, i), h in hitos.items() if t == tipo and f == v.fecha and (not i or i == (v.instancia or ""))),
            None,
        )
        if destino is None:
            destino = {
                "tipo": tipo,
                "fecha": v.fecha,
                "corporacion": reg.camara,
                "instancia": v.instancia,
                "descripcion": f"Votación: {v.resultado or 'sin resultado informado'}",
                "votacion_resultado": None,
                "votos_favor": None,
                "votos_contra": None,
            }
            hitos[(tipo, v.fecha, v.instancia or "")] = destino
        elif not destino["instancia"]:
            destino["instancia"] = v.instancia
        destino["votacion_resultado"] = resultado_votacion(v.resultado)
        destino["votos_favor"] = v.a_favor
        destino["votos_contra"] = v.en_contra
        if v.abstenciones is not None:
            advertencias.append("las abstenciones no se guardan (D13-20: solo resultado y conteo a favor/en contra)")

    for v in reg.votaciones:
        votar(v)
    return sorted(hitos.values(), key=lambda h: (h["fecha"], h["tipo"])), sorted(set(advertencias))


# --------------------------------------------------------------------------- sesiones
def tipo_sesion(texto: str | None, comision: str | None) -> str:
    t = _plano(texto)
    if "plenaria" in t:
        return "plenaria"
    if "comision" in t or comision:
        return "comision"
    return "plenaria"
