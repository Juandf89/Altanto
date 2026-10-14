"""Captura bajo demanda, anónima (RF-ING-10, D13-4, D13-12).

El resultado se guarda en la base, en las mismas tablas que la tarea programada, con
`ultima_captura_origen = 'demanda'`. Reglas:

  * Si el proyecto ya está en la base con una captura dentro del umbral de vigencia (24 h por
    defecto), se devuelve lo guardado y no se vuelve a extraer: una captura no reemplaza datos
    recientes de la tarea programada.
  * Si no está o está vencido, se crea una ejecución (`ejecucion_scraping`, disparador 'demanda')
    y se extrae en segundo plano; el visitante consulta su estado.
  * Redis evita capturas simultáneas del mismo proyecto; un tope de hilos y de cola protege a los
    portales (H-31). La captura no toca la línea base de la corrida programada (H-35).
"""

from __future__ import annotations

import datetime as dt
import logging
import threading
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

from sqlalchemy import select, update
from sqlalchemy.orm import Session, sessionmaker

from app import etl, mapeo
from app.config import Settings
from app.models import EjecucionScraping, Proyecto
from app.tiempo import ahora_utc
from scrapers.fetcher import FuenteNoDisponible
from scrapers.portal import Fuente

logger = logging.getLogger(__name__)

MENSAJE_NO_ENCONTRADO = "El portal no tiene un proyecto con ese número y periodo legislativo."
MENSAJE_PORTAL = "El portal de origen no respondió. Intenta de nuevo más tarde."
MENSAJE_GENERICO = "No fue posible capturar el proyecto. Intenta de nuevo más tarde."
MENSAJE_INTERRUMPIDA = "La captura se interrumpió. Vuelve a solicitarla."


class FuenteDeshabilitada(Exception):
    pass


class CapturaOcupada(Exception):
    pass


@dataclass(frozen=True)
class Vigente:
    """El proyecto ya está en la base y su captura está dentro del umbral."""

    proyecto_id: str


@dataclass(frozen=True)
class Aceptada:
    ejecucion_id: str


class EjecutorEnLinea:
    """Ejecuta el trabajo en el mismo hilo (pruebas)."""

    def submit(self, fn: Callable, *args):
        fn(*args)

    def shutdown(self, wait: bool = True) -> None:
        pass


