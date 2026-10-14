"""Resumen diario en JSON (RF-TRK-07, sección 2.7 del SRS; ResumenDiarioDia en openapi.yaml 0.2.0).

Un documento por día hábil con todos los proyectos que cambiaron y las sesiones nuevas desde el
último JSON generado (D13-19): el de un lunes, o el del día hábil siguiente a un festivo, cubre todo
lo ocurrido en el intervalo. Solo se alimenta de la corrida PROGRAMADA (D13-12): los cambios de una
captura bajo demanda no entran, pero la corrida siguiente los vuelve a detectar contra la línea base.

Contrato versionado: un cambio incompatible sube SCHEMA_VERSION. Fechas con la zona de Bogotá (P-12).
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.models import CambioProyecto, EjecucionScraping, ResumenDiario, Sesion, SesionProyecto
from app.tiempo import ahora_utc, iso_bogota

SCHEMA_VERSION = "1"


def _cambio_json(c: CambioProyecto) -> dict:
    return {
        "proyectoId": c.proyecto_id,
        "numero": c.proyecto.numero,
        "tipoCambio": c.tipo_cambio,
        "valorAnterior": c.valor_anterior,
        "valorNuevo": c.valor_nuevo,
        "fecha": c.fecha.isoformat(),
        "urlFuente": c.url_fuente,
    }


def sesion_json(s: Sesion, proyecto_ids: list[str]) -> dict:
    return {
        "id": s.id,
        "tipo": s.tipo,
        "corporacion": s.corporacion,
        "comision": s.comision.nombre if s.comision else None,
        "fechaHora": iso_bogota(s.fecha_hora),
        "ordenDelDiaUrl": s.orden_del_dia_url,
        "proyectoIds": sorted(proyecto_ids),
    }


def construir_contenido(db: Session, dia: dt.date) -> dict:
    """Cambios y sesiones nuevas pendientes (o ya incluidos en este mismo día, si se regenera)."""
    cambios = db.scalars(
        select(CambioProyecto)
        .join(EjecucionScraping, CambioProyecto.ejecucion_id == EjecucionScraping.id)
        .where(
            EjecucionScraping.disparador == "programado",
            or_(CambioProyecto.incluido_en_resumen.is_(None), CambioProyecto.incluido_en_resumen == dia),
        )
        .options(selectinload(CambioProyecto.proyecto))
        .order_by(CambioProyecto.detectado_at, CambioProyecto.id)
    ).all()
    sesiones = db.scalars(
        select(Sesion)
        .where(
            Sesion.en_linea_base.is_(False),
            or_(Sesion.incluida_en_resumen.is_(None), Sesion.incluida_en_resumen == dia),
        )
        .options(selectinload(Sesion.comision))
        .order_by(Sesion.fecha_hora)
    ).all()
    vinculos: dict[str, list[str]] = {}
    if sesiones:
        for sid, pid in db.execute(
            select(SesionProyecto.sesion_id, SesionProyecto.proyecto_id).where(
                SesionProyecto.sesion_id.in_([s.id for s in sesiones])
            )
        ):
            vinculos.setdefault(sid, []).append(pid)
    return {
        "cambios": [_cambio_json(c) for c in cambios],
        "sesionesNuevas": [sesion_json(s, vinculos.get(s.id, [])) for s in sesiones],
        "_ids_cambios": [c.id for c in cambios],
        "_ids_sesiones": [s.id for s in sesiones],
    }


def generar_y_guardar(db: Session, dia: dt.date) -> ResumenDiario:
    """Idempotente: regenerar el mismo día reemplaza el contenido y no duplica cambios."""
    bruto = construir_contenido(db, dia)
    ids_cambios, ids_sesiones = bruto.pop("_ids_cambios"), bruto.pop("_ids_sesiones")
    sin_novedad = not bruto["cambios"] and not bruto["sesionesNuevas"]

    fila = db.get(ResumenDiario, dia)
    if fila is None:
        fila = ResumenDiario(fecha=dia, schema_version=SCHEMA_VERSION, sin_novedad=sin_novedad, contenido=bruto)
        db.add(fila)
    else:
        fila.schema_version = SCHEMA_VERSION
        fila.sin_novedad = sin_novedad
        fila.contenido = bruto
        fila.generado_at = ahora_utc()
    db.flush()  # la fila debe existir antes de que las claves foráneas la referencien
    for c in db.scalars(select(CambioProyecto).where(CambioProyecto.id.in_(ids_cambios))) if ids_cambios else []:
        c.incluido_en_resumen = dia
    for s in db.scalars(select(Sesion).where(Sesion.id.in_(ids_sesiones))) if ids_sesiones else []:
        s.incluida_en_resumen = dia
    db.commit()
    return fila


def documento_del_dia(fila: ResumenDiario) -> dict:
    """ResumenDiarioDia tal como lo entrega la API."""
    return {
        "schemaVersion": fila.schema_version,
        "fecha": fila.fecha.isoformat(),
        "sinNovedad": bool(fila.sin_novedad),
        "cambios": fila.contenido.get("cambios", []),
        "sesionesNuevas": fila.contenido.get("sesionesNuevas", []),
        "generadoAt": iso_bogota(fila.generado_at),
    }
