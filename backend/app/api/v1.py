"""API v1 de la Ola 1, según openapi.yaml 0.2.0. Toda anónima (RF-AUT-04).

Las rutas /admin no existen (D13-17). Las rutas de las Olas 2 y 3 (impacto, brief, ficha, noticias,
medios) tampoco: el contrato las conserva pero no se construyen el 2 de noviembre.
Adiciones del Backend, fuera del contrato y por aprobar: GET /comisiones, GET /estado-datos y
GET /documentos/{id}/archivo.
"""

from __future__ import annotations

import datetime as dt
import re
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import exists, false, func, select
from sqlalchemy.dialects.mysql import match as mysql_match
from sqlalchemy.orm import Session, selectinload

from app import captura as cap
from app import schemas as sc
from app.models import (
    Comision,
    Documento,
    EjecucionScraping,
    Hito,
    Proyecto,
    ResumenDiario,
    Sesion,
    SesionProyecto,
)
from app.resumen import documento_del_dia
from app.tiempo import hoy_bogota, iso_bogota, limites_dia_utc

router = APIRouter(prefix="/v1")

Corporacion = Literal["senado", "camara"]
TipoProyecto = Literal["proyecto_ley", "proyecto_acto_legislativo"]
TipoDocumento = Literal[
    "texto_radicado",
    "ficha_tecnica_ley",
    "ficha_tecnica_acto_legislativo",
    "gaceta_congreso",
    "informe_legislativo_senado",
]
TipoHito = Literal[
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
]


def get_db(request: Request):
    with request.app.state.session_factory() as db:
        yield db


# ---------------------------------------------------------------------------- conversión
def _resumen(p: Proyecto) -> sc.ProyectoResumen:
    return sc.ProyectoResumen(
        id=p.id,
        corporacion_origen=p.corporacion_origen,
        tipo=p.tipo,
        numero=p.numero,
        periodo_legislativo=p.periodo_legislativo,
        titulo=p.titulo,
        fecha_radicacion=p.fecha_radicacion,
        comision=p.comision.nombre if p.comision else None,
        etapa=p.etapa,
    )


def _proyecto(db: Session, proyecto_id: str, *, con_detalle: bool = False) -> Proyecto:
    consulta = select(Proyecto).where(Proyecto.id == proyecto_id).options(selectinload(Proyecto.comision))
    if con_detalle:
        consulta = consulta.options(selectinload(Proyecto.participantes))
    p = db.scalar(consulta)
    if p is None:
        raise HTTPException(
            404, "No existe un proyecto con ese identificador. Para traerlo use POST /v1/proyectos/captura."
        )
    return p


def _descarga_habilitada(request: Request, corporacion: str) -> bool:
    return corporacion in request.app.state.settings.fuentes_habilitadas_lista


# ---------------------------------------------------------------------------- búsqueda
def _condicion_texto(db: Session, q: str):
    """Título y texto de los documentos (RF-CON-02, palanca L5). MySQL: FULLTEXT en modo booleano con
    prefijo (`+ley*` encuentra «leyes», que FULLTEXT no deriva: H-44); términos de menos de 3
    caracteres no están en el índice de InnoDB y se buscan con LIKE en el título."""
    palabras = re.findall(r"\w+", q, re.UNICODE)
    if not palabras:
        return false()  # solo símbolos (p. ej. «%%»): no hay nada que buscar
    largas = [w for w in palabras if len(w) >= 3]
    cortas = [w for w in palabras if len(w) < 3]
    condiciones = [Proyecto.titulo.contains(w, autoescape=True) for w in cortas]
    if db.get_bind().dialect.name == "mysql":
        if largas:
            expresion = " ".join(f"+{w}*" for w in largas)
            en_titulo = mysql_match(Proyecto.titulo, against=expresion, in_boolean_mode=True)
            en_documento = exists().where(
                Documento.proyecto_id == Proyecto.id,
                mysql_match(Documento.titulo, Documento.texto_extraido, against=expresion, in_boolean_mode=True),
            )
            condiciones.append(en_titulo | en_documento)
    else:  # SQLite (desarrollo y pruebas)
        for w in largas:
            condiciones.append(
                Proyecto.titulo.contains(w, autoescape=True)
                | exists().where(
                    Documento.proyecto_id == Proyecto.id, Documento.texto_extraido.contains(w, autoescape=True)
                )
            )
    out = condiciones[0]
    for c in condiciones[1:]:
        out = out & c
    return out