class ServicioCaptura:
    def __init__(
        self, factory: sessionmaker[Session], cache, fuentes: dict[str, Fuente], settings: Settings, ejecutor=None
    ) -> None:
        self._factory = factory
        self._cache = cache
        self._fuentes = fuentes
        self._s = settings
        self._ejecutor = ejecutor or ThreadPoolExecutor(
            max_workers=settings.captura_max_concurrentes, thread_name_prefix="captura"
        )
        self._pendientes = 0
        self._lock = threading.Lock()

    @staticmethod
    def _clave(corporacion: str, tipo: str, numero: str, periodo: str) -> str:
        return f"{corporacion}:{tipo}:{' '.join(numero.lower().split())}:{periodo}"

    def cerrar(self) -> None:
        self._ejecutor.shutdown(wait=False)

    # ------------------------------------------------------------------ arranque
    def recuperar_huerfanas(self) -> int:
        """Una captura que quedó en cola o en curso al reiniciar el proceso no volverá a correr."""
        with self._factory() as db:
            n = db.execute(
                update(EjecucionScraping)
                .where(EjecucionScraping.disparador == "demanda", EjecucionScraping.estado.in_(("en_cola", "en_curso")))
                .values(estado="fallida", finalizada_at=ahora_utc(), error="interrumpida por reinicio del servicio")
            ).rowcount
            for e in db.scalars(
                select(EjecucionScraping).where(
                    EjecucionScraping.disparador == "demanda",
                    EjecucionScraping.error == "interrumpida por reinicio del servicio",
                )
            ):
                e.parametros = {**(e.parametros or {}), "mensaje": MENSAJE_INTERRUMPIDA}
            db.commit()
        return n or 0

    # ------------------------------------------------------------------ solicitud
    def solicitar(self, corporacion: str, tipo: str, numero: str, periodo: str) -> Vigente | Aceptada:
        fuente = self._fuentes.get(corporacion)
        if fuente is None or not fuente.cfg.get("captura"):
            raise FuenteDeshabilitada(corporacion)
        numero = " ".join(numero.split())
        clave = self._clave(corporacion, tipo, numero, periodo)

        with self._factory() as db:
            proyecto = db.scalar(
                select(Proyecto).where(
                    Proyecto.corporacion_origen == corporacion,
                    Proyecto.tipo == tipo,
                    Proyecto.numero == numero,
                    Proyecto.periodo_legislativo == periodo,
                )
            )
            if proyecto is not None and proyecto.ultima_captura_at is not None:
                limite = ahora_utc() - dt.timedelta(hours=self._s.captura_vigencia_horas)
                if proyecto.ultima_captura_at >= limite:
                    return Vigente(proyecto.id)

            en_curso = self._ejecucion_en_curso(db, clave)
            if en_curso:
                return Aceptada(en_curso)
            if not self._cache.claim(f"captura-candado:{clave}", self._s.captura_candado_seg):
                # Otra solicitud tomó el candado un instante antes y aún no registra su ejecución.
                otra = self._ejecucion_en_curso(db, clave)
                if otra:
                    return Aceptada(otra)
                raise CapturaOcupada()
            with self._lock:
                if self._pendientes >= self._s.captura_max_en_cola:
                    self._cache.delete(f"captura-candado:{clave}")
                    raise CapturaOcupada()
                self._pendientes += 1
            try:
                ejecucion_id = self._crear_ejecucion(db, proyecto, clave, corporacion, tipo, numero, periodo)
            except Exception:
                self._liberar(clave)
                raise
        self._ejecutor.submit(self._ejecutar, ejecucion_id, clave, corporacion, tipo, numero, periodo)
        return Aceptada(ejecucion_id)

    def _ejecucion_en_curso(self, db: Session, clave: str) -> str | None:
        ejecucion_id = self._cache.get_json(f"captura-ejecucion:{clave}")
        if not ejecucion_id:
            return None
        e = db.get(EjecucionScraping, ejecucion_id)
        return e.id if e is not None and e.estado in ("en_cola", "en_curso") else None

    def _crear_ejecucion(
        self, db: Session, proyecto: Proyecto | None, clave: str, corporacion: str, tipo: str, numero: str, periodo: str
    ) -> str:
        ejecucion = EjecucionScraping(
            objetivo="captura_proyecto",
            disparador="demanda",
            proyecto_id=proyecto.id if proyecto else None,
            parametros={"corporacion": corporacion, "tipo": tipo, "numero": numero, "periodoLegislativo": periodo},
            estado="en_cola",
        )
        db.add(ejecucion)
        db.commit()
        self._cache.set_json(f"captura-ejecucion:{clave}", ejecucion.id, self._s.captura_candado_seg)
        return ejecucion.id

    # ------------------------------------------------------------------ trabajo en segundo plano
    def _ejecutar(self, ejecucion_id: str, clave: str, corporacion: str, tipo: str, numero: str, periodo: str) -> None:
        mensaje: str | None = None
        try:
            with self._factory() as db:
                ejecucion = db.get(EjecucionScraping, ejecucion_id)
                ejecucion.estado = "en_curso"
                ejecucion.iniciada_at = ahora_utc()
                db.commit()
                try:
                    registro = self._fuentes[corporacion].capturar(numero, mapeo.TIPO_PROYECTO_DE_DB[tipo])
                    if registro is None:
                        ejecucion.estado, mensaje = "fallida", MENSAJE_NO_ENCONTRADO
                    else:
                        res = etl.upsert_proyecto(
                            db, registro, ejecucion=ejecucion, origen="demanda", periodo_defecto=periodo
                        )
                        ejecucion.proyecto_id = res.proyecto.id
                        ejecucion.registros_nuevos = int(res.nuevo)
                        ejecucion.registros_actualizados = int(res.actualizado)
                        ejecucion.estado = "completada"
                except FuenteNoDisponible as exc:
                    db.rollback()
                    ejecucion.estado, mensaje = "fallida", MENSAJE_PORTAL
                    ejecucion.error = str(exc)[:1000]
                except Exception as exc:  # noqa: BLE001 - la captura nunca debe tumbar el proceso
                    db.rollback()
                    logger.exception("Falla en la captura bajo demanda %s", ejecucion_id)
                    ejecucion.estado, mensaje = "fallida", MENSAJE_GENERICO
                    ejecucion.error = f"{type(exc).__name__}: {exc}"[:1000]
                ejecucion.finalizada_at = ahora_utc()
                if mensaje:
                    ejecucion.parametros = {**(ejecucion.parametros or {}), "mensaje": mensaje}
                db.commit()
        except Exception:  # noqa: BLE001
            logger.exception("No se pudo registrar el resultado de la captura %s", ejecucion_id)
        finally:
            self._liberar(clave)

    def _liberar(self, clave: str) -> None:
        with self._lock:
            self._pendientes = max(0, self._pendientes - 1)
        self._cache.delete(f"captura-candado:{clave}")
        self._cache.delete(f"captura-ejecucion:{clave}")


__all__ = [
    "ServicioCaptura",
    "Vigente",
    "Aceptada",
    "FuenteDeshabilitada",
    "CapturaOcupada",
    "EjecutorEnLinea",
]
