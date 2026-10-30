// Carga de registros normalizados a la base y detección de cambios (RF-TRK-04, D13-12, H-35).
//
// Regla de la captura (D13-12): la tarea programada y la captura bajo demanda escriben en las mismas tablas y se
// distinguen por `proyecto.ultima_captura_origen`.
//
// Detección de cambios (H-35): la corrida PROGRAMADA compara contra `proyecto.linea_base_programada` (lo que dejó
// la corrida programada anterior) y la actualiza al terminar. La captura bajo demanda compara contra lo guardado
// en ese momento, registra el cambio en `cambio_proyecto` con su propia ejecución y NO toca la línea base: la
// corrida programada siguiente vuelve a detectar el cambio y lo reporta en el resumen diario. Un proyecto sin
// línea base (primera carga) no reporta cambios.
//
// Todas las funciones reciben `tx` (la conexión o una transacción de conexion.mjs) como primer argumento.

import crypto from "node:crypto";

import * as mapeo from "../mapeo.mjs";
import { diaBogota } from "../tiempo.mjs";
import { aSql, dia, jsonA, jsonDe, recortar, sha256, uuid } from "./util.mjs";

export class SinPeriodoLegislativo extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = "SinPeriodoLegislativo";
  }
}
export class SesionInvalida extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = "SesionInvalida";
  }
}

// ----------------------------------------------------------------------------------------------- huellas
function canonico(valor) {
  if (Array.isArray(valor)) return `[${valor.map(canonico).join(",")}]`;
  if (valor && typeof valor === "object") {
    return `{${Object.keys(valor).sort().map((k) => `${JSON.stringify(k)}:${canonico(valor[k])}`).join(",")}}`;
  }
  return JSON.stringify(valor ?? null);
}

/**
 * Objeto y su fuente tal como quedan guardados al cargar lo que dice el portal. Lo que decidió la tarea «objetos» no se pisa:
 * el objeto leído del texto radicado ('pdf') se queda, y 'no_legible' también (si no, el PDF escaneado se volvería a intentar
 * cada vez que el proyecto cambie); en ese caso sí se guarda el objeto del portal, si lo trae.
 */
export function objetoAGuardar(anterior, reg) {
  if (anterior?.objeto_fuente === "pdf") return { objeto: anterior.objeto ?? null, fuente: "pdf" };
  const objeto = reg.objeto ?? anterior?.objeto ?? null;
  if (anterior?.objeto_fuente === "no_legible") return { objeto, fuente: "no_legible" };
  return { objeto, fuente: reg.objeto != null ? "portal" : anterior?.objeto_fuente ?? null };
}

export function hashRegistro(reg) {
  // `objeto` tampoco entra: se agregó después de la primera carga y se guarda aparte (ver upsertProyecto), de modo que leerlo
  // por primera vez no marque como «actualizados» a los proyectos ya cargados.
  const { urlDetalle: _omitido, objeto: _objeto, ...resto } = reg;
  // gacetaNumero se deduce del título (ya está en la huella): dejarlo fuera evita marcar como «actualizados» a los proyectos
  // que ya estaban cargados cuando el lector empezó a extraerlo.
  const documentos = (resto.documentos || []).map(({ gacetaNumero: _g, ...d }) => d);
  return crypto.createHash("sha256").update(canonico({ ...resto, documentos }), "utf8").digest("hex");
}

// ------------------------------------------------------------------------------------------ instantáneas
const claveHito = (tipo, fecha, instancia) => `${tipo}|${fecha}|${instancia || ""}`;

export function snapshotDeRegistro(reg, hitos, documentos, comision) {
  const hs = {};
  for (const h of hitos) hs[claveHito(h.tipo, h.fecha, h.instancia)] = (h.descripcion || "").slice(0, 200);
  const ds = {};
  for (const [k, v] of documentos) ds[k] = v.slice(0, 200);
  return { estado_actual: reg.estado, etapa: reg.estadoCodigo, comision, hitos: hs, documentos: ds };
}

