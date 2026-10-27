// Verifica que la corrida diaria de proyectos ocurrió hoy y, si no, la dispara y espera el resultado.
//
// POR QUÉ EXISTE (27-oct-2026): el Cron Job de hPanel hace un POST que responde 202 y la tarea sigue en segundo plano. El
// cron no muestra qué respondió ni si la tarea hizo algo; los 202 del 26-oct no dejaron ejecución ni rastro. Aquí la respuesta
// se ve completa en el log de GitHub Actions y, si falta la corrida, un fallo del workflow avisa por correo. Mismo patrón que
// los crons de datalex-lab: GitHub Actions habla con el servidor de Hostinger por HTTP con un token guardado como secret.
//
// Uso (lo corre .github/workflows/verificar-corrida-diaria.yml):
//     node herramientas/verificar_corrida.mjs
// Variables: OL_API_BASE (por defecto https://congreso.datalexlab.com), OL_TOKEN_TAREAS (secret; sin él solo verifica y avisa),
// OL_DIAS_SIN_CORRIDA_EXTRA (la misma que usa la app). Nunca imprime el token.
//
// Código de salida: 0 = hay corrida de hoy sin fallos (o hoy no es hábil); 1 = falta, falló o no se pudo comprobar.

import { pathToFileURL } from "node:url";

import { esDiaHabil, extrasDesde } from "../servidor/festivos.mjs";
import { diaBogota, hoyBogota } from "../servidor/tiempo.mjs";

const FUENTES = ["senado", "camara"];

