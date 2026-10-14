"""Descarga los documentos pendientes, guarda copia propia, hash SHA-256 y texto extraído
(RF-CON-06, RF-CON-02). Corre aparte de la corrida principal y con tope por ejecución.

Un documento está pendiente mientras no tenga hash (`hash_sha256 IS NULL`). PDF escaneados no
tienen texto extraíble: quedan con copia y hash, y sin texto. El OCR no está estimado en el plan (sección 12).
Si la descarga falla, se mueve `capturado_at` para que el documento pase al final de la cola y no
bloquee a los demás.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import logging
import re
import sys
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.db import get_session_factory
from app.models import Documento, Proyecto
from app.tiempo import ahora_utc
from scrapers.fetcher import Fetcher, FuenteNoDisponible
from scrapers.fuentes import fetcher_desde

logger = logging.getLogger("tasks.descargar_documentos")


def extraer_texto_pdf(contenido: bytes) -> str:
    from pypdf import PdfReader

    lector = PdfReader(io.BytesIO(contenido))
    return "\n".join((pagina.extract_text() or "") for pagina in lector.pages).strip()


def _nombre_seguro(texto: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]+", "_", texto)[:80] or "documento"


def procesar_pendientes(db: Session, fetcher: Fetcher, settings: Settings) -> dict[str, int]:
    destino = Path(settings.documentos_dir)
    pendientes = db.scalars(
        select(Documento)
        .where(Documento.hash_sha256.is_(None), Documento.proyecto_id.is_not(None))
        .order_by(Documento.capturado_at, Documento.id)
        .limit(settings.documentos_max_por_corrida)
    ).all()
    cuenta = {"ok": 0, "sin_texto": 0, "error": 0}
    for doc in pendientes:
        try:
            contenido = fetcher.get(doc.url_origen, binario=True, max_bytes=settings.documentos_max_bytes)
        except FuenteNoDisponible as exc:
            logger.warning("Documento %s: %s", doc.id, exc)
            doc.capturado_at = ahora_utc()
            cuenta["error"] += 1
            db.commit()
            continue
        proyecto = db.get(Proyecto, doc.proyecto_id)
        carpeta = (
            destino / proyecto.corporacion_origen / _nombre_seguro(f"{proyecto.numero}_{proyecto.periodo_legislativo}")
        )
        carpeta.mkdir(parents=True, exist_ok=True)
        hash_sha = hashlib.sha256(contenido).hexdigest()
        ext = ".pdf" if contenido[:4] == b"%PDF" else ""
        ruta = carpeta / f"{doc.id}_{hash_sha[:12]}{ext}"
        ruta.write_bytes(contenido)
        doc.almacenamiento_uri = str(ruta)
        doc.hash_sha256 = hash_sha
        doc.capturado_at = ahora_utc()
        texto = ""
        if ext == ".pdf":
            try:
                texto = extraer_texto_pdf(contenido)
            except Exception:  # noqa: BLE001 - PDF dañado: se conserva la copia
                logger.exception("No se pudo extraer texto del documento %s", doc.id)
        doc.texto_extraido = texto or None
        cuenta["ok" if texto else "sin_texto"] += 1
        db.commit()
    return cuenta


def main(argv: list[str] | None = None) -> int:
    argparse.ArgumentParser(description=__doc__).parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    settings = get_settings()
    with get_session_factory()() as db:
        cuenta = procesar_pendientes(db, fetcher_desde(settings), settings)
    logger.info("Documentos procesados: %s", cuenta)
    return 0


if __name__ == "__main__":
    sys.exit(main())
