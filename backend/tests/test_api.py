import datetime as dt

import pytest
from sqlalchemy import select

from app import etl, resumen
from app.models import Documento, EjecucionScraping, Proyecto, RegistroEvento
from app.tiempo import hoy_bogota
from scrapers.fetcher import FuenteNoDisponible
from scrapers.modelos import RegistroDocumento, RegistroHito, RegistroProyecto, RegistroSesion, RegistroVotacion
from tests import htmlgen as h
from tests.conftest import fuente_senado

F = dt.date(2026, 10, 14)
URL_DETALLE = "https://www.senado.gov.co/proyectos-de-ley/001%2F2026"


def proyecto(
    numero, titulo, camara="senado", estado="Radicado", codigo="radicado", comision="Comisión Séptima", **extra
):
    extra.setdefault("fecha_radicacion", F)
    extra.setdefault("legislatura", "2026-2027")
    return RegistroProyecto(
        camara=camara,
        numero=numero,
        titulo=titulo,
        estado=estado,
        estado_codigo=codigo,
        comision=comision,
        url_fuente=f"https://x.test/{numero}",
        **extra,
    )


def cargar(db, reg, origen="programada"):
    e = EjecucionScraping(objetivo="proyectos", disparador="programado", estado="completada")
    db.add(e)
    db.flush()
    res = etl.upsert_proyecto(db, reg, ejecucion=e, origen=origen)
    db.commit()
    return res.proyecto.id


@pytest.fixture
def datos(session_factory):
    with session_factory() as db:
        ids = {}
        ids["uno"] = cargar(
            db,
            proyecto(
                "001/2026",
                "Teletrabajo rural",
                autores=["H.S. Ana Pérez"],
                hitos=[RegistroHito(tipo="Radicación", fecha=F, descripcion="Radicado")],
                votaciones=[
                    RegistroVotacion(
                        instancia="Comisión Séptima", fecha=F, a_favor=12, en_contra=3, resultado="Aprobado"
                    )
                ],
                documentos=[RegistroDocumento(url="https://x.test/t.pdf", titulo="Texto radicado", tipo="texto")],
            ),
        )
        ids["dos"] = cargar(
            db,
            proyecto(
                "002/2025",
                "Reforma tributaria territorial",
                camara="camara",
                comision="Comisión Tercera",
                fecha_radicacion=dt.date(2025, 8, 1),
                legislatura="2025-2026",
                estado="Archivado",
                codigo="archivado",
            ),
        )
        etl.upsert_sesion(
            db,
            RegistroSesion(
                camara="senado",
                tipo="comisión",
                comision="Comisión Séptima",
                fecha_hora=dt.datetime.combine(hoy_bogota() + dt.timedelta(days=2), dt.time(9, 0)),
                proyectos_numeros=["001/2026"],
            ),
            baseline=False,
        )
        doc = db.scalars(select(Documento)).one()
        doc.texto_extraido = "El presente proyecto regula el teletrabajo en zonas rurales"
        db.commit()
        resumen.generar_y_guardar(db, hoy_bogota())
    return ids


def test_busqueda_y_filtros(client, datos):
    r = client.get("/v1/proyectos").json()
    assert r["meta"] == {"pagina": 1, "tamanoPagina": 25, "total": 2}
    assert r["data"][0]["numero"] == "001/2026" and r["data"][0]["corporacionOrigen"] == "senado"
    assert client.get("/v1/proyectos?q=tributaria").json()["meta"]["total"] == 1
    assert client.get("/v1/proyectos?q=zonas rurales").json()["data"][0]["id"] == datos["uno"]  # texto de documento
    assert client.get("/v1/proyectos?corporacion=camara").json()["data"][0]["numero"] == "002/2025"
    assert client.get("/v1/proyectos?numero=001").json()["meta"]["total"] == 1
    assert client.get("/v1/proyectos?radicadoDesde=2026-01-01").json()["meta"]["total"] == 1
    assert client.get("/v1/proyectos?radicadoHasta=2025-12-31").json()["meta"]["total"] == 1
    assert client.get("/v1/proyectos?tipo=proyecto_acto_legislativo").json()["meta"]["total"] == 0
    assert client.get("/v1/proyectos?q=%25%25").json()["meta"]["total"] == 0  # el % no actúa como comodín
    pag = client.get("/v1/proyectos?tamanoPagina=1&pagina=2").json()
    assert pag["data"][0]["numero"] == "002/2025" and pag["meta"]["total"] == 2
    comision_id = next(c["id"] for c in client.get("/v1/comisiones").json() if "Tercera" in c["nombre"])
    assert client.get(f"/v1/proyectos?comisionId={comision_id}").json()["meta"]["total"] == 1