def _filtros(
    stmt,
    db: Session,
    *,
    q=None,
    corporacion=None,
    comision_id=None,
    numero=None,
    tipo=None,
    desde=None,
    hasta=None,
    ano=None,
    corporaciones=None,
):
    if q:
        stmt = stmt.where(_condicion_texto(db, q))
    if corporacion:
        stmt = stmt.where(Proyecto.corporacion_origen == corporacion)
    if corporaciones is not None:
        stmt = stmt.where(Proyecto.corporacion_origen.in_(corporaciones))
    if comision_id:
        stmt = stmt.where(Proyecto.comision_id == comision_id)
    if numero:
        stmt = stmt.where(Proyecto.numero.contains(numero.strip(), autoescape=True))
    if tipo:
        stmt = stmt.where(Proyecto.tipo == tipo)
    if desde:
        stmt = stmt.where(Proyecto.fecha_radicacion >= desde)
    if hasta:
        stmt = stmt.where(Proyecto.fecha_radicacion <= hasta)
    if ano:
        stmt = stmt.where(
            Proyecto.fecha_radicacion >= dt.date(ano, 1, 1), Proyecto.fecha_radicacion <= dt.date(ano, 12, 31)
        )
    return stmt


def _orden():
    # MySQL no tiene NULLS LAST: las fechas nulas van al final con una expresión portátil.
    return (Proyecto.fecha_radicacion.is_(None), Proyecto.fecha_radicacion.desc(), Proyecto.numero, Proyecto.id)


@router.get(
    "/proyectos",
    response_model=sc.Pagina[sc.ProyectoResumen],
    tags=["Consulta"],
    summary="Consulta con filtros interactivos",
)
def listar_proyectos(
    db: Session = Depends(get_db),
    corporacion: Corporacion | None = None,
    comision_id: int | None = Query(None, alias="comisionId"),
    numero: str | None = Query(None, max_length=40),
    q: str | None = Query(None, min_length=2, max_length=200),
    radicado_desde: dt.date | None = Query(None, alias="radicadoDesde"),
    radicado_hasta: dt.date | None = Query(None, alias="radicadoHasta"),
    tipo: TipoProyecto | None = None,
    pagina: int = Query(1, ge=1),
    tamano_pagina: int = Query(25, ge=1, le=100, alias="tamanoPagina"),
):
    base = _filtros(
        select(Proyecto),
        db,
        q=q,
        corporacion=corporacion,
        comision_id=comision_id,
        numero=numero,
        tipo=tipo,
        desde=radicado_desde,
        hasta=radicado_hasta,
    )
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    filas = db.scalars(
        base.options(selectinload(Proyecto.comision))
        .order_by(*_orden())
        .limit(tamano_pagina)
        .offset((pagina - 1) * tamano_pagina)
    ).all()
    return sc.Pagina[sc.ProyectoResumen](
        data=[_resumen(p) for p in filas], meta=sc.Paginacion(pagina=pagina, tamano_pagina=tamano_pagina, total=total)
    )


@router.get(
    "/proyectos/export",
    response_model=list[sc.ProyectoResumen],
    tags=["Consulta"],
    summary="Exportación masiva en formato abierto",
)
def exportar_proyectos(
    request: Request,
    db: Session = Depends(get_db),
    formato: Literal["json"] = "json",
    ano: int | None = Query(None, ge=1990, le=2100),
    corporacion: Corporacion | None = None,
):
    """En la beta solo JSON (palanca L5). Solo se exportan las fuentes con condiciones de uso
    registradas (D13-16): FUENTES_CONDICIONES_REGISTRADAS."""
    habilitadas = request.app.state.settings.fuentes_habilitadas_lista
    if corporacion and corporacion not in habilitadas:
        raise HTTPException(
            403, "La exportación de esta fuente se habilita cuando sus condiciones de uso queden registradas (D13-16)."
        )
    if not habilitadas:
        raise HTTPException(
            403, "La exportación se habilita por fuente cuando sus condiciones de uso queden registradas (D13-16)."
        )
    stmt = _filtros(select(Proyecto), db, corporacion=corporacion, ano=ano, corporaciones=sorted(habilitadas))
    filas = db.scalars(
        stmt.options(selectinload(Proyecto.comision))
        .order_by(Proyecto.id)
        .limit(request.app.state.settings.export_max_filas)
    ).all()
    datos = [_resumen(p).model_dump(mode="json", by_alias=True) for p in filas]
    nombre = f"proyectos{'_' + str(ano) if ano else ''}.json"
    return JSONResponse(datos, headers={"Content-Disposition": f'attachment; filename="{nombre}"'})


