import datetime as dt

import pytest
from sqlalchemy import select

from app.config import Settings
from app.models import (
    CambioProyecto,
    Documento,
    EjecucionScraping,
    Proyecto,
    RegistroEvento,
    ResumenDiario,
    Sesion,
)
from app.tiempo import ahora_utc, hoy_bogota
from scrapers.fetcher import FuenteNoDisponible
from tasks import alerta_interna, anonimizar_eventos, descargar_documentos, run_programada
from tests import htmlgen as h
from tests.conftest import fuente_senado

L1 = "https://www.senado.gov.co/proyectos-de-ley?page=1"
L2 = "https://www.senado.gov.co/proyectos-de-ley?page=2"
VACIA = "<html><body></body></html>"


def portal(estado1="Radicado", extra_hito=False, detalle2=None):
    """Portal simulado con 2 proyectos."""
    hitos = [("Radicación", "14/10/2026", "Radicado")]
    if extra_hito:
        hitos.append(("Ponencia", "20/10/2026", "Ponencia positiva"))
    return {
        L1: h.pagina_listado(
            h.item_listado("001/2026", "Teletrabajo rural", estado=estado1, href="/p/1"),
            h.item_listado("002/2026", "Reforma", href="/p/2"),
        ),
        L2: VACIA,
        "https://www.senado.gov.co/p/1": h.detalle("Teletrabajo rural", estado1, hitos=hitos),
        "https://www.senado.gov.co/p/2": detalle2 or h.detalle("Reforma", "Radicado"),
        "https://www.senado.gov.co/agenda": h.agenda(
            ("comision", "Comisión Séptima", "20/10/2026 09:00", "Salón", "/odd.pdf", "001/2026")
        ),
    }


def correr(session_factory, settings, paginas, baseline=False, notificar=None):
    fuente, _ = fuente_senado(paginas)
    return run_programada.ejecutar_todo(
        session_factory, {"senado": fuente}, settings, baseline=baseline, notificar=notificar or (lambda m: None)
    )


def test_primera_corrida_es_linea_base_luego_cambios_y_resumen(session_factory, settings):
    ej = correr(session_factory, settings, portal())[0]  # sin --baseline: se detecta sola (primera corrida)
    assert ej.estado == "completada" and ej.parametros["baseline"] is True
    assert ej.parametros["vistos"] == 2 and ej.registros_nuevos == 2
    with session_factory() as db:
        assert db.scalars(select(CambioProyecto)).all() == []  # la carga inicial no inunda el resumen
        assert all(s.en_linea_base for s in db.scalars(select(Sesion)))
        assert db.get(ResumenDiario, hoy_bogota()).sin_novedad is True

    ej2 = correr(session_factory, settings, portal(estado1="Aprobado en primer debate", extra_hito=True))[0]
    assert ej2.estado == "completada" and ej2.parametros["baseline"] is False
    assert ej2.registros_actualizados == 1 and ej2.registros_nuevos == 0
    with session_factory() as db:
        tipos = sorted(c.tipo_cambio for c in db.scalars(select(CambioProyecto)))
        assert tipos == ["cambio_estado", "cambio_etapa", "hito_nuevo"]
        r = db.get(ResumenDiario, hoy_bogota())
        assert r.sin_novedad is False and {c["numero"] for c in r.contenido["cambios"]} == {"001/2026"}


def test_corrida_sin_novedad(session_factory, settings):
    correr(session_factory, settings, portal(), baseline=True)
    correr(session_factory, settings, portal())
    with session_factory() as db:
        assert db.get(ResumenDiario, hoy_bogota()).sin_novedad is True


def test_un_proyecto_fallido_no_detiene_la_corrida(session_factory, settings):
    paginas = portal(detalle2=FuenteNoDisponible("503 persistente"))
    ej = correr(session_factory, settings, paginas, baseline=True)[0]
    assert ej.estado == "completada" and ej.registros_nuevos == 1 and ej.parametros["errores"] >= 1
    assert "002/2026" in ej.error
    with session_factory() as db:
        assert [p.numero for p in db.scalars(select(Proyecto))] == ["001/2026"]


def test_listado_caido_es_fallida(session_factory, settings):
    ej = correr(session_factory, settings, {L1: FuenteNoDisponible("portal caído")})[0]
    assert ej.estado == "fallida" and "listado" in ej.error


