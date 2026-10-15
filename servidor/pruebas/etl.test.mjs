import assert from "node:assert/strict";
import test from "node:test";

import { SesionInvalida, SinPeriodoLegislativo, upsertProyecto, upsertSesion } from "../datos/etl.mjs";
import { crearEjecucion } from "../datos/ejecuciones.mjs";
import { deSql, jsonDe } from "../datos/util.mjs";
import { registroDocumento, registroHito, registroProyecto, registroSesion, registroVotacion } from "../raspador/modelos.mjs";
import { documentoDelDia, generarYGuardar } from "../resumen.mjs";
import { hoyBogota, sumarDias } from "../tiempo.mjs";
import { baseEnMemoria } from "./ayudas.mjs";

const F = "2026-10-14";

function reg({ estado = "Radicado", comision = "Comisión Séptima", hitos = [], votaciones = [], docs = [], numero = "001/2026 Senado", estadoCodigo = "radicado", legislatura = "2026-2027", fechaRadicacion = F } = {}) {
  return registroProyecto({
    camara: "senado", numero, titulo: "Teletrabajo rural", estado, estadoCodigo, comision, legislatura, fechaRadicacion,
    autores: ["H.S. Ana Pérez"], urlFuente: "https://x.test/p/1",
    hitos: hitos.map(([tipo, fecha, descripcion]) => registroHito({ tipo, fecha, descripcion })),
    votaciones: votaciones.map(([instancia, fecha, resultado]) => registroVotacion({ instancia, fecha, resultado, aFavor: 9, enContra: 2 })),
    documentos: docs.map(([url, titulo]) => registroDocumento({ url, titulo })),
  });
}

async function nuevaEjecucion(db, disparador = "programado") {
  return crearEjecucion(db, { objetivo: "proyectos", disparador, estado: "en_curso" });
}

async function programada(db, r, extra = {}) {
  const ejecucionId = await nuevaEjecucion(db);
  return db.transaccion((tx) => upsertProyecto(tx, r, { ejecucionId, origen: "programada", ...extra }));
}

const uno = (db, sql, params = []) => db.una(sql, params);
const todos = (db, sql, params = []) => db.todas(sql, params);

test("la primera carga no genera cambios y fija la línea base", async () => {
  const db = await baseEnMemoria();
  const res = await programada(db, reg({ hitos: [["Radicación", F, "Radicado"]], docs: [["https://x.test/t.pdf", "Texto"]] }));
  assert.ok(res.nuevo);
  assert.deepEqual(res.cambios, []);
  const p = await uno(db, "SELECT * FROM proyecto");
  assert.equal(p.periodo_legislativo, "2026-2027");
  assert.equal(p.ultima_captura_origen, "programada");
  assert.equal(jsonDe(p.linea_base_programada).estado_actual, "Radicado");
  assert.equal((await todos(db, "SELECT id FROM cambio_proyecto")).length, 0);
  assert.equal((await todos(db, "SELECT id FROM hito")).length, 1);
  const docs = await todos(db, "SELECT url_hash FROM documento");
  assert.equal(docs.length, 1);
  assert.match(docs[0].url_hash, /^[0-9a-f]{64}$/);
  const autores = await todos(db, "SELECT pa.nombre FROM proyecto_participante pp JOIN participante pa ON pa.id = pp.participante_id");
  assert.deepEqual(autores.map((a) => a.nombre), ["H.S. Ana Pérez"]);
  await db.cerrar();
});

test("sin cambios se actualiza la captura pero no se registra nada", async () => {
  const db = await baseEnMemoria();
  const antes = new Date("2026-10-01T00:00:00Z");
  await programada(db, reg(), { ahora: antes });
  const r = await programada(db, reg(), { ahora: new Date("2026-10-02T00:00:00Z") });
  assert.ok(!r.nuevo && !r.actualizado);
  assert.deepEqual(r.cambios, []);
  const p = await uno(db, "SELECT ultima_captura_at FROM proyecto");
  assert.ok(deSql(p.ultima_captura_at) > antes);
  await db.cerrar();
});

