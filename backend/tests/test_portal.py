import datetime as dt

from scrapers.fetcher import NoEncontrado
from scrapers.modelos import parse_entero, parse_fecha, parse_fecha_hora
from tests import htmlgen as h
from tests.conftest import fuente_senado


def test_parse_fecha_formatos():
    assert parse_fecha("2026-10-14") == dt.date(2026, 10, 14)
    assert parse_fecha("14/10/2026") == dt.date(2026, 10, 14)
    assert parse_fecha("14-10-2026") == dt.date(2026, 10, 14)
    assert parse_fecha("14 de octubre de 2026") == dt.date(2026, 10, 14)
    assert parse_fecha("3 de Septiembre 2026") == dt.date(2026, 9, 3)
    assert parse_fecha("31/02/2026") is None
    assert parse_fecha("sin fecha") is None
    assert parse_fecha(None) is None
    assert parse_fecha_hora("14/10/2026 09:30") == dt.datetime(2026, 10, 14, 9, 30)
    assert parse_entero("1.234 votos") == 1234


def test_listado_extrae_campos_y_normaliza():
    fuente, _ = fuente_senado({})
    html = h.pagina_listado(
        h.item_listado("001/2026 Senado", "Teletrabajo rural", autores=("H.S. Ana Pérez", "H.S. Luis Gómez")),
        h.item_listado(
            "002/2026 Senado", "Reforma", estado="Archivado por tránsito de legislatura", tipo="Acto legislativo"
        ),
    )
    pagina = fuente.parsear_listado(html, pagina=1)
    assert pagina.problemas == []
    a, b = pagina.registros
    assert a.numero == "001/2026 Senado" and a.estado_codigo == "radicado" and a.en_tramite
    assert a.autores == ["H.S. Ana Pérez", "H.S. Luis Gómez"]
    assert a.fecha_radicacion == dt.date(2026, 10, 14)
    assert a.url_detalle == "https://www.senado.gov.co/proyectos-de-ley/001-2026"
    assert b.tipo_proyecto == "acto_legislativo" and b.estado_codigo == "archivado" and not b.en_tramite


def test_selectores_de_respaldo():
    fuente, _ = fuente_senado({})
    html = """<html><body><article class="proyecto"><span class="num">010/2026 Senado</span>
    <h3>Título con selector alterno</h3></article></body></html>"""
    pagina = fuente.parsear_listado(html, pagina=1)
    assert [r.numero for r in pagina.registros] == ["010/2026 Senado"]
    assert pagina.registros[0].titulo == "Título con selector alterno"


def test_cambio_de_estructura_se_detecta():
    fuente, _ = fuente_senado({})
    vacia = fuente.parsear_listado("<html><body><div class='nuevo-diseno'>x</div></body></html>", pagina=1)
    assert vacia.items_encontrados == 0 and vacia.problemas
    rotos = h.pagina_listado(*['<div class="proyecto-item"><span class="otra-clase">x</span></div>' for _ in range(3)])
    assert fuente.parsear_listado(rotos, pagina=1).problemas
    # Una página vacía que no es la primera es el fin normal del listado, no un problema.
    assert fuente.parsear_listado("<html></html>", pagina=4).problemas == []


def test_detalle_hitos_votaciones_documentos():
    fuente, _ = fuente_senado({})
    base = fuente.parsear_listado(h.pagina_listado(h.item_listado("001/2026 Senado", "T")), 1).registros[0]
    html = h.detalle(
        "Teletrabajo rural",
        "Aprobado en primer debate en comisión",
        hitos=[("Radicación", "14/10/2026", "Radicado en Secretaría"), ("Ponencia", "2026-10-20", "Ponencia positiva")],
        votaciones=[("Comisión Séptima", "2026-11-05", "12", "3", "0", "Aprobado")],
        documentos=[("/docs/texto.pdf", "Texto radicado", "texto_radicado")],
    )
    d = fuente.parsear_detalle(html, base)
    assert d.estado_codigo == "aprobado_primer_debate"
    assert [x.descripcion for x in d.hitos] == ["Radicado en Secretaría", "Ponencia positiva"]
    assert d.hitos[1].fecha == dt.date(2026, 10, 20)
    v = d.votaciones[0]
    assert (v.a_favor, v.en_contra, v.abstenciones, v.resultado) == (12, 3, 0, "Aprobado")
    assert d.documentos[0].url == "https://www.senado.gov.co/docs/texto.pdf"


def test_listar_pagina_hasta_vacia():
    p1 = h.pagina_listado(h.item_listado("001/2026 Senado", "Uno"), h.item_listado("002/2026 Senado", "Dos"))
    fuente, fetcher = fuente_senado(
        {
            "https://www.senado.gov.co/proyectos-de-ley?page=1": p1,
            "https://www.senado.gov.co/proyectos-de-ley?page=2": "<html><body></body></html>",
        }
    )
    paginas = list(fuente.listar())
    assert [len(p.registros) for p in paginas] == [2, 0]
    assert len(fetcher.pedidas) == 2


def test_captura_por_numero_y_404():
    html = h.detalle("Proyecto capturado", "Radicado")
    fuente, _ = fuente_senado({"https://www.senado.gov.co/proyectos-de-ley/001%2F2026": html})
    reg = fuente.capturar("001/2026")
    assert reg is not None and reg.titulo == "Proyecto capturado" and reg.camara == "senado"
    assert fuente.capturar("999/2026") is None  # 404 del portal


def test_agenda():
    fuente, _ = fuente_senado({})
    html = h.agenda(
        (
            "comision",
            "Comisión Séptima",
            "20/10/2026 09:00",
            "Salón Boyacá",
            "/odd/1.pdf",
            "001/2026 Senado; 002/2026 Senado",
        )
    )
    s = fuente.parsear_agenda(html)[0]
    assert s.fecha_hora == dt.datetime(2026, 10, 20, 9, 0)
    assert s.proyectos_numeros == ["001/2026 Senado", "002/2026 Senado"]
    assert s.orden_del_dia_url == "https://www.senado.gov.co/odd/1.pdf"


def test_noencontrado_es_subclase_de_fuente_no_disponible():
    from scrapers.fetcher import FuenteNoDisponible

    assert issubclass(NoEncontrado, FuenteNoDisponible)
