"""Flujo completo por HTTP real contra un portal falso local:
scraper → ETL → cambios → resumen diario → documentos → API → captura bajo demanda.

Corre con SQLite (por defecto) o MySQL (TEST_DATABASE_URL), igual que el resto de la suite.
"""

import hashlib
from pathlib import Path

from sqlalchemy import func, select

from app.models import CambioProyecto, Documento, Hito, Proyecto, Sesion
from tasks import descargar_documentos
from tests.e2e.conftest import USER_AGENT
from tests.e2e.portal_falso import TEXTO_PDF


def cuenta(db, modelo) -> int:
    return db.scalar(select(func.count()).select_from(modelo))


def avanzar_portal(portal):
    """Cambios típicos de un día: 001 avanza con ponencia y votación, 002 se archiva, entra 004 y una sesión."""
    p1 = portal.proyecto("001/2026 Senado")
    p1["estado"] = "Aprobado en primer debate en comisión"
    p1["hitos"].append(("Ponencia", "16/10/2026", "Aprobada ponencia para primer debate"))
    p1["votaciones"].append(("Comisión Séptima", "17/10/2026", "12", "3", "1", "Aprobado"))
    portal.proyecto("002/2026 Senado")["estado"] = "Archivado por tránsito de legislatura"
    portal.estado["proyectos"].append(
        {
            "numero": "004/2026 Senado",
            "titulo": "Por la cual se crea el programa de bioeconomía amazónica",
            "estado": "Radicado",
            "comision": "Comisión Quinta",
            "hitos": [("Radicación", "17/10/2026", "Radicado")],
            "votaciones": [],
        }
    )
    portal.estado["sesiones"].append(
        ("plenaria", "Plenaria del Senado", "21 de octubre de 2026 15:00", "Recinto", "/orden/2", "004/2026 Senado")
    )


# ------------------------------------------------------------------------------ ingesta
def test_linea_base_por_http_real(portal, correr, session_factory):
    ej = correr(baseline=True)[0]
    assert (ej.estado, ej.parametros["vistos"], ej.registros_nuevos, ej.error) == ("completada", 3, 3, None)
    with session_factory() as db:
        assert cuenta(db, Proyecto) == 3
        assert cuenta(db, CambioProyecto) == 0  # la carga inicial no genera "cambios"
        assert db.scalar(select(Sesion.en_linea_base)) is True
    assert portal.agentes() == {USER_AGENT}  # se identifica siempre
    assert portal.solicitudes[0][1] == "/robots.txt"  # consulta robots.txt antes que cualquier otra cosa


def test_corrida_repetida_sin_cambios_no_inventa_nada(portal, correr, session_factory, api):
    correr(baseline=True)
    ej = correr()[0]
    assert (ej.parametros["vistos"], ej.registros_nuevos, ej.registros_actualizados) == (3, 0, 0)
    with session_factory() as db:
        assert cuenta(db, CambioProyecto) == 0
    resumen = api.get("/v1/resumen-diario").json()
    assert resumen["sinNovedad"] is True and resumen["cambios"] == []


def test_detecta_cambios_y_reintenta_ante_503(portal, correr, session_factory):
    correr(baseline=True)
    antes = portal.pedidas("/proyectos-de-ley?page=1")
    avanzar_portal(portal)
    portal.fallar_listado(2)

    ej = correr()[0]

    assert (ej.estado, ej.parametros["vistos"], ej.registros_nuevos, ej.registros_actualizados) == (
        "completada",
        4,
        1,
        2,
    )
    assert portal.pedidas("/proyectos-de-ley?page=1") - antes == 3  # 2 × 503 + 1 respuesta buena
    with session_factory() as db:
        cambios = {
            (db.get(Proyecto, c.proyecto_id).numero, c.tipo_cambio) for c in db.scalars(select(CambioProyecto)).all()
        }
        assert ("001/2026 Senado", "cambio_estado") in cambios
        assert ("001/2026 Senado", "hito_nuevo") in cambios
        assert ("002/2026 Senado", "cambio_estado") in cambios
        assert not [c for c in cambios if c[0] == "004/2026 Senado"]  # un proyecto nuevo no es un «cambio»
        assert not [c for c in cambios if c[0] == "003/2026 Senado"]
        voto = db.scalar(select(Hito).where(Hito.votacion_resultado.is_not(None)))
        assert (voto.tipo, voto.instancia, voto.votos_favor, voto.votos_contra, voto.votacion_resultado) == (
            "aprobacion_comision",
            "Comisión Séptima",
            12,
            3,
            "aprobado",
        )


def test_resumen_diario_por_api_y_es_idempotente(portal, correr, api):
    correr(baseline=True)
    avanzar_portal(portal)
    correr()
    resumen = api.get("/v1/resumen-diario").json()
    assert resumen["sinNovedad"] is False and resumen["schemaVersion"] == "1"
    numeros = {c["numero"] for c in resumen["cambios"]}
    assert numeros == {"001/2026 Senado", "002/2026 Senado"}
    assert len(resumen["sesionesNuevas"]) == 1
    assert resumen["sesionesNuevas"][0]["fechaHora"] == "2026-10-21T15:00:00-05:00"  # hora de Bogotá

    correr()  # otra corrida el mismo día, sin cambios en el portal
    de_nuevo = api.get("/v1/resumen-diario").json()
    assert de_nuevo["cambios"] == resumen["cambios"] and de_nuevo["sinNovedad"] is False


