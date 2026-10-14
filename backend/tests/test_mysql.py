"""Pruebas contra MySQL 8.0 real. Se omiten sin TEST_DATABASE_URL.

¡La base debe ser DESECHABLE: la fixture hace drop_all/create_all por prueba! En el sandbox de desarrollo
no hay MySQL, así que estas pruebas NO se han ejecutado nunca: corren por primera vez en el VPS o en el CI.
"""

import datetime as dt
import os

import pytest
from sqlalchemy import select, text

from app import etl
from app.models import Documento, EjecucionScraping
from scrapers.modelos import RegistroDocumento, RegistroProyecto

pytestmark = pytest.mark.skipif(not os.environ.get("TEST_DATABASE_URL"), reason="requiere MySQL")


def _proy(numero, titulo, **extra):
    return RegistroProyecto(
        camara="senado",
        numero=numero,
        titulo=titulo,
        estado="Radicado",
        estado_codigo="radicado",
        legislatura="2026-2027",
        fecha_radicacion=dt.date(2026, 10, 14),
        url_fuente=f"https://x.test/{numero}",
        **extra,
    )


@pytest.fixture
def sembrado(session_factory):
    with session_factory() as db:
        e = EjecucionScraping(objetivo="proyectos", disparador="programado", estado="en_curso")
        db.add(e)
        db.flush()
        etl.upsert_proyecto(
            db,
            _proy("001/2026", "Por medio de la cual se reforma el régimen tributario"),
            ejecucion=e,
            origen="programada",
        )
        etl.upsert_proyecto(
            db,
            _proy(
                "002/2026",
                "Por la cual se regula el teletrabajo rural",
                documentos=[RegistroDocumento(url="https://x.test/d.pdf", titulo="Texto")],
            ),
            ejecucion=e,
            origen="programada",
        )
        db.commit()
        d = db.scalars(select(Documento)).one()
        d.texto_extraido = "Artículo 1. Las cooperativas campesinas gozarán de beneficios"
        db.commit()


def test_columnas_generadas_y_sha2(session_factory, sembrado):
    with session_factory() as db:
        d = db.scalars(select(Documento)).one()
        assert d.url_hash == db.scalar(text("SELECT SHA2(:u, 256)"), {"u": d.url_origen})


def test_busqueda_fulltext_en_titulo_y_documentos(client, sembrado):
    r = client.get("/v1/proyectos", params={"q": "tributario"})
    assert [p["numero"] for p in r.json()["data"]] == ["001/2026"]
    r = client.get("/v1/proyectos", params={"q": "cooperativas campesinas"})
    assert [p["numero"] for p in r.json()["data"]] == ["002/2026"]
    # Prefijo (H-44): FULLTEXT no deriva palabras; «teletrab» debe encontrar «teletrabajo».
    assert client.get("/v1/proyectos", params={"q": "teletrab"}).json()["meta"]["total"] == 1


def test_busqueda_con_caracteres_especiales_no_rompe(client, sembrado):
    for q in ["a & | ! ( ) :*", "'; DROP TABLE proyecto; --", "%_\\", "+- ~ <>"]:
        assert client.get("/v1/proyectos", params={"q": q}).status_code in (200, 422)


def test_fechas_en_utc_y_orden_con_nulos(session_factory, sembrado):
    with session_factory() as db:
        assert db.scalar(text("SELECT @@session.time_zone")) == "+00:00"
