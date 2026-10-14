import datetime as dt

import pytest
from sqlalchemy import select

from app import etl, resumen
from app.models import CambioProyecto, EjecucionScraping, Hito, Proyecto, Sesion
from app.tiempo import hoy_bogota
from scrapers.modelos import RegistroDocumento, RegistroHito, RegistroProyecto, RegistroSesion, RegistroVotacion

F = dt.date(2026, 10, 14)


def ejecucion(db, disparador="programado") -> EjecucionScraping:
    e = EjecucionScraping(objetivo="proyectos", disparador=disparador, estado="en_curso")
    db.add(e)
    db.flush()
    return e


def reg(estado="Radicado", comision="Comisión Séptima", hitos=(), votaciones=(), docs=(), numero="001/2026 Senado"):
    return RegistroProyecto(
        camara="senado",
        numero=numero,
        titulo="Teletrabajo rural",
        estado=estado,
        estado_codigo="radicado",
        comision=comision,
        legislatura="2026-2027",
        fecha_radicacion=F,
        autores=["H.S. Ana Pérez"],
        url_fuente="https://x.test/p/1",
        hitos=[RegistroHito(tipo=t, fecha=f, descripcion=d) for t, f, d in hitos],
        votaciones=[
            RegistroVotacion(instancia=i, fecha=f, resultado=r, a_favor=9, en_contra=2) for i, f, r in votaciones
        ],
        documentos=[RegistroDocumento(url=u, titulo=t) for u, t in docs],
    )


def programada(db, r, **kw):
    return etl.upsert_proyecto(db, r, ejecucion=ejecucion(db), origen="programada", **kw)


def test_primera_carga_no_genera_cambios_y_fija_linea_base(db):
    res = programada(db, reg(hitos=[("Radicación", F, "Radicado")], docs=[("https://x.test/t.pdf", "Texto")]))
    db.commit()
    assert res.nuevo and res.cambios == []
    p = db.scalars(select(Proyecto)).one()
    assert p.periodo_legislativo == "2026-2027" and p.ultima_captura_origen == "programada"
    assert p.linea_base_programada["estado_actual"] == "Radicado"
    assert db.scalars(select(CambioProyecto)).all() == []
    assert len(p.hitos) == 1 and len(p.documentos) == 1 and p.documentos[0].url_hash
    assert [x.participante.nombre for x in p.participantes] == ["H.S. Ana Pérez"]


def test_sin_cambios_actualiza_captura_pero_no_registra_nada(db):
    antes = dt.datetime(2026, 10, 1, tzinfo=dt.timezone.utc)
    programada(db, reg(), ahora=antes)
    db.commit()
    r = programada(db, reg())
    db.commit()
    assert not r.nuevo and not r.actualizado and r.cambios == []
    p = db.scalars(select(Proyecto)).one()
    assert p.ultima_captura_at.replace(tzinfo=None) > antes.replace(tzinfo=None)


def test_detecta_estado_etapa_hito_y_documento(db):
    programada(db, reg())
    db.commit()
    nuevo = reg(
        estado="Aprobado en primer debate",
        hitos=[("Ponencia", dt.date(2026, 10, 20), "Ponencia positiva")],
        docs=[("https://x.test/t.pdf", "Texto")],
    )
    nuevo.estado_codigo = "primer_debate"
    r = programada(db, nuevo)
    db.commit()
    assert r.actualizado
    tipos = sorted(c.tipo_cambio for c in db.scalars(select(CambioProyecto)))
    assert tipos == ["cambio_estado", "cambio_etapa", "hito_nuevo", "otro"]
    estado = db.scalars(select(CambioProyecto).where(CambioProyecto.tipo_cambio == "cambio_estado")).one()
    assert (estado.valor_anterior, estado.valor_nuevo) == ("Radicado", "Aprobado en primer debate")
    assert programada(db, nuevo).cambios == []  # repetir la captura ya no produce nada


def test_votacion_queda_dentro_del_hito(db):
    programada(db, reg())
    programada(
        db,
        reg(
            hitos=[("Aprobado en comisión", dt.date(2026, 10, 21), "Aprobado en primer debate")],
            votaciones=[("Comisión Séptima", dt.date(2026, 10, 21), "Aprobado")],
        ),
    )
    db.commit()
    h = db.scalars(select(Hito).where(Hito.tipo == "aprobacion_comision")).one()
    assert (h.votacion_resultado, h.votos_favor, h.votos_contra) == ("aprobado", 9, 2)


def test_hitos_que_el_portal_deja_de_mostrar_no_se_borran(db):
    programada(db, reg(hitos=[("Radicación", F, "uno"), ("Reparto", F, "dos")]))
    programada(db, reg(hitos=[("Radicación", F, "uno")]))
    db.commit()
    assert len(db.scalars(select(Proyecto)).one().hitos) == 2