# ---------------------------------------------------------------------------- captura bajo demanda
@router.post(
    "/proyectos/captura",
    tags=["Tracker"],
    summary="Captura bajo demanda de un proyecto, de forma anónima",
    status_code=202,
    response_model=None,
    responses={200: {"model": sc.ProyectoResumen}, 202: {"model": sc.EstadoCaptura}},
)
def solicitar_captura(entrada: sc.SolicitudCaptura, request: Request, db: Session = Depends(get_db)):
    try:
        resultado = request.app.state.captura.solicitar(
            entrada.corporacion, entrada.tipo, entrada.numero, entrada.periodo_legislativo
        )
    except cap.FuenteDeshabilitada:
        raise HTTPException(503, "La captura bajo demanda no está habilitada para esa fuente.")
    except cap.CapturaOcupada:
        raise HTTPException(
            503, "Hay demasiadas capturas en curso. Intenta en unos segundos.", headers={"Retry-After": "10"}
        )
    if isinstance(resultado, cap.Vigente):
        p = _proyecto(db, resultado.proyecto_id)
        return JSONResponse(_resumen(p).model_dump(mode="json", by_alias=True), status_code=200)
    estado = _estado_captura(db, resultado.ejecucion_id)
    return JSONResponse(
        estado.model_dump(mode="json", by_alias=True),
        status_code=202,
        headers={"Location": f"/v1/proyectos/captura/{resultado.ejecucion_id}"},
    )


def _estado_captura(db: Session, ejecucion_id: str) -> sc.EstadoCaptura:
    e = db.get(EjecucionScraping, ejecucion_id)
    if e is None or e.disparador != "demanda":
        raise HTTPException(404, "No existe una captura con ese identificador.")
    return sc.EstadoCaptura(
        ejecucion_id=e.id,
        estado=e.estado,
        proyecto_id=e.proyecto_id,
        iniciada_at=iso_bogota(e.iniciada_at),
        finalizada_at=iso_bogota(e.finalizada_at),
        mensaje=(e.parametros or {}).get("mensaje"),
    )


@router.get(
    "/proyectos/captura/{ejecucion_id}",
    response_model=sc.EstadoCaptura,
    tags=["Tracker"],
    summary="Estado de una captura bajo demanda",
)
def estado_captura(ejecucion_id: str, db: Session = Depends(get_db)):
    return _estado_captura(db, ejecucion_id)


# ---------------------------------------------------------------------------- detalle
@router.get("/proyectos/{proyecto_id}", response_model=sc.Proyecto, tags=["Consulta"], summary="Detalle de un proyecto")
def detalle_proyecto(proyecto_id: str, db: Session = Depends(get_db)):
    p = _proyecto(db, proyecto_id, con_detalle=True)
    return sc.Proyecto(
        **_resumen(p).model_dump(),
        numero_cruzado=p.numero_cruzado,
        estado_actual=p.estado_actual,
        url_fuente=p.url_fuente,
        ultima_captura_at=iso_bogota(p.ultima_captura_at),
        origen_ultima_captura=p.ultima_captura_origen,
        participantes=[
            sc.Participante(
                nombre=v.participante.nombre, tipo=v.participante.tipo, bancada=v.participante.bancada, rol=v.rol
            )
            for v in p.participantes
        ],
    )


@router.get(
    "/proyectos/{proyecto_id}/estado",
    response_model=sc.EstadoProyecto,
    tags=["Consulta"],
    summary="Estado actual de un proyecto",
)
def estado_proyecto(proyecto_id: str, db: Session = Depends(get_db)):
    p = _proyecto(db, proyecto_id)
    return sc.EstadoProyecto(
        proyecto_id=p.id,
        estado_actual=p.estado_actual or "Sin estado informado por la fuente",
        etapa=p.etapa,
        ultima_captura_at=iso_bogota(p.ultima_captura_at),
        origen_ultima_captura=p.ultima_captura_origen,
    )


