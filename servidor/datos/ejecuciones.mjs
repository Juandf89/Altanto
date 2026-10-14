// Bitácora de scraping (ejecucion_scraping): corridas programadas y capturas bajo demanda.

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

/** Las últimas corridas PROGRAMADAS de proyectos, de la más reciente a la más antigua. */
export async function corridasProgramadas(tx, limite) {
  const filas = await tx.todas(
    "SELECT * FROM ejecucion_scraping WHERE disparador = 'programado' AND objetivo = 'proyectos' ORDER BY iniciada_at DESC LIMIT ?",
    [limite],
  );
  return filas.map(ejecucionDeFila);
}