def test_parametros_invalidos_son_problem_json(client, datos):
    for url in ("/v1/proyectos?tamanoPagina=500", "/v1/proyectos?corporacion=otra", "/v1/proyectos?q=a"):
        r = client.get(url)
        assert r.status_code == 422 and r.headers["content-type"].startswith("application/problem+json")
        assert r.json()["status"] == 422 and r.json()["title"]
    assert client.get("/v1/proyectos/no-existe").status_code == 404
    assert client.get("/v1/proyectos/no-existe").json()["status"] == 404


def test_detalle_estado_documentos_hitos(client, datos):
    pid = datos["uno"]
    d = client.get(f"/v1/proyectos/{pid}").json()
    assert d["titulo"] == "Teletrabajo rural" and d["comision"] == "Comisión Séptima"
    assert d["periodoLegislativo"] == "2026-2027" and d["origenUltimaCaptura"] == "programada"
    assert d["ultimaCapturaAt"].endswith("-05:00")
    assert d["participantes"] == [{"nombre": "H.S. Ana Pérez", "tipo": "congresista", "bancada": None, "rol": "autor"}]
    assert client.get(f"/v1/proyectos/{pid}/estado").json()["estadoActual"] == "Radicado"
    docs = client.get(f"/v1/proyectos/{pid}/documentos").json()
    assert len(docs) == 1 and docs[0]["urlDescarga"] is None and docs[0]["urlOrigen"] == "https://x.test/t.pdf"
    hitos = client.get(f"/v1/proyectos/{pid}/hitos").json()
    assert {x["tipo"]: x["descripcion"] for x in hitos}["radicacion"] == "Radicado"
    aprobacion = client.get(f"/v1/proyectos/{pid}/hitos?tipo=aprobacion_comision").json()
    assert aprobacion[0]["votacion"] == {"resultado": "aprobado", "votosFavor": 12, "votosContra": 3}
    assert client.get(f"/v1/proyectos/{pid}/hitos?tipo=sancion").json() == []


def test_descarga_de_documento_solo_con_condiciones_registradas(
    crear_cliente, datos, session_factory, tmp_path, settings
):
    raiz = tmp_path / "docs"
    raiz.mkdir()
    archivo = raiz / "a.pdf"
    archivo.write_bytes(b"%PDF-1.4 prueba")
    fuera = tmp_path / "secreto.txt"
    fuera.write_text("no debe salir")
    with session_factory() as db:
        doc = db.scalars(select(Documento)).one()
        doc.almacenamiento_uri = str(archivo)
        db.commit()
        doc_id = doc.id
    cerrado = crear_cliente()
    assert cerrado.get(f"/v1/documentos/{doc_id}/archivo").status_code == 403  # D13-16: sin condiciones registradas
    assert cerrado.get(f"/v1/proyectos/{datos['uno']}/documentos").json()[0]["urlDescarga"] is None

    abierto = crear_cliente(fuentes_condiciones_registradas="senado")
    r = abierto.get(f"/v1/documentos/{doc_id}/archivo")
    assert r.status_code == 200 and r.content.startswith(b"%PDF")
    assert abierto.get(f"/v1/proyectos/{datos['uno']}/documentos").json()[0]["urlDescarga"].endswith("/archivo")
    with session_factory() as db:
        db.scalars(select(Documento)).one().almacenamiento_uri = str(fuera)
        db.commit()
    assert abierto.get(f"/v1/documentos/{doc_id}/archivo").status_code == 404  # fuera de documentos_dir
    assert abierto.get("/v1/documentos/no-existe/archivo").status_code == 404


