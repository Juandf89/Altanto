"""El modelo ORM debe seguir al esquema entregado por el Product Lead (db/esquema_datos.sql, v0.3)."""

import re
from pathlib import Path

import pytest
from sqlalchemy import text
from sqlalchemy.dialects import mysql
from sqlalchemy.schema import CreateTable

from app.models import Base

RAIZ = Path(__file__).resolve().parents[1]
SQL = (RAIZ / "db" / "esquema_datos.sql").read_text(encoding="utf-8")
# Columnas que agregó el Backend (migración 0002); el Product Lead debe aprobarlas.
EXTENSIONES = {"sesion": {"en_linea_base", "incluida_en_resumen"}}
NO_COLUMNAS = ("PRIMARY", "UNIQUE", "KEY", "FULLTEXT", "INDEX", "CONSTRAINT", "FOREIGN", "CHECK")


def tablas_del_sql() -> dict[str, set[str]]:
    sin_comentarios = "\n".join(re.sub(r"--.*$", "", linea) for linea in SQL.splitlines())
    salida = {}
    for nombre, cuerpo in re.findall(r"CREATE TABLE (\w+) \((.*?)\n\) ENGINE", sin_comentarios, re.S):
        columnas = set()
        for linea in cuerpo.splitlines():
            m = re.match(r"\s{2,}(\w+)\s", linea)
            if m and m[1].upper() not in NO_COLUMNAS:
                columnas.add(m[1])
        salida[nombre] = columnas
    return salida


def test_el_sql_tiene_23_tablas():
    assert len(tablas_del_sql()) == 23


@pytest.mark.parametrize("tabla", sorted(Base.metadata.tables))
def test_cada_tabla_del_orm_existe_en_el_sql_con_las_mismas_columnas(tabla):
    sql = tablas_del_sql()
    assert tabla in sql, f"{tabla} no está en esquema_datos.sql"
    orm = {c.name for c in Base.metadata.tables[tabla].columns}
    extra = EXTENSIONES.get(tabla, set())
    assert orm - extra == sql[tabla], f"{tabla}: sobran {orm - extra - sql[tabla]}, faltan {sql[tabla] - orm}"


def test_las_tablas_de_ola_1_estan_modeladas():
    esperadas = {
        "comision",
        "proyecto",
        "participante",
        "proyecto_participante",
        "documento",
        "hito",
        "sesion",
        "sesion_proyecto",
        "ejecucion_scraping",
        "resumen_diario",
        "cambio_proyecto",
        "registro_evento",
    }
    assert set(Base.metadata.tables) == esperadas


def test_ddl_de_mysql_se_genera_sin_errores():
    for tabla in Base.metadata.sorted_tables:
        ddl = str(CreateTable(tabla).compile(dialect=mysql.dialect()))
        assert "CREATE TABLE" in ddl
    assert "SHA2" in str(CreateTable(Base.metadata.tables["documento"]).compile(dialect=mysql.dialect())).upper()


def test_migracion_0001_separa_las_sentencias_del_sql():
    import importlib.util

    ruta = RAIZ / "migrations" / "versions" / "0001_esquema_v0_3_mysql.py"
    spec = importlib.util.spec_from_file_location("m0001", ruta)
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    sentencias = modulo.sentencias_sql(SQL)
    assert sum(s.upper().startswith("CREATE TABLE") for s in sentencias) == 23
    assert set(modulo.TABLAS) == set(tablas_del_sql())


def test_consulta_fulltext_se_compila_para_mysql(session_factory):
    from sqlalchemy import select
    from sqlalchemy.dialects.mysql import match

    from app.models import Documento, Proyecto

    sql = str(
        select(Proyecto.id)
        .where(match(Proyecto.titulo, against="+ley*", in_boolean_mode=True))
        .where(match(Documento.titulo, Documento.texto_extraido, against="+ley*", in_boolean_mode=True))
        .compile(dialect=mysql.dialect(), compile_kwargs={"literal_binds": True})
    )
    assert "MATCH (proyecto.titulo) AGAINST ('+ley*' IN BOOLEAN MODE)" in sql
    assert "MATCH (documento.titulo, documento.texto_extraido)" in sql
    with session_factory() as db:
        assert db.execute(text("select 1")).scalar() == 1
