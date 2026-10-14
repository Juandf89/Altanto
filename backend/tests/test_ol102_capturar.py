"""Pruebas de scripts/ol102_capturar.py sin navegador: funciones puras, fase estática y topes."""

from __future__ import annotations

import json
import tarfile

import pytest

from scrapers.fetcher import Fetcher
from scripts import ol102_capturar as cap
from tests.e2e.portales_navegador import NONCE, SitiosFalsos


@pytest.fixture
def sitio(monkeypatch):
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    monkeypatch.setenv("no_proxy", "127.0.0.1")
    s = SitiosFalsos().start()
    yield s
    s.stop()


def _argv(sitio, salida, *extra):
    return [
        "estatico",
        "--contacto",
        "prueba@ejemplo.co",
        "--delay",
        "0",
        "--salida",
        str(salida),
        "--camara-base",
        sitio.url,
        "--senado-leyes-base",
        sitio.url,
        "--senado-www-base",
        sitio.url,
        "--secretaria-base",
        sitio.url,
        *extra,
    ]


# ------------------------------------------------------------------------------------ funciones puras
def test_enmascarar_tokens_en_js_inputs_y_urls():
    texto = (
        'var ol = {nonce: "abc123def456"}; <input type="hidden" name="_token" value="secretoXYZ123">'
        " fetch('/x?csrf=zzz999aaa&a=1')"
    )
    limpio = cap.enmascarar_tokens(texto)
    assert "abc123def456" not in limpio and "secretoXYZ123" not in limpio and "zzz999aaa" not in limpio
    assert limpio.count("TOKEN_ENMASCARADO") == 3
    assert "&a=1" in limpio  # lo que no es token se conserva


def test_detectar_nonces_devuelve_nombres_no_valores():
    assert cap.detectar_nonces('var a = {nonce: "abc123def456"}') == ["nonce"]
    assert "abc123def456" not in str(cap.detectar_nonces('var a = {nonce: "abc123def456"}'))


def test_parsear_cuerpo_urlencoded_json_y_multipart_ocultan_claves_sensibles():
    u = cap.parsear_cuerpo("action=x&nonce=abc&page=2&q=", "application/x-www-form-urlencoded")
    assert u == {"action": "x", "nonce": "<oculto>", "page": "2", "q": ""}
    j = cap.parsear_cuerpo(json.dumps({"page": 1, "csrf_token": "t"}), "application/json")
    assert j["csrf_token"] == "<oculto>" and j["page"] == "1"
    m = cap.parsear_cuerpo(
        '--b\r\nContent-Disposition: form-data; name="numero"\r\n\r\n12\r\n--b--', "multipart/form-data"
    )
    assert m == {"numero": "12"}
    assert cap.parsear_cuerpo(None) == {}
    assert "(cuerpo no JSON)" in cap.parsear_cuerpo("{no", "application/json")


def test_inventarios_de_tablas_y_formularios():
    html = (
        '<table id="t" class="a b"><thead><tr><th>N</th><th>T</th></tr></thead>'
        "<tbody><tr><td>1</td><td>x</td></tr></tbody></table>"
        '<form id="f" action="/b?token=abcdef123" method="POST" data-url="/api"><input name="q">'
        '<input type="hidden" name="_t"><select name="s"></select></form>'
    )
    t = cap.inventario_tablas(html)[0]
    assert t["id"] == "t" and t["cabeceras"] == ["N", "T"] and t["filas_en_html"] == 1
    f = cap.inventario_formularios(html)[0]
    assert f["metodo"] == "post" and f["data"] == {"data-url": "/api"} and f["campos_ocultos"] == ["_t"]
    assert "abcdef123" not in f["accion"]
    assert [c["nombre"] for c in f["campos"]] == ["q", "s"]


def test_extraer_endpoints_js_encuentra_rutas_y_llamadas_sin_assets():
    js = (
        "const url = '/api/leyes/buscar';\nfetch(url, {method: 'POST'});\nconst img = '/img/logo.png';\n"
        "const endpoint = 'https://leyes.senado.gov.co/x';\n"
    )
    r = cap.extraer_endpoints_js(js)
    assert "/api/leyes/buscar" in r["urls"] and "/img/logo.png" not in r["urls"]
    assert any(c["linea"] == 2 for c in r["llamadas"])
    assert r["lineas_endpoint"]


