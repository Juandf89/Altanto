// Reparaciones de datos que corren al arrancar la app. Todas son idempotentes: sin nada que reparar no cambian nada.

import { numeroDeGaceta } from "../mapeo.mjs";
import { ORDINALES_COMISION } from "../raspador/lectores.mjs";

const NOMBRE_CONSTITUCIONAL = /^comisi[oó]n\s+([a-záéíóúñ]+)\s+constitucional\s+permanente$/i;

/** «Comisión Septima Constitucional Permanente» → «Comisión Séptima Constitucional Permanente»; null si no hace falta. */
export function nombreCanonicoDeComision(nombre) {
  const m = NOMBRE_CONSTITUCIONAL.exec(String(nombre || "").trim().replace(/\s+/g, " "));
  if (!m) return null;
  const sinTilde = m[1].normalize("NFD").replace(/\p{Mn}/gu, "").toUpperCase();
  const ordinal = ORDINALES_COMISION[sinTilde];
  return ordinal ? `Comisión ${ordinal} Constitucional Permanente` : null;
}

/**
 * Deja cada comisión constitucional con su nombre canónico (con tilde). Hace falta porque el Senado entregó «SEPTIMA» sin
 * tilde y MariaDB (colación utf8mb4_unicode_ci, sin tildes) trata «Septima» y «Séptima» como el mismo valor: el lector
 * corregido seguiría encontrando la fila vieja y nunca la actualizaría. Se renombra la fila (conserva su id y sus proyectos).
 * Si ya existiera otra fila con el nombre canónico en la misma corporación, se pasan los proyectos y las sesiones a esa y se
 * borra la vieja; si alguna sesión choca con la clave única, no se toca nada de esa comisión.
 */
export async function repararNombresDeComision(db) {
  const filas = await db.todas("SELECT id, corporacion, nombre FROM comision");
  let renombradas = 0;
  let fusionadas = 0;
  for (const f of filas) {
    const canonico = nombreCanonicoDeComision(f.nombre);
    if (!canonico || canonico === f.nombre) continue;
    const otra = filas.find((x) => x.id !== f.id && x.corporacion === f.corporacion && x.nombre === canonico);
    if (!otra) {
      await db.ejecutar("UPDATE comision SET nombre = ? WHERE id = ?", [canonico, f.id]);
      f.nombre = canonico;
      renombradas += 1;
      continue;
    }
    try {
      await db.transaccion(async (tx) => {
        await tx.ejecutar("UPDATE proyecto SET comision_id = ? WHERE comision_id = ?", [otra.id, f.id]);
        await tx.ejecutar("UPDATE sesion SET comision_id = ?, comision_clave = ? WHERE comision_id = ?", [otra.id, otra.id, f.id]);
        await tx.ejecutar("DELETE FROM comision WHERE id = ?", [f.id]);
      });
      fusionadas += 1;
    } catch (e) {
      console.error(`[reparar] no se pudo fusionar la comisión ${f.id}:`, e?.code || e?.name);
    }
  }
  return { renombradas, fusionadas };
}

/**
 * Completa `gaceta_numero` en las gacetas cargadas antes de que el lector extrajera el número: sale del título («Primera
 * Ponencia — GACETA 1302/2026» → «1302/2026»). Sin esto solo se rellenarían al cambiar el contenido del proyecto, porque la
 * corrida programada no vuelve a pedir el detalle de los proyectos sin cambios.
 */
export async function repararNumerosDeGaceta(db) {
  const filas = await db.todas("SELECT id, titulo FROM documento WHERE tipo = 'gaceta_congreso' AND gaceta_numero IS NULL");
  let completadas = 0;
  for (const f of filas) {
    const numero = numeroDeGaceta(f.titulo);
    if (!numero) continue;
    await db.ejecutar("UPDATE documento SET gaceta_numero = ? WHERE id = ?", [numero.slice(0, 40), f.id]);
    completadas += 1;
  }
  return { completadas };
}
