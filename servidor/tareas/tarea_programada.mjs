// La tarea «programada» que dispara el Cron Job de hPanel con POST /interno/tareas/programada (decisión 5).
// Vive aquí y no en app.mjs para poder probarla: app.mjs solo la arma con la base, la configuración y las fuentes reales.
//
// Cada salida deja una línea en el log, también las que no hacen nada (fin de semana o festivo, sin fuentes): una tarea que
// termina sin ejecución y sin rastro es indistinguible de una que nunca arrancó (el 26-oct-2026 pasó con tres 202 seguidos).
// Nunca se imprimen credenciales, hosts, IP ni datos de personas; de un error solo se imprime su código.

import { esDiaHabil, extrasDesde } from "../festivos.mjs";
import { hoyBogota } from "../tiempo.mjs";
import { ejecutarTodo } from "./programada.mjs";

/**
 * @param {object} deps
 * @param {object} deps.db
 * @param {object} deps.config                 salida de leerConfig()
 * @param {object} deps.fuentes                {senado, camara} habilitadas
 * @param {Function} [deps.anonimizarSeguro]   se espera antes de decidir si hoy se corre
 * @param {Function} [deps.recolectarMediosSeguro]  al final de una corrida de todas las fuentes
 * @param {Function} [deps.ejecutar]           ejecutarTodo (pruebas)
 * @returns {(opciones: {fuente?: string|null, maxPaginas?: number|null, maxSegundos?: number|null}) => Promise<string>}
 *   la tarea; devuelve una palabra que dice qué pasó: «omitida», «sin fuentes» o «corrió».
 */
export function crearTareaProgramada({ db, config, fuentes, anonimizarSeguro = async () => {}, recolectarMediosSeguro = async () => {}, ejecutar = ejecutarTodo, ahora = () => new Date(), registro = console }) {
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
      // El resumen de la lectura del objeto (PDF) va en la misma línea: sin él, desde el log no se sabe si la función está encendida.
      const pdf = r.objetoPdf ? ` objeto_pdf=${Object.entries(r.objetoPdf).map(([k, v]) => `${k}:${v}`).join(",")}` : " objeto_pdf=apagado";
      registro.log(`[tareas] programada: ${r.estado} (vistos=${r.vistos} nuevos=${r.nuevos} actualizados=${r.actualizados} errores=${r.errores}${r.truncada ? " TRUNCADA" : ""})${pdf}`);
    }
    if (!fuente) await recolectarMediosSeguro(); // los medios no cuentan en el resultado de las fuentes legislativas
    return "corrió";
  };
}