export async function snapshotDeProyecto(tx, p) {
  const comision = p.comision_id ? await tx.una("SELECT nombre FROM comision WHERE id = ?", [p.comision_id]) : null;
  const hitos = await tx.todas("SELECT tipo, fecha, instancia, descripcion FROM hito WHERE proyecto_id = ?", [p.id]);
  const docs = await tx.todas("SELECT url_hash, titulo, url_origen FROM documento WHERE proyecto_id = ?", [p.id]);
  const hs = {};
  for (const h of hitos) hs[claveHito(h.tipo, dia(h.fecha), h.instancia)] = (h.descripcion || "").slice(0, 200);
  const ds = {};
  for (const d of docs) ds[d.url_hash] = (d.titulo || d.url_origen).slice(0, 200);
  return { estado_actual: p.estado_actual, etapa: p.etapa, comision: comision?.nombre ?? null, hitos: hs, documentos: ds };
}

/** Cambios entre dos instantáneas. Lo que el portal deje de mostrar no se reporta. */
export function diferencias(base, nuevo) {
  const cambios = [];
  if ((base.estado_actual || "") !== (nuevo.estado_actual || "")) {
    cambios.push({ tipoCambio: "cambio_estado", anterior: base.estado_actual ?? null, nuevo: nuevo.estado_actual ?? null, fecha: null });
  }
  if ((base.etapa || "") !== (nuevo.etapa || "")) {
    cambios.push({ tipoCambio: "cambio_etapa", anterior: base.etapa ?? null, nuevo: nuevo.etapa ?? null, fecha: null });
  }
  if ((base.comision || "") !== (nuevo.comision || "")) {
    cambios.push({
      tipoCambio: "otro",
      anterior: base.comision ? `Comisión: ${base.comision}` : null,
      nuevo: `Comisión: ${nuevo.comision || "—"}`,
      fecha: null,
    });
  }
  const hitosBase = base.hitos || {};
  for (const [clave, descripcion] of Object.entries(nuevo.hitos || {})) {
    if (!(clave in hitosBase)) {
      const [tipo, fecha] = clave.split("|");
      cambios.push({ tipoCambio: "hito_nuevo", anterior: null, nuevo: descripcion || tipo, fecha });
    }
  }
  const docsBase = base.documentos || {};
  for (const [clave, titulo] of Object.entries(nuevo.documentos || {})) {
    if (!(clave in docsBase)) cambios.push({ tipoCambio: "otro", anterior: null, nuevo: `Documento: ${titulo}`, fecha: null });
  }
  return cambios;
}

// ----------------------------------------------------------------------------------------------- catálogos
export async function obtenerComision(tx, corporacion, nombre) {
  if (!nombre) return null;
  const limpio = recortar(nombre.split(/\s+/).filter(Boolean).join(" "), 200);
  const existente = await tx.una("SELECT id, nombre FROM comision WHERE corporacion = ? AND nombre = ?", [corporacion, limpio]);
  if (existente) return existente;
  const r = await tx.ejecutar("INSERT INTO comision (corporacion, nombre, tipo) VALUES (?, ?, ?)", [corporacion, limpio, mapeo.tipoComision(limpio)]);
  return { id: r.idInsertado, nombre: limpio };
}

async function obtenerParticipante(tx, corporacion, nombre) {
  const limpio = recortar(nombre.split(/\s+/).filter(Boolean).join(" "), 300);
  const tipo = mapeo.tipoParticipante(limpio);
  const p = await tx.una("SELECT id FROM participante WHERE nombre = ? AND tipo = ? AND corporacion = ?", [limpio, tipo, corporacion]);
  if (p) return p.id;
  const id = uuid();
  await tx.ejecutar("INSERT INTO participante (id, nombre, tipo, corporacion) VALUES (?, ?, ?, ?)", [id, limpio, tipo, corporacion]);
  return id;
}

// ----------------------------------------------------------------------------------------------- proyectos
/**
 * origen: 'programada' (tarea de lunes a viernes) o 'demanda' (captura anónima).
 * Devuelve { proyectoId, nuevo, actualizado, cambios, advertencias }.
 */
