// Lector de feeds RSS 2.0 y Atom. Solo toma fuente, fecha, titular y enlace (RF-MED-05, H-18): nunca el resumen
// ni el cuerpo de la noticia.

import * as cheerio from "cheerio";

const MAX_TITULAR = 500;
const PARAMETROS_DE_SEGUIMIENTO = /^(utm_|fbclid$|gclid$|mc_|ref$|ref_src$|cmpid$|outputType$)/i;

/** Enlace sin fragmento ni parámetros de seguimiento; null si no es http(s). */
export function normalizarEnlace(texto) {
  let u;
  try {
    u = new URL(String(texto || "").trim());
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  u.hash = "";
  for (const k of [...u.searchParams.keys()]) if (PARAMETROS_DE_SEGUIMIENTO.test(k)) u.searchParams.delete(k);
  return u.toString();
}

function fechaDe(texto) {
  if (!texto) return null;
  const f = new Date(String(texto).trim());
  return Number.isNaN(f.getTime()) ? null : f;
}

const limpiar = (t) => String(t || "").replace(/\s+/g, " ").trim();

/**
 * Entradas de un feed: { titular, url, fecha (Date | null) }. `problemas` cuenta lo que se descartó (sin titular o
 * sin enlace utilizable) para poder avisar si la estructura del feed cambió.
 */
export function leerFeed(xml) {
  const $ = cheerio.load(String(xml), { xmlMode: true });
  const nodos = $("item").length ? $("item").toArray() : $("entry").toArray();
  const entradas = [];
  let descartadas = 0;
  for (const n of nodos) {
    const el = $(n);
    const titular = limpiar(el.children("title").first().text()).slice(0, MAX_TITULAR);
    let enlace = limpiar(el.children("link").first().text());
    if (!enlace) {
      const alterno = el.children("link").toArray().find((l) => ($(l).attr("rel") || "alternate") === "alternate" && $(l).attr("href"));
      enlace = alterno ? $(alterno).attr("href") : "";
    }
    const url = normalizarEnlace(enlace);
    if (!titular || !url) {
      descartadas += 1;
      continue;
    }
    const fecha = fechaDe(el.children("pubDate").first().text())
      || fechaDe(el.children("published").first().text())
      || fechaDe(el.children("updated").first().text())
      || fechaDe(el.children().filter((_, c) => c.name === "dc:date").first().text());
    entradas.push({ titular, url, fecha });
  }
  return { entradas, descartadas, total: nodos.length };
}