@router.get(
    "/proyectos/{proyecto_id}/documentos",
    response_model=list[sc.Documento],
    tags=["Consulta"],
    summary="Documentos del proyecto",
)
def documentos_proyecto(
    proyecto_id: str, request: Request, tipo: TipoDocumento | None = None, db: Session = Depends(get_db)
):
    p = _proyecto(db, proyecto_id)
    consulta = select(Documento).where(Documento.proyecto_id == p.id).order_by(Documento.capturado_at, Documento.id)
    if tipo:
        consulta = consulta.where(Documento.tipo == tipo)
    habilitada = _descarga_habilitada(request, p.corporacion_origen)
    return [
        sc.Documento(
            id=d.id,
            tipo=d.tipo,
            titulo=d.titulo,
            gaceta_numero=d.gaceta_numero,
            gaceta_fecha=d.gaceta_fecha,
            url_origen=d.url_origen,
            url_descarga=f"/v1/documentos/{d.id}/archivo" if habilitada and d.almacenamiento_uri else None,
            hash_sha256=d.hash_sha256,
            capturado_at=iso_bogota(d.capturado_at) or "",
        )
        for d in db.scalars(consulta)
    ]


@router.get(
    "/proyectos/{proyecto_id}/hitos",
    response_model=list[sc.Hito],
    tags=["Tracker"],
    summary="Línea de tiempo de hitos del proyecto",
)
def hitos_proyecto(proyecto_id: str, tipo: TipoHito | None = None, db: Session = Depends(get_db)):
    p = _proyecto(db, proyecto_id)
    consulta = select(Hito).where(Hito.proyecto_id == p.id).order_by(Hito.fecha, Hito.tipo, Hito.id)
    if tipo:
        consulta = consulta.where(Hito.tipo == tipo)
    return [
        sc.Hito(
            id=h.id,
            tipo=h.tipo,
            fecha=h.fecha,
            corporacion=h.corporacion,
            instancia=h.instancia,
            descripcion=h.descripcion,
            documento_id=h.documento_id,
            votacion=(
                sc.Votacion(resultado=h.votacion_resultado, votos_favor=h.votos_favor, votos_contra=h.votos_contra)
                if h.votacion_resultado
                else None
            ),
        )
        for h in db.scalars(consulta)
    ]


@router.get(
    "/documentos/{documento_id}/archivo",
    tags=["Consulta"],
    summary="Descarga la copia propia de un documento (adición, por aprobar)",
)
def descargar_documento(documento_id: str, request: Request, db: Session = Depends(get_db)):
    d = db.get(Documento, documento_id)
    if d is None or not d.almacenamiento_uri or d.proyecto_id is None:
        raise HTTPException(404, "Documento no disponible")
    p = db.get(Proyecto, d.proyecto_id)
    if p is None or not _descarga_habilitada(request, p.corporacion_origen):
        raise HTTPException(
            403,
            "La descarga de los documentos de esta fuente se habilita cuando sus condiciones de uso "
            "queden registradas (D13-16).",
        )
    raiz = Path(request.app.state.settings.documentos_dir).resolve()
    ruta = Path(d.almacenamiento_uri).resolve()
    if not ruta.is_relative_to(raiz) or not ruta.is_file():
        raise HTTPException(404, "Documento no disponible")
    return FileResponse(ruta, filename=ruta.name)