/** Qué dice estado-datos sobre hoy: fuentes sin corrida de hoy, con corrida fallida y con corrida en curso. */
export function evaluarEstado(estado, hoy) {
  const porFuente = Object.fromEntries((estado?.fuentes || []).map((f) => [f.fuente, f]));
  const resumen = { sinCorridaHoy: [], fallidas: [], enCurso: [], completadas: [] };
  for (const nombre of FUENTES) {
    const f = porFuente[nombre];
    const dia = f?.ultimaEjecucionAt ? diaBogota(new Date(f.ultimaEjecucionAt)) : null;
    if (dia !== hoy) resumen.sinCorridaHoy.push(nombre);
    else if (f.estado === "fallida") resumen.fallidas.push(nombre);
    else if (f.estado === "en_curso") resumen.enCurso.push(nombre);
    else resumen.completadas.push(nombre);
  }
  return resumen;
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @returns {Promise<{codigo: number, motivo: string}>}
 */
export async function verificar({
  base = "https://congreso.datalexlab.com", token = null, extras = [], ahora = () => new Date(), fetchFn = globalThis.fetch,
  esperaMs = 20_000, maxEsperaMs = 12 * 60_000, dormirFn = dormir, registro = console,
} = {}) {
  const hoy = hoyBogota(ahora());
  if (!esDiaHabil(hoy, extrasDesde(extras))) {
    registro.log(`${hoy} no es día hábil: no se espera corrida.`);
    return { codigo: 0, motivo: "no hábil" };
  }

  const get = async (ruta, cabeceras = {}) => {
    const r = await fetchFn(`${base}${ruta}`, { headers: { "Cache-Control": "no-cache", ...cabeceras }, signal: AbortSignal.timeout(30_000) });
    const texto = await r.text();
    let json = null;
    try {
      json = JSON.parse(texto);
    } catch {
      /* no es JSON */
    }
    return { status: r.status, json };
  };
  const leerEstado = async () => {
    const r = await get(`/v1/estado-datos?v=${Date.now()}`);
    if (r.status !== 200 || !r.json) throw new Error(`/v1/estado-datos respondió ${r.status}`);
    return evaluarEstado(r.json, hoy);
  };
  /** Lo que la app dice de sí misma (día hábil, fuentes, últimas tareas). Es información de diagnóstico: si falla, no estorba. */
  const imprimirDiagnostico = async () => {
    if (!token) return;
    try {
      const r = await get("/interno/estado-tareas", { "X-Token-Tareas": token });
      registro.log(`Diagnóstico de la app (/interno/estado-tareas, HTTP ${r.status}):`);
      registro.log(JSON.stringify(r.json, null, 2));
    } catch (e) {
      registro.log(`No se pudo leer /interno/estado-tareas (${e?.name}).`);
    }
  };

  let resumen;
  try {
    resumen = await leerEstado();
  } catch (e) {
    registro.error(`No se pudo comprobar el estado de los datos: ${e?.message || e?.name}`);
    return { codigo: 1, motivo: "estado ilegible" };
  }
  if (!resumen.sinCorridaHoy.length) return concluir(resumen, hoy, registro);

  registro.log(`Falta la corrida de hoy (${hoy}) en: ${resumen.sinCorridaHoy.join(", ")}.`);
  if (!token) {
    registro.error("No hay OL_TOKEN_TAREAS en este entorno: no se puede disparar la corrida. Se avisa con este fallo.");
    return { codigo: 1, motivo: "sin corrida y sin token" };
  }
  await imprimirDiagnostico();

  let disparo;
  try {
    const r = await fetchFn(`${base}/interno/tareas/programada`, { method: "POST", headers: { "X-Token-Tareas": token }, signal: AbortSignal.timeout(30_000) });
    disparo = r.status;
  } catch (e) {
    registro.error(`No se pudo llamar a la tarea: ${e?.name}`);
    return { codigo: 1, motivo: "sin respuesta" };
  }
  const significado = { 202: "aceptada", 409: "ya había una tarea en curso", 403: "el token NO coincide con OL_TOKEN_TAREAS de la app", 404: "OL_TOKEN_TAREAS no está definida (o tiene menos de 24 caracteres) en la app" };
  registro.log(`POST /interno/tareas/programada → HTTP ${disparo}${significado[disparo] ? ` (${significado[disparo]})` : ""}.`);
  if (disparo !== 202 && disparo !== 409) return { codigo: 1, motivo: `disparo ${disparo}` };

  const limite = ahora().getTime() + maxEsperaMs;
  let esperado = 0;
  for (;;) {
    await dormirFn(esperaMs);
    esperado += esperaMs;
    try {
      resumen = await leerEstado();
    } catch (e) {
      registro.log(`(lectura fallida: ${e?.message})`);
      resumen = null;
    }
    if (resumen && !resumen.sinCorridaHoy.length && !resumen.enCurso.length) return concluir(resumen, hoy, registro);
    if (esperado >= maxEsperaMs || ahora().getTime() > limite) break;
  }
  registro.error(`Pasaron ${Math.round(esperado / 60_000)} min desde el disparo y la corrida de hoy no aparece${resumen?.enCurso?.length ? " terminada" : ""} en estado-datos.`);
  await imprimirDiagnostico();
  return { codigo: 1, motivo: "la tarea no dejó ejecución" };
}

function concluir(resumen, hoy, registro) {
  if (resumen.fallidas.length) {
    registro.error(`Hay corrida de hoy (${hoy}) pero FALLIDA en: ${resumen.fallidas.join(", ")}.`);
    return { codigo: 1, motivo: "corrida fallida" };
  }
  if (resumen.enCurso.length) {
    registro.log(`Corrida de hoy (${hoy}) en curso en: ${resumen.enCurso.join(", ")}.`);
    return { codigo: 0, motivo: "en curso" };
  }
  registro.log(`Corrida de hoy (${hoy}) completada en: ${resumen.completadas.join(", ")}.`);
  return { codigo: 0, motivo: "completada" };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const extras = (process.env.OL_DIAS_SIN_CORRIDA_EXTRA || "").split(",").map((x) => x.trim()).filter(Boolean);
  verificar({
    base: (process.env.OL_API_BASE || "https://congreso.datalexlab.com").replace(/\/+$/, ""),
    token: process.env.OL_TOKEN_TAREAS || null,
    extras,
  }).then(
    // exitCode y no process.exit: salir de golpe con conexiones de fetch aún cerrándose aborta Node en Windows.
    (r) => {
      process.exitCode = r.codigo;
    },
    (e) => {
      console.error("Falla del verificador:", e?.name, e?.message);
      process.exitCode = 1;
    },
  );
}
