// Tarea «objetos»: llena el objeto de los proyectos leyendo el artículo 1 de su texto radicado (PDF).
//
// Va APARTE de la corrida de proyectos (que solo revisa estados, como antes del 29-oct) y después de ella: no le quita tiempo ni
// le pide más páginas a los portales en esa ventana. Usa los enlaces que ya están en la tabla `documento`, así que no vuelve a pedir
// fichas. Cada PDF se lee por partes, en un hilo aparte (raspador/objeto_pdf_hilo.mjs), uno a la vez.
//
// Estados en proyecto.objeto_fuente: 'pdf' (leído) y 'no_legible' (escaneo, dañado o sin articulado) no se repiten. NULL, 'portal'
// y los de versiones anteriores ('sin_texto', 'grande:N') se intentan. Un error de red no cambia nada: se reintenta otro día.

import { objetoEnHilo } from "../raspador/objeto_pdf_hilo.mjs";

const FINALES = ["pdf", "no_legible"];
// Documentos que no son el texto radicado aunque la base los guarde como tal (en la Cámara todas las publicaciones caen ahí).
const NO_ES_EL_RADICADO = /ponencia|informe|pliego|concepto|aprobado|definitivo|conciliaci|objeci/i;

/** Proyectos pendientes con el enlace a su texto radicado, los más recientes primero. */
export async function pendientesDeObjeto(db, limite) {
  const filas = await db.todas(
    `SELECT p.id, p.numero, p.corporacion_origen AS corporacion, d.url_origen AS url, d.titulo
       FROM proyecto p JOIN documento d ON d.proyecto_id = p.id AND d.tipo = 'texto_radicado'
      WHERE (p.objeto_fuente IS NULL OR p.objeto_fuente NOT IN (${FINALES.map(() => "?").join(", ")}))
      ORDER BY (p.fecha_radicacion IS NULL), p.fecha_radicacion DESC, p.id, d.capturado_at, d.id`,
    FINALES,
  );
  const elegidos = new Map();
  for (const f of filas) {
    if (elegidos.has(f.id) || !/\.pdf(?:$|[?#])/i.test(f.url) || NO_ES_EL_RADICADO.test(f.titulo || "")) continue;
    elegidos.set(f.id, f);
    if (elegidos.size >= limite) break;
  }
  return [...elegidos.values()];
}

/**
 * Lee el objeto de hasta `max` proyectos o hasta agotar `maxMs`. `fuentes` da el fetcher de cada corporación (para respetar su
 * robots.txt y su User-Agent). Devuelve el conteo { intentos, ok, no_legible, error, pendientes }.
 */
export async function rellenarObjetos(db, fuentes, { max = 100, maxMs = 10 * 60_000, maxBytes, leer = objetoEnHilo, registro = console } = {}) {
  const inicio = Date.now();
  const cuenta = { intentos: 0, ok: 0, no_legible: 0, error: 0 };
  const pendientes = await pendientesDeObjeto(db, max);
  for (const p of pendientes) {
    if (Date.now() - inicio > maxMs) break;
    const fetcher = fuentes[p.corporacion]?.fetcher;
    if (!fetcher) continue; // corporación sin fuente habilitada
    cuenta.intentos += 1;
    let r;
    if (!(await fetcher.permitido(p.url))) r = { estado: "error", motivo: "robots.txt no lo permite" };
    else r = await leer(p.url, { userAgent: fetcher.userAgent, maxBytes });
    cuenta[r.estado] = (cuenta[r.estado] || 0) + 1;
    try {
      if (r.estado === "ok") await db.ejecutar("UPDATE proyecto SET objeto = ?, objeto_fuente = 'pdf' WHERE id = ?", [r.objeto, p.id]);
      else if (r.estado === "no_legible") await db.ejecutar("UPDATE proyecto SET objeto_fuente = 'no_legible' WHERE id = ?", [p.id]);
      else registro.warn(`[objetos] ${p.numero}: ${r.motivo}`);
    } catch (e) {
      registro.error(`[objetos] ${p.numero}: no se pudo guardar`, e?.code || e?.name);
    }
  }
  cuenta.pendientes = (await pendientesDeObjeto(db, 100_000)).length;
  cuenta.segundos = Math.round((Date.now() - inicio) / 1000);
  return cuenta;
}