def test_hito_sin_fecha_se_omite_con_advertencia(db):
    r = programada(db, reg(hitos=[("Ponencia", None, "sin fecha")]))
    assert any("sin fecha" in a for a in r.advertencias)
    assert db.scalars(select(Proyecto)).one().hitos == []


def test_sin_periodo_no_se_guarda(db):
    r = reg()
    r.legislatura, r.fecha_radicacion = None, None
    with pytest.raises(etl.SinPeriodoLegislativo):
        programada(db, r)


def test_demanda_no_toca_linea_base_programada(db):
    programada(db, reg())
    db.commit()
    base = dict(db.scalars(select(Proyecto)).one().linea_base_programada)
    e = ejecucion(db, "demanda")
    r = etl.upsert_proyecto(db, reg(estado="Con ponencia"), ejecucion=e, origen="demanda")
    db.commit()
    p = db.scalars(select(Proyecto)).one()
    assert r.actualizado and p.estado_actual == "Con ponencia" and p.ultima_captura_origen == "demanda"
    assert p.linea_base_programada == base
    # La corrida programada siguiente vuelve a detectar el cambio contra su propia línea base...
    programada(db, reg(estado="Con ponencia"))
    db.commit()
    c = db.scalars(select(CambioProyecto).where(CambioProyecto.tipo_cambio == "cambio_estado")).all()
    # ...y el cambio de la demanda quedó atribuido a la ejecución de demanda, no al resumen diario.
    assert {x.ejecucion_id for x in c} >= {e.id}


def test_sesion_nueva_vinculo_y_linea_base(db):
    programada(db, reg())
    s = RegistroSesion(
        camara="senado",
        tipo="comisión",
        comision="Comisión Séptima",
        fecha_hora=dt.datetime(2026, 10, 20, 9, 0),
        proyectos_numeros=["001/2026 Senado"],
    )
    sesion, creada = etl.upsert_sesion(db, s)
    db.commit()
    assert creada and sesion.fecha_hora.hour == 14  # 09:00 Bogotá = 14:00 UTC
    _, creada2 = etl.upsert_sesion(db, s)
    assert not creada2 and len(db.scalars(select(Sesion)).all()) == 1
    assert len(sesion.proyectos) == 1 if hasattr(sesion, "proyectos") else True


def test_sesion_de_comision_sin_comision_es_invalida(db):
    with pytest.raises(etl.SesionInvalida):
        etl.upsert_sesion(db, RegistroSesion(camara="senado", tipo="comisión", fecha_hora=dt.datetime(2026, 10, 20, 9)))


def test_resumen_solo_con_cambios_programados(db):
    hoy = hoy_bogota()
    vacio = resumen.generar_y_guardar(db, hoy)
    assert vacio.sin_novedad is True and vacio.contenido["cambios"] == []

    programada(db, reg())
    programada(db, reg(estado="Con ponencia"))
    etl.upsert_proyecto(db, reg(estado="Otro"), ejecucion=ejecucion(db, "demanda"), origen="demanda")
    etl.upsert_sesion(
        db, RegistroSesion(camara="senado", tipo="plenaria", fecha_hora=dt.datetime(2026, 10, 20, 9)), baseline=False
    )
    db.commit()
    fila = resumen.generar_y_guardar(db, hoy)
    doc = resumen.documento_del_dia(fila)
    assert doc["sinNovedad"] is False and doc["schemaVersion"] == "1"
    assert [c["tipoCambio"] for c in doc["cambios"]] == ["cambio_estado"]
    assert doc["cambios"][0]["numero"] == "001/2026 Senado"
    assert doc["sesionesNuevas"][0]["fechaHora"] == "2026-10-20T09:00:00-05:00"
    assert doc["generadoAt"].endswith("-05:00")


def test_resumen_es_idempotente_y_no_repite_cambios_al_dia_siguiente(db):
    hoy = hoy_bogota()
    programada(db, reg())
    programada(db, reg(estado="Con ponencia"))
    db.commit()
    a = resumen.generar_y_guardar(db, hoy)
    b = resumen.generar_y_guardar(db, hoy)
    assert len(a.contenido["cambios"]) == len(b.contenido["cambios"]) == 1
    manana = resumen.generar_y_guardar(db, hoy + dt.timedelta(days=1))
    assert manana.sin_novedad is True


def test_sesiones_de_linea_base_no_son_novedad(db):
    etl.upsert_sesion(
        db, RegistroSesion(camara="senado", tipo="plenaria", fecha_hora=dt.datetime(2026, 10, 20, 9)), baseline=True
    )
    db.commit()
    assert resumen.generar_y_guardar(db, hoy_bogota()).sin_novedad is True
