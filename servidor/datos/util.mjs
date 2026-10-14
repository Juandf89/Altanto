// Utilidades de la capa de datos. Las fechas y horas se guardan como texto UTC con el mismo formato en SQLite
// y en MariaDB («AAAA-MM-DD HH:MM:SS.ffffff»); las fechas de calendario, como «AAAA-MM-DD».

import crypto from "node:crypto";

export const uuid = () => crypto.randomUUID();

export const sha256 = (texto) => crypto.createHash("sha256").update(texto, "utf8").digest("hex");

/** Instante → texto UTC para DATETIME(6). */
export function aSql(fecha) {
  if (fecha == null) return null;
  return fecha.toISOString().replace("T", " ").replace("Z", "") + "000";
}

/** Texto UTC de la base (o un Date, si el controlador ya lo convirtió) → Date. */
export function deSql(valor) {
  if (valor == null) return null;
  if (valor instanceof Date) return valor;
  const t = String(valor).trim().replace(" ", "T");
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : `${t}Z`);
}

/** DATE: siempre «AAAA-MM-DD» (con dateStrings llega así; si llegara un Date, se recorta). */
export function dia(valor) {
  if (valor == null) return null;
  if (valor instanceof Date) return valor.toISOString().slice(0, 10);
  return String(valor).slice(0, 10);
}

export const jsonA = (v) => (v == null ? null : JSON.stringify(v));
export function jsonDe(valor) {
  if (valor == null) return null;
  return typeof valor === "string" ? JSON.parse(valor) : valor;
}

export const booleano = (v) => (v ? 1 : 0);

/** Marcadores «?, ?, ?» para una lista (mysql2 los expande, SQLite no). */
export const marcadores = (n) => Array.from({ length: n }, () => "?").join(", ");

/** Escapa % _ y el propio ! para `LIKE ? ESCAPE '!'` (el mismo escape sirve en SQLite y en MariaDB). */
export const escaparLike = (texto) => texto.replace(/[!%_]/g, "!$&");
export const contiene = (texto) => `%${escaparLike(texto)}%`;

export const recortar = (texto, n) => (texto == null ? null : String(texto).slice(0, n));
