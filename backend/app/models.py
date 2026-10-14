"""Modelos de la Ola 1, alineados con esquema_datos.sql v0.3 (MySQL 8.0, D13-21).

La fuente de verdad del DDL en MySQL es `db/esquema_datos.sql` (copia del archivo del Product Lead):
la migración 0001 lo ejecuta tal cual. Estos modelos reflejan solo las tablas que usa la Ola 1; las
de impacto, brief, ficha y medios (Olas 2 y 3) existen en la base pero todavía no tienen modelo.
`tests/test_esquema.py` compara columnas, claves únicas y enumerados de estos modelos con el SQL.

Convenciones del esquema que el código respeta:
  * ids CHAR(36) con UUID (los genera Python; el DEFAULT (UUID()) del SQL queda de respaldo);
  * fechas-hora DATETIME(6) en UTC (`UTCDateTime` entrega siempre datetimes con zona);
  * enumerados como ENUM en MySQL; aquí String, con los valores listados en este módulo;
  * columnas generadas (url_hash, instancia_clave, comision_clave): las calcula la base.
"""

from __future__ import annotations

import datetime as dt
import uuid

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    Computed,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy.types import TypeDecorator

# --------------------------------------------------------------------------- enumerados del esquema
CORPORACIONES = ("senado", "camara")
TIPOS_PROYECTO = ("proyecto_ley", "proyecto_acto_legislativo")
TIPOS_COMISION = ("constitucional_permanente", "legal", "accidental")
TIPOS_PARTICIPANTE = ("congresista", "ministro", "entidad", "iniciativa_popular")
ROLES_PARTICIPANTE = ("autor", "ponente", "coordinador_ponente")
TIPOS_DOCUMENTO = (
    "texto_radicado",
    "ficha_tecnica_ley",
    "ficha_tecnica_acto_legislativo",
    "gaceta_congreso",
    "informe_legislativo_senado",
)
TIPOS_HITO = (
    "radicacion",
    "publicacion_gaceta",
    "reparto",
    "ponencia_primer_debate",
    "aprobacion_comision",
    "ponencia_segundo_debate",
    "aprobacion_plenaria",
    "conciliacion",
    "sancion",
    "archivo",
    "otro",
)
RESULTADOS_VOTACION = ("aprobado", "negado", "otro")
TIPOS_SESION = ("comision", "plenaria")
ORIGENES_CAPTURA = ("programada", "demanda")
DISPARADORES = ("programado", "demanda", "manual")
ESTADOS_EJECUCION = ("en_cola", "en_curso", "completada", "fallida")
OBJETIVOS_EJECUCION = (
    "proyectos",
    "documentos",
    "hitos",
    "agenda",
    "noticias",
    "ranking_medios",
    "captura_proyecto",
)
TIPOS_CAMBIO = ("cambio_estado", "cambio_etapa", "hito_nuevo", "otro")


def nuevo_uuid() -> str:
    return str(uuid.uuid4())


def _ahora() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