def test_cambio_de_html_queda_en_los_parametros_de_la_ejecucion(session_factory, settings):
    ej = correr(session_factory, settings, {L1: "<html><body><div class='rediseno'>x</div></body></html>"})[0]
    assert ej.estado == "fallida"
    assert any("primera página" in p for p in ej.parametros["cambios_html"])


def test_alcance_en_tramite_omite_archivados(session_factory, settings):
    paginas = portal()
    paginas[L1] = h.pagina_listado(
        h.item_listado("001/2026", "Vigente", href="/p/1"),
        h.item_listado("002/2026", "Cerrado", estado="Archivado", href="/p/2"),
    )
    ej = correr(session_factory, settings.model_copy(update={"alcance_proyectos": "en_tramite"}), paginas)[0]
    assert ej.parametros["vistos"] == 1 and ej.parametros["alcance"] == "en_tramite"


def test_main_no_corre_en_festivo_ni_fin_de_semana(monkeypatch):
    monkeypatch.setattr(run_programada, "hoy_bogota", lambda: dt.date(2026, 11, 2))  # lunes festivo (D13-19)
    monkeypatch.setattr(run_programada, "construir_fuentes", lambda *a, **k: pytest.fail("no debía correr"))
    assert run_programada.main([]) == 0
    monkeypatch.setattr(run_programada, "hoy_bogota", lambda: dt.date(2026, 10, 17))  # sábado
    assert run_programada.main([]) == 0


# ------------------------------------------------------------------ alerta interna (RF-ALT-06)
def _ejecucion(db, dias_atras, estado):
    t = ahora_utc() - dt.timedelta(days=dias_atras)
    db.add(
        EjecucionScraping(
            objetivo="proyectos",
            disparador="programado",
            estado=estado,
            iniciada_at=t,
            finalizada_at=t,
            parametros={"fuente": "senado"},
        )
    )


def test_alerta_si_falla_dos_dias_seguidos(db):
    _ejecucion(db, 1, "fallida")
    _ejecucion(db, 0, "fallida")
    db.commit()
    assert "dos días" in alerta_interna.evaluar_fuente(db, "senado", hoy_bogota())


def test_no_alerta_con_un_solo_dia_de_error_o_si_hubo_exito(db):
    _ejecucion(db, 1, "completada")
    _ejecucion(db, 0, "fallida")
    db.commit()
    assert alerta_interna.evaluar_fuente(db, "senado", hoy_bogota()) is None
    assert alerta_interna.evaluar_fuente(db, "camara", hoy_bogota()) is None  # fuente sin ejecuciones


def test_dias_habiles_desde_descuenta_festivos():
    viernes, lunes, martes = dt.date(2026, 10, 9), dt.date(2026, 10, 12), dt.date(2026, 10, 13)
    assert alerta_interna.dias_habiles_desde(viernes, lunes) == 0  # 12-oct-2026 es festivo (Día de la Raza)
    assert alerta_interna.dias_habiles_desde(viernes, martes) == 1
    assert alerta_interna.dias_habiles_desde(dt.date(2026, 10, 14), dt.date(2026, 10, 16)) == 2


def test_la_corrida_notifica(session_factory, settings):
    mensajes = []
    for _ in range(2):
        with session_factory() as db:
            _ejecucion(db, 1, "fallida")
            db.commit()
    correr(session_factory, settings, {L1: FuenteNoDisponible("caído")}, notificar=mensajes.append)
    assert mensajes and "senado" in mensajes[0]


# ------------------------------------------------------------------ anonimización de la IP a 30 días (D13-15)
def test_anonimiza_solo_la_ip_de_eventos_de_mas_de_30_dias(db):
    ahora = ahora_utc()
    for dias in (45, 31, 29, 1):
        db.add(
            RegistroEvento(
                ocurrido_at=ahora - dt.timedelta(days=dias),
                accion="GET /v1/x",
                objeto="/v1/x",
                ip="1.2.3.4",
                resultado="ok 200",
            )
        )
    db.commit()
    assert anonimizar_eventos.anonimizar(db, ahora=ahora, dias=30) == 2
    eventos = db.scalars(select(RegistroEvento).order_by(RegistroEvento.ocurrido_at)).all()
    assert len(eventos) == 4  # el registro se conserva (D13-15)
    assert [e.ip for e in eventos] == [None, None, "1.2.3.4", "1.2.3.4"]
    assert anonimizar_eventos.anonimizar(db, ahora=ahora, dias=30) == 0  # idempotente