def test_exportacion_por_fuente(crear_cliente, datos):
    cerrado = crear_cliente()
    assert cerrado.get("/v1/proyectos/export").status_code == 403
    abierto = crear_cliente(fuentes_condiciones_registradas="senado")
    assert [p["numero"] for p in abierto.get("/v1/proyectos/export").json()] == ["001/2026"]
    assert abierto.get("/v1/proyectos/export?corporacion=camara").status_code == 403
    assert abierto.get("/v1/proyectos/export?ano=2026").json()[0]["corporacionOrigen"] == "senado"
    assert "attachment" in abierto.get("/v1/proyectos/export").headers["content-disposition"]
    assert abierto.get("/v1/proyectos/export?formato=csv").status_code == 422  # beta: solo JSON


def test_agenda(client, datos):
    s = client.get("/v1/agenda/sesiones").json()
    assert len(s) == 1 and s[0]["proyectoIds"] == [datos["uno"]] and s[0]["fechaHora"].endswith("T09:00:00-05:00")
    assert s[0]["tipo"] == "comision" and s[0]["comision"] == "Comisión Séptima"
    assert client.get("/v1/agenda/sesiones?corporacion=camara").json() == []
    assert client.get(f"/v1/agenda/sesiones?proyectoId={datos['uno']}").json()[0]["id"] == s[0]["id"]
    assert client.get("/v1/agenda/sesiones?desde=2026-12-01&hasta=2026-11-01").status_code == 422


def test_resumen_diario_json(client, datos):
    r = client.get("/v1/resumen-diario")
    assert r.status_code == 200 and r.json()["schemaVersion"] == "1" and r.json()["fecha"] == hoy_bogota().isoformat()
    assert r.json()["cambios"] == [] and len(r.json()["sesionesNuevas"]) == 1 and r.json()["sinNovedad"] is False
    assert client.get(f"/v1/resumen-diario?fecha={hoy_bogota()}").json() == r.json()
    assert client.get("/v1/resumen-diario?fecha=2020-01-01").status_code == 404
    assert client.get("/v1/resumen-diario?fecha=no-es-fecha").status_code == 422


def test_resumen_diario_vacio_da_404(client):
    assert client.get("/v1/resumen-diario").status_code == 404


def test_estado_de_los_datos_y_comisiones(client, datos):
    e = client.get("/v1/estado-datos").json()
    assert {f["fuente"]: f["proyectosEnBase"] for f in e["fuentes"]} == {"senado": 1, "camara": 1}
    assert e["ultimoResumenDiario"] == hoy_bogota().isoformat()
    assert len(client.get("/v1/comisiones").json()) == 2


# ------------------------------------------------------------------ límite de solicitudes y registro de eventos
def test_limite_por_ip_responde_429_con_retry_after(crear_cliente, datos):
    c = crear_cliente(rate_limit_general_por_min=3)
    codigos = [c.get("/v1/proyectos").status_code for _ in range(5)]
    assert codigos == [200, 200, 200, 429, 429]
    r = c.get("/v1/proyectos")
    assert int(r.headers["Retry-After"]) >= 1 and r.headers["content-type"].startswith("application/problem+json")
    assert c.get("/health").status_code == 200  # el monitor externo no se limita


def test_el_limite_es_por_ip_y_xff_solo_cuenta_si_el_proxy_es_de_confianza(crear_cliente, datos):
    c = crear_cliente(rate_limit_general_por_min=2)  # sin proxies de confianza: XFF se ignora
    for ip in ("1.1.1.1", "2.2.2.2", "3.3.3.3"):
        r = c.get("/v1/proyectos", headers={"X-Forwarded-For": ip})
    assert r.status_code == 429  # falsear XFF no evade el límite

    c2 = crear_cliente(rate_limit_general_por_min=1, trusted_proxies="testclient")
    assert c2.get("/v1/proyectos", headers={"X-Forwarded-For": "1.1.1.1"}).status_code == 200
    assert c2.get("/v1/proyectos", headers={"X-Forwarded-For": "2.2.2.2"}).status_code == 200  # otra IP real
    assert c2.get("/v1/proyectos", headers={"X-Forwarded-For": "1.1.1.1"}).status_code == 429


