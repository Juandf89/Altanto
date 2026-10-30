// La tarea «programada» que dispara el Cron Job de hPanel con POST /interno/tareas/programada (decisión 5).
// Vive aquí y no en app.mjs para poder probarla: app.mjs solo la arma con la base, la configuración y las fuentes reales.
//
// Cada salida deja una línea en el log, también las que no hacen nada (fin de semana o festivo, sin fuentes): una tarea que
// termina sin ejecución y sin rastro es indistinguible de una que nunca arrancó (el 26-oct-2026 pasó con tres 202 seguidos).
// Nunca se imprimen credenciales, hosts, IP ni datos de personas; de un error solo se imprime su código.

import { esDiaHabil, extrasDesde } from "../festivos.mjs";
import { hoyBogota } from "../tiempo.mjs";
import { rellenarObjetos } from "./objetos.mjs";
import { ejecutarTodo } from "./programada.mjs";

/**
 * @param {object} deps
 * @param {object} deps.db
 * @param {object} deps.config                 salida de leerConfig()
 * @param {object} deps.fuentes                {senado, camara} habilitadas
 * @param {Function} [deps.anonimizarSeguro]   se espera antes de decidir si hoy se corre
 * @param {Function} [deps.recolectarMediosSeguro]  al final de una corrida de todas las fuentes
 * @param {Function} [deps.ejecutar]           ejecutarTodo (pruebas)
 * @param {Function} [deps.objetos]            rellenarObjetos (pruebas)
 * @returns {(opciones: {fuente?: string|null, maxPaginas?: number|null, maxSegundos?: number|null}) => Promise<string>}
 *   la tarea; devuelve una palabra que dice qué pasó: «omitida», «sin fuentes» o «corrió».
 */
export function crearTareaProgramada({ db, config, fuentes, anonimizarSeguro = async () => {}, recolectarMediosSeguro = async () => {}, ejecutar = ejecutarTodo, objetos = rellenarObjetos, ahora = () => new Date(), registro = console }) {
  const objetosSeguro = crearTareaObjetos({ db, config, fuentes, objetos, registro });
  return async ({ fuente = null, maxPaginas = null, maxSegundos = null } = {}) => {
    await anonimizarSeguro(); // la anonimización corre todos los días, también en los que la corrida no trabaja
    const hoy = hoyBogota(ahora());
    if (!esDiaHabil(hoy, extrasDesde(config.diasSinCorridaExtra))) {
      registro.log(`[tareas] programada: ${hoy} es fin de semana, festivo o un día sin corrida configurado; no corre.`);
      return "omitida";
    }
    const elegidas = fuente ? Object.fromEntries(Object.entries(fuentes).filter(([k]) => k === fuente)) : fuentes;
    if (!Object.keys(elegidas).length) {
      registro.log(`[tareas] programada: no hay fuentes para correr (pedida: ${fuente ?? "todas"}; habilitadas: ${Object.keys(fuentes).join(", ") || "ninguna"}).`);
      return "sin fuentes";
    }
    registro.log(`[tareas] programada: inicia (${Object.keys(elegidas).join(", ")}${maxSegundos ? `, tope ${maxSegundos} s` : ""}).`);
    const resultados = await ejecutar(db, elegidas, config, { maxPaginas, maxMs: (maxSegundos || 10 * 60) * 1000, ahora, registro });
    for (const r of resultados) {
      registro.log(`[tareas] programada: ${r.estado} (vistos=${r.vistos} nuevos=${r.nuevos} actualizados=${r.actualizados} errores=${r.errores}${r.truncada ? " TRUNCADA" : ""})`);
    }
    if (!fuente) {
      await recolectarMediosSeguro(); // los medios no cuentan en el resultado de las fuentes legislativas
      await objetosSeguro(); // al final: los estados y los medios ya quedaron listos
    }
    return "corrió";
  };
}

/**
 * La tarea «objetos» (también POST /interno/tareas/objetos): lee el objeto de los proyectos desde su texto radicado. Apagada
 * salvo OL_OBJETO_DESDE_PDF=1. Nunca lanza: un fallo aquí no puede estropear la corrida que la precede. Deja una línea en el log.
 */
export function crearTareaObjetos({ db, config, fuentes, objetos = rellenarObjetos, registro = console }) {
  return async ({ maxSegundos = null } = {}) => {
    if (!config.objetoDesdePdf) {
      registro.log("[tareas] objetos: apagada (OL_OBJETO_DESDE_PDF no está en 1).");
      return "apagada";
    }
    try {
      const r = await objetos(db, fuentes, {
        max: config.objetoPdfPorCorrida,
        maxMs: (maxSegundos || config.objetoPdfMinutos * 60) * 1000,
        maxBytes: config.objetoPdfMaxMb * 1024 * 1024,
        registro,
      });
      registro.log(`[tareas] objetos: intentos=${r.intentos} ok=${r.ok} no_legible=${r.no_legible} error=${r.error} pendientes=${r.pendientes} (${r.segundos} s)`);
      return "corrió";
    } catch (e) {
      registro.error("[tareas] objetos: falló", e?.code || e?.name || "error");
      return "falló";
    }
  };
}
