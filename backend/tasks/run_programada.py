"""Corrida programada de lunes a viernes, sin festivos (RF-ING-03, RF-TRK-03, D13-19).

Uso (cron del servidor, hora de Bogotá; el propio script se salta los festivos):
    0 7 * * 1-5  cd /opt/operador-legislativo && .venv/bin/python -m tasks.run_programada

La primera corrida de una fuente es su línea base: las sesiones que carga no cuentan como novedad
(se detecta sola, o se fuerza con --baseline). Los proyectos de una primera carga nunca reportan cambios.
"""

from __future__ import annotations

import argparse
import logging
import sys
from collections.abc import Callable

from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app import etl, resumen
from app.config import Settings, get_settings
from app.db import get_session_factory
from app.festivos import es_dia_habil, extras_desde
from app.models import EjecucionScraping
from app.tiempo import ahora_utc, hoy_bogota
from scrapers.fetcher import FuenteNoDisponible
from scrapers.fuentes import construir_fuentes
from scrapers.portal import Fuente
from tasks import alerta_interna

logger = logging.getLogger("tasks.run_programada")
MAX_ERRORES_REGISTRADOS = 50


def es_primera_corrida(db: Session, fuente: str) -> bool:
    """True si la fuente nunca tuvo una corrida programada completada."""
    previas = db.scalars(
        select(EjecucionScraping)
        .where(EjecucionScraping.disparador == "programado", EjecucionScraping.objetivo == "proyectos")
        .order_by(EjecucionScraping.iniciada_at.desc())
        .limit(500)
    )
    return not any((e.parametros or {}).get("fuente") == fuente and e.estado == "completada" for e in previas)


def ejecutar_fuente(
    db: Session, fuente: Fuente, *, alcance: str, baseline: bool, max_paginas: int | None = None
) -> EjecucionScraping:
    ejecucion = EjecucionScraping(
        objetivo="proyectos",
        disparador="programado",
        estado="en_curso",
        iniciada_at=ahora_utc(),
        parametros={"fuente": fuente.nombre, "alcance": alcance, "baseline": baseline},
    )
    db.add(ejecucion)
    db.commit()
    errores: list[str] = []
    cambios_html: list[str] = []
    # Contadores locales: un rollback por un proyecto fallido no debe borrarlos.
    exitos = vistos = nuevos = actualizados = 0
    estado = "completada"

    try:
        for pagina in fuente.listar(max_paginas=max_paginas):
            for problema in pagina.problemas:
                cambios_html.append(problema)  # RF-ING-06: cambios en la estructura del HTML
                errores.append(f"estructura HTML: {problema}")
            for base in pagina.registros:
                if alcance == "en_tramite" and not base.en_tramite:
                    continue
                vistos += 1
                try:
                    completo = fuente.detalle(base)
                    resultado = etl.upsert_proyecto(db, completo, ejecucion=ejecucion, origen="programada")
                    db.commit()
                    exitos += 1
                    nuevos += resultado.nuevo
                    actualizados += resultado.actualizado
                    errores.extend(f"{base.numero}: {a}" for a in resultado.advertencias if "abstenciones" not in a)
                except FuenteNoDisponible as exc:
                    db.rollback()
                    errores.append(f"{base.numero}: {exc}")
                except Exception as exc:  # noqa: BLE001 - un proyecto defectuoso no detiene la corrida
                    db.rollback()
                    logger.exception("Error procesando %s", base.numero)
                    errores.append(f"{base.numero}: {type(exc).__name__}: {exc}")
        _cargar_agenda(db, fuente, errores, baseline)
        estado = "completada" if (exitos or not errores) else "fallida"
    except FuenteNoDisponible as exc:
        errores.append(f"listado: {exc}")
        estado = "completada" if exitos else "fallida"
    except Exception as exc:  # noqa: BLE001
        db.rollback()
        logger.exception("Falla inesperada en %s", fuente.nombre)
        errores.append(f"{type(exc).__name__}: {exc}")
        estado = "completada" if exitos else "fallida"
    finally:
        ejecucion.estado = estado
        ejecucion.registros_nuevos = nuevos
        ejecucion.registros_actualizados = actualizados
        ejecucion.finalizada_at = ahora_utc()
        ejecucion.error = "\n".join(errores[:MAX_ERRORES_REGISTRADOS])[:20000] or None
        ejecucion.parametros = {
            **ejecucion.parametros,
            "vistos": vistos,
            "exitos": exitos,
            "errores": len(errores),
            "cambios_html": cambios_html[:MAX_ERRORES_REGISTRADOS],
        }
        db.commit()
    return ejecucion


