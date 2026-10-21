// Recolección de noticias de los medios del catálogo por RSS/Atom (Ola 3 adelantada). Guarda solo fuente, fecha,
// titular y enlace; asigna como tema la comisión cuyo asunto toca el titular. Se llama desde la corrida programada.
//
// Uso suelto:  node tareas/medios.mjs [--permitir-no-verificado]

import { pathToFileURL } from "node:url";

import { leerConfig } from "../config.mjs";
import { abrirSegunEntorno } from "../base_datos.mjs";
import { actualizarEjecucion, crearEjecucion } from "../datos/ejecuciones.mjs";
import { guardarNoticia, podarNoticias } from "../datos/medios.mjs";
import { cargarCatalogo, sincronizarCatalogo } from "../medios/catalogo.mjs";
import { leerFeed } from "../medios/feed.mjs";
import { temaDeTitular } from "../medios/temas.mjs";
import { fetcherDesde } from "../raspador/fuentes.mjs";

const MAX_BYTES_FEED = 3_000_000;
const MAX_ERRORES = 50;

/**
 * Recolecta los feeds de los medios del catálogo. Un feed caído no detiene a los demás. En producción se omiten los
 * medios con `verificado: false` (feed sin comprobar contra el servidor real) salvo que se pida lo contrario.
 */
export async function recolectarMedios(db, catalogo, fetcher, { entorno = "dev", permitirNoVerificado = false, retencionDias = 90, ahora = () => new Date(), registro = console } = {}) {
  const ids = await sincronizarCatalogo(db, catalogo);
  const ejecucionId = await crearEjecucion(db, { objetivo: "noticias", disparador: "programado", estado: "en_curso", iniciadaAt: ahora(), parametros: { medios: catalogo.medios.length } });
  const errores = [];
  let leidas = 0;
  let nuevas = 0;
  let feedsLeidos = 0;
  let omitidos = 0;
  let excluidas = 0;
  try {
    for (const medio of catalogo.medios) {
      if (!medio.verificado && entorno === "prod" && !permitirNoVerificado) {
        omitidos += 1;
        continue;
      }
      for (const feed of medio.feeds) {
        try {
          const xml = await fetcher.get(feed.url, { maxBytes: MAX_BYTES_FEED });
          const { entradas, descartadas, total } = leerFeed(xml);
          if (!total) errores.push(`${medio.clave}: el feed no trae entradas (¿cambió el formato?)`);
          else if (descartadas / total > 0.5) errores.push(`${medio.clave}: ${descartadas} de ${total} entradas sin titular o enlace`);
          feedsLeidos += 1;
          for (const e of entradas) {
            if (medio.excluirUrl.some((x) => e.url.includes(x))) {
              excluidas += 1; // p. ej. opinión: columnas, caricaturas y cartas no son noticias
              continue;
            }
            leidas += 1;
            const tema = temaDeTitular(e.titular, { exigir: medio.exigirEnTitular });
            const nueva = await guardarNoticia(db, { fuenteId: ids[medio.clave], titular: e.titular, url: e.url, fecha: e.fecha || ahora(), tema }, ahora());
            if (nueva) nuevas += 1;
          }
        } catch (e) {
          registro.error?.("[medios] feed con error:", medio.clave, e?.name);
          errores.push(`${medio.clave}: ${e?.message || e?.name}`);
        }
      }
    }
    const podadas = await podarNoticias(db, retencionDias, ahora());
    const estado = feedsLeidos || !errores.length ? "completada" : "fallida";
    await actualizarEjecucion(db, ejecucionId, {
      estado,
      registrosNuevos: nuevas,
      finalizadaAt: ahora(),
      error: errores.slice(0, MAX_ERRORES).join("\n").slice(0, 20000) || null,
      parametros: { medios: catalogo.medios.length, omitidos_no_verificados: omitidos, feeds_leidos: feedsLeidos, entradas: leidas, excluidas, nuevas, podadas, errores: errores.length },
    });
    return { ejecucionId, estado, feedsLeidos, leidas, nuevas, podadas, omitidos, errores: errores.length };
  } catch (e) {
    await actualizarEjecucion(db, ejecucionId, { estado: "fallida", finalizadaAt: ahora(), error: String(e?.message || e).slice(0, 2000) });
    throw e;
  }
}

export async function principal(argv = process.argv.slice(2)) {
  const config = leerConfig();
  const db = await abrirSegunEntorno();
  try {
    const r = await recolectarMedios(db, cargarCatalogo(), fetcherDesde(config), {
      entorno: config.entorno,
      permitirNoVerificado: argv.includes("--permitir-no-verificado"),
      retencionDias: config.noticiasRetencionDias,
    });
    console.log(`${r.estado} (feeds=${r.feedsLeidos} entradas=${r.leidas} nuevas=${r.nuevas} podadas=${r.podadas} omitidos=${r.omitidos} errores=${r.errores})`);
    return r.estado === "completada" ? 0 : 1;
  } finally {
    await db.cerrar();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal().then(
    (c) => process.exit(c),
    (e) => {
      console.error("Falla en la recolección de medios:", e?.code || e?.name, e?.message);
      process.exit(1);
    },
  );
}
