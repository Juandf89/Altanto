// Consultas de lectura de la API v1 (Ola 1). Devuelven los objetos con los nombres (camelCase) de openapi.yaml 0.2.0.

import { isoBogota, limitesDiaUtc, sumarDias, hoyBogota } from "../tiempo.mjs";
import { contiene, dia, deSql, jsonDe, marcadores, aSql } from "./util.mjs";
import { documentoDelDia, sesionJson, vinculosDeSesiones } from "../resumen.mjs";
import { fechaFueraDelPeriodo } from "../mapeo.mjs";

/** Avisos sobre la calidad del dato de la fuente. La fecha se conserva como llega; el aviso solo la marca. */
export function advertenciasDeFila(p) {
  const avisos = [];
  if (fechaFueraDelPeriodo(dia(p.fecha_radicacion), p.periodo_legislativo)) {
    avisos.push({
      codigo: "fecha_radicacion_fuera_del_periodo",
      mensaje: `La fecha de radicación que informa la fuente no cae dentro del periodo legislativo ${p.periodo_legislativo}.`,
    });
  }
  return avisos;
}

export const resumenDeFila = (p) => {
  const avisos = advertenciasDeFila(p);
  return {
    id: p.id,
    corporacionOrigen: p.corporacion_origen,
    tipo: p.tipo,
    numero: p.numero,
    periodoLegislativo: p.periodo_legislativo,
    titulo: p.titulo ?? null,
    fechaRadicacion: dia(p.fecha_radicacion),
    comision: p.comision_nombre ?? null,
    etapa: p.etapa ?? null,
    ...(avisos.length ? { advertencias: avisos } : {}),
  };
};

const COLUMNAS_RESUMEN = "p.*, c.nombre AS comision_nombre";
const UNION_COMISION = "LEFT JOIN comision c ON c.id = p.comision_id";
// MariaDB no tiene NULLS LAST: las fechas nulas van al final con una expresión portátil.
const ORDEN = "(p.fecha_radicacion IS NULL), p.fecha_radicacion DESC, p.numero, p.id";

/** Título y texto de los documentos (RF-CON-02). MariaDB: FULLTEXT en modo booleano con prefijo (+ley* encuentra
 *  «leyes», que FULLTEXT no deriva: H-44). Los términos de menos de 3 caracteres no están en el índice de InnoDB y se
 *  buscan con LIKE en el título. SQLite (pruebas): LIKE. */
export function condicionTexto(db, q) {
  const palabras = q.match(/[\p{L}\p{N}_]+/gu) || [];
  if (!palabras.length) return { sql: "1 = 0", params: [] }; // solo símbolos: no hay nada que buscar
  const largas = palabras.filter((w) => w.length >= 3);
  const cortas = palabras.filter((w) => w.length < 3);
  const partes = [];
  const params = [];
  for (const w of cortas) {
    partes.push("p.titulo LIKE ? ESCAPE '!'");
    params.push(contiene(w));
  }
  if (db.motor === "mysql") {
    if (largas.length) {
      const expresion = largas.map((w) => `+${w}*`).join(" ");
      partes.push(
        `(MATCH(p.titulo) AGAINST(? IN BOOLEAN MODE) OR EXISTS (SELECT 1 FROM documento d WHERE d.proyecto_id = p.id AND MATCH(d.titulo, d.texto_extraido) AGAINST(? IN BOOLEAN MODE)))`,
      );
      params.push(expresion, expresion);
    }
  } else {
    for (const w of largas) {
      partes.push("(p.titulo LIKE ? ESCAPE '!' OR EXISTS (SELECT 1 FROM documento d WHERE d.proyecto_id = p.id AND d.texto_extraido LIKE ? ESCAPE '!'))");
      params.push(contiene(w), contiene(w));
    }
  }
  return { sql: partes.join(" AND "), params };
}

export function filtrosProyectos(db, f) {
  const donde = [];
  const params = [];
  if (f.q) {
    const t = condicionTexto(db, f.q);
    donde.push(t.sql);
    params.push(...t.params);
  }
  if (f.corporacion) { donde.push("p.corporacion_origen = ?"); params.push(f.corporacion); }
  if (f.corporaciones) {
    if (!f.corporaciones.length) donde.push("1 = 0");
    else { donde.push(`p.corporacion_origen IN (${marcadores(f.corporaciones.length)})`); params.push(...f.corporaciones); }
  }
  if (f.comisionId) { donde.push("p.comision_id = ?"); params.push(f.comisionId); }
  if (f.numero) { donde.push("p.numero LIKE ? ESCAPE '!'"); params.push(contiene(f.numero.trim())); }
  if (f.tipo) { donde.push("p.tipo = ?"); params.push(f.tipo); }
  if (f.desde) { donde.push("p.fecha_radicacion >= ?"); params.push(f.desde); }
  if (f.hasta) { donde.push("p.fecha_radicacion <= ?"); params.push(f.hasta); }
  if (f.ano) { donde.push("p.fecha_radicacion >= ? AND p.fecha_radicacion <= ?"); params.push(`${f.ano}-01-01`, `${f.ano}-12-31`); }
  return { donde: donde.length ? `WHERE ${donde.join(" AND ")}` : "", params };
}

