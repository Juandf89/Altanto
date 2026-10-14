"""Esquema v0.3 (MySQL 8.0, D13-21): ejecuta db/esquema_datos.sql tal como lo entregó el Product Lead.

En MySQL el DDL sale del archivo SQL (23 tablas; las de las Olas 2 y 3 también se crean aunque aún
no tengan modelo). En SQLite (desarrollo y pruebas) se crean las tablas de la Ola 1 desde los
modelos; PostgreSQL ya no se soporta (D13-21).

Revision ID: 0001
Revises:
"""

from __future__ import annotations

import re
from pathlib import Path

from alembic import op

from app.models import Base

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

RUTA_SQL = Path(__file__).resolve().parents[2] / "db" / "esquema_datos.sql"

# Orden inverso de dependencias para el downgrade.
TABLAS = [
    "registro_evento",
    "cambio_proyecto",
    "resumen_diario",
    "ejecucion_scraping",
    "programacion",
    "ranking_medios",
    "noticia_proyecto",
    "noticia",
    "fuente_noticia",
    "ficha_tecnica",
    "ficha_plantilla",
    "brief",
    "sesion_proyecto",
    "sesion",
    "hito",
    "impacto_financiacion",
    "impacto_proyecto",
    "evidencia",
    "documento",
    "proyecto_participante",
    "participante",
    "proyecto",
    "comision",
]


def sentencias_sql(texto: str) -> list[str]:
    """Separa el archivo en sentencias. El esquema no usa procedimientos ni DELIMITER."""
    sin_comentarios = "\n".join(re.sub(r"--.*$", "", linea) for linea in texto.splitlines())
    return [s.strip() for s in sin_comentarios.split(";") if s.strip()]


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "mysql":
        for sentencia in sentencias_sql(RUTA_SQL.read_text(encoding="utf-8")):
            bind.exec_driver_sql(sentencia)
    elif bind.dialect.name == "sqlite":
        Base.metadata.create_all(bind)
    else:
        raise NotImplementedError(f"Motor no soportado: {bind.dialect.name}. La beta usa MySQL 8.0 (D13-21).")


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "mysql":
        bind.exec_driver_sql("SET FOREIGN_KEY_CHECKS = 0")
        for tabla in TABLAS:
            bind.exec_driver_sql(f"DROP TABLE IF EXISTS `{tabla}`")
        bind.exec_driver_sql("SET FOREIGN_KEY_CHECKS = 1")
    else:
        Base.metadata.drop_all(bind)
