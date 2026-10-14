"""scripts/ol102_capturar.py con un Chromium real contra sitios falsos con JavaScript.

Se omiten si Playwright o un Chromium no están disponibles (CI sin navegador).
Variable opcional: OL_CHROMIUM=/ruta/al/chrome
"""

from __future__ import annotations

import glob
import json
import os

import pytest

from scripts import ol102_capturar as cap
from tests.e2e.portales_navegador import NONCE, SitiosFalsos

pytest.importorskip("playwright.sync_api")


def _chromium() -> str | None:
    if os.environ.get("OL_CHROMIUM"):
        return os.environ["OL_CHROMIUM"]
    base = os.environ.get("PLAYWRIGHT_BROWSERS_PATH", "")
    for patron in ("chromium-*/chrome-linux/chrome", "chromium"):
        hallados = sorted(glob.glob(os.path.join(base, patron))) if base else []
        if hallados:
            return hallados[-1]
    return None


CHROMIUM = _chromium()
pytestmark = pytest.mark.skipif(CHROMIUM is None, reason="No hay Chromium disponible para Playwright")


@pytest.fixture
def sitio(monkeypatch):
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    monkeypatch.setenv("no_proxy", "127.0.0.1")
    s = SitiosFalsos().start()
    yield s
    s.stop()


def _correr(sitio, salida, fase, *extra):
    return cap.main(
        [
            fase,
            "--contacto",
            "prueba@ejemplo.co",
            "--delay",
            "0",
            "--salida",
            str(salida),
            "--chromium",
            CHROMIUM,
            "--camara-base",
            sitio.url,
            "--senado-leyes-base",
            sitio.url,
            *extra,
        ]
    )


def _leer(salida, nombre):
    return json.loads((salida / nombre).read_text(encoding="utf-8"))


def test_camara_graba_el_contrato_ajax_pagina_y_busca(sitio, tmp_path):
    salida = tmp_path / "cap"
    assert _correr(sitio, salida, "camara-ajax", "--paginas", "3") == 0

    contrato = _leer(salida, "camara_ajax_contrato.json")
    primera = contrato[0]
    assert primera["metodo"] == "POST" and primera["url"].endswith("/wp-admin/admin-ajax.php")
    assert primera["campos_solicitud"]["action"] == "get_proyectos_ley_page"
    assert primera["campos_solicitud"]["nonce"] == "<oculto>"
    assert primera["formato_respuesta"] == "json" and primera["claves_data"] == ["rows", "total_paginas"]
    paginas = [c["campos_solicitud"]["page"] for c in contrato]
    assert paginas[:3] == ["1", "2", "3"]  # carga inicial + clics en las páginas 2 y 3
    assert len(contrato) == 4  # carga inicial + 2 clics + la búsqueda por número (la última lleva q)
    assert contrato[-1]["campos_solicitud"]["q"] == "001/2026C"

    analisis = _leer(salida, "analisis.json")
    assert analisis["camara_listado_renderizado"]["filas_renderizadas"] == 2
    assert analisis["camara_busqueda_por_numero"]["numero_buscado"] == "001/2026C"


def test_camara_descarga_fichas_y_pdf_con_ruta_relativa(sitio, tmp_path):
    salida = tmp_path / "cap"
    _correr(sitio, salida, "camara-ajax", "--paginas", "1", "--detalles", "2")
    assert (salida / "camara_detalle_1.html").exists() and (salida / "camara_detalle_2.html").exists()
    assert (salida / "camara_documento_1.pdf").read_bytes().startswith(b"%PDF")


def test_ningun_archivo_guardado_contiene_el_nonce(sitio, tmp_path):
    salida = tmp_path / "cap"
    _correr(sitio, salida, "todo", "--paginas", "2", "--detalles", "1")
    for archivo in salida.iterdir():
        if archivo.suffix in (".html", ".json", ".md", ".txt", ".js"):
            assert NONCE not in archivo.read_text(encoding="utf-8"), archivo.name
    assert "TOKEN_ENMASCARADO" in (salida / "camara_listado_renderizado.html").read_text(encoding="utf-8")


def test_senado_envia_los_formularios_y_graba_las_peticiones(sitio, tmp_path):
    salida = tmp_path / "cap"
    assert _correr(sitio, salida, "senado-ajax") == 0
    contrato = _leer(salida, "senado_ajax_contrato.json")
    assert len(contrato) == 2  # un formulario → una petición fetch cada uno
    assert {c["formulario"]["id"] for c in contrato} == {"buscar_proyecto", "buscar_tema"}
    assert all(c["metodo"] == "POST" and c["url"].endswith("/api/leyes/buscar") for c in contrato)
    assert contrato[0]["campos_solicitud"]["_token"] == "<oculto>"
    assert contrato[0]["claves_respuesta"] == ["data", "total"]


def test_respeta_el_tope_y_el_user_agent_en_el_navegador(sitio, tmp_path):
    salida = tmp_path / "cap"
    _correr(sitio, salida, "camara-ajax", "--paginas", "5", "--max-solicitudes", "2")
    assert sitio.pedidas("POST", "admin-ajax.php") <= 3  # carga inicial + a lo sumo un clic antes del tope
    assert {ua for _, _, ua in sitio.solicitudes if ua.startswith("Operador")}
    assert all("Chrome" not in ua or "OperadorLegislativoBot" in ua for _, _, ua in sitio.solicitudes)


def test_robots_que_prohibe_admin_ajax_omite_la_fase(tmp_path, monkeypatch):
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    s = SitiosFalsos(robots="User-agent: *\nDisallow: /wp-admin/\n").start()
    try:
        salida = tmp_path / "cap"
        _correr(s, salida, "camara-ajax")
        assert s.pedidas("GET", "/proyectos-de-ley/") == 0
        manifiesto = _leer(salida, "manifiesto.json")
        assert manifiesto[0]["estado"] == "omitido"
    finally:
        s.stop()
