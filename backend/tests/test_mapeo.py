import datetime as dt

import pytest

from app import mapeo
from scrapers.modelos import RegistroHito, RegistroProyecto, RegistroVotacion

D = dt.date


@pytest.mark.parametrize(
    "legislatura,fecha,esperado",
    [
        ("2026-2027", None, "2026-2027"),
        ("Legislatura 2026 - 2027", None, "2026-2027"),
        (None, D(2026, 7, 19), "2025-2026"),
        (None, D(2026, 7, 20), "2026-2027"),
        (None, D(2027, 3, 1), "2026-2027"),
        ("2026-2030", D(2026, 8, 1), "2026-2027"),  # un texto que no es una legislatura se ignora
        (None, None, None),
    ],
)
def test_periodo_legislativo(legislatura, fecha, esperado):
    assert mapeo.periodo_legislativo(legislatura, fecha) == esperado


def test_enumerados_neutros_cuando_no_se_reconoce():
    assert mapeo.tipo_hito("Algo raro", "sin pistas") == "otro"
    assert mapeo.tipo_documento(None, "Cualquier cosa") == "texto_radicado"
    assert mapeo.tipo_comision("Comisión de Paz") == "legal"
    assert mapeo.tipo_comision("Comisión Séptima Constitucional") == "constitucional_permanente"
    assert mapeo.tipo_participante("H.S. Ana Pérez") == "congresista"
    assert mapeo.tipo_participante("Ministerio de Hacienda") == "entidad"
    assert mapeo.tipo_sesion(None, None) == "plenaria"
    assert mapeo.tipo_sesion("Sesión de comisión", "Comisión Primera") == "comision"


def test_hitos_unen_votacion_y_omiten_lo_que_no_cabe():
    reg = RegistroProyecto(
        camara="senado",
        numero="1/2026",
        titulo="T",
        hitos=[
            RegistroHito(tipo="Aprobación", fecha=D(2026, 10, 21), descripcion="Aprobado en primer debate"),
            RegistroHito(tipo="Ponencia", fecha=None, descripcion="sin fecha"),
        ],
        votaciones=[
            RegistroVotacion(
                instancia="Comisión Séptima",
                fecha=D(2026, 10, 21),
                a_favor=9,
                en_contra=2,
                abstenciones=1,
                resultado="Aprobado",
            ),
            RegistroVotacion(instancia="Plenaria", fecha=None, resultado="Negado"),
        ],
    )
    hitos, avisos = mapeo.hitos_normalizados(reg)
    assert len(hitos) == 1
    h = hitos[0]
    assert (h["tipo"], h["instancia"], h["votacion_resultado"], h["votos_favor"], h["votos_contra"]) == (
        "aprobacion_comision",
        "Comisión Séptima",
        "aprobado",
        9,
        2,
    )
    assert any("sin fecha" in a for a in avisos) and any("votación sin fecha" in a for a in avisos)
    assert any("abstenciones" in a for a in avisos)