def test_limites_por_alcance(crear_cliente, datos):
    c = crear_cliente(rate_limit_costoso_por_min=1, fuentes_condiciones_registradas="senado")
    assert c.get("/v1/proyectos/export").status_code == 200
    assert c.get("/v1/proyectos/export").status_code == 429
    assert c.get("/v1/proyectos").status_code == 200  # el alcance general no se afecta


def test_registro_de_eventos_sin_cadena_de_consulta(crear_cliente, session_factory, datos):
    c = crear_cliente(rate_limit_general_por_min=1)
    c.get("/v1/proyectos?q=busqueda-privada")
    c.get("/v1/proyectos?q=otra")  # 429
    c.get("/health")
    with session_factory() as db:
        eventos = db.scalars(select(RegistroEvento).order_by(RegistroEvento.id)).all()
    assert [(e.accion, e.resultado) for e in eventos] == [
        ("GET /v1/proyectos", "ok 200"),
        ("GET /v1/proyectos", "limitado 429"),
    ]
    assert all(e.ip == "testclient" and "busqueda" not in e.objeto for e in eventos)


# ------------------------------------------------------------------ captura bajo demanda (asíncrona)
CUERPO = {"corporacion": "senado", "tipo": "proyecto_ley", "numero": "001/2026", "periodoLegislativo": "2026-2027"}


def con_portal(crear_cliente, paginas, **cambios):
    fuente, fetcher = fuente_senado(paginas)
    return crear_cliente(fuentes={"senado": fuente}, **cambios), fetcher


def test_captura_nueva_responde_202_y_se_consulta_el_estado(crear_cliente, session_factory):
    c, fetcher = con_portal(crear_cliente, {URL_DETALLE: h.detalle("Título en el portal", "Radicado")})
    r = c.post("/v1/proyectos/captura", json=CUERPO)
    assert r.status_code == 202
    ejecucion = r.json()["ejecucionId"]
    assert r.headers["location"] == f"/v1/proyectos/captura/{ejecucion}"
    estado = c.get(r.headers["location"]).json()  # el ejecutor de pruebas corre en el mismo hilo
    assert estado["estado"] == "completada" and estado["proyectoId"]
    p = c.get(f"/v1/proyectos/{estado['proyectoId']}").json()
    assert p["titulo"] == "Título en el portal" and p["origenUltimaCaptura"] == "demanda"
    with session_factory() as db:
        assert db.scalars(select(Proyecto)).one().linea_base_programada is None  # no toca la línea base (H-35)
    assert len(fetcher.pedidas) == 1


def test_captura_vigente_devuelve_lo_guardado_sin_ir_al_portal(crear_cliente, session_factory):
    with session_factory() as db:
        cargar(db, proyecto("001/2026", "Cargado por la tarea programada"))
    c, fetcher = con_portal(crear_cliente, {URL_DETALLE: h.detalle("Visto en el portal", "Radicado")})
    r = c.post("/v1/proyectos/captura", json=CUERPO)
    assert r.status_code == 200 and r.json()["titulo"] == "Cargado por la tarea programada"
    assert fetcher.pedidas == []  # una captura no reemplaza datos recientes de la programada


def test_captura_vencida_actualiza_con_origen_demanda(crear_cliente, session_factory):
    with session_factory() as db:
        pid = cargar(db, proyecto("001/2026", "Cargado por la tarea programada"))
        db.get(Proyecto, pid).ultima_captura_at = dt.datetime(2026, 1, 1, tzinfo=dt.timezone.utc)
        db.commit()
    c, fetcher = con_portal(crear_cliente, {URL_DETALLE: h.detalle("Visto en el portal", "Con ponencia")})
    r = c.post("/v1/proyectos/captura", json=CUERPO)
    assert r.status_code == 202 and len(fetcher.pedidas) == 1
    p = c.get(f"/v1/proyectos/{pid}").json()
    assert p["estadoActual"] == "Con ponencia" and p["origenUltimaCaptura"] == "demanda"