# ------------------------------------------------------------------ documentos
def nuevo_proyecto(db) -> Proyecto:
    p = Proyecto(corporacion_origen="senado", tipo="proyecto_ley", numero="001/2026", periodo_legislativo="2026-2027")
    p.titulo = "T"
    db.add(p)
    db.flush()
    return p


def pdf_con_texto(texto: str) -> bytes:
    flujo = f"BT /F1 12 Tf 20 100 Td ({texto}) Tj ET"
    objs = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R "
        "/Resources << /Font << /F1 5 0 R >> >> >>",
        f"<< /Length {len(flujo)} >>\nstream\n{flujo}\nendstream",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out, offsets = b"%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n{o}\nendobj\n".encode()
    xref = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode()
    for off in offsets:
        out += f"{off:010d} 00000 n \n".encode()
    out += f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF".encode()
    return out


class FetcherBinario:
    def __init__(self, archivos):
        self.archivos = archivos

    def get(self, url, *, binario=False, max_bytes=None):
        v = self.archivos[url]
        if isinstance(v, Exception):
            raise v
        return v


def test_descarga_documentos_con_texto_hash_y_estados(db, settings):
    p = nuevo_proyecto(db)
    pdf = pdf_con_texto("Exposicion de motivos del proyecto")
    for url in ("https://x.test/a.pdf", "https://x.test/b.bin", "https://x.test/c.pdf"):
        db.add(Documento(proyecto_id=p.id, tipo="texto_radicado", url_origen=url))
    db.commit()
    fetcher = FetcherBinario(
        {
            "https://x.test/a.pdf": pdf,
            "https://x.test/b.bin": b"no es pdf",
            "https://x.test/c.pdf": FuenteNoDisponible("404"),
        }
    )
    cuenta = descargar_documentos.procesar_pendientes(db, fetcher, settings)
    assert cuenta == {"ok": 1, "sin_texto": 1, "error": 1}
    por_url = {d.url_origen: d for d in db.scalars(select(Documento))}
    a, b, c = (por_url[f"https://x.test/{n}"] for n in ("a.pdf", "b.bin", "c.pdf"))
    assert "Exposicion de motivos" in a.texto_extraido and len(a.hash_sha256) == 64 and a.almacenamiento_uri
    assert b.hash_sha256 and b.texto_extraido is None  # copia y hash, sin texto
    assert c.hash_sha256 is None and c.almacenamiento_uri is None  # sigue pendiente: se reintenta en la próxima
    # Los ya procesados no se vuelven a descargar; el fallido sí se reintenta.
    assert descargar_documentos.procesar_pendientes(db, fetcher, settings) == {"ok": 0, "sin_texto": 0, "error": 1}


def test_tope_de_documentos_por_corrida(db, settings):
    p = nuevo_proyecto(db)
    for i in range(5):
        db.add(Documento(proyecto_id=p.id, tipo="texto_radicado", url_origen=f"https://x.test/{i}.bin"))
    db.commit()
    fetcher = FetcherBinario({f"https://x.test/{i}.bin": b"x" for i in range(5)})
    cfg = Settings(**{**settings.model_dump(), "documentos_max_por_corrida": 2})
    assert sum(descargar_documentos.procesar_pendientes(db, fetcher, cfg).values()) == 2


def test_main_sin_fuentes_habilitadas_devuelve_error(monkeypatch):
    monkeypatch.setattr(run_programada, "construir_fuentes", lambda *a, **k: {})
    assert run_programada.main([]) == 2


@pytest.mark.parametrize("env,permitir,esperadas", [("prod", False, 0), ("prod", True, 2), ("dev", False, 2)])
def test_fuentes_no_verificadas_solo_se_habilitan_fuera_de_produccion(settings, env, permitir, esperadas):
    from scrapers.fuentes import construir_fuentes

    cfg = settings.model_copy(update={"app_env": env})
    assert len(construir_fuentes(cfg, permitir_no_verificado=permitir)) == esperadas
