// Medios: fuentes, noticias (solo fuente, fecha, titular y enlace) y ranking de más leídos (RF-MED-01, 05, 07, 08).

import { dia, aSql, deSql, sha256, uuid, booleano } from "./util.mjs";
import { isoBogota, limitesDiaUtc } from "../tiempo.mjs";
import { temaDeComision } from "../medios/temas.mjs";

export const fuenteDeFila = (f) => ({
  id: Number(f.id),
  nombre: f.nombre,
  tipo: f.tipo,
  ...(f.alcance ? { alcance: f.alcance } : {}),
  urlBase: f.url_base,
  activa: Boolean(Number(f.activa)),
});

export const noticiaDeFila = (n) => ({
  id: n.id,
  fuenteId: Number(n.fuente_id),
  titular: n.titular,
  url: n.url,
  fechaPublicacion: isoBogota(deSql(n.fecha_publicacion)),
  ...(n.tema ? { tema: n.tema } : {}),
});

// ------------------------------------------------------------------------------------------------ escritura
/** Crea o actualiza una fuente por su clave. Devuelve su id. */
export async function upsertFuente(db, f) {
  const existente = await db.una("SELECT id FROM fuente_noticia WHERE clave = ?", [f.clave]);
  if (existente) {
    await db.ejecutar("UPDATE fuente_noticia SET nombre = ?, tipo = ?, alcance = ?, url_base = ?, activa = ? WHERE id = ?", [
      f.nombre, f.tipo, f.alcance ?? null, f.urlBase, booleano(f.activa ?? true), existente.id,
    ]);
    return Number(existente.id);
  }
  await db.ejecutar("INSERT INTO fuente_noticia (clave, nombre, tipo, alcance, url_base, activa) VALUES (?, ?, ?, ?, ?, ?)", [
    f.clave, f.nombre, f.tipo, f.alcance ?? null, f.urlBase, booleano(f.activa ?? true),
  ]);
  return Number((await db.una("SELECT id FROM fuente_noticia WHERE clave = ?", [f.clave])).id);
}

/** Guarda una noticia si su enlace no estaba. Devuelve true si es nueva. El tema ya clasificado se conserva. */
export async function guardarNoticia(db, { fuenteId, titular, url, fecha, tema }, ahora = new Date()) {
  const hash = sha256(url);
  const previa = await db.una("SELECT id FROM noticia WHERE url_hash = ?", [hash]);
  if (previa) return false;
  await db.ejecutar(
    "INSERT INTO noticia (id, fuente_id, titular, url, url_hash, fecha_publicacion, tema, capturada_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    [uuid(), fuenteId, titular, url, hash, aSql(fecha), tema ?? null, aSql(ahora)],
  );
  return true;
}

/** Borra las noticias más viejas que `dias` días (conservamos solo lo necesario para la consulta reciente). */
export async function podarNoticias(db, dias, ahora = new Date()) {
  const corte = new Date(ahora.getTime() - dias * 86400000);
  const { n } = await db.una("SELECT COUNT(*) AS n FROM noticia WHERE fecha_publicacion < ?", [aSql(corte)]);
  if (Number(n)) await db.ejecutar("DELETE FROM noticia WHERE fecha_publicacion < ?", [aSql(corte)]);
  return Number(n);
}

/** Reemplaza el ranking de una fecha de corte. `items` = [{ alcance, posicion, fuenteId, metrica, valor }]. */
export async function guardarRanking(db, fechaCorte, fuenteRanking, items) {
  await db.transaccion(async (tx) => {
    await tx.ejecutar("DELETE FROM ranking_medios WHERE fecha_corte = ?", [fechaCorte]);
    for (const i of items) {
      await tx.ejecutar(
        "INSERT INTO ranking_medios (fecha_corte, alcance, posicion, fuente_id, metrica, valor, fuente_ranking) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [fechaCorte, i.alcance, i.posicion, i.fuenteId, i.metrica ?? null, i.valor ?? null, fuenteRanking],
      );
    }
  });
}

// ------------------------------------------------------------------------------------------------ lectura
export async function listarFuentes(db, tipo) {
  const filas = await db.todas(`SELECT * FROM fuente_noticia ${tipo ? "WHERE tipo = ?" : ""} ORDER BY tipo, alcance, nombre`, tipo ? [tipo] : []);
  return filas.map(fuenteDeFila);
}

/**
 * Filtros: fuenteId, tipoFuente, desde, hasta (días en hora de Bogotá, como en el resto de la API) y tema (nombre de la
 * comisión).
 */
export async function listarNoticias(db, f, pagina, tamanoPagina) {
  const donde = [];
  const params = [];
  if (f.fuenteId) { donde.push("n.fuente_id = ?"); params.push(f.fuenteId); }
  if (f.tipoFuente) { donde.push("s.tipo = ?"); params.push(f.tipoFuente); }
  if (f.tema) { donde.push("n.tema = ?"); params.push(f.tema); }
  if (f.desde) { donde.push("n.fecha_publicacion >= ?"); params.push(aSql(limitesDiaUtc(f.desde)[0])); }
  if (f.hasta) { donde.push("n.fecha_publicacion < ?"); params.push(aSql(limitesDiaUtc(f.hasta)[1])); }
  const cond = donde.length ? `WHERE ${donde.join(" AND ")}` : "";
  const base = `FROM noticia n JOIN fuente_noticia s ON s.id = n.fuente_id ${cond}`;
  const { total } = await db.una(`SELECT COUNT(*) AS total ${base}`, params);
  const filas = await db.todas(`SELECT n.* ${base} ORDER BY n.fecha_publicacion DESC, n.id LIMIT ? OFFSET ?`, [...params, tamanoPagina, (pagina - 1) * tamanoPagina]);
  return { data: filas.map(noticiaDeFila), meta: { pagina, tamanoPagina, total: Number(total) } };
}

/** Tema (comisión) del proyecto, o null si no tiene comisión constitucional. */
export async function temaDelProyecto(db, proyectoId) {
  const fila = await db.una("SELECT c.nombre AS nombre FROM proyecto p LEFT JOIN comision c ON c.id = p.comision_id WHERE p.id = ?", [proyectoId]);
  return fila ? { existe: true, tema: temaDeComision(fila.nombre) } : { existe: false, tema: null };
}

/** Ranking vigente (la fecha de corte más reciente), o null si no hay ninguno. */
export async function rankingVigente(db) {
  const corte = await db.una("SELECT MAX(fecha_corte) AS f FROM ranking_medios");
  if (!corte?.f) return null;
  const fecha = dia(corte.f);
  const filas = await db.todas(
    `SELECT r.alcance, r.posicion, r.metrica, r.valor, r.fuente_ranking, s.*
       FROM ranking_medios r JOIN fuente_noticia s ON s.id = r.fuente_id WHERE r.fecha_corte = ? ORDER BY r.posicion`,
    [fecha],
  );
  const item = (r) => ({
    posicion: Number(r.posicion),
    fuente: fuenteDeFila(r),
    ...(r.metrica ? { metrica: r.metrica } : {}),
    ...(r.valor != null ? { valor: Number(r.valor) } : {}),
  });
  return {
    fechaCorte: fecha,
    fuenteRanking: filas[0]?.fuente_ranking ?? null,
    nacional: filas.filter((r) => r.alcance === "nacional").map(item),
    internacional: filas.filter((r) => r.alcance === "internacional").map(item),
  };
}