export async function listarProyectos(db, filtros, pagina, tamanoPagina) {
  const { donde, params } = filtrosProyectos(db, filtros);
  const { n } = await db.una(`SELECT COUNT(*) AS n FROM proyecto p ${donde}`, params);
  const filas = await db.todas(
    `SELECT ${COLUMNAS_RESUMEN} FROM proyecto p ${UNION_COMISION} ${donde} ORDER BY ${ORDEN} LIMIT ? OFFSET ?`,
    [...params, tamanoPagina, (pagina - 1) * tamanoPagina],
  );
  return { data: filas.map(resumenDeFila), meta: { pagina, tamanoPagina, total: Number(n) } };
}

export async function exportarProyectos(db, filtros, maxFilas) {
  const { donde, params } = filtrosProyectos(db, filtros);
  const filas = await db.todas(`SELECT ${COLUMNAS_RESUMEN} FROM proyecto p ${UNION_COMISION} ${donde} ORDER BY p.id LIMIT ?`, [...params, maxFilas]);
  return filas.map(resumenDeFila);
}

export async function proyectoPorId(db, id) {
  return (await db.una(`SELECT ${COLUMNAS_RESUMEN} FROM proyecto p ${UNION_COMISION} WHERE p.id = ?`, [id])) ?? null;
}

export async function detalleProyecto(db, fila) {
  const participantes = await db.todas(
    `SELECT pa.nombre, pa.tipo, pa.bancada, pp.rol FROM proyecto_participante pp
       JOIN participante pa ON pa.id = pp.participante_id WHERE pp.proyecto_id = ? ORDER BY pp.rol, pa.nombre`,
    [fila.id],
  );
  return {
    ...resumenDeFila(fila),
    numeroCruzado: fila.numero_cruzado ?? null,
    estadoActual: fila.estado_actual ?? null,
    urlFuente: fila.url_fuente ?? null,
    ultimaCapturaAt: isoBogota(deSql(fila.ultima_captura_at)),
    origenUltimaCaptura: fila.ultima_captura_origen ?? null,
    participantes: participantes.map((v) => ({ nombre: v.nombre, tipo: v.tipo ?? null, bancada: v.bancada ?? null, rol: v.rol })),
  };
}

export function estadoDeFila(fila) {
  return {
    proyectoId: fila.id,
    estadoActual: fila.estado_actual || "Sin estado informado por la fuente",
    etapa: fila.etapa ?? null,
    objeto: fila.objeto || null,
    ultimaCapturaAt: isoBogota(deSql(fila.ultima_captura_at)),
    origenUltimaCaptura: fila.ultima_captura_origen ?? null,
  };
}

export async function documentosDeProyecto(db, proyectoId, tipo, descargaHabilitada) {
  // Los documentos de un proyecto se capturan en el mismo instante y con id aleatorio: ordenar por captura daba un orden distinto
  // en cada lectura. Por tipo, título y enlace el orden es el mismo siempre (y agrupa las gacetas); `id` solo desempata. El tipo se
  // ordena con un CASE explícito (texto radicado primero) y no con ORDER BY tipo: MariaDB ordena un ENUM por su posición y SQLite por
  // texto, y el mismo proyecto saldría en orden distinto según el motor (lo mostró test:mariadb el 28-oct).
  const filas = await db.todas(
    `SELECT * FROM documento WHERE proyecto_id = ? ${tipo ? "AND tipo = ?" : ""} ORDER BY CASE tipo WHEN 'texto_radicado' THEN 0 WHEN 'ficha_tecnica_ley' THEN 1 WHEN 'ficha_tecnica_acto_legislativo' THEN 2 WHEN 'gaceta_congreso' THEN 3 ELSE 4 END, titulo, url_origen, id`,
    tipo ? [proyectoId, tipo] : [proyectoId],
  );
  return filas.map((d) => ({
    id: d.id,
    tipo: d.tipo,
    titulo: d.titulo ?? null,
    gacetaNumero: d.gaceta_numero ?? null,
    gacetaFecha: dia(d.gaceta_fecha),
    urlOrigen: d.url_origen,
    urlDescarga: descargaHabilitada && d.almacenamiento_uri ? `/v1/documentos/${d.id}/archivo` : null,
    hashSha256: d.hash_sha256 ?? null,
    capturadoAt: isoBogota(deSql(d.capturado_at)) || "",
  }));
}

