"""Registros normalizados que producen los scrapers y consume el ETL (RF-ING-04)."""

from __future__ import annotations

import datetime as dt
import re
import unicodedata

from pydantic import BaseModel, Field, field_validator

CAMARAS = {"senado", "camara"}
TIPOS_PROYECTO = {"proyecto_de_ley", "acto_legislativo"}

_MESES = {
    "enero": 1,
    "febrero": 2,
    "marzo": 3,
    "abril": 4,
    "mayo": 5,
    "junio": 6,
    "julio": 7,
    "agosto": 8,
    "septiembre": 9,
    "setiembre": 9,
    "octubre": 10,
    "noviembre": 11,
    "diciembre": 12,
}


def _sin_tildes(texto: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn")


def parse_fecha(texto: str | None) -> dt.date | None:
    """Acepta 2026-10-14, 14/10/2026, 14-10-2026 y '14 de octubre de 2026'."""
    if not texto:
        return None
    t = _sin_tildes(texto.strip().lower())
    m = re.search(r"(\d{4})-(\d{1,2})-(\d{1,2})", t)
    if m:
        return _fecha_segura(int(m[1]), int(m[2]), int(m[3]))
    m = re.search(r"(\d{1,2})[/-](\d{1,2})[/-](\d{4})", t)
    if m:
        return _fecha_segura(int(m[3]), int(m[2]), int(m[1]))
    m = re.search(r"(\d{1,2})\s+de\s+([a-z]+)\s+(?:de\s+)?(\d{4})", t)
    if m and m[2] in _MESES:
        return _fecha_segura(int(m[3]), _MESES[m[2]], int(m[1]))
    return None


def parse_fecha_hora(texto: str | None) -> dt.datetime | None:
    """Fecha con hora opcional (HH:MM). Sin hora, 00:00. Devuelve naive en hora de Bogotá."""
    fecha = parse_fecha(texto)
    if fecha is None:
        return None
    m = re.search(r"(\d{1,2}):(\d{2})", texto or "")
    hora = dt.time(int(m[1]), int(m[2])) if m and int(m[1]) < 24 and int(m[2]) < 60 else dt.time.min
    return dt.datetime.combine(fecha, hora)


def _fecha_segura(a: int, m: int, d: int) -> dt.date | None:
    try:
        return dt.date(a, m, d)
    except ValueError:
        return None


def parse_entero(texto: str | None) -> int | None:
    if not texto:
        return None
    m = re.search(r"\d[\d.]*", texto)
    return int(m.group().replace(".", "")) if m else None


class RegistroHito(BaseModel):
    tipo: str | None = None
    fecha: dt.date | None = None
    instancia: str | None = None  # comisión o plenaria, si el portal la indica
    descripcion: str
    fuente_url: str | None = None


class RegistroVotacion(BaseModel):
    instancia: str | None = None
    fecha: dt.date | None = None
    a_favor: int | None = None
    en_contra: int | None = None
    abstenciones: int | None = None
    resultado: str | None = None
    fuente_url: str | None = None


class RegistroDocumento(BaseModel):
    url: str
    tipo: str | None = None
    titulo: str | None = None


class RegistroSesion(BaseModel):
    camara: str
    tipo: str | None = None
    comision: str | None = None
    fecha_hora: dt.datetime  # naive, hora de Bogotá
    lugar: str | None = None
    orden_del_dia_url: str | None = None
    proyectos_numeros: list[str] = Field(default_factory=list)


class RegistroProyecto(BaseModel):
    camara: str
    numero: str
    tipo_proyecto: str = "proyecto_de_ley"
    titulo: str
    autores: list[str] = Field(default_factory=list)
    comision: str | None = None
    estado: str | None = None
    estado_codigo: str | None = None
    legislatura: str | None = None
    fecha_radicacion: dt.date | None = None
    en_tramite: bool = True
    url_fuente: str | None = None
    url_detalle: str | None = None
    hitos: list[RegistroHito] = Field(default_factory=list)
    votaciones: list[RegistroVotacion] = Field(default_factory=list)
    documentos: list[RegistroDocumento] = Field(default_factory=list)

    @field_validator("camara")
    @classmethod
    def _camara(cls, v: str) -> str:
        if v not in CAMARAS:
            raise ValueError(f"cámara inválida: {v}")
        return v

    @field_validator("tipo_proyecto")
    @classmethod
    def _tipo(cls, v: str) -> str:
        if v not in TIPOS_PROYECTO:
            raise ValueError(f"tipo de proyecto inválido: {v}")
        return v

    @field_validator("numero", "titulo")
    @classmethod
    def _no_vacio(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("campo obligatorio vacío")
        return v