# ------------------------------------------------------------------------------------ fase estática
def test_fase_estatica_guarda_manifiesto_reporte_y_paquete(sitio, tmp_path, capsys):
    salida = tmp_path / "cap"
    codigo = cap.main(_argv(sitio, salida))
    assert codigo == 0
    manifiesto = json.loads((salida / "manifiesto.json").read_text(encoding="utf-8"))
    estados = {e["nombre"]: e["estado"] for e in manifiesto}
    assert estados["camara_robots.txt"] == "ok"
    assert estados["camara_listado_estatico.html"] == "ok"
    assert estados["camara_sitemap_index.xml"] == "404"  # un 404 se anota, no rompe la corrida
    assert all(e.get("sha256") for e in manifiesto if e["estado"] == "ok")
    assert "REPORTE.md" in {p.name for p in salida.iterdir()}
    with tarfile.open(salida.parent / "cap.tar.gz") as tar:
        nombres = tar.getnames()
    assert "cap/REPORTE.md" in nombres and "cap/manifiesto.json" in nombres
    assert "Paquete para adjuntar" in capsys.readouterr().out


def test_se_identifica_con_user_agent_propio(sitio, tmp_path):
    cap.main(_argv(sitio, tmp_path / "cap"))
    agentes = {ua for _, _, ua in sitio.solicitudes}
    assert agentes == {"OperadorLegislativoBot/0.1 (+prueba@ejemplo.co)"}


def test_los_tokens_no_quedan_en_los_archivos_guardados(sitio, tmp_path):
    salida = tmp_path / "cap"
    cap.main(_argv(sitio, salida))
    guardado = (salida / "camara_listado_estatico.html").read_text(encoding="utf-8")
    assert NONCE not in guardado and "TOKEN_ENMASCARADO" in guardado
    for archivo in salida.iterdir():
        if archivo.suffix in (".html", ".json", ".md", ".txt"):
            assert NONCE not in archivo.read_text(encoding="utf-8"), archivo.name


def test_analisis_detecta_formularios_y_nonces(sitio, tmp_path):
    salida = tmp_path / "cap"
    cap.main(_argv(sitio, salida))
    analisis = json.loads((salida / "analisis.json").read_text(encoding="utf-8"))
    assert len(analisis["senado_leyes_inicio.html"]["formularios"]) == 2
    assert analisis["camara_listado_estatico.html"]["claves_nonce_en_html"] == ["nonce"]


def test_respeta_robots_txt_y_no_pide_lo_prohibido(tmp_path, monkeypatch):
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    s = SitiosFalsos(robots="User-agent: *\nDisallow: /proyectos-de-ley/\n").start()
    try:
        salida = tmp_path / "cap"
        cap.main(_argv(s, salida))
        manifiesto = {e["nombre"]: e for e in json.loads((salida / "manifiesto.json").read_text(encoding="utf-8"))}
        assert manifiesto["camara_listado_estatico.html"]["estado"] == "error"
        assert s.pedidas("GET", "/proyectos-de-ley/") == 0
    finally:
        s.stop()


def test_tope_de_solicitudes_detiene_la_corrida_y_guarda_lo_capturado(sitio, tmp_path):
    salida = tmp_path / "cap"
    cap.main(_argv(sitio, salida, "--max-solicitudes", "3"))
    manifiesto = json.loads((salida / "manifiesto.json").read_text(encoding="utf-8"))
    assert len([e for e in manifiesto if e["estado"] != "omitido"]) == 3
    assert (salida / "REPORTE.md").exists()


def test_host_que_responde_403_se_marca_bloqueado_y_no_se_insiste(tmp_path):
    class Rechazo(SitiosFalsos):
        def _atender(self, req, metodo):
            self.solicitudes.append((metodo, req.path, req.headers.get("User-Agent", "")))
            if req.path == "/robots.txt":
                return self._enviar(req, 200, "User-agent: *\nDisallow:\n", "text/plain")
            self._enviar(req, 403, "prohibido")

    s = Rechazo().start()
    try:
        salida = tmp_path / "cap"
        codigo = cap.main(_argv(s, salida))
        manifiesto = json.loads((salida / "manifiesto.json").read_text(encoding="utf-8"))
        assert codigo in (0, 1)
        assert sum(1 for m, r, _ in s.solicitudes if r != "/robots.txt") == 1  # solo el primer intento
        assert any(e["estado"] == "omitido" for e in manifiesto)
        assert "rechazaron" in (salida / "REPORTE.md").read_text(encoding="utf-8")
    finally:
        s.stop()


def test_simular_no_toca_la_red(tmp_path, capsys):
    codigo = cap.main(["todo", "--simular", "--salida", str(tmp_path / "x"), "--camara-base", "http://127.0.0.1:1"])
    assert codigo == 0
    assert "[simulación]" in capsys.readouterr().out
    assert not (tmp_path / "x").exists()


def test_registro_get_binario_guarda_bytes_y_hash(sitio, tmp_path):
    f = Fetcher(user_agent="t", delay_seg=0, reintentos=0)
    reg = cap.Registro(tmp_path / "r", f, 5, log=lambda *_: None)
    datos = reg.get("doc.pdf", f"{sitio.url}/docs/texto.pdf", "pdf", binario=True)
    assert datos.startswith(b"%PDF") and (tmp_path / "r" / "doc.pdf").read_bytes() == datos
    assert reg.entradas[0]["sha256"] and reg.n == 1