def test_alcance_en_tramite_omite_archivados(portal, correr, ajustes, session_factory):
    portal.proyecto("002/2026 Senado")["estado"] = "Archivado"
    ej = correr(baseline=True, settings=ajustes.model_copy(update={"alcance_proyectos": "en_tramite"}))[0]
    assert ej.parametros["vistos"] == 2
    with session_factory() as db:
        assert cuenta(db, Proyecto) == 2


# ------------------------------------------------------------------------------ robots.txt
def test_respeta_robots_disallow(portal, correr):
    portal.estado["robots"] = "User-agent: *\nDisallow: /proyectos-de-ley\n"
    ej = correr(baseline=True)[0]
    assert ej.estado == "fallida" and ej.parametros["vistos"] == 0
    assert "robots.txt" in ej.error
    assert portal.pedidas("/proyectos-de-ley") == 0  # ni una sola solicitud al área vedada


def test_no_raspa_si_robots_txt_no_se_puede_leer(portal, correr):
    portal.estado["robots_status"] = 500
    ej = correr(baseline=True)[0]
    assert ej.estado == "fallida" and ej.parametros["vistos"] == 0
    assert [r for _, r in portal.solicitudes] == ["/robots.txt"]


# ------------------------------------------------------------------------------ documentos y API
def test_documentos_hash_texto_busqueda_y_descarga(portal, correr, session_factory, fuentes, ajustes, crear_cliente):
    correr(baseline=True)
    with session_factory() as db:
        cuenta_docs = descargar_documentos.procesar_pendientes(db, fuentes["senado"].fetcher, ajustes)
        assert cuenta_docs == {"ok": 1, "sin_texto": 0, "error": 0}
        doc = db.scalar(select(Documento).where(Documento.hash_sha256.is_not(None)))
        assert doc.hash_sha256 == hashlib.sha256(portal.pdf).hexdigest()
        assert Path(doc.almacenamiento_uri).read_bytes() == portal.pdf
        assert "cooperativas campesinas" in doc.texto_extraido
        doc_id = doc.id

    api = crear_cliente(fuentes_condiciones_registradas="senado", documentos_dir=ajustes.documentos_dir)
    encontrados = api.get("/v1/proyectos", params={"q": "cooperativas campesinas"}).json()["data"]
    assert [p["numero"] for p in encontrados] == ["001/2026 Senado"]  # la búsqueda cubre el texto del PDF

    archivo = api.get(f"/v1/documentos/{doc_id}/archivo")
    assert archivo.status_code == 200 and archivo.headers["content-type"] == "application/pdf"
    assert archivo.content == portal.pdf
    assert TEXTO_PDF.startswith("Articulo 1")


def test_consultas_de_operador_tras_los_cambios(portal, correr, api):
    correr(baseline=True)
    avanzar_portal(portal)
    correr()

    todos = api.get("/v1/proyectos").json()["data"]
    assert sorted(p["numero"] for p in todos) == [f"00{i}/2026 Senado" for i in (1, 2, 3, 4)]

    comision_id = next(c["id"] for c in api.get("/v1/comisiones").json() if "Séptima" in c["nombre"])
    septima = api.get("/v1/proyectos", params={"comisionId": comision_id}).json()["data"]
    assert sorted(p["numero"] for p in septima) == ["001/2026 Senado", "003/2026 Senado"]

    p1 = next(p for p in todos if p["numero"] == "001/2026 Senado")
    hitos = api.get(f"/v1/proyectos/{p1['id']}/hitos").json()
    assert {x["tipo"] for x in hitos} >= {"radicacion", "aprobacion_comision"}
    assert any(x["votacion"] == {"resultado": "aprobado", "votosFavor": 12, "votosContra": 3} for x in hitos)

    agenda = api.get("/v1/agenda/sesiones", params={"desde": "2026-10-01", "hasta": "2026-12-31"}).json()
    assert [s["fechaHora"] for s in agenda] == ["2026-10-20T09:00:00-05:00", "2026-10-21T15:00:00-05:00"]
    assert api.get("/v1/estado-datos").json()["fuentes"][0]["proyectosEnBase"] == 4


# ------------------------------------------------------------------------------ captura bajo demanda
def test_captura_guarda_con_origen_demanda_y_respeta_la_vigencia(portal, api, session_factory):
    cuerpo = {
        "corporacion": "senado",
        "tipo": "proyecto_ley",
        "numero": "003/2026 Senado",
        "periodoLegislativo": "2026-2027",
    }
    r1 = api.post("/v1/proyectos/captura", json=cuerpo)
    assert r1.status_code == 202
    estado = api.get(r1.headers["location"]).json()
    assert estado["estado"] == "completada"
    p = api.get(f"/v1/proyectos/{estado['proyectoId']}").json()
    assert p["titulo"].startswith("Por medio de la cual se fortalece") and p["origenUltimaCaptura"] == "demanda"
    assert portal.pedidas("003%2F2026") == 1

    r2 = api.post("/v1/proyectos/captura", json=cuerpo)
    assert r2.status_code == 200 and r2.json()["id"] == p["id"]  # dentro de la vigencia: lo guardado
    assert portal.pedidas("003%2F2026") == 1  # el portal no se tocó

    inexistente = {**cuerpo, "numero": "999/2026 Senado"}
    ej = api.post("/v1/proyectos/captura", json=inexistente).json()["ejecucionId"]
    assert api.get(f"/v1/proyectos/captura/{ej}").json()["estado"] == "fallida"
    with session_factory() as db:
        assert cuenta(db, Proyecto) == 1
        assert db.scalar(select(Proyecto.linea_base_programada)) is None  # la captura no toca la línea base
