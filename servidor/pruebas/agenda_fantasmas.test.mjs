// Agenda de la Cámara: una sesión que deja de publicarse (cancelada, aplazada o reprogramada) no debe quedar como «fantasma»
// en la agenda. upsertSesion solo crea y actualiza; la corrida retira las sesiones FUTURAS de esa corporación que la lectura
// completa ya no trae. Nunca borra lo pasado ni actúa si la lectura vino vacía o con errores.
import assert from "node:assert/strict";
import test from "node:test";

import { registroSesion } from "../raspador/modelos.mjs";
import { ejecutarFuente } from "../tareas/programada.mjs";
import { baseEnMemoria } from "./ayudas.mjs";

const AHORA = new Date("2026-10-28T15:00:00Z"); // 10:00 de Bogotá del 28-oct
const silencio = { error() {}, warn() {}, log() {} };
const sesion = (fechaHora, comision = "Comisión Primera Constitucional Permanente") =>
  registroSesion({ camara: "camara", tipo: "orden-del-dia", comision, fechaHora, ordenDelDiaUrl: "https://www.camara.gov.co/orden.pdf" });

/** Una fuente mínima: sin proyectos y con la agenda que se le diga. */
const fuenteConAgenda = (sesiones) => ({
  nombre: "camara",
  async *listar() {},
  async agenda() {
    return sesiones;
  },
});

const horas = async (db) => (await db.todas("SELECT fecha_hora FROM sesion ORDER BY fecha_hora")).map((s) => String(s.fecha_hora).slice(0, 16).replace(" ", "T").replace("T", " "));
const correr = (db, sesiones) => ejecutarFuente(db, fuenteConAgenda(sesiones), { alcance: "en_tramite", baseline: false, ahora: () => AHORA, registro: silencio });

test("las sesiones futuras que dejan de publicarse se retiran; las pasadas y las lejanas se conservan", async () => {
  const db = await baseEnMemoria();
  const pasada = sesion("2026-10-27T09:00:00");
  const cancelada = sesion("2026-10-29T09:00:00");
  const reprogramada = sesion("2026-10-30T09:00:00");
  const sigue = sesion("2026-10-31T09:00:00", "Comisión Segunda Constitucional Permanente");
  const lejana = sesion("2026-12-10T09:00:00"); // fuera del horizonte que cubre la lectura: no se toca
  await correr(db, [pasada, cancelada, reprogramada, sigue, lejana]);
  assert.equal((await db.todas("SELECT id FROM sesion")).length, 5);

  // Al día siguiente la Primera ya no publica la del 29 y movió la del 30 a las 14:00; la Segunda sigue igual.
  await correr(db, [pasada, sesion("2026-10-30T14:00:00"), sigue]);
  const quedan = (await db.todas("SELECT fecha_hora FROM sesion ORDER BY fecha_hora")).map((s) => String(s.fecha_hora));
  assert.equal(quedan.length, 4, quedan.join(" | "));
  assert.ok(quedan.some((f) => f.includes("10-27")), "la sesión pasada se conserva");
  assert.ok(!quedan.some((f) => f.includes("10-29")), "la cancelada se retiró");
  assert.ok(quedan.some((f) => f.includes("10-30")) && quedan.filter((f) => f.includes("10-30")).length === 1, "la reprogramada queda solo con su hora nueva");
  assert.ok(quedan.some((f) => f.includes("12-10")), "la lejana no se toca");
  await db.cerrar();
});

test("una lectura vacía no borra nada (un fallo de la fuente no vacía la agenda)", async () => {
  const db = await baseEnMemoria();
  await correr(db, [sesion("2026-10-29T09:00:00"), sesion("2026-10-30T09:00:00")]);
  await correr(db, []);
  assert.equal((await db.todas("SELECT id FROM sesion")).length, 2);
  await db.cerrar();
});

test("solo se retiran sesiones de la corporación que se leyó", async () => {
  const db = await baseEnMemoria();
  await correr(db, [sesion("2026-10-29T09:00:00")]);
  const delSenado = registroSesion({ camara: "senado", tipo: "plenaria", fechaHora: "2026-10-29T10:00:00" });
  await db.transaccion((tx) => import("../datos/etl.mjs").then((m) => m.upsertSesion(tx, delSenado, {})));
  await correr(db, [sesion("2026-10-30T09:00:00")]); // la de la Cámara del 29 desaparece; la del Senado no es de esta lectura
  const filas = await db.todas("SELECT corporacion FROM sesion ORDER BY corporacion");
  assert.deepEqual(filas.map((f) => f.corporacion).sort(), ["camara", "senado"]); // sin depender del orden del ENUM de cada motor
  await db.cerrar();
});

test("si alguna sesión de la lectura no se pudo guardar, no se retira nada ese día", async () => {
  const db = await baseEnMemoria();
  await correr(db, [sesion("2026-10-29T09:00:00"), sesion("2026-10-30T09:00:00")]);
  const sinComision = registroSesion({ camara: "camara", tipo: "orden-del-dia", comision: null, fechaHora: "2026-10-31T09:00:00" });
  await correr(db, [sesion("2026-10-30T09:00:00"), sinComision]); // la del 29 ya no viene, pero hubo una sesión inválida
  assert.equal((await db.todas("SELECT id FROM sesion")).length, 2);
  await db.cerrar();
});
