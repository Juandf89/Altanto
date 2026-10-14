"""Extensión del Backend a esquema_datos.sql v0.3: sesiones nuevas del resumen diario.

El esquema del Product Lead no tiene cómo saber qué sesiones son «nuevas» para el resumen diario
(RF-TRK-07). Se agregan dos columnas a `sesion`, análogas a cambio_proyecto.incluido_en_resumen:
  * en_linea_base: la sesión se cargó en la primera corrida y no cuenta como novedad;
  * incluida_en_resumen: fecha del resumen que ya la informó.
Es una desviación del archivo SQL entregado: queda registrada en el HANDOFF para su aprobación.

Revision ID: 0002
Revises: 0001
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    columnas = {c["name"] for c in sa.inspect(bind).get_columns("sesion")}
    if "en_linea_base" in columnas:  # SQLite: create_all de 0001 ya las creó desde los modelos
        return
    op.add_column("sesion", sa.Column("en_linea_base", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("sesion", sa.Column("incluida_en_resumen", sa.Date(), nullable=True))
    op.create_foreign_key("fk_sesion_resumen", "sesion", "resumen_diario", ["incluida_en_resumen"], ["fecha"])


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "mysql":
        return
    op.drop_constraint("fk_sesion_resumen", "sesion", type_="foreignkey")
    op.drop_column("sesion", "incluida_en_resumen")
    op.drop_column("sesion", "en_linea_base")
