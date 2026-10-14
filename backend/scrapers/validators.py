"""Controles de calidad y detección de cambios de estructura del HTML (RF-ING-04, RF-ING-06)."""

from __future__ import annotations

UMBRAL_ITEMS_INCOMPLETOS = 0.30


def validar_pagina_listado(items_encontrados: int, items_validos: int, es_primera_pagina: bool) -> list[str]:
    """Devuelve la lista de problemas que sugieren que el HTML del portal cambió.

    - Primera página sin ningún ítem: el selector del ítem ya no coincide.
    - Más del 30 % de los ítems sin número o título: cambió algún selector de campo.
    """
    problemas: list[str] = []
    if es_primera_pagina and items_encontrados == 0:
        problemas.append("La primera página del listado no devolvió ningún proyecto con los selectores actuales.")
        return problemas
    if items_encontrados:
        incompletos = items_encontrados - items_validos
        if incompletos / items_encontrados > UMBRAL_ITEMS_INCOMPLETOS:
            problemas.append(
                f"{incompletos} de {items_encontrados} ítems del listado no tienen número o título; "
                "es probable que cambiaran los selectores de campo."
            )
    return problemas