export async function upsertProyecto(tx, reg, { ejecucionId, origen, periodoDefecto = null, ahora = new Date() }) {
  const periodo = mapeo.periodoLegislativo(reg.legislatura, reg.fechaRadicacion) ?? periodoDefecto;
  if (periodo == null) throw new SinPeriodoLegislativo(`${reg.numero}: sin legislatura ni fecha de radicación`);
  const tipo = mapeo.TIPO_PROYECTO_A_DB[reg.tipoProyecto];
  const comision = await obtenerComision(tx, reg.camara, reg.comision);
  const { hitos, advertencias } = mapeo.hitosNormalizados(reg);
  const documentos = new Map(reg.documentos.map((d) => [sha256(d.url), d]));
  const nuevoSnap = snapshotDeRegistro(reg, hitos, new Map([...documentos].map(([k, d]) => [k, d.titulo || d.url])), comision?.nombre ?? null);
  const nuevoHash = hashRegistro(reg);

  const existente = await tx.una(
    "SELECT * FROM proyecto WHERE corporacion_origen = ? AND tipo = ? AND numero = ? AND periodo_legislativo = ?",
    [reg.camara, tipo, reg.numero, periodo],
  );

  const campos = (anterior) => ({
    titulo: reg.titulo,
    objeto: objetoAGuardar(anterior, reg).objeto,
    objeto_fuente: objetoAGuardar(anterior, reg).fuente,
    fecha_radicacion: reg.fechaRadicacion ?? dia(anterior?.fecha_radicacion) ?? null,
    comision_id: comision?.id ?? anterior?.comision_id ?? null,
    estado_actual: recortar(reg.estado || "", 200) || null,
    etapa: recortar(reg.estadoCodigo || "", 200) || null,
    url_fuente: reg.urlFuente ?? anterior?.url_fuente ?? null,
    hash_contenido: nuevoHash,
    ultima_captura_at: aSql(ahora),
  });

  if (!existente) {
    const id = uuid();
    const c = campos(null);
    await tx.ejecutar(
      `INSERT INTO proyecto (id, corporacion_origen, tipo, numero, periodo_legislativo, titulo, objeto, objeto_fuente, fecha_radicacion, comision_id,
         etapa, estado_actual, url_fuente, hash_contenido, ultima_captura_at, ultima_captura_origen,
         linea_base_programada, linea_base_programada_at, creado_at, actualizado_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, reg.camara, tipo, reg.numero, periodo, c.titulo, c.objeto, c.objeto_fuente, c.fecha_radicacion, c.comision_id, c.etapa, c.estado_actual,
        c.url_fuente, c.hash_contenido, c.ultima_captura_at, origen,
        origen === "programada" ? jsonA(nuevoSnap) : null, origen === "programada" ? aSql(ahora) : null, aSql(ahora), aSql(ahora),
      ],
    );
    await sincronizarHijos(tx, id, reg, hitos, documentos, ahora);
    return { proyectoId: id, nuevo: true, actualizado: false, cambios: [], advertencias };
  }

  const base = origen === "programada" ? jsonDe(existente.linea_base_programada) : await snapshotDeProyecto(tx, existente);
  const cambios = base ? diferencias(base, nuevoSnap) : [];

  const contenidoNuevo = existente.hash_contenido !== nuevoHash;
  if (contenidoNuevo) {
    const c = campos(existente);
    await tx.ejecutar(
      `UPDATE proyecto SET titulo = ?, objeto = ?, objeto_fuente = ?, fecha_radicacion = ?, comision_id = ?, estado_actual = ?, etapa = ?, url_fuente = ?,
         hash_contenido = ?, ultima_captura_at = ?, actualizado_at = ? WHERE id = ?`,
      [c.titulo, c.objeto, c.objeto_fuente, c.fecha_radicacion, c.comision_id, c.estado_actual, c.etapa, c.url_fuente, c.hash_contenido, c.ultima_captura_at, aSql(ahora), existente.id],
    );
    await sincronizarHijos(tx, existente.id, reg, hitos, documentos, ahora);
  } else if (reg.objeto != null) {
    // Primera lectura del objeto de un proyecto ya cargado (o el portal lo corrigió): no cambia la huella ni cuenta como cambio.
    const o = objetoAGuardar(existente, reg);
    if (o.objeto !== (existente.objeto ?? null) || o.fuente !== (existente.objeto_fuente ?? null)) {
      await tx.ejecutar("UPDATE proyecto SET objeto = ?, objeto_fuente = ? WHERE id = ?", [o.objeto, o.fuente, existente.id]);
    }
  }
  await tx.ejecutar("UPDATE proyecto SET ultima_captura_at = ?, ultima_captura_origen = ?, actualizado_at = ? WHERE id = ?", [aSql(ahora), origen, aSql(ahora), existente.id]);
  if (origen === "programada") {
    await tx.ejecutar("UPDATE proyecto SET linea_base_programada = ?, linea_base_programada_at = ? WHERE id = ?", [jsonA(nuevoSnap), aSql(ahora), existente.id]);
  }
  for (const c of cambios) {
    await tx.ejecutar(
      `INSERT INTO cambio_proyecto (id, proyecto_id, ejecucion_id, detectado_at, tipo_cambio, valor_anterior, valor_nuevo, fecha, url_fuente)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [uuid(), existente.id, ejecucionId, aSql(ahora), c.tipoCambio, c.anterior, c.nuevo, c.fecha ?? diaBogota(ahora), reg.urlFuente],
    );
  }
  return { proyectoId: existente.id, nuevo: false, actualizado: contenidoNuevo || cambios.length > 0, cambios, advertencias };
}

