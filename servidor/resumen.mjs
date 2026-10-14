// Resumen diario en JSON (RF-TRK-07, sección 2.7 del SRS; ResumenDiarioDia en openapi.yaml 0.2.0).
//
// Un documento por día hábil con todos los proyectos que cambiaron y las sesiones nuevas desde el último JSON
// generado (D13-19): el de un lunes, o el del día hábil siguiente a un festivo, cubre todo lo ocurrido en el
// intervalo. Solo se alimenta de la corrida PROGRAMADA (D13-12): los cambios de una captura bajo demanda no
// entran, pero la corrida siguiente los vuelve a detectar contra la línea base.
//
// Contrato versionado: un cambio incompatible sube SCHEMA_VERSION. Fechas con la zona de Bogotá (P-12).

import { aSql, dia as soloDia, deSql, jsonA, jsonDe, marcadores } from "./datos/util.mjs";
import { isoBogota } from "./tiempo.mjs";

export const SCHEMA_VERSION = "1";

export function sesionJson(s, proyectoIds) {
  return {
    id: s.id,
    tipo: s.tipo,
    corporacion: s.corporacion,
    comision: s.comision_nombre ?? null,
    fechaHora: isoBogota(deSql(s.fecha_hora)),
    ordenDelDiaUrl: s.orden_del_dia_url ?? null,
    proyectoIds: [...proyectoIds].sort(),
  };
}

export async function vinculosDeSesiones(tx, ids) {
  const vinculos = new Map();
  if (!ids.length) return vinculos;
  const filas = await tx.todas(`SELECT sesion_id, proyecto_id FROM sesion_proyecto WHERE sesion_id IN (${marcadores(ids.length)})`, ids);
  for (const f of filas) {
    if (!vinculos.has(f.sesion_id)) vinculos.set(f.sesion_id, []);
    vinculos.get(f.sesion_id).push(f.proyecto_id);
  }
  return vinculos;
}

/** Cambios y sesiones nuevas pendientes (o ya incluidos en este mismo día, si se regenera). */
export async function construirContenido(tx, dia) {
  const cambios = await tx.todas(
    `SELECT c.id, c.proyecto_id, p.numero, c.tipo_cambio, c.valor_anterior, c.valor_nuevo, c.fecha, c.url_fuente
       FROM cambio_proyecto c
       JOIN ejecucion_scraping e ON e.id = c.ejecucion_id
       JOIN proyecto p ON p.id = c.proyecto_id
      WHERE e.disparador = 'programado' AND (c.incluido_en_resumen IS NULL OR c.incluido_en_resumen = ?)
      ORDER BY c.detectado_at, c.id`,
    [dia],
  );
  const sesiones = await tx.todas(
    `SELECT s.*, co.nombre AS comision_nombre
       FROM sesion s LEFT JOIN comision co ON co.id = s.comision_id
      WHERE s.en_linea_base = 0 AND (s.incluida_en_resumen IS NULL OR s.incluida_en_resumen = ?)
      ORDER BY s.fecha_hora`,
    [dia],
  );
  const vinculos = await vinculosDeSesiones(tx, sesiones.map((s) => s.id));
  return {
    contenido: {
      cambios: cambios.map((c) => ({
        proyectoId: c.proyecto_id,
        numero: c.numero,
        tipoCambio: c.tipo_cambio,
        valorAnterior: c.valor_anterior ?? null,
        valorNuevo: c.valor_nuevo ?? null,
        fecha: soloDia(c.fecha),
        urlFuente: c.url_fuente ?? null,
      })),
      sesionesNuevas: sesiones.map((s) => sesionJson(s, vinculos.get(s.id) || [])),
    },
    idsCambios: cambios.map((c) => c.id),
    idsSesiones: sesiones.map((s) => s.id),
  };
}

/** Idempotente: regenerar el mismo día reemplaza el contenido y no duplica cambios. */
export async function generarYGuardar(db, dia, ahora = new Date()) {
  return db.transaccion(async (tx) => {
    const { contenido, idsCambios, idsSesiones } = await construirContenido(tx, dia);
    const sinNovedad = !contenido.cambios.length && !contenido.sesionesNuevas.length;
    const existe = await tx.una("SELECT fecha FROM resumen_diario WHERE fecha = ?", [dia]);
    if (!existe) {
      await tx.ejecutar(
        "INSERT INTO resumen_diario (fecha, schema_version, sin_novedad, contenido, generado_at) VALUES (?, ?, ?, ?, ?)",
        [dia, SCHEMA_VERSION, sinNovedad ? 1 : 0, jsonA(contenido), aSql(ahora)],
      );
    } else {
      await tx.ejecutar(
        "UPDATE resumen_diario SET schema_version = ?, sin_novedad = ?, contenido = ?, generado_at = ? WHERE fecha = ?",
        [SCHEMA_VERSION, sinNovedad ? 1 : 0, jsonA(contenido), aSql(ahora), dia],
      );
    }
    // La fila debe existir antes de que las claves foráneas la referencien.
    if (idsCambios.length) {
      await tx.ejecutar(`UPDATE cambio_proyecto SET incluido_en_resumen = ? WHERE id IN (${marcadores(idsCambios.length)})`, [dia, ...idsCambios]);
    }
    if (idsSesiones.length) {
      await tx.ejecutar(`UPDATE sesion SET incluida_en_resumen = ? WHERE id IN (${marcadores(idsSesiones.length)})`, [dia, ...idsSesiones]);
    }
    return { fecha: dia, sinNovedad, cambios: contenido.cambios.length, sesionesNuevas: contenido.sesionesNuevas.length };
  });
}

/** ResumenDiarioDia tal como lo entrega la API. */
export function documentoDelDia(fila) {
  const contenido = jsonDe(fila.contenido) || {};
  return {
    schemaVersion: fila.schema_version,
    fecha: soloDia(fila.fecha),
    sinNovedad: Boolean(Number(fila.sin_novedad)),
    cambios: contenido.cambios || [],
    sesionesNuevas: contenido.sesionesNuevas || [],
    generadoAt: isoBogota(deSql(fila.generado_at)),
  };
}
