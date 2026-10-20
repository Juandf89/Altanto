import assert from "node:assert/strict";
import test from "node:test";

import { nombreCanonicoDeComision, repararNombresDeComision } from "../datos/reparaciones.mjs";
import { baseEnMemoria } from "./ayudas.mjs";

const TS = "2026-10-14 12:00:00.000000";
// MariaDB (utf8mb4_unicode_ci) trata «Septima» y «Séptima» como el mismo valor: ahí no pueden existir las dos filas a la vez
// y la clave única de la sesión no choca igual. Esos dos casos solo se pueden probar con SQLite.
const SOLO_SQLITE = process.env.OL_PRUEBAS_MOTOR === "mariadb" ? "la colación de MariaDB no admite dos filas que difieren solo en la tilde" : false;
const proyecto = (db, id, numero, comisionId) =>
  db.ejecutar(
    `INSERT INTO proyecto (id, corporacion_origen, tipo, numero, periodo_legislativo, comision_id, creado_at, actualizado_at)
     VALUES (?, 'senado', 'proyecto_ley', ?, '2026-2027', ?, ?, ?)`,
    [id, numero, comisionId, TS, TS],
  );

test("el nombre canónico pone la tilde de «Séptima» y no toca lo demás", () => {
  assert.equal(nombreCanonicoDeComision("Comisión Septima Constitucional Permanente"), "Comisión Séptima Constitucional Permanente");
  assert.equal(nombreCanonicoDeComision("  comisión   SEPTIMA  constitucional permanente "), "Comisión Séptima Constitucional Permanente");
  assert.equal(nombreCanonicoDeComision("Comisión Primera Constitucional Permanente"), "Comisión Primera Constitucional Permanente");
  assert.equal(nombreCanonicoDeComision("Económicas"), null);
  assert.equal(nombreCanonicoDeComision("Comisión Octava Constitucional Permanente"), null);
  assert.equal(nombreCanonicoDeComision(null), null);
});

test("se renombra la fila de «Septima» conservando su id y sus proyectos, y repetir no cambia nada", async () => {
  const db = await baseEnMemoria();
  await db.ejecutar("INSERT INTO comision (corporacion, nombre, tipo) VALUES ('senado', 'Comisión Septima Constitucional Permanente', 'constitucional_permanente')");
  await db.ejecutar("INSERT INTO comision (corporacion, nombre, tipo) VALUES ('senado', 'Comisión Primera Constitucional Permanente', 'constitucional_permanente')");
  const antes = await db.una("SELECT id FROM comision WHERE nombre LIKE 'Comisión Sept%'");
  await proyecto(db, "p1", "1/26", antes.id);

  assert.deepEqual(await repararNombresDeComision(db), { renombradas: 1, fusionadas: 0 });
  const despues = await db.una("SELECT id, nombre FROM comision WHERE id = ?", [antes.id]);
  assert.equal(despues.nombre, "Comisión Séptima Constitucional Permanente");
  assert.equal((await db.una("SELECT comision_id AS c FROM proyecto WHERE id = 'p1'")).c, antes.id);
  assert.equal((await db.una("SELECT nombre FROM comision WHERE nombre LIKE 'Comisión Prim%'")).nombre, "Comisión Primera Constitucional Permanente");

  assert.deepEqual(await repararNombresDeComision(db), { renombradas: 0, fusionadas: 0 });
  await db.cerrar();
});

test("si ya existe la fila canónica, los proyectos y las sesiones pasan a ella y se borra la vieja", { skip: SOLO_SQLITE }, async () => {
  const db = await baseEnMemoria();
  await db.ejecutar("INSERT INTO comision (corporacion, nombre, tipo) VALUES ('senado', 'Comisión Septima Constitucional Permanente', 'constitucional_permanente')");
  await db.ejecutar("INSERT INTO comision (corporacion, nombre, tipo) VALUES ('senado', 'Comisión Séptima Constitucional Permanente', 'constitucional_permanente')");
  const vieja = (await db.una("SELECT id FROM comision WHERE nombre = 'Comisión Septima Constitucional Permanente'")).id;
  const buena = (await db.una("SELECT id FROM comision WHERE nombre = 'Comisión Séptima Constitucional Permanente'")).id;
  await proyecto(db, "p1", "1/26", vieja);
  await proyecto(db, "p2", "2/26", buena);
  await db.ejecutar(
    "INSERT INTO sesion (id, tipo, corporacion, comision_id, fecha_hora, comision_clave) VALUES ('s1', 'comision', 'senado', ?, ?, ?)",
    [vieja, TS, vieja],
  );

  assert.deepEqual(await repararNombresDeComision(db), { renombradas: 0, fusionadas: 1 });
  const quedan = await db.todas("SELECT id, nombre FROM comision WHERE nombre LIKE '%ptima%'");
  assert.deepEqual(quedan.map((c) => [c.id, c.nombre]), [[buena, "Comisión Séptima Constitucional Permanente"]]);
  assert.equal((await db.una("SELECT comision_id AS c FROM proyecto WHERE id = 'p1'")).c, buena);
  const s = await db.una("SELECT comision_id AS c, comision_clave AS k FROM sesion WHERE id = 's1'");
  assert.deepEqual([s.c, s.k], [buena, buena]);
  await db.cerrar();
});

test("una sesión que choca con la clave única deja la fusión sin hacer y no borra nada", { skip: SOLO_SQLITE }, async () => {
  const db = await baseEnMemoria();
  await db.ejecutar("INSERT INTO comision (corporacion, nombre, tipo) VALUES ('senado', 'Comisión Septima Constitucional Permanente', 'constitucional_permanente')");
  await db.ejecutar("INSERT INTO comision (corporacion, nombre, tipo) VALUES ('senado', 'Comisión Séptima Constitucional Permanente', 'constitucional_permanente')");
  const vieja = (await db.una("SELECT id FROM comision WHERE nombre = 'Comisión Septima Constitucional Permanente'")).id;
  const buena = (await db.una("SELECT id FROM comision WHERE nombre = 'Comisión Séptima Constitucional Permanente'")).id;
  for (const [id, c] of [["s1", vieja], ["s2", buena]]) {
    await db.ejecutar("INSERT INTO sesion (id, tipo, corporacion, comision_id, fecha_hora, comision_clave) VALUES (?, 'comision', 'senado', ?, ?, ?)", [id, c, TS, c]);
  }
  const consola = console.error;
  console.error = () => {};
  try {
    assert.deepEqual(await repararNombresDeComision(db), { renombradas: 0, fusionadas: 0 });
  } finally {
    console.error = consola;
  }
  assert.equal((await db.todas("SELECT id FROM comision")).length, 2);
  assert.equal((await db.una("SELECT comision_id AS c FROM sesion WHERE id = 's1'")).c, vieja);
  await db.cerrar();
});