def _cargar_agenda(db: Session, fuente: Fuente, errores: list[str], baseline: bool) -> None:
    try:
        for sesion in fuente.agenda():
            try:
                etl.upsert_sesion(db, sesion, baseline=baseline)
            except etl.SesionInvalida as exc:
                errores.append(f"agenda: {exc}")
        db.commit()
    except FuenteNoDisponible as exc:
        db.rollback()
        errores.append(f"agenda: {exc}")


def ejecutar_todo(
    factory: sessionmaker[Session],
    fuentes: dict[str, Fuente],
    settings: Settings,
    *,
    baseline: bool = False,
    max_paginas: int | None = None,
    notificar: Callable[[str], None] = alerta_interna.enviar,
) -> list[EjecucionScraping]:
    resultados = []
    for fuente in fuentes.values():
        with factory() as db:
            primera = baseline or es_primera_corrida(db, fuente.nombre)
            resultados.append(
                ejecutar_fuente(
                    db, fuente, alcance=settings.alcance_proyectos, baseline=primera, max_paginas=max_paginas
                )
            )
    with factory() as db:
        resumen.generar_y_guardar(db, hoy_bogota())
        for fuente in fuentes.values():
            mensaje = alerta_interna.evaluar_fuente(db, fuente.nombre, hoy_bogota())
            if mensaje:
                notificar(mensaje)
    return resultados


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--fuente", choices=["senado", "camara"], help="Solo esta fuente (por defecto, ambas)")
    p.add_argument("--baseline", action="store_true", help="Fuerza la línea base: las sesiones cargadas no son novedad")
    p.add_argument("--max-paginas", type=int, help="Limita las páginas del listado (pruebas)")
    p.add_argument("--forzar", action="store_true", help="Corre aunque hoy sea fin de semana o festivo")
    p.add_argument(
        "--permitir-no-verificado",
        action="store_true",
        help="Corre fuentes con verificado=false (selectores sin evidencia de OL-102)",
    )
    args = p.parse_args(argv)

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    settings = get_settings()
    hoy = hoy_bogota()
    if not args.forzar and not es_dia_habil(hoy, extras_desde(settings.dias_sin_corrida_extra)):
        logger.info("%s es fin de semana o festivo: la tarea programada no corre (D13-19).", hoy.isoformat())
        return 0
    fuentes = construir_fuentes(settings, permitir_no_verificado=args.permitir_no_verificado)
    if args.fuente:
        fuentes = {k: v for k, v in fuentes.items() if k == args.fuente}
    if not fuentes:
        logger.error("No hay fuentes habilitadas. ¿verificado=false en producción? Ver scrapers/config/*.yaml")
        return 2
    resultados = ejecutar_todo(
        get_session_factory(), fuentes, settings, baseline=args.baseline, max_paginas=args.max_paginas
    )
    for r in resultados:
        logger.info(
            "%s: %s (vistos=%s nuevos=%s actualizados=%s errores=%s)",
            r.parametros.get("fuente"),
            r.estado,
            r.parametros.get("vistos"),
            r.registros_nuevos,
            r.registros_actualizados,
            r.parametros.get("errores"),
        )
    return 0 if all(r.estado == "completada" for r in resultados) else 1


if __name__ == "__main__":
    sys.exit(main())
