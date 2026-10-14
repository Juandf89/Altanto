"""Anonimiza la IP del registro de eventos a los 30 días y conserva el resto del registro (D13-15, RF-CMP-06).

Uso (cron diario del servidor):  python -m tasks.anonimizar_eventos
"""

from __future__ import annotations

import datetime as dt
import logging
import sys

from sqlalchemy import update
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_session_factory
from app.models import RegistroEvento
from app.tiempo import ahora_utc

logger = logging.getLogger("tasks.anonimizar_eventos")


def anonimizar(db: Session, ahora: dt.datetime | None = None, dias: int | None = None) -> int:
    dias = get_settings().ip_anonimizar_dias if dias is None else dias
    limite = (ahora or ahora_utc()) - dt.timedelta(days=dias)
    n = db.execute(
        update(RegistroEvento)
        .where(RegistroEvento.ip.is_not(None), RegistroEvento.ocurrido_at < limite)
        .values(ip=None)
    ).rowcount
    db.commit()
    return n or 0


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    with get_session_factory()() as db:
        n = anonimizar(db)
    logger.info("Eventos con IP anonimizada: %s", n)
    return 0


if __name__ == "__main__":
    sys.exit(main())