/**
 * Lo ya guardado de un proyecto que el listado volvió a mostrar: { id, estado_actual, etapa, comision, fecha_radicacion }
 * o null. Sirve para decidir si hace falta pedir su detalle (la ficha de la Cámara pesa ~750 KB).
 */
export async function proyectoPrevio(tx, reg) {
  const periodo = mapeo.periodoLegislativo(reg.legislatura, reg.fechaRadicacion);
  if (periodo == null) return null;
  return tx.una(
    `SELECT p.id, p.estado_actual, p.etapa, p.fecha_radicacion, c.nombre AS comision
       FROM proyecto p LEFT JOIN comision c ON c.id = p.comision_id
      WHERE p.corporacion_origen = ? AND p.tipo = ? AND p.numero = ? AND p.periodo_legislativo = ?`,
    [reg.camara, mapeo.TIPO_PROYECTO_A_DB[reg.tipoProyecto], reg.numero, periodo],
  );
}

/** El listado lo confirma sin cambios: solo se anota la captura. No toca la línea base ni los hijos. */
export async function confirmarProyecto(tx, proyectoId, ahora = new Date()) {
  await tx.ejecutar("UPDATE proyecto SET ultima_captura_at = ?, ultima_captura_origen = 'programada' WHERE id = ?", [aSql(ahora), proyectoId]);
}

