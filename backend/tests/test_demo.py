from sqlalchemy import select

from app.models import CambioProyecto, Proyecto
from app.tiempo import hoy_bogota
from scripts import demo_servidor


def test_la_demo_siembra_datos_ficticios_y_un_resumen_con_cambios(session_factory):
    with session_factory() as db:
        demo_servidor.sembrar(db, hoy_bogota())
        proyectos = db.scalars(select(Proyecto)).all()
        assert len(proyectos) == 24 and all(p.titulo.startswith("[DEMO]") for p in proyectos)
        assert len(db.scalars(select(CambioProyecto)).all()) >= 2
