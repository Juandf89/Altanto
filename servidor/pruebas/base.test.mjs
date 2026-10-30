import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { ARCHIVOS_ESQUEMA, aplicarEsquema } from "../base_datos.mjs";
import { abrirSqlite } from "../conexion.mjs";
import { baseEnMemoria } from "./ayudas.mjs";

/** Tablas y columnas de un CREATE TABLE (suficiente para comparar los dos archivos de esquema). */
function leerEsquema(sql) {
  const tablas = {};
  const re = /CREATE TABLE IF NOT EXISTS (\w+) \(([\s\S]*?)\)\s*(?:ENGINE=[^;]*)?(?:;|$)/g;
  for (const m of sql.matchAll(re)) {
    const columnas = [];
    for (const linea of m[2].split("\n")) {
      const l = linea.trim();
      const c = /^(\w+)\s+(?:[A-Z]+|ENUM)/.exec(l);
      if (c && !["PRIMARY", "UNIQUE", "KEY", "CONSTRAINT", "CHECK", "FULLTEXT", "CREATE"].includes(c[1])) columnas.push(c[1]);
    }
    tablas[m[1]] = columnas.sort();
  }
  return tablas;
}

test("el esquema de SQLite crea las 16 tablas y se puede aplicar dos veces", async () => {
  const db = await baseEnMemoria();
  await aplicarEsquema(db);
  const tablas = (await db.todas("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")).map((t) => t.name).sort();
  assert.deepEqual(tablas, [
    "cambio_proyecto", "comision", "documento", "ejecucion_scraping", "esquema_version", "fuente_noticia", "hito", "noticia", "participante", "proyecto",
    "proyecto_participante", "ranking_medios", "registro_evento", "resumen_diario", "sesion", "sesion_proyecto",
  ]);
  const v = await db.todas("SELECT version FROM esquema_version");
  assert.equal(v.length, 1);
  await db.cerrar();
});

test("una base creada antes de proyecto.objeto recibe la columna al aplicar el esquema, sin perder datos", async () => {
  const db = await baseEnMemoria();
  await db.ejecutar(
    `INSERT INTO proyecto (id, corporacion_origen, tipo, numero, periodo_legislativo, titulo, creado_at, actualizado_at)
     VALUES ('p1', 'senado', 'proyecto_ley', '1/26', '2026-2027', 'Título', '2026-10-01 00:00:00', '2026-10-01 00:00:00')`,
  );
  await db.script("ALTER TABLE proyecto DROP COLUMN objeto");
  await aplicarEsquema(db);
  await aplicarEsquema(db); // repetible
  const fila = await db.una("SELECT titulo, objeto FROM proyecto WHERE id = 'p1'");
  assert.deepEqual({ ...fila }, { titulo: "Título", objeto: null });
});

test("los esquemas de MariaDB y de SQLite tienen las mismas tablas y columnas", () => {
  const maria = leerEsquema(fs.readFileSync(ARCHIVOS_ESQUEMA.mysql, "utf8"));
  const sqlite = leerEsquema(fs.readFileSync(ARCHIVOS_ESQUEMA.sqlite, "utf8"));
  assert.deepEqual(Object.keys(maria).sort(), Object.keys(sqlite).sort());
  for (const t of Object.keys(maria)) assert.deepEqual(maria[t], sqlite[t], `columnas distintas en ${t}`);
  assert.ok(Object.keys(maria).length >= 13);
});

test("el esquema de MariaDB no tiene punto y coma dentro de comentarios ni textos (la capa lo separa por «;»)", () => {
  const sql = fs.readFileSync(ARCHIVOS_ESQUEMA.mysql, "utf8");
  const sinComentarios = sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const trozo of sinComentarios.split(";").map((s) => s.trim()).filter(Boolean)) {
    assert.match(trozo, /^CREATE TABLE IF NOT EXISTS/, `sentencia inesperada: ${trozo.slice(0, 40)}`);
  }
  assert.ok(!/;/.test(sql.split("\n").filter((l) => l.trim().startsWith("--")).join("\n")), "hay «;» en un comentario");
});

test("las restricciones del esquema se cumplen (claves únicas, CHECK, claves foráneas)", async () => {
  const db = await baseEnMemoria();
  await db.ejecutar("INSERT INTO comision (corporacion, nombre, tipo) VALUES ('senado', 'Primera', 'legal')");
  await assert.rejects(db.ejecutar("INSERT INTO comision (corporacion, nombre, tipo) VALUES ('senado', 'Primera', 'legal')"));
  await assert.rejects(db.ejecutar("INSERT INTO comision (corporacion, nombre, tipo) VALUES ('mundo', 'X', 'legal')"));
  // sesión de comisión sin comisión: CHECK
  await assert.rejects(
    db.ejecutar("INSERT INTO sesion (id, tipo, corporacion, comision_id, fecha_hora, comision_clave) VALUES ('s1', 'comision', 'senado', NULL, '2026-10-14 15:00:00.000000', 0)"),
  );
  // clave foránea de proyecto.comision_id
  await assert.rejects(
    db.ejecutar(
      `INSERT INTO proyecto (id, corporacion_origen, tipo, numero, periodo_legislativo, comision_id, creado_at, actualizado_at)
       VALUES ('p1', 'senado', 'proyecto_ley', '1/2026', '2026-2027', 999, 'x', 'x')`,
    ),
  );
  await db.cerrar();
});

test("abrirSqlite aplica ON DELETE CASCADE del proyecto a sus hitos", async () => {
  const db = abrirSqlite(":memory:");
  await aplicarEsquema(db);
  await db.ejecutar(
    `INSERT INTO proyecto (id, corporacion_origen, tipo, numero, periodo_legislativo, creado_at, actualizado_at)
     VALUES ('p1', 'senado', 'proyecto_ley', '1/2026', '2026-2027', 'x', 'x')`,
  );
  await db.ejecutar("INSERT INTO hito (id, proyecto_id, tipo, fecha, instancia_clave) VALUES ('h1', 'p1', 'radicacion', '2026-10-14', '')");
  await db.ejecutar("DELETE FROM proyecto WHERE id = 'p1'");
  assert.equal((await db.todas("SELECT id FROM hito")).length, 0);
  await db.cerrar();
});
