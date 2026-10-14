"""Servidor de DEMOSTRACIÓN para ver la aplicación web sin tocar los portales reales.

Crea una base SQLite desechable con datos FICTICIOS (todos los títulos empiezan con "[DEMO]") y levanta la API.
No es una fuente de datos ni sirve para producción:

    python -m scripts.demo_servidor            # http://127.0.0.1:8000  (y la web con `npm run dev`)
"""

from __future__ import annotations

import argparse
import datetime as dt
import tempfile
from pathlib import Path

import uvicorn

from app import etl, resumen
from app.config import Settings
from app.db import make_engine, make_session_factory
from app.models import Base, EjecucionScraping
from app.tiempo import ahora_utc, hoy_bogota
from scrapers.modelos import RegistroDocumento, RegistroHito, RegistroProyecto, RegistroSesion, RegistroVotacion

TEMAS = [
    "regula el uso de datos abiertos en las entidades territoriales",
    "fortalece la atención en salud mental en el primer nivel",
    "establece incentivos para la reforestación con especies nativas",
    "modifica el régimen de contratación de las juntas de acción comunal",
    "crea la política de movilidad eléctrica para el transporte público",
    "dicta normas para la protección del consumidor financiero",
    "promueve el acceso a internet en zonas rurales",
    "regula el trabajo en plataformas digitales de reparto",
    "adopta medidas para la seguridad de los periodistas",
    "reconoce la labor de los cuidadores y establece apoyos",
    "fomenta el turismo comunitario y de naturaleza",
    "actualiza las reglas de la educación superior pública",
]
COMISIONES = {
    "senado": ["Comisión Primera", "Comisión Segunda", "Comisión Tercera", "Comisión Quinta", "Comisión Séptima"],
    "camara": ["Comisión Primera", "Comisión Cuarta", "Comisión Sexta", "Comisión Séptima", "Comisión Quinta"],
}
ESTADOS = [
    ("Radicado", "radicado"),
    ("Pendiente de ponencia para primer debate", "primer_debate"),
    ("Aprobado en primer debate", "aprobado_primer_debate"),
    ("En segundo debate en plenaria", "segundo_debate"),
    ("Archivado por tránsito de legislatura", "archivado"),
]


def sembrar(db, hoy: dt.date) -> None:
    ahora = ahora_utc()
    registros: list[RegistroProyecto] = []
    for i, tema in enumerate(TEMAS * 2):
        camara = "senado" if i % 2 == 0 else "camara"
        estado, codigo = ESTADOS[i % len(ESTADOS)]
        cerrado = codigo == "archivado"
        num = 10 + i * 7
        sufijo = "S" if camara == "senado" else "C"
        radicado = hoy - dt.timedelta(days=20 + i * 9)
        hitos = [RegistroHito(tipo="Radicación", fecha=radicado, descripcion="Radicado en la Secretaría General.")]
        if codigo != "radicado":
            hitos.append(
                RegistroHito(
                    tipo="Ponencia",
                    fecha=radicado + dt.timedelta(days=14),
                    descripcion="Publicada la ponencia para primer debate.",
                    fuente_url="https://example.org/demo/ponencia",
                )
            )
        votos = []
        if codigo in {"aprobado_primer_debate", "segundo_debate"}:
            votos = [
                RegistroVotacion(
                    instancia="Comisión " + COMISIONES[camara][0].split()[-1],
                    fecha=radicado + dt.timedelta(days=30),
                    a_favor=14 + i,
                    en_contra=3,
                    abstenciones=1,
                    resultado="Aprobado",
                )
            ]
        registros.append(
            RegistroProyecto(
                camara=camara,
                numero=f"{num:03d}/2026{sufijo}",
                tipo_proyecto="acto_legislativo" if i % 7 == 6 else "proyecto_de_ley",
                titulo=f"[DEMO] Por medio de la cual se {tema}",
                autores=["Congresista Demo Uno", "Congresista Demo Dos"][: 1 + i % 2],
                comision=COMISIONES[camara][i % 5],
                estado=estado,
                estado_codigo=codigo,
                legislatura="2026-2027",
                fecha_radicacion=radicado,
                en_tramite=not cerrado,
                url_fuente=f"https://example.org/demo/{camara}/{num}",
                hitos=hitos,
                votaciones=votos,
                documentos=[
                    RegistroDocumento(
                        url=f"https://example.org/demo/{camara}/{num}.pdf", tipo="Texto", titulo="Texto radicado"
                    )
                ],
            )
        )
    ejecuciones = {}
    for fuente in ("senado", "camara"):
        e = EjecucionScraping(
            objetivo="proyectos",
            disparador="programado",
            estado="completada",
            iniciada_at=ahora - dt.timedelta(hours=9),
            finalizada_at=ahora - dt.timedelta(hours=8),
            parametros={"fuente": fuente, "alcance": "en_tramite", "baseline": True, "vistos": 12, "errores": 0},
        )
        db.add(e)
        ejecuciones[fuente] = e
    db.flush()
    for r in registros:
        etl.upsert_proyecto(
            db, r, ejecucion=ejecuciones[r.camara], origen="programada", ahora=ahora - dt.timedelta(days=3)
        )
    # Segunda pasada: dos proyectos cambian de estado, para ver los cambios en el resumen diario.
    for r in registros[:2]:
        r.estado, r.estado_codigo = "Aprobado en primer debate", "aprobado_primer_debate"
        etl.upsert_proyecto(db, r, ejecucion=ejecuciones[r.camara], origen="programada", ahora=ahora)
    manana = dt.datetime.combine(hoy + dt.timedelta(days=1), dt.time(9, 0))
    for k, (camara, tipo) in enumerate(
        [("senado", "Sesión de comisión"), ("camara", "Sesión plenaria"), ("senado", "Sesión plenaria")]
    ):
        etl.upsert_sesion(
            db,
            RegistroSesion(
                camara=camara,
                tipo=tipo,
                comision=COMISIONES[camara][0] if "comisión" in tipo else None,
                fecha_hora=manana + dt.timedelta(days=k * 2, hours=k),
                lugar="Salón de sesiones (demo)",
                orden_del_dia_url="https://example.org/demo/orden-del-dia",
                proyectos_numeros=[registros[k].numero, registros[k + 3].numero],
            ),
            ahora,
            baseline=False,
        )
    db.commit()
    resumen.generar_y_guardar(db, hoy)
    db.commit()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--puerto", type=int, default=8000)
    ap.add_argument("--host", default="127.0.0.1")
    args = ap.parse_args()

    base = Path(tempfile.mkdtemp(prefix="ol-demo-"))
    settings = Settings(
        app_env="test",
        database_url=f"sqlite:///{base / 'demo.db'}",
        redis_url=None,
        rate_limit_general_por_min=100000,
        rate_limit_costoso_por_min=100000,
        rate_limit_captura_por_min=100000,
        documentos_dir=str(base / "docs"),
        scraper_delay_seg=0,
        fuentes_condiciones_registradas="senado,camara",  # solo en la demostración, con datos ficticios
    )
    engine = make_engine(settings.database_url)
    Base.metadata.create_all(engine)
    factory = make_session_factory(engine)
    with factory() as db:
        sembrar(db, hoy_bogota())

    from app.cache import MemoryCache
    from app.main import create_app

    app = create_app(settings, session_factory=factory, cache=MemoryCache(), fuentes={})
    print("\n  SERVIDOR DE DEMOSTRACIÓN: datos ficticios, solo para ver la interfaz.\n")
    uvicorn.run(app, host=args.host, port=args.puerto, log_level="warning")


if __name__ == "__main__":
    main()