def test_captura_errores(crear_cliente):
    c = crear_cliente(fuentes={})
    assert c.post("/v1/proyectos/captura", json=CUERPO).status_code == 503
    malo = {**CUERPO, "periodoLegislativo": "2026"}
    assert c.post("/v1/proyectos/captura", json=malo).status_code == 422
    assert c.post("/v1/proyectos/captura", json={**CUERPO, "corporacion": "otra"}).status_code == 422
    assert c.post("/v1/proyectos/captura", json={**CUERPO, "numero": ""}).status_code == 422

    c2, _ = con_portal(crear_cliente, {URL_DETALLE: FuenteNoDisponible("caído")})
    ej = c2.post("/v1/proyectos/captura", json=CUERPO).json()["ejecucionId"]
    estado = c2.get(f"/v1/proyectos/captura/{ej}").json()
    assert estado["estado"] == "fallida" and "no respondió" in estado["mensaje"] and "caído" not in estado["mensaje"]

    c3, _ = con_portal(crear_cliente, {})
    ej = c3.post("/v1/proyectos/captura", json=CUERPO).json()["ejecucionId"]
    estado = c3.get(f"/v1/proyectos/captura/{ej}").json()
    assert estado["estado"] == "fallida" and "no tiene un proyecto" in estado["mensaje"]
    assert c3.get("/v1/proyectos/captura/no-existe").status_code == 404


def test_captura_con_cola_llena_responde_503_con_retry_after(crear_cliente):
    c, _ = con_portal(crear_cliente, {}, captura_max_en_cola=1)
    c.app.state.captura._pendientes = 1  # simula una captura ya en curso
    r = c.post("/v1/proyectos/captura", json=CUERPO)
    assert r.status_code == 503 and r.headers["Retry-After"] == "10"


def test_captura_tiene_limite_propio(crear_cliente):
    c, _ = con_portal(crear_cliente, {}, rate_limit_captura_por_min=1)
    c.post("/v1/proyectos/captura", json=CUERPO)
    assert c.post("/v1/proyectos/captura", json={**CUERPO, "numero": "2/2026"}).status_code == 429


def test_captura_huerfana_se_marca_fallida_al_arrancar(crear_cliente, session_factory):
    with session_factory() as db:
        db.add(EjecucionScraping(id="x" * 36, objetivo="captura_proyecto", disparador="demanda", estado="en_curso"))
        db.commit()
    with crear_cliente():  # el arranque ejecuta recuperar_huerfanas()
        pass
    with session_factory() as db:
        e = db.get(EjecucionScraping, "x" * 36)
        assert e.estado == "fallida" and e.parametros["mensaje"]


def test_health_y_openapi(client):
    assert client.get("/health").json() == {"status": "ok", "db": True, "cache": True}
    rutas = client.get("/openapi.json").json()["paths"]
    for esperada in (
        "/v1/proyectos",
        "/v1/proyectos/export",
        "/v1/proyectos/captura",
        "/v1/proyectos/captura/{ejecucion_id}",
        "/v1/proyectos/{proyecto_id}",
        "/v1/proyectos/{proyecto_id}/estado",
        "/v1/proyectos/{proyecto_id}/documentos",
        "/v1/proyectos/{proyecto_id}/hitos",
        "/v1/resumen-diario",
        "/v1/agenda/sesiones",
    ):
        assert esperada in rutas
    assert client.get("/docs").status_code == 200
    # D13-17: ninguna ruta /admin; la beta no tiene cuentas ni alertas.
    assert not [r for r in rutas if any(x in r for x in ("admin", "login", "usuario", "suscrip", "alerta"))]
