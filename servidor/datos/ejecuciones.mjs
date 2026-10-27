// Bitácora de scraping (ejecucion_scraping): corridas programadas y capturas bajo demanda.

import { codigoDeError } from "../base_datos.mjs";
import { aSql, deSql, jsonA, jsonDe, uuid } from "./util.mjs";

export async function crearEjecucion(tx, { objetivo, disparador, estado, proyectoId = null, parametros = {}, iniciadaAt = null }) {
  const id = uuid();
  await tx.ejecutar(
    `INSERT INTO ejecucion_scraping (id, objetivo, disparador, proyecto_id, parametros, estado, iniciada_at, registros_nuevos, registros_actualizados)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0)`,
    [id, objetivo, disparador, proyectoId, jsonA(parametros), estado, aSql(iniciadaAt)],
  );
  return id;
}

/** Actualiza solo los campos que se pasan. `parametros` se reemplaza entero (quien llama lo mezcla antes). */
export async function actualizarEjecucion(tx, id, cambios) {
  const columnas = {
    estado: (v) => v,
    proyectoId: (v) => v,
    iniciadaAt: aSql,
    finalizadaAt: aSql,
    registrosNuevos: (v) => v,
    registrosActualizados: (v) => v,
    error: (v) => v,
    parametros: jsonA,
  };
  const sets = [];
  const params = [];
  for (const [clave, valor] of Object.entries(cambios)) {
    const f = columnas[clave];
    if (!f) throw new Error(`campo de ejecución desconocido: ${clave}`);
    sets.push(`${clave.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)} = ?`);
    params.push(f(valor));
  }
  if (!sets.length) return;
  params.push(id);
  await tx.ejecutar(`UPDATE ejecucion_scraping SET ${sets.join(", ")} WHERE id = ?`, params);
}

export function ejecucionDeFila(f) {
  if (!f) return null;
  return {
    id: f.id,
    objetivo: f.objetivo,
    disparador: f.disparador,
    proyectoId: f.proyecto_id,
    parametros: jsonDe(f.parametros) || {},
    estado: f.estado,
    iniciadaAt: deSql(f.iniciada_at),
    finalizadaAt: deSql(f.finalizada_at),
    registrosNuevos: Number(f.registros_nuevos),
    registrosActualizados: Number(f.registros_actualizados),
    error: f.error,
  };
}

export async function obtenerEjecucion(tx, id) {
  return ejecucionDeFila(await tx.una("SELECT * FROM ejecucion_scraping WHERE id = ?", [id]));
}

export const ERROR_REINICIO = "interrumpida por reinicio del servicio";

/**
 * Una corrida programada (proyectos o noticias) se ejecuta dentro del proceso web: si el hosting lo reinicia a mitad (despliegue,
 * lsnode), su fila queda `en_curso` para siempre y cuenta como no exitosa sin explicación. Al arrancar no puede haber ninguna
 * corrida de este proceso en marcha, así que toda fila programada `en_curso` es huérfana: se marca `fallida` con el motivo.
 * Idempotente (sin filas en curso no cambia nada). Devuelve cuántas marcó. No toca los `parametros` (la fuente sigue ahí).
 */
export async function recuperarProgramadasHuerfanas(db, { ahora = () => new Date() } = {}) {
  const r = await db.ejecutar(
    "UPDATE ejecucion_scraping SET estado = 'fallida', finalizada_at = ?, error = ? WHERE disparador = 'programado' AND estado = 'en_curso'",
    [aSql(ahora()), ERROR_REINICIO],
  );
  return r.cambios;
}

/**
 * La versión del arranque: nunca lanza (un fallo aquí no debe impedir que la app arranque) y su única línea de log lleva la
 * cantidad o el código del error, jamás el mensaje (el de mysql2 trae usuario y host). Devuelve cuántas marcó (0 si falló).
 */
export async function recuperarProgramadasAlArrancar(db, { ahora = () => new Date(), registro = console } = {}) {
  try {
    const n = await recuperarProgramadasHuerfanas(db, { ahora });
    if (n) registro.log(`[arranque] corridas programadas interrumpidas por el reinicio: ${n}`);
    return n;
  } catch (e) {
    registro.error("[arranque] no se pudieron recuperar las corridas programadas huérfanas (no impide arrancar):", codigoDeError(e));
    return 0;
  }
}

/** Las últimas corridas PROGRAMADAS de proyectos, de la más reciente a la más antigua. */
export async function corridasProgramadas(tx, limite) {
  const filas = await tx.todas(
    "SELECT * FROM ejecucion_scraping WHERE disparador = 'programado' AND objetivo = 'proyectos' ORDER BY iniciada_at DESC LIMIT ?",
    [limite],
  );
  return filas.map(ejecucionDeFila);
}