# ---------------------------------------------------------------------------- agenda
@router.get(
    "/agenda/sesiones",
    response_model=list[sc.Sesion],
    tags=["Tracker"],
    summary="Agenda de sesiones de comisión y plenarias",
)
def agenda_sesiones(
    db: Session = Depends(get_db),
    corporacion: Corporacion | None = None,
    comision_id: int | None = Query(None, alias="comisionId"),
    tipo: Literal["comision", "plenaria"] | None = None,
    desde: dt.date | None = None,
    hasta: dt.date | None = None,
    proyecto_id: str | None = Query(None, alias="proyectoId"),
):
    """Por defecto, desde hoy y los 30 días siguientes."""
    desde = desde or hoy_bogota()
    hasta = hasta or desde + dt.timedelta(days=30)
    if hasta < desde:
        raise HTTPException(422, "'hasta' no puede ser anterior a 'desde'")
    ini, _ = limites_dia_utc(desde)
    _, fin = limites_dia_utc(hasta)
    consulta = (
        select(Sesion)
        .where(Sesion.fecha_hora >= ini, Sesion.fecha_hora < fin)
        .options(selectinload(Sesion.comision))
        .order_by(Sesion.fecha_hora, Sesion.id)
        .limit(500)
    )
    if corporacion:
        consulta = consulta.where(Sesion.corporacion == corporacion)
    if comision_id:
        consulta = consulta.where(Sesion.comision_id == comision_id)
    if tipo:
        consulta = consulta.where(Sesion.tipo == tipo)
    if proyecto_id:
        consulta = consulta.where(
            exists().where(SesionProyecto.sesion_id == Sesion.id, SesionProyecto.proyecto_id == proyecto_id)
        )
    sesiones = db.scalars(consulta).all()
    vinculos: dict[str, list[str]] = {}
    if sesiones:
        for sid, pid in db.execute(
            select(SesionProyecto.sesion_id, SesionProyecto.proyecto_id).where(
                SesionProyecto.sesion_id.in_([s.id for s in sesiones])
            )
        ):
            vinculos.setdefault(sid, []).append(pid)
    return [
        sc.Sesion(
            id=s.id,
            tipo=s.tipo,
            corporacion=s.corporacion,
            comision=s.comision.nombre if s.comision else None,
            fecha_hora=iso_bogota(s.fecha_hora) or "",
            orden_del_dia_url=s.orden_del_dia_url,
            proyecto_ids=sorted(vinculos.get(s.id, [])),
        )
        for s in sesiones
    ]


@router.get(
    "/comisiones",
    response_model=list[sc.ComisionOut],
    tags=["Consulta"],
    summary="Catálogo de comisiones (adición, por aprobar)",
)
def comisiones(db: Session = Depends(get_db), corporacion: Corporacion | None = None):
    consulta = select(Comision).order_by(Comision.corporacion, Comision.nombre)
    if corporacion:
        consulta = consulta.where(Comision.corporacion == corporacion)
    return [
        sc.ComisionOut(id=c.id, corporacion=c.corporacion, nombre=c.nombre, tipo=c.tipo) for c in db.scalars(consulta)
    ]


# ---------------------------------------------------------------------------- resumen diario (JSON)
@router.get(
    "/resumen-diario",
    response_model=sc.ResumenDiarioDia,
    tags=["Tracker"],
    summary="Resumen diario en JSON de los proyectos que cambiaron",
)
def resumen_diario(fecha: dt.date | None = None, db: Session = Depends(get_db)):
    fila = (
        db.get(ResumenDiario, fecha)
        if fecha
        else db.scalar(select(ResumenDiario).order_by(ResumenDiario.fecha.desc()).limit(1))
    )
    if fila is None:
        raise HTTPException(404, "No hay resumen para esa fecha (fin de semana, festivo o día sin corrida).")
    return JSONResponse(documento_del_dia(fila), headers={"Cache-Control": "public, max-age=300"})


# ---------------------------------------------------------------------------- estado de los datos
@router.get(
    "/estado-datos",
    response_model=sc.EstadoDatos,
    tags=["Consulta"],
    summary="Frescura de los datos por fuente (adición, por aprobar)",
)
def estado_datos(db: Session = Depends(get_db)):
    recientes = db.scalars(
        select(EjecucionScraping)
        .where(EjecucionScraping.disparador == "programado", EjecucionScraping.objetivo == "proyectos")
        .order_by(EjecucionScraping.iniciada_at.desc())
        .limit(30)
    ).all()
    fuentes = []
    for corporacion in ("senado", "camara"):
        ultima = next((e for e in recientes if (e.parametros or {}).get("fuente") == corporacion), None)
        n, captura = db.execute(
            select(func.count(), func.max(Proyecto.ultima_captura_at)).where(Proyecto.corporacion_origen == corporacion)
        ).one()
        fuentes.append(
            sc.FuenteEstado(
                fuente=corporacion,
                ultima_ejecucion_at=iso_bogota(ultima.finalizada_at or ultima.iniciada_at) if ultima else None,
                estado=ultima.estado if ultima else None,
                proyectos_en_base=n,
                ultima_captura_at=iso_bogota(captura),
            )
        )
    return sc.EstadoDatos(fuentes=fuentes, ultimo_resumen_diario=db.scalar(select(func.max(ResumenDiario.fecha))))
