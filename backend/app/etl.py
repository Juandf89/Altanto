"""Carga de registros normalizados a la base y detección de cambios (RF-TRK-04, D13-12, H-35).

Regla de la captura (D13-12): la tarea programada y la captura bajo demanda escriben en las mismas
tablas y se distinguen por `proyecto.ultima_captura_origen`.

Detección de cambios (H-35): la corrida PROGRAMADA compara contra `proyecto.linea_base_programada`
(lo que dejó la corrida programada anterior) y la actualiza al terminar. La captura bajo demanda
compara contra lo guardado en ese momento, registra el cambio en `cambio_proyecto` con su propia
ejecución y NO toca la línea base: la corrida programada siguiente vuelve a detectar el cambio y
lo reporta en el resumen diario. Un proyecto sin línea base (primera carga) no reporta cambios.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import mapeo
from app.models import (
    CambioProyecto,
    Comision,
    Documento,
    EjecucionScraping,
    Hito,
    Participante,
    Proyecto,
    ProyectoParticipante,
    Sesion,
    SesionProyecto,
)
from app.tiempo import ahora_utc, zona
from scrapers.modelos import RegistroProyecto, RegistroSesion


class SinPeriodoLegislativo(ValueError):
    """El portal no informa la legislatura ni la fecha de radicación: el esquema exige el periodo."""


class SesionInvalida(ValueError):
    pass


def sha256_hex(texto: str) -> str:
    """Igual que SHA2(texto, 256) de MySQL (las columnas url_hash se calculan en la base)."""
    return hashlib.sha256(texto.encode("utf-8")).hexdigest()


def hash_registro(reg: RegistroProyecto) -> str:
    canon = reg.model_dump(mode="json", exclude={"url_detalle"})
    return hashlib.sha256(json.dumps(canon, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


@dataclass
class CambioDetectado:
    tipo_cambio: str
    anterior: str | None
    nuevo: str | None
    fecha: dt.date | None = None


@dataclass
class ResultadoUpsert:
    proyecto: Proyecto
    nuevo: bool = False
    actualizado: bool = False
    cambios: list[CambioDetectado] = field(default_factory=list)
    advertencias: list[str] = field(default_factory=list)


# --------------------------------------------------------------------------- instantáneas
def _clave_hito(tipo: str, fecha: dt.date, instancia: str | None) -> str:
    return f"{tipo}|{fecha.isoformat()}|{instancia or ''}"


def snapshot_de_registro(
    reg: RegistroProyecto, hitos: list[dict], documentos: dict[str, str], comision: str | None
) -> dict:
    return {
        "estado_actual": reg.estado,
        "etapa": reg.estado_codigo,
        "comision": comision,
        "hitos": {_clave_hito(h["tipo"], h["fecha"], h["instancia"]): (h["descripcion"] or "")[:200] for h in hitos},
        "documentos": {k: v[:200] for k, v in documentos.items()},
    }


def snapshot_de_proyecto(p: Proyecto) -> dict:
    return {
        "estado_actual": p.estado_actual,
        "etapa": p.etapa,
        "comision": p.comision.nombre if p.comision else None,
        "hitos": {_clave_hito(h.tipo, h.fecha, h.instancia): (h.descripcion or "")[:200] for h in p.hitos},
        "documentos": {d.url_hash: (d.titulo or d.url_origen)[:200] for d in p.documentos},
    }


def diferencias(base: dict, nuevo: dict) -> list[CambioDetectado]:
    """Cambios entre dos instantáneas. Lo que el portal deje de mostrar no se reporta."""
    cambios: list[CambioDetectado] = []
    if (base.get("estado_actual") or "") != (nuevo.get("estado_actual") or ""):
        cambios.append(CambioDetectado("cambio_estado", base.get("estado_actual"), nuevo.get("estado_actual")))
    if (base.get("etapa") or "") != (nuevo.get("etapa") or ""):
        cambios.append(CambioDetectado("cambio_etapa", base.get("etapa"), nuevo.get("etapa")))
    if (base.get("comision") or "") != (nuevo.get("comision") or ""):
        anterior = base.get("comision")
        cambios.append(
            CambioDetectado(
                "otro", f"Comisión: {anterior}" if anterior else None, f"Comisión: {nuevo.get('comision') or '—'}"
            )
        )
    for clave, descripcion in nuevo.get("hitos", {}).items():
        if clave not in base.get("hitos", {}):
            cambios.append(
                CambioDetectado(
                    "hito_nuevo", None, descripcion or clave.split("|")[0], dt.date.fromisoformat(clave.split("|")[1])
                )
            )
    for clave, titulo in nuevo.get("documentos", {}).items():
        if clave not in base.get("documentos", {}):
            cambios.append(CambioDetectado("otro", None, f"Documento: {titulo}"))
    return cambios


# --------------------------------------------------------------------------- catálogos
def obtener_comision(db: Session, corporacion: str, nombre: str | None) -> Comision | None:
    if not nombre:
        return None
    nombre = " ".join(nombre.split())[:200]
    comision = db.scalar(select(Comision).where(Comision.corporacion == corporacion, Comision.nombre == nombre))
    if comision is None:
        comision = Comision(corporacion=corporacion, nombre=nombre, tipo=mapeo.tipo_comision(nombre))
        db.add(comision)
        db.flush()
    return comision


def _participante(db: Session, corporacion: str, nombre: str) -> Participante:
    nombre = " ".join(nombre.split())[:300]
    tipo = mapeo.tipo_participante(nombre)
    p = db.scalar(
        select(Participante).where(
            Participante.nombre == nombre, Participante.tipo == tipo, Participante.corporacion == corporacion
        )
    )
    if p is None:
        p = Participante(nombre=nombre, tipo=tipo, corporacion=corporacion)
        db.add(p)
        db.flush()
    return p


# --------------------------------------------------------------------------- proyectos
def upsert_proyecto(
    db: Session,
    reg: RegistroProyecto,
    *,
    ejecucion: EjecucionScraping,
    origen: str,
    periodo_defecto: str | None = None,
    ahora: dt.datetime | None = None,
) -> ResultadoUpsert:
    """origen: 'programada' (tarea de lunes a viernes) o 'demanda' (captura anónima)."""
    ahora = ahora or ahora_utc()
    periodo = mapeo.periodo_legislativo(reg.legislatura, reg.fecha_radicacion) or periodo_defecto
    if periodo is None:
        raise SinPeriodoLegislativo(f"{reg.numero}: sin legislatura ni fecha de radicación")
    tipo = mapeo.TIPO_PROYECTO_A_DB[reg.tipo_proyecto]
    comision = obtener_comision(db, reg.camara, reg.comision)
    hitos, advertencias = mapeo.hitos_normalizados(reg)
    documentos = {sha256_hex(d.url): d for d in reg.documentos}
    nuevo_snap = snapshot_de_registro(
        reg, hitos, {k: (d.titulo or d.url) for k, d in documentos.items()}, comision.nombre if comision else None
    )
    nuevo_hash = hash_registro(reg)

    proyecto = db.scalar(
        select(Proyecto).where(
            Proyecto.corporacion_origen == reg.camara,
            Proyecto.tipo == tipo,
            Proyecto.numero == reg.numero,
            Proyecto.periodo_legislativo == periodo,
        )
    )
    if proyecto is None:
        proyecto = Proyecto(
            corporacion_origen=reg.camara,
            tipo=tipo,
            numero=reg.numero,
            periodo_legislativo=periodo,
            ultima_captura_origen=origen,
        )
        _aplicar_campos(proyecto, reg, comision, nuevo_hash, ahora)
        if origen == "programada":
            proyecto.linea_base_programada = nuevo_snap
            proyecto.linea_base_programada_at = ahora
        db.add(proyecto)
        db.flush()
        _sincronizar_hijos(db, proyecto, reg, hitos, documentos)
        return ResultadoUpsert(proyecto, nuevo=True, advertencias=advertencias)

    base = proyecto.linea_base_programada if origen == "programada" else snapshot_de_proyecto(proyecto)
    cambios = diferencias(base, nuevo_snap) if base else []

    contenido_nuevo = proyecto.hash_contenido != nuevo_hash
    if contenido_nuevo:
        _aplicar_campos(proyecto, reg, comision, nuevo_hash, ahora)
        _sincronizar_hijos(db, proyecto, reg, hitos, documentos)
    proyecto.ultima_captura_at = ahora
    proyecto.ultima_captura_origen = origen
    if origen == "programada":
        proyecto.linea_base_programada = nuevo_snap
        proyecto.linea_base_programada_at = ahora

    for c in cambios:
        db.add(
            CambioProyecto(
                proyecto_id=proyecto.id,
                ejecucion_id=ejecucion.id,
                detectado_at=ahora,
                tipo_cambio=c.tipo_cambio,
                valor_anterior=c.anterior,
                valor_nuevo=c.nuevo,
                fecha=c.fecha or ahora.astimezone(zona()).date(),
                url_fuente=reg.url_fuente,
            )
        )
    db.flush()
    return ResultadoUpsert(
        proyecto, actualizado=contenido_nuevo or bool(cambios), cambios=cambios, advertencias=advertencias
    )


def _aplicar_campos(
    proyecto: Proyecto, reg: RegistroProyecto, comision: Comision | None, nuevo_hash: str, ahora: dt.datetime
) -> None:
    proyecto.titulo = reg.titulo
    proyecto.fecha_radicacion = reg.fecha_radicacion or proyecto.fecha_radicacion
    proyecto.comision_id = comision.id if comision else proyecto.comision_id
    proyecto.estado_actual = (reg.estado or "")[:200] or None
    proyecto.etapa = (reg.estado_codigo or "")[:200] or None
    proyecto.url_fuente = reg.url_fuente or proyecto.url_fuente
    proyecto.hash_contenido = nuevo_hash
    proyecto.ultima_captura_at = ahora


def _sincronizar_hijos(
    db: Session, proyecto: Proyecto, reg: RegistroProyecto, hitos: list[dict], documentos: dict[str, object]
) -> None:
    """Agrega hitos, documentos y autores nuevos. No borra lo que el portal deje de mostrar."""
    existentes = {
        (h.tipo, h.fecha, h.instancia or ""): h for h in db.scalars(select(Hito).where(Hito.proyecto_id == proyecto.id))
    }
    for h in hitos:
        clave = (h["tipo"], h["fecha"], h["instancia"] or "")
        previo = existentes.get(clave)
        if previo is None:
            db.add(Hito(proyecto_id=proyecto.id, **h))
        elif h["votacion_resultado"] and not previo.votacion_resultado:
            previo.votacion_resultado = h["votacion_resultado"]
            previo.votos_favor = h["votos_favor"]
            previo.votos_contra = h["votos_contra"]

    hashes = set(db.scalars(select(Documento.url_hash).where(Documento.proyecto_id == proyecto.id)))
    for url_hash, d in documentos.items():
        if url_hash in hashes:
            continue
        db.add(
            Documento(
                proyecto_id=proyecto.id,
                tipo=mapeo.tipo_documento(d.tipo, d.titulo),
                titulo=d.titulo,
                url_origen=d.url,
            )
        )

    vinculados = {
        (v.participante_id, v.rol)
        for v in db.scalars(select(ProyectoParticipante).where(ProyectoParticipante.proyecto_id == proyecto.id))
    }
    for nombre in reg.autores:
        p = _participante(db, reg.camara, nombre)
        if (p.id, "autor") not in vinculados:
            vinculados.add((p.id, "autor"))
            db.add(ProyectoParticipante(proyecto_id=proyecto.id, participante_id=p.id, rol="autor"))
    db.flush()
    db.expire(proyecto, ["hitos", "documentos", "participantes"])


# --------------------------------------------------------------------------- sesiones
def upsert_sesion(
    db: Session, reg: RegistroSesion, ahora: dt.datetime | None = None, *, baseline: bool = False
) -> tuple[Sesion, bool]:
    """Devuelve (sesión, creada). En la corrida de línea base la sesión se carga pero no cuenta como novedad."""
    ahora = ahora or ahora_utc()
    fecha_hora = reg.fecha_hora.replace(tzinfo=zona()).astimezone(dt.timezone.utc)
    tipo = mapeo.tipo_sesion(reg.tipo, reg.comision)
    comision = obtener_comision(db, reg.camara, reg.comision)
    if tipo == "comision" and comision is None:
        raise SesionInvalida(f"sesión de comisión sin comisión ({reg.fecha_hora.isoformat()})")
    if tipo == "plenaria":
        comision = None
    sesion = db.scalar(
        select(Sesion).where(
            Sesion.tipo == tipo,
            Sesion.corporacion == reg.camara,
            Sesion.comision_clave == (comision.id if comision else 0),
            Sesion.fecha_hora == fecha_hora,
        )
    )
    creada = sesion is None
    if creada:
        sesion = Sesion(
            tipo=tipo,
            corporacion=reg.camara,
            comision_id=comision.id if comision else None,
            fecha_hora=fecha_hora,
            orden_del_dia_url=reg.orden_del_dia_url,
            en_linea_base=baseline,
        )
        db.add(sesion)
        db.flush()
    elif reg.orden_del_dia_url:
        sesion.orden_del_dia_url = reg.orden_del_dia_url

    ya = set(db.scalars(select(SesionProyecto.proyecto_id).where(SesionProyecto.sesion_id == sesion.id)))
    for numero in reg.proyectos_numeros:
        proyecto_id = db.scalar(
            select(Proyecto.id)
            .where(Proyecto.corporacion_origen == reg.camara, Proyecto.numero == numero)
            .order_by(Proyecto.periodo_legislativo.desc())
            .limit(1)
        )
        if proyecto_id and proyecto_id not in ya:
            ya.add(proyecto_id)
            db.add(SesionProyecto(sesion_id=sesion.id, proyecto_id=proyecto_id))
    db.flush()
    return sesion, creada