test("detecta estado, etapa, hito y documento, y repetir no produce nada", async () => {
  const db = await baseEnMemoria();
  await programada(db, reg());
  const nuevo = reg({ estado: "Aprobado en primer debate", estadoCodigo: "primer_debate", hitos: [["Ponencia", "2026-10-20", "Ponencia positiva"]], docs: [["https://x.test/t.pdf", "Texto"]] });
  const r = await programada(db, nuevo);
  assert.ok(r.actualizado);
  const tipos = (await todos(db, "SELECT tipo_cambio FROM cambio_proyecto")).map((c) => c.tipo_cambio).sort();
  assert.deepEqual(tipos, ["cambio_estado", "cambio_etapa", "hito_nuevo", "otro"]);
  const estado = await uno(db, "SELECT valor_anterior, valor_nuevo FROM cambio_proyecto WHERE tipo_cambio = 'cambio_estado'");
  assert.deepEqual([estado.valor_anterior, estado.valor_nuevo], ["Radicado", "Aprobado en primer debate"]);
  assert.deepEqual((await programada(db, nuevo)).cambios, []);
  await db.cerrar();
});

test("la votación queda dentro del hito", async () => {
  const db = await baseEnMemoria();
  await programada(db, reg());
  await programada(db, reg({ hitos: [["Aprobado en comisión", "2026-10-21", "Aprobado en primer debate"]], votaciones: [["Comisión Séptima", "2026-10-21", "Aprobado"]] }));
  const h = await uno(db, "SELECT votacion_resultado, votos_favor, votos_contra FROM hito WHERE tipo = 'aprobacion_comision'");
  assert.deepEqual([h.votacion_resultado, h.votos_favor, h.votos_contra], ["aprobado", 9, 2]);
  await db.cerrar();
});

test("los hitos que el portal deja de mostrar no se borran", async () => {
  const db = await baseEnMemoria();
  await programada(db, reg({ hitos: [["Radicación", F, "uno"], ["Reparto", F, "dos"]] }));
  await programada(db, reg({ hitos: [["Radicación", F, "uno"]] }));
  assert.equal((await todos(db, "SELECT id FROM hito")).length, 2);
  await db.cerrar();
});

test("un hito sin fecha se omite con advertencia", async () => {
  const db = await baseEnMemoria();
  const r = await programada(db, reg({ hitos: [["Ponencia", null, "sin fecha"]] }));
  assert.ok(r.advertencias.some((a) => a.includes("sin fecha")));
  assert.equal((await todos(db, "SELECT id FROM hito")).length, 0);
  await db.cerrar();
});

test("sin periodo legislativo no se guarda", async () => {
  const db = await baseEnMemoria();
  await assert.rejects(programada(db, reg({ legislatura: null, fechaRadicacion: null })), SinPeriodoLegislativo);
  assert.equal((await todos(db, "SELECT id FROM proyecto")).length, 0);
  await db.cerrar();
});

test("la captura bajo demanda no toca la línea base programada", async () => {
  const db = await baseEnMemoria();
  await programada(db, reg());
  const baseAntes = (await uno(db, "SELECT linea_base_programada AS b FROM proyecto")).b;
  const ejecucionId = await nuevaEjecucion(db, "demanda");
  const r = await db.transaccion((tx) => upsertProyecto(tx, reg({ estado: "Con ponencia" }), { ejecucionId, origen: "demanda" }));
  const p = await uno(db, "SELECT estado_actual, ultima_captura_origen, linea_base_programada AS b FROM proyecto");
  assert.ok(r.actualizado);
  assert.deepEqual([p.estado_actual, p.ultima_captura_origen], ["Con ponencia", "demanda"]);
  // En SQLite la columna llega como texto y en MariaDB como objeto: se compara el contenido, como lo lee la app.
  assert.deepEqual(jsonDe(p.b), jsonDe(baseAntes));
  // La corrida programada siguiente vuelve a detectar el cambio contra su propia línea base...
  await programada(db, reg({ estado: "Con ponencia" }));
  const cambios = await todos(db, "SELECT ejecucion_id FROM cambio_proyecto WHERE tipo_cambio = 'cambio_estado'");
  // ...y el de la demanda quedó atribuido a la ejecución de demanda, no al resumen diario.
  assert.ok(cambios.some((c) => c.ejecucion_id === ejecucionId));
  await db.cerrar();
});

