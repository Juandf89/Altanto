"""Esquemas de respuesta, con los nombres (camelCase) de openapi.yaml 0.2.0."""

from __future__ import annotations

import datetime as dt
from typing import Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

T = TypeVar("T")


class Salida(BaseModel):
    """Se construye con nombres en snake_case y se serializa en camelCase."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Problema(Salida):
    """RFC 7807 (application/problem+json)."""

    type: str = "about:blank"
    title: str
    status: int
    detail: str | None = None
    instance: str | None = None


class Paginacion(Salida):
    pagina: int
    tamano_pagina: int
    total: int


class Pagina(Salida, Generic[T]):
    data: list[T]
    meta: Paginacion


class ProyectoResumen(Salida):
    id: str
    corporacion_origen: Literal["senado", "camara"]
    tipo: Literal["proyecto_ley", "proyecto_acto_legislativo"]
    numero: str
    periodo_legislativo: str
    titulo: str | None = None
    fecha_radicacion: dt.date | None = None
    comision: str | None = None
    etapa: str | None = None


class Participante(Salida):
    nombre: str
    tipo: str | None = None
    bancada: str | None = None
    rol: str


class Proyecto(ProyectoResumen):
    numero_cruzado: str | None = None
    estado_actual: str | None = None
    url_fuente: str | None = None
    ultima_captura_at: str | None = None
    origen_ultima_captura: Literal["programada", "demanda"] | None = None
    participantes: list[Participante] = Field(default_factory=list)


class EstadoProyecto(Salida):
    proyecto_id: str
    estado_actual: str
    etapa: str | None = None
    ultima_captura_at: str | None = None
    origen_ultima_captura: Literal["programada", "demanda"] | None = None


class Documento(Salida):
    id: str
    tipo: str
    titulo: str | None = None
    gaceta_numero: str | None = None
    gaceta_fecha: dt.date | None = None
    url_origen: str
    url_descarga: str | None = None
    hash_sha256: str | None = None
    capturado_at: str


class Votacion(Salida):
    resultado: Literal["aprobado", "negado", "otro"]
    votos_favor: int | None = None
    votos_contra: int | None = None


class Hito(Salida):
    id: str
    tipo: str
    fecha: dt.date
    corporacion: Literal["senado", "camara"] | None = None
    instancia: str | None = None
    descripcion: str | None = None
    documento_id: str | None = None
    votacion: Votacion | None = None


class Sesion(Salida):
    id: str
    tipo: Literal["comision", "plenaria"]
    corporacion: Literal["senado", "camara"]
    comision: str | None = None
    fecha_hora: str
    orden_del_dia_url: str | None = None
    proyecto_ids: list[str] = Field(default_factory=list)


class CambioProyecto(Salida):
    proyecto_id: str
    numero: str
    tipo_cambio: Literal["cambio_estado", "cambio_etapa", "hito_nuevo", "otro"]
    valor_anterior: str | None = None
    valor_nuevo: str | None = None
    fecha: dt.date
    url_fuente: str | None = None


class ResumenDiarioDia(Salida):
    schema_version: str
    fecha: dt.date
    sin_novedad: bool
    cambios: list[CambioProyecto]
    sesiones_nuevas: list[Sesion]
    generado_at: str | None = None


class SolicitudCaptura(Salida):
    corporacion: Literal["senado", "camara"]
    tipo: Literal["proyecto_ley", "proyecto_acto_legislativo"]
    numero: str = Field(min_length=1, max_length=40)
    periodo_legislativo: str = Field(pattern=r"^\d{4}-\d{4}$")


class EstadoCaptura(Salida):
    ejecucion_id: str
    estado: Literal["en_cola", "en_curso", "completada", "fallida"]
    proyecto_id: str | None = None
    iniciada_at: str | None = None
    finalizada_at: str | None = None
    mensaje: str | None = None


# --- Adiciones del Backend al contrato 0.2.0 (por aprobar): catálogo de comisiones y frescura de los datos.
class ComisionOut(Salida):
    id: int
    corporacion: Literal["senado", "camara"]
    nombre: str
    tipo: str


class FuenteEstado(Salida):
    fuente: Literal["senado", "camara"]
    ultima_ejecucion_at: str | None = None
    estado: str | None = None
    proyectos_en_base: int
    ultima_captura_at: str | None = None


class EstadoDatos(Salida):
    fuentes: list[FuenteEstado]
    ultimo_resumen_diario: dt.date | None = None
