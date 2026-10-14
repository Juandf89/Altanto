import datetime as dt

import pytest

from app import festivos

D = dt.date


def test_festivos_2026_segun_la_regla():
    esperados = {
        D(2026, 1, 1),
        D(2026, 1, 12),
        D(2026, 3, 23),
        D(2026, 4, 2),
        D(2026, 4, 3),
        D(2026, 5, 1),
        D(2026, 5, 18),
        D(2026, 6, 8),
        D(2026, 6, 15),
        D(2026, 6, 29),
        D(2026, 7, 20),
        D(2026, 8, 7),
        D(2026, 8, 17),
        D(2026, 10, 12),
        D(2026, 11, 2),
        D(2026, 11, 16),
        D(2026, 12, 8),
        D(2026, 12, 25),
    }
    assert festivos.festivos_nacionales(2026) == esperados


def test_pascua():
    assert festivos.domingo_de_pascua(2026) == D(2026, 4, 5)
    assert festivos.domingo_de_pascua(2027) == D(2027, 3, 28)


def test_dia_habil():
    assert festivos.es_dia_habil(D(2026, 10, 14))  # miércoles
    assert not festivos.es_dia_habil(D(2026, 10, 17))  # sábado
    assert not festivos.es_dia_habil(D(2026, 11, 2))  # lunes festivo: el beta abre ese día pero la tarea no corre
    assert not festivos.es_dia_habil(D(2026, 10, 14), {D(2026, 10, 14)})  # fecha extra de configuración


def test_extras_desde_configuracion():
    assert festivos.extras_desde("2026-12-31, 2027-01-04 ,,") == {D(2026, 12, 31), D(2027, 1, 4)}
    assert festivos.extras_desde("") == set()
    with pytest.raises(ValueError):  # una fecha mal escrita debe fallar a la vista, no ignorarse en silencio
        festivos.extras_desde("2026-12-31, mal")