/** Agrega hitos, documentos y autores nuevos. No borra lo que el portal deje de mostrar. */
async function sincronizarHijos(tx, proyectoId, reg, hitos, documentos, ahora) {
  const hitosPrevios = new Map();
  for (const h of await tx.todas("SELECT id, tipo, fecha, instancia, votacion_resultado FROM hito WHERE proyecto_id = ?", [proyectoId])) {
    hitosPrevios.set(claveHito(h.tipo, dia(h.fecha), h.instancia), h);
  }
  for (const h of hitos) {
    const previo = hitosPrevios.get(claveHito(h.tipo, h.fecha, h.instancia));
    if (!previo) {
      await tx.ejecutar(
        `INSERT INTO hito (id, proyecto_id, tipo, fecha, corporacion, instancia, descripcion, votacion_resultado, votos_favor, votos_contra, instancia_clave)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [uuid(), proyectoId, h.tipo, h.fecha, h.corporacion, h.instancia, h.descripcion, h.votacionResultado, h.votosFavor, h.votosContra, h.instancia || ""],
      );
    } else if (h.votacionResultado && !previo.votacion_resultado) {
      await tx.ejecutar("UPDATE hito SET votacion_resultado = ?, votos_favor = ?, votos_contra = ? WHERE id = ?", [h.votacionResultado, h.votosFavor, h.votosContra, previo.id]);
    }
  }

  const previos = new Map((await tx.todas("SELECT url_hash, gaceta_numero FROM documento WHERE proyecto_id = ?", [proyectoId])).map((d) => [d.url_hash, d.gaceta_numero]));
  for (const [urlHash, d] of documentos) {
    const tipo = mapeo.tipoDocumento(d.tipo, d.titulo);
    // Solo las gacetas llevan número; si el lector no lo trajo, se intenta con el título.
    const gaceta = tipo === "gaceta_congreso" ? (d.gacetaNumero || mapeo.numeroDeGaceta(d.titulo))?.slice(0, 40) ?? null : null;
    if (previos.has(urlHash)) {
      // Documentos cargados antes de que existiera la extracción: se les completa el número, sin tocar lo demás.
      if (gaceta && !previos.get(urlHash)) {
        await tx.ejecutar("UPDATE documento SET gaceta_numero = ? WHERE proyecto_id = ? AND url_hash = ?", [gaceta, proyectoId, urlHash]);
        previos.set(urlHash, gaceta);
      }
      continue;
    }
    previos.set(urlHash, gaceta);
    await tx.ejecutar(
      "INSERT INTO documento (id, proyecto_id, tipo, titulo, gaceta_numero, url_origen, url_hash, capturado_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [uuid(), proyectoId, tipo, d.titulo, gaceta, d.url, urlHash, aSql(ahora)],
    );
  }

  const vinculados = new Set((await tx.todas("SELECT participante_id, rol FROM proyecto_participante WHERE proyecto_id = ?", [proyectoId])).map((v) => `${v.participante_id}|${v.rol}`));
  for (const nombre of reg.autores) {
    const pid = await obtenerParticipante(tx, reg.camara, nombre);
    if (!vinculados.has(`${pid}|autor`)) {
      vinculados.add(`${pid}|autor`);
      await tx.ejecutar("INSERT INTO proyecto_participante (proyecto_id, participante_id, rol) VALUES (?, ?, 'autor')", [proyectoId, pid]);
    }
  }
}

// ----------------------------------------------------------------------------------------------- sesiones
/** Hasta dónde llega la lectura de la agenda hacia adelante: lo que esté más lejos no se retira por no aparecer. */
export const HORIZONTE_AGENDA_DIAS = 14;

/**
 * Retira las sesiones FUTURAS de una corporación (hasta el horizonte de la lectura) que la lectura completa más reciente ya no
 * trae: canceladas, aplazadas o movidas de hora. Lo pasado y lo más lejano no se toca. `idsVistos` no puede ir vacío (una lectura
 * vacía es un fallo de la fuente, no una agenda sin sesiones). Devuelve cuántas retiró.
 */
export async function retirarSesionesAusentes(tx, corporacion, idsVistos, ahora = new Date()) {
  if (!idsVistos.length) return 0;
  const hasta = new Date(ahora.getTime() + HORIZONTE_AGENDA_DIAS * 86_400_000);
  const marcas = idsVistos.map(() => "?").join(", ");
  const r = await tx.ejecutar(
    `DELETE FROM sesion WHERE corporacion = ? AND fecha_hora >= ? AND fecha_hora < ? AND id NOT IN (${marcas})`,
    [corporacion, aSql(ahora), aSql(hasta), ...idsVistos],
  );
  return r.cambios;
}

/** Devuelve { sesionId, creada }. En la corrida de línea base la sesión se carga pero no cuenta como novedad. */
export async function upsertSesion(tx, reg, { ahora = new Date(), baseline = false } = {}) {
  const fechaHora = new Date(Date.parse(`${reg.fechaHora.slice(0, 19)}Z`) + 5 * 3600 * 1000); // hora de Bogotá → UTC
  const tipo = mapeo.tipoSesion(reg.tipo, reg.comision);
  let comision = await obtenerComision(tx, reg.camara, reg.comision);
  if (tipo === "comision" && comision === null) throw new SesionInvalida(`sesión de comisión sin comisión (${reg.fechaHora})`);
  if (tipo === "plenaria") comision = null;
  const clave = comision ? comision.id : 0;

  let sesion = await tx.una(
    "SELECT id FROM sesion WHERE tipo = ? AND corporacion = ? AND comision_clave = ? AND fecha_hora = ?",
    [tipo, reg.camara, clave, aSql(fechaHora)],
  );
  const creada = !sesion;
  if (creada) {
    const id = uuid();
    await tx.ejecutar(
      `INSERT INTO sesion (id, tipo, corporacion, comision_id, fecha_hora, orden_del_dia_url, comision_clave, en_linea_base)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, tipo, reg.camara, comision?.id ?? null, aSql(fechaHora), reg.ordenDelDiaUrl, clave, baseline ? 1 : 0],
    );
    sesion = { id };
  } else if (reg.ordenDelDiaUrl) {
    await tx.ejecutar("UPDATE sesion SET orden_del_dia_url = ? WHERE id = ?", [reg.ordenDelDiaUrl, sesion.id]);
  }

  const ya = new Set((await tx.todas("SELECT proyecto_id FROM sesion_proyecto WHERE sesion_id = ?", [sesion.id])).map((r) => r.proyecto_id));
  for (const numero of reg.proyectosNumeros) {
    const p = await tx.una(
      "SELECT id FROM proyecto WHERE corporacion_origen = ? AND numero = ? ORDER BY periodo_legislativo DESC LIMIT 1",
      [reg.camara, numero],
    );
    if (p && !ya.has(p.id)) {
      ya.add(p.id);
      await tx.ejecutar("INSERT INTO sesion_proyecto (sesion_id, proyecto_id) VALUES (?, ?)", [sesion.id, p.id]);
    }
  }
  return { sesionId: sesion.id, creada };
}
