// Controles de calidad y detección de cambios de estructura del HTML (RF-ING-04, RF-ING-06).

export const UMBRAL_ITEMS_INCOMPLETOS = 0.3;

/**
 * Devuelve la lista de problemas que sugieren que el HTML del portal cambió.
 *  - Primera página sin ningún ítem: el selector del ítem ya no coincide.
 *  - Más del 30 % de los ítems sin número o título: cambió algún selector de campo.
 */
export function validarPaginaListado(itemsEncontrados, itemsValidos, esPrimeraPagina) {
  const problemas = [];
  if (esPrimeraPagina && itemsEncontrados === 0) {
    problemas.push("La primera página del listado no devolvió ningún proyecto con los selectores actuales.");
    return problemas;
  }
  if (itemsEncontrados) {
    const incompletos = itemsEncontrados - itemsValidos;
    if (incompletos / itemsEncontrados > UMBRAL_ITEMS_INCOMPLETOS) {
      problemas.push(
        `${incompletos} de ${itemsEncontrados} ítems del listado no tienen número o título; es probable que cambiaran los selectores de campo.`,
      );
    }
  }
  return problemas;
}