class UTCDateTime(TypeDecorator):
    """DATETIME(6) en UTC sin zona en la base; en Python siempre con zona UTC."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is not None:
            value = value.astimezone(dt.timezone.utc).replace(tzinfo=None)
        return value

    def process_result_value(self, value, dialect):
        return None if value is None else value.replace(tzinfo=dt.timezone.utc)


BigIntPK = BigInteger().with_variant(Integer, "sqlite")


class Base(DeclarativeBase):
    pass


class Comision(Base):
    __tablename__ = "comision"
    __table_args__ = (UniqueConstraint("corporacion", "nombre", name="uq_comision"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    corporacion: Mapped[str] = mapped_column(String(10))
    nombre: Mapped[str] = mapped_column(String(200))
    tipo: Mapped[str] = mapped_column(String(30))


class Proyecto(Base):
    __tablename__ = "proyecto"
    __table_args__ = (
        UniqueConstraint("corporacion_origen", "tipo", "numero", "periodo_legislativo", name="uq_proyecto_natural"),
        Index("idx_proyecto_radicacion", "fecha_radicacion"),
        Index("idx_proyecto_comision", "comision_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    corporacion_origen: Mapped[str] = mapped_column(String(10))
    tipo: Mapped[str] = mapped_column(String(30))
    numero: Mapped[str] = mapped_column(String(40))
    numero_cruzado: Mapped[str | None] = mapped_column(String(40), nullable=True)
    periodo_legislativo: Mapped[str] = mapped_column(String(20))
    titulo: Mapped[str | None] = mapped_column(Text, nullable=True)
    fecha_radicacion: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    comision_id: Mapped[int | None] = mapped_column(ForeignKey("comision.id"), nullable=True)
    etapa: Mapped[str | None] = mapped_column(String(200), nullable=True)
    estado_actual: Mapped[str | None] = mapped_column(String(200), nullable=True)
    url_fuente: Mapped[str | None] = mapped_column(Text, nullable=True)
    hash_contenido: Mapped[str | None] = mapped_column(String(64), nullable=True)
    ultima_captura_at: Mapped[dt.datetime | None] = mapped_column(UTCDateTime, nullable=True)
    ultima_captura_origen: Mapped[str] = mapped_column(String(10), default="programada")
    # H-35: estado que dejó la última corrida PROGRAMADA; base de comparación de RF-TRK-04.
    linea_base_programada: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    linea_base_programada_at: Mapped[dt.datetime | None] = mapped_column(UTCDateTime, nullable=True)
    creado_at: Mapped[dt.datetime] = mapped_column(UTCDateTime, default=_ahora)
    actualizado_at: Mapped[dt.datetime] = mapped_column(UTCDateTime, default=_ahora, onupdate=_ahora)

    comision: Mapped[Comision | None] = relationship()
    documentos: Mapped[list[Documento]] = relationship(back_populates="proyecto", cascade="all, delete-orphan")
    hitos: Mapped[list[Hito]] = relationship(
        back_populates="proyecto", cascade="all, delete-orphan", order_by="Hito.fecha"
    )
    participantes: Mapped[list[ProyectoParticipante]] = relationship(
        back_populates="proyecto", cascade="all, delete-orphan"
    )


class Participante(Base):
    __tablename__ = "participante"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    nombre: Mapped[str] = mapped_column(String(300))
    tipo: Mapped[str] = mapped_column(String(30))
    corporacion: Mapped[str | None] = mapped_column(String(10), nullable=True)
    bancada: Mapped[str | None] = mapped_column(String(200), nullable=True)


class ProyectoParticipante(Base):
    __tablename__ = "proyecto_participante"

    proyecto_id: Mapped[str] = mapped_column(ForeignKey("proyecto.id", ondelete="CASCADE"), primary_key=True)
    participante_id: Mapped[str] = mapped_column(ForeignKey("participante.id"), primary_key=True)
    rol: Mapped[str] = mapped_column(String(30), primary_key=True)

    proyecto: Mapped[Proyecto] = relationship(back_populates="participantes")
    participante: Mapped[Participante] = relationship()


class Documento(Base):
    __tablename__ = "documento"
    __table_args__ = (
        UniqueConstraint("proyecto_id", "url_hash", name="uq_documento_natural"),
        Index("idx_documento_proyecto", "proyecto_id", "tipo"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    proyecto_id: Mapped[str | None] = mapped_column(ForeignKey("proyecto.id", ondelete="CASCADE"), nullable=True)
    tipo: Mapped[str] = mapped_column(String(40))
    titulo: Mapped[str | None] = mapped_column(Text, nullable=True)
    gaceta_numero: Mapped[str | None] = mapped_column(String(40), nullable=True)
    gaceta_fecha: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    url_origen: Mapped[str] = mapped_column(Text)
    url_hash: Mapped[str] = mapped_column(String(64), Computed("SHA2(url_origen, 256)", persisted=True))
    almacenamiento_uri: Mapped[str | None] = mapped_column(Text, nullable=True)
    hash_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    texto_extraido: Mapped[str | None] = mapped_column(Text, nullable=True)
    capturado_at: Mapped[dt.datetime] = mapped_column(UTCDateTime, default=_ahora)

    proyecto: Mapped[Proyecto | None] = relationship(back_populates="documentos")


class Hito(Base):
    __tablename__ = "hito"
    __table_args__ = (
        UniqueConstraint("proyecto_id", "tipo", "fecha", "instancia_clave", name="uq_hito_natural"),
        Index("idx_hito_proyecto_fecha", "proyecto_id", "fecha"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    proyecto_id: Mapped[str] = mapped_column(ForeignKey("proyecto.id", ondelete="CASCADE"))
    tipo: Mapped[str] = mapped_column(String(40))
    fecha: Mapped[dt.date] = mapped_column(Date)
    corporacion: Mapped[str | None] = mapped_column(String(10), nullable=True)
    instancia: Mapped[str | None] = mapped_column(String(200), nullable=True)
    descripcion: Mapped[str | None] = mapped_column(Text, nullable=True)
    documento_id: Mapped[str | None] = mapped_column(ForeignKey("documento.id"), nullable=True)
    # D13-20: solo el resultado del debate; el conteo consta si el portal lo trae.
    votacion_resultado: Mapped[str | None] = mapped_column(String(10), nullable=True)
    votos_favor: Mapped[int | None] = mapped_column(Integer, nullable=True)
    votos_contra: Mapped[int | None] = mapped_column(Integer, nullable=True)
    instancia_clave: Mapped[str] = mapped_column(String(200), Computed("IFNULL(instancia, '')", persisted=True))

    proyecto: Mapped[Proyecto] = relationship(back_populates="hitos")


class Sesion(Base):
    __tablename__ = "sesion"
    __table_args__ = (
        UniqueConstraint("tipo", "corporacion", "comision_clave", "fecha_hora", name="uq_sesion_natural"),
        Index("idx_sesion_fecha", "fecha_hora"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    tipo: Mapped[str] = mapped_column(String(10))
    corporacion: Mapped[str] = mapped_column(String(10))
    comision_id: Mapped[int | None] = mapped_column(ForeignKey("comision.id"), nullable=True)
    fecha_hora: Mapped[dt.datetime] = mapped_column(UTCDateTime)
    orden_del_dia_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    comision_clave: Mapped[int] = mapped_column(Integer, Computed("IFNULL(comision_id, 0)", persisted=True))
    # Extensión de la migración 0002 (no está en esquema_datos.sql v0.3): permite definir las
    # «sesiones nuevas» del resumen diario sin inventar otra tabla (ver HANDOFF, brechas).
    en_linea_base: Mapped[bool] = mapped_column(Boolean, default=False)
    incluida_en_resumen: Mapped[dt.date | None] = mapped_column(ForeignKey("resumen_diario.fecha"), nullable=True)

    comision: Mapped[Comision | None] = relationship()


class SesionProyecto(Base):
    __tablename__ = "sesion_proyecto"

    sesion_id: Mapped[str] = mapped_column(ForeignKey("sesion.id", ondelete="CASCADE"), primary_key=True)
    proyecto_id: Mapped[str] = mapped_column(ForeignKey("proyecto.id", ondelete="CASCADE"), primary_key=True)


class EjecucionScraping(Base):
    __tablename__ = "ejecucion_scraping"
    __table_args__ = (
        Index("idx_ejecucion_estado", "estado", "iniciada_at"),
        Index("idx_ejecucion_proyecto", "proyecto_id", "iniciada_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    programacion_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    objetivo: Mapped[str] = mapped_column(String(30))
    disparador: Mapped[str] = mapped_column(String(10))
    proyecto_id: Mapped[str | None] = mapped_column(ForeignKey("proyecto.id", ondelete="SET NULL"), nullable=True)
    # Contenido libre: fuente, alcance, baseline, mensaje público, problemas de HTML (RF-ING-06).
    parametros: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    estado: Mapped[str] = mapped_column(String(12))
    iniciada_at: Mapped[dt.datetime | None] = mapped_column(UTCDateTime, nullable=True)
    finalizada_at: Mapped[dt.datetime | None] = mapped_column(UTCDateTime, nullable=True)
    registros_nuevos: Mapped[int] = mapped_column(Integer, default=0)
    registros_actualizados: Mapped[int] = mapped_column(Integer, default=0)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)


class ResumenDiario(Base):
    __tablename__ = "resumen_diario"

    fecha: Mapped[dt.date] = mapped_column(Date, primary_key=True)
    schema_version: Mapped[str] = mapped_column(String(20))
    sin_novedad: Mapped[bool] = mapped_column(Boolean)
    contenido: Mapped[dict] = mapped_column(JSON)
    generado_at: Mapped[dt.datetime] = mapped_column(UTCDateTime, default=_ahora)


class CambioProyecto(Base):
    __tablename__ = "cambio_proyecto"
    __table_args__ = (
        Index("idx_cambio_proyecto", "proyecto_id", "detectado_at"),
        Index("idx_cambio_pendiente", "incluido_en_resumen", "detectado_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    proyecto_id: Mapped[str] = mapped_column(ForeignKey("proyecto.id", ondelete="CASCADE"))
    ejecucion_id: Mapped[str] = mapped_column(ForeignKey("ejecucion_scraping.id"))
    detectado_at: Mapped[dt.datetime] = mapped_column(UTCDateTime, default=_ahora)
    tipo_cambio: Mapped[str] = mapped_column(String(20))
    valor_anterior: Mapped[str | None] = mapped_column(Text, nullable=True)
    valor_nuevo: Mapped[str | None] = mapped_column(Text, nullable=True)
    fecha: Mapped[dt.date] = mapped_column(Date)
    url_fuente: Mapped[str | None] = mapped_column(Text, nullable=True)
    incluido_en_resumen: Mapped[dt.date | None] = mapped_column(ForeignKey("resumen_diario.fecha"), nullable=True)

    proyecto: Mapped[Proyecto] = relationship()
    ejecucion: Mapped[EjecucionScraping] = relationship()


class RegistroEvento(Base):
    """Registro de eventos de operación (RF-CMP-01). La IP se anonimiza a los 30 días (D13-15)."""

    __tablename__ = "registro_evento"
    __table_args__ = (Index("idx_registro_evento_fecha", "ocurrido_at"),)

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    ocurrido_at: Mapped[dt.datetime] = mapped_column(UTCDateTime, default=_ahora)
    accion: Mapped[str] = mapped_column(String(100))
    objeto: Mapped[str | None] = mapped_column(String(500), nullable=True)
    ip: Mapped[str | None] = mapped_column(String(45), nullable=True)
    resultado: Mapped[str] = mapped_column(String(100))
