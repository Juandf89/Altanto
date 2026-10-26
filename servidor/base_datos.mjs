// Apertura de la base según el entorno y aplicación del esquema.
//
// MariaDB/MySQL del hosting si están las variables OL_MYSQL_*; si no, SQLite (solo desarrollo y pruebas). No hay
// caída silenciosa de uno a otro: si las variables están (o estamos en el hosting) y MySQL falla, falla.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { configMysqlDesdeEntorno, motivoParaNoUsarSqlite } from "./config.mjs";
import { abrirMysql, abrirSqlite } from "./conexion.mjs";
import { aSql } from "./datos/util.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const ARCHIVOS_ESQUEMA = {
  mysql: path.join(AQUI, "esquema", "ola1.mariadb.sql"),
  sqlite: path.join(AQUI, "esquema", "ola1.sqlite.sql"),
};
export const VERSION_ESQUEMA = 1;

/**
 * Código de un error para el registro: `code` (y `errno` si lo trae) o, a falta de ellos, el nombre. NUNCA el mensaje: el de
 * mysql2 trae usuario y host. El nombre solo no sirve (todos los errores de la base se llaman «Error»).
 */
export function codigoDeError(e) {
  const partes = [e?.code || e?.name || "error"];
  if (e?.errno) partes.push(`errno ${e.errno}`);
  return partes.join(" · ");
}

/**
 * Resumen SEGURO de un error de la base para el registro de ejecución: código, número y, si el servidor rechazó el
 * acceso, desde qué host llega la conexión y si la app envió contraseña. NUNCA el usuario, el host del servidor de
 * bases ni la clave (el mensaje de mysql2 los trae).
 */
export function resumenErrorBase(e) {
  const partes = [codigoDeError(e)];
  const m = /@'([^']*)' \(using password: (YES|NO)\)/.exec(String(e?.message || ""));
  if (m) partes.push(`conexión desde '${m[1]}', con contraseña: ${m[2]}`);
  return partes.join(" · ");
}

export async function abrirSegunEntorno(env = process.env) {
  const cfg = configMysqlDesdeEntorno(env);
  if (cfg) {
    // Las fechas llegan como texto «AAAA-MM-DD HH:MM:SS.ffffff» (UTC): la capa de datos las convierte.
    const db = await abrirMysql({ ...cfg, fechasComoTexto: true });
    return db;
  }
  const motivo = motivoParaNoUsarSqlite(env);
  if (motivo) throw Object.assign(new Error(motivo), { code: "SIN_CONFIG_MYSQL" });
  return abrirSqlite(env.OL_RUTA_DB || path.join(AQUI, "datos-dev.db"));
}

/** Aplica el esquema de la Ola 1 (CREATE TABLE IF NOT EXISTS: se puede repetir) y registra la versión. */
export async function aplicarEsquema(db) {
  if (db.motor === "sqlite") await db.script("PRAGMA foreign_keys = ON");
  await db.script(fs.readFileSync(ARCHIVOS_ESQUEMA[db.motor], "utf8"));
  const v = await db.una("SELECT version FROM esquema_version WHERE version = ?", [VERSION_ESQUEMA]);
  if (!v) await db.ejecutar("INSERT INTO esquema_version (version, aplicada_at) VALUES (?, ?)", [VERSION_ESQUEMA, aSql(new Date())]);
  return VERSION_ESQUEMA;
}