test("sesión nueva: hora de Bogotá a UTC, vínculo con el proyecto y sin duplicados", async () => {
  const db = await baseEnMemoria();
  await programada(db, reg());
  const s = registroSesion({ camara: "senado", tipo: "comisión", comision: "Comisión Séptima", fechaHora: "2026-10-20T09:00:00", proyectosNumeros: ["001/2026 Senado"] });
  const a = await db.transaccion((tx) => upsertSesion(tx, s));
  assert.ok(a.creada);
  const fila = await uno(db, "SELECT fecha_hora FROM sesion WHERE id = ?", [a.sesionId]);
  assert.equal(deSql(fila.fecha_hora).toISOString(), "2026-10-20T14:00:00.000Z"); // 09:00 Bogotá = 14:00 UTC
  const b = await db.transaccion((tx) => upsertSesion(tx, s));
  assert.ok(!b.creada);
  assert.equal((await todos(db, "SELECT id FROM sesion")).length, 1);
  assert.equal((await todos(db, "SELECT proyecto_id FROM sesion_proyecto")).length, 1);
  await db.cerrar();
});

test("una sesión de comisión sin comisión es inválida", async () => {
  const db = await baseEnMemoria();
  await assert.rejects(db.transaccion((tx) => upsertSesion(tx, registroSesion({ camara: "senado", tipo: "comisión", fechaHora: "2026-10-20T09:00:00" }))), SesionInvalida);
  await db.cerrar();
});

test("el resumen toma solo los cambios programados y las sesiones nuevas", async () => {
  const db = await baseEnMemoria();
  const hoy = hoyBogota();
  const vacio = await generarYGuardar(db, hoy);
  assert.ok(vacio.sinNovedad);

  await programada(db, reg());
  await programada(db, reg({ estado: "Con ponencia" }));
  const ejDemanda = await nuevaEjecucion(db, "demanda");
  await db.transaccion((tx) => upsertProyecto(tx, reg({ estado: "Otro" }), { ejecucionId: ejDemanda, origen: "demanda" }));
  await db.transaccion((tx) => upsertSesion(tx, registroSesion({ camara: "senado", tipo: "plenaria", fechaHora: "2026-10-20T09:00:00" }), {}));

  await generarYGuardar(db, hoy);
  const doc = documentoDelDia(await uno(db, "SELECT * FROM resumen_diario WHERE fecha = ?", [hoy]));
  assert.equal(doc.sinNovedad, false);
  assert.equal(doc.schemaVersion, "1");
  assert.deepEqual(doc.cambios.map((c) => c.tipoCambio), ["cambio_estado"]);
  assert.equal(doc.cambios[0].numero, "001/2026 Senado");
  assert.equal(doc.sesionesNuevas[0].fechaHora, "2026-10-20T09:00:00-05:00");
  assert.ok(doc.generadoAt.endsWith("-05:00"));
  await db.cerrar();
});

test("el resumen es idempotente y no repite cambios al día siguiente", async () => {
  const db = await baseEnMemoria();
  const hoy = hoyBogota();
  await programada(db, reg());
  await programada(db, reg({ estado: "Con ponencia" }));
  const a = await generarYGuardar(db, hoy);
  const b = await generarYGuardar(db, hoy);
  assert.equal(a.cambios, 1);
  assert.equal(b.cambios, 1);
  const manana = await generarYGuardar(db, sumarDias(hoy, 1));
  assert.ok(manana.sinNovedad);
  await db.cerrar();
});

test("las sesiones de la línea base no son novedad", async () => {
  const db = await baseEnMemoria();
  await db.transaccion((tx) => upsertSesion(tx, registroSesion({ camara: "senado", tipo: "plenaria", fechaHora: "2026-10-20T09:00:00" }), { baseline: true }));
  assert.ok((await generarYGuardar(db, hoyBogota())).sinNovedad);
  await db.cerrar();
});
