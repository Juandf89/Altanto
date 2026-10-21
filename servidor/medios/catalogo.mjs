// Catálogo fijo de medios (DT-03, D13-24): los 5 más leídos del país y los 5 más leídos a nivel internacional, con el
// origen y la metodología del ranking. Vive en medios/catalogo.yaml; este módulo lo lee, lo valida y lo sincroniza con la base.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

import { guardarRanking, upsertFuente } from "../datos/medios.mjs";

export const RUTA_CATALOGO = path.join(path.dirname(fileURLToPath(import.meta.url)), "catalogo.yaml");

/** Valida y normaliza el catálogo; lanza un Error con todos los problemas encontrados. */
export function leerCatalogo(texto) {
  const crudo = parse(texto) || {};
  const problemas = [];
  const medios = [];
  const claves = new Set();
  const posiciones = new Set();
  for (const m of crudo.medios || []) {
    const nombre = m?.nombre || m?.clave || "(sin nombre)";
    if (!/^[a-z0-9-]{2,60}$/.test(m?.clave || "")) problemas.push(`${nombre}: clave inválida`);
    if (claves.has(m?.clave)) problemas.push(`${nombre}: clave repetida`);
    claves.add(m?.clave);
    if (!["nacional", "internacional"].includes(m?.alcance)) problemas.push(`${nombre}: alcance debe ser nacional o internacional`);
    if (!/^https?:\/\//.test(m?.url_base || "")) problemas.push(`${nombre}: url_base inválida`);
    const feeds = (m?.feeds || []).map((f) => (typeof f === "string" ? { url: f } : f));
    if (feeds.some((f) => !/^https?:\/\//.test(f?.url || ""))) problemas.push(`${nombre}: algún feed no es una URL http(s)`);
    const r = m?.ranking;
    if (r) {
      const llave = `${m.alcance}:${r.posicion}`;
      if (!Number.isInteger(r.posicion) || r.posicion < 1 || r.posicion > 5) problemas.push(`${nombre}: ranking.posicion debe estar entre 1 y 5`);
      if (posiciones.has(llave)) problemas.push(`${nombre}: la posición ${r.posicion} ${m.alcance} ya está ocupada`);
      posiciones.add(llave);
    }
    medios.push({
      clave: m?.clave,
      nombre: m?.nombre,
      alcance: m?.alcance,
      idioma: m?.idioma || "es",
      urlBase: m?.url_base,
      feeds,
      verificado: m?.verificado === true,
      excluirUrl: Array.isArray(m?.excluir_url) ? m.excluir_url.map(String).filter(Boolean) : [],
      ranking: r ? { posicion: r.posicion, metrica: r.metrica ?? null, valor: r.valor ?? null } : null,
      exigirEnTitular: m?.exigir_en_titular ?? (m?.alcance === "internacional" ? "colombia" : null),
    });
  }
  if (problemas.length) throw new Error(`catalogo.yaml inválido: ${problemas.join("; ")}`);
  return {
    ranking: crudo.ranking ? { fechaCorte: String(crudo.ranking.fecha_corte), fuente: String(crudo.ranking.fuente || "") } : null,
    medios,
  };
}

export function cargarCatalogo(ruta = RUTA_CATALOGO) {
  if (!fs.existsSync(ruta)) return { ranking: null, medios: [] };
  return leerCatalogo(fs.readFileSync(ruta, "utf8"));
}

/** Deja en la base las fuentes y el ranking del catálogo. Devuelve { clave → id de la fuente }. */
export async function sincronizarCatalogo(db, catalogo) {
  const ids = {};
  for (const m of catalogo.medios) {
    ids[m.clave] = await upsertFuente(db, { clave: m.clave, nombre: m.nombre, tipo: "medio", alcance: m.alcance, urlBase: m.urlBase, activa: m.verificado && m.feeds.length > 0 });
  }
  const items = catalogo.medios
    .filter((m) => m.ranking)
    .map((m) => ({ alcance: m.alcance, posicion: m.ranking.posicion, fuenteId: ids[m.clave], metrica: m.ranking.metrica, valor: m.ranking.valor }));
  if (catalogo.ranking && items.length) await guardarRanking(db, catalogo.ranking.fechaCorte, catalogo.ranking.fuente, items);
  return ids;
}