export async function hitosDeProyecto(db, proyectoId, tipo) {
  const filas = await db.todas(
    `SELECT * FROM hito WHERE proyecto_id = ? ${tipo ? "AND tipo = ?" : ""} ORDER BY fecha, tipo, id`,
    tipo ? [proyectoId, tipo] : [proyectoId],
  );
  return filas.map((h) => ({
    id: h.id,
    tipo: h.tipo,
    fecha: dia(h.fecha),
    corporacion: h.corporacion ?? null,
    instancia: h.instancia ?? null,
    descripcion: h.descripcion ?? null,
    documentoId: h.documento_id ?? null,
    votacion: h.votacion_resultado
      ? { resultado: h.votacion_resultado, votosFavor: h.votos_favor ?? null, votosContra: h.votos_contra ?? null }
      : null,
  }));
}

export async function agendaSesiones(db, f) {
  const desde = f.desde || hoyBogota();
  const hasta = f.hasta || sumarDias(desde, 30);
  const [ini] = limitesDiaUtc(desde);
  const [, fin] = limitesDiaUtc(hasta);
  const donde = ["s.fecha_hora >= ?", "s.fecha_hora < ?"];
  const params = [aSql(ini), aSql(fin)];
  if (f.corporacion) { donde.push("s.corporacion = ?"); params.push(f.corporacion); }
  if (f.comisionId) { donde.push("s.comision_id = ?"); params.push(f.comisionId); }
  if (f.tipo) { donde.push("s.tipo = ?"); params.push(f.tipo); }
  if (f.proyectoId) {
    donde.push("EXISTS (SELECT 1 FROM sesion_proyecto sp WHERE sp.sesion_id = s.id AND sp.proyecto_id = ?)");
    params.push(f.proyectoId);
  }
  const sesiones = await db.todas(
    `SELECT s.*, co.nombre AS comision_nombre FROM sesion s LEFT JOIN comision co ON co.id = s.comision_id
      WHERE ${donde.join(" AND ")} ORDER BY s.fecha_hora, s.id LIMIT 500`,
    params,
  );
  const vinculos = await vinculosDeSesiones(db, sesiones.map((s) => s.id));
  return sesiones.map((s) => sesionJson(s, vinculos.get(s.id) || []));
}

export async function listarComisiones(db, corporacion) {
  const filas = await db.todas(
    `SELECT id, corporacion, nombre, tipo FROM comision ${corporacion ? "WHERE corporacion = ?" : ""} ORDER BY corporacion, nombre`,
    corporacion ? [corporacion] : [],
  );
  return filas.map((c) => ({ id: Number(c.id), corporacion: c.corporacion, nombre: c.nombre, tipo: c.tipo }));
}

export async function resumenDiario(db, fecha) {
  const fila = fecha
    ? await db.una("SELECT * FROM resumen_diario WHERE fecha = ?", [fecha])
    : await db.una("SELECT * FROM resumen_diario ORDER BY fecha DESC LIMIT 1");
  return fila ? documentoDelDia(fila) : null;
}

export async function estadoDatos(db) {
  const recientes = await db.todas(
    "SELECT estado, iniciada_at, finalizada_at, parametros FROM ejecucion_scraping WHERE disparador = 'programado' AND objetivo = 'proyectos' ORDER BY iniciada_at DESC LIMIT 30",
  );
  const fuentes = [];
  for (const corporacion of ["senado", "camara"]) {
    const ultima = recientes.find((e) => (jsonDe(e.parametros) || {}).fuente === corporacion);
    const { n, captura } = await db.una(
      "SELECT COUNT(*) AS n, MAX(ultima_captura_at) AS captura FROM proyecto WHERE corporacion_origen = ?",
      [corporacion],
    );
    fuentes.push({
      fuente: corporacion,
      ultimaEjecucionAt: ultima ? isoBogota(deSql(ultima.finalizada_at || ultima.iniciada_at)) : null,
      estado: ultima ? ultima.estado : null,
      proyectosEnBase: Number(n),
      ultimaCapturaAt: isoBogota(deSql(captura)),
    });
  }
  const r = await db.una("SELECT MAX(fecha) AS f FROM resumen_diario");
  return { fuentes, ultimoResumenDiario: dia(r?.f) };
}

export async function estadoCaptura(db, ejecucionId) {
  const e = await db.una("SELECT * FROM ejecucion_scraping WHERE id = ?", [ejecucionId]);
  if (!e || e.disparador !== "demanda") return null;
  return {
    ejecucionId: e.id,
    estado: e.estado,
    proyectoId: e.proyecto_id ?? null,
    iniciadaAt: isoBogota(deSql(e.iniciada_at)),
    finalizadaAt: isoBogota(deSql(e.finalizada_at)),
    mensaje: (jsonDe(e.parametros) || {}).mensaje ?? null,
  };
}
