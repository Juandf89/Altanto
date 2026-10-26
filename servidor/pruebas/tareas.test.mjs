import assert from "node:assert/strict";
import test from "node:test";

import { aSql, jsonDe } from "../datos/util.mjs";
import { FuenteNoDisponible } from "../raspador/fetcher.mjs";
import { diasHabilesDesde, enviar, evaluarFuente } from "../tareas/alerta_interna.mjs";
import { anonimizar } from "../tareas/anonimizar.mjs";
import { ejecutarFuente, ejecutarTodo, esPrimeraCorrida } from "../tareas/programada.mjs";
import { BASE, agenda, baseEnMemoria, configPrueba, detalle, fuenteSenado, iniciarApp, itemListado, paginaListado } from "./ayudas.mjs";

const URL_LISTADO = `${BASE}/proyectos-de-ley?page=1`;
const URL_P1 = `${BASE}/proyectos-de-ley/001-2026`;
const URL_AGENDA = `${BASE}/agenda`;
const silencio = { error() {}, warn() {}, log() {} };

/** Reloj manual: cada prueba fija el instante «actual» de la corrida. */
function reloj(inicial) {
  let t = new Date(inicial);
  return { ahora: () => new Date(t), poner: (x) => { t = new Date(x); } };
}

function portal({ estado = "Radicado", paginas = {} } = {}) {
  return fuenteSenado({
    [URL_LISTADO]: paginaListado(itemListado("001/2026 Senado", "Teletrabajo rural", { estado })),
    [URL_P1]: detalle("Teletrabajo rural", estado, { hitos: [["Radicación", "14/10/2026", "Radicado"]] }),
    [URL_AGENDA]: agenda(["Sesión de comisión", "Comisión Séptima", "20/10/2026 9:00", "", "/orden/1", "001/2026 Senado"]),
    ...paginas,
  });
}

const opciones = (r, extra = {}) => ({ alcance: "en_tramite", baseline: false, ahora: r.ahora, registro: silencio, ...extra });

test("la primera corrida es línea base y la siguiente detecta cambios y genera el resumen", async () => {
  const db = await baseEnMemoria();
  const config = configPrueba();
  const r = reloj("2026-10-13T15:00:00Z");

  const dia1 = portal({ estado: "Radicado" });
  assert.ok(await esPrimeraCorrida(db, "senado"));
  const res1 = await ejecutarTodo(db, { senado: dia1.fuente }, config, { ahora: r.ahora, registro: silencio, notificar: () => {} });
  assert.equal(res1[0].estado, "completada");
  assert.deepEqual([res1[0].vistos, res1[0].nuevos], [1, 1]);
  assert.ok(!(await esPrimeraCorrida(db, "senado")));
  assert.equal((await db.todas("SELECT id FROM cambio_proyecto")).length, 0); // primera carga: sin cambios
  assert.equal((await db.una("SELECT en_linea_base AS b FROM sesion")).b, 1); // la sesión de la línea base no es novedad
  assert.equal((await db.una("SELECT sin_novedad AS s FROM resumen_diario WHERE fecha = '2026-10-13'")).s, 1);

  r.poner("2026-10-14T15:00:00Z");
  const dia2 = portal({ estado: "Aprobado en primer debate" });
  const res2 = await ejecutarTodo(db, { senado: dia2.fuente }, config, { ahora: r.ahora, registro: silencio, notificar: () => {} });
  assert.equal(res2[0].actualizados, 1);
  const tipos = (await db.todas("SELECT tipo_cambio FROM cambio_proyecto")).map((c) => c.tipo_cambio).sort();
  assert.deepEqual(tipos, ["cambio_estado", "cambio_etapa"]);
  const resumen = await db.una("SELECT sin_novedad AS s FROM resumen_diario WHERE fecha = '2026-10-14'");
  assert.equal(resumen.s, 0);
  await db.cerrar();
});

test("una corrida sin novedad queda registrada y no inventa cambios", async () => {
  const db = await baseEnMemoria();
  const r = reloj("2026-10-13T15:00:00Z");
  const { fuente } = portal();
  await ejecutarTodo(db, { senado: fuente }, configPrueba(), { ahora: r.ahora, registro: silencio, notificar: () => {} });
  r.poner("2026-10-14T15:00:00Z");
  await ejecutarTodo(db, { senado: portal().fuente }, configPrueba(), { ahora: r.ahora, registro: silencio, notificar: () => {} });
  assert.equal((await db.todas("SELECT id FROM cambio_proyecto")).length, 0);
  assert.equal((await db.una("SELECT sin_novedad AS s FROM resumen_diario WHERE fecha = '2026-10-14'")).s, 1);
  assert.equal((await db.todas("SELECT id FROM ejecucion_scraping WHERE disparador = 'programado'")).length, 2);
  await db.cerrar();
});

test("un proyecto fallido no detiene la corrida", async () => {
  const db = await baseEnMemoria();
  const r = reloj("2026-10-14T15:00:00Z");
  const { fuente } = fuenteSenado({
    [URL_LISTADO]: paginaListado(itemListado("001/2026 Senado", "Uno"), itemListado("002/2026 Senado", "Dos")),
    [URL_P1]: new FuenteNoDisponible("caído"),
    [`${BASE}/proyectos-de-ley/002-2026`]: detalle("Dos", "Radicado"),
    [URL_AGENDA]: agenda(),
  });
  const res = await ejecutarFuente(db, fuente, opciones(r));
  assert.equal(res.estado, "completada");
  assert.deepEqual([res.vistos, res.exitos, res.errores], [2, 1, 1]);
  const e = await db.una("SELECT error FROM ejecucion_scraping WHERE id = ?", [res.ejecucionId]);
  assert.match(e.error, /001\/2026 Senado: caído/);
  assert.equal((await db.todas("SELECT id FROM proyecto")).length, 1);
  await db.cerrar();
});

test("un listado caído deja la corrida fallida", async () => {
  const db = await baseEnMemoria();
  const r = reloj("2026-10-14T15:00:00Z");
  const { fuente } = fuenteSenado({ [URL_LISTADO]: new FuenteNoDisponible("sin servicio") });
  const res = await ejecutarFuente(db, fuente, opciones(r));
  assert.equal(res.estado, "fallida");
  const e = await db.una("SELECT estado, error FROM ejecucion_scraping WHERE id = ?", [res.ejecucionId]);
  assert.match(e.error, /listado: sin servicio/);
  await db.cerrar();
});

test("el alcance en_tramite omite los archivados y «todos» los incluye", async () => {
  const paginas = {
    [URL_LISTADO]: paginaListado(itemListado("001/2026 Senado", "Vivo"), itemListado("002/2026 Senado", "Archivado", { estado: "Archivado" })),
    [URL_P1]: detalle("Vivo", "Radicado"),
    [`${BASE}/proyectos-de-ley/002-2026`]: detalle("Archivado", "Archivado"),
  };
  for (const [alcance, esperados] of [["en_tramite", 1], ["todos", 2]]) {
    const db = await baseEnMemoria();
    const res = await ejecutarFuente(db, fuenteSenado(paginas).fuente, opciones(reloj("2026-10-14T15:00:00Z"), { alcance }));
    assert.equal(res.vistos, esperados, alcance);
    await db.cerrar();
  }
});

test("el cambio de HTML queda en los parámetros de la ejecución", async () => {
  const db = await baseEnMemoria();
  const { fuente } = fuenteSenado({ [URL_LISTADO]: "<html><body>otra estructura</body></html>" });
  const res = await ejecutarFuente(db, fuente, opciones(reloj("2026-10-14T15:00:00Z")));
  const e = await db.una("SELECT parametros FROM ejecucion_scraping WHERE id = ?", [res.ejecucionId]);
  assert.equal(jsonDe(e.parametros).cambios_html.length, 1);
  await db.cerrar();
});

test("el presupuesto de tiempo corta la corrida y la marca truncada", async () => {
  const db = await baseEnMemoria();
  const { fuente } = fuenteSenado({
    [URL_LISTADO]: paginaListado(itemListado("001/2026 Senado", "Uno"), itemListado("002/2026 Senado", "Dos")),
    [URL_P1]: detalle("Uno", "Radicado"),
    [`${BASE}/proyectos-de-ley/002-2026`]: detalle("Dos", "Radicado"),
  });
  const original = Date.now;
  let t = 1_000;
  Date.now = () => (t += 10_000); // cada lectura del reloj avanza 10 s
  try {
    const res = await ejecutarFuente(db, fuente, opciones(reloj("2026-10-14T15:00:00Z"), { maxMs: 5_000 }));
    assert.ok(res.truncada);
    assert.equal(res.vistos, 0);
    assert.equal(jsonDe((await db.una("SELECT parametros FROM ejecucion_scraping")).parametros).truncada, true);
  } finally {
    Date.now = original;
  }
  await db.cerrar();
});

// ---------------------------------------------------------------------------------------------------- alertas
async function corrida(db, dia, estado, fuente = "senado") {
  await db.ejecutar(
    "INSERT INTO ejecucion_scraping (id, objetivo, disparador, parametros, estado, iniciada_at) VALUES (?, 'proyectos', 'programado', ?, ?, ?)",
    [`${dia}-${estado}-${fuente}`, JSON.stringify({ fuente }), estado, aSql(new Date(`${dia}T15:00:00Z`))],
  );
}

test("alerta si falla dos días seguidos, no con un solo día o si hubo éxito", async () => {
  const db = await baseEnMemoria();
  await corrida(db, "2026-10-13", "fallida");
  // Sin ningún éxito registrado la fuente alerta de inmediato, aunque sea un solo día de error.
  assert.match(await evaluarFuente(db, "senado", "2026-10-13"), /ninguna ejecución exitosa/);
  await corrida(db, "2026-10-12", "completada");
  assert.equal(await evaluarFuente(db, "senado", "2026-10-13"), null); // un solo día de error tras un éxito reciente
  await corrida(db, "2026-10-14", "fallida");
  assert.match(await evaluarFuente(db, "senado", "2026-10-14"), /falló dos días de corrida seguidos \(2026-10-13 y 2026-10-14\)/);
  await corrida(db, "2026-10-14", "completada");
  assert.equal(await evaluarFuente(db, "senado", "2026-10-14"), null); // hubo un éxito el mismo día
  assert.equal(await evaluarFuente(db, "camara", "2026-10-14"), null); // sin corridas, sin alerta
  await db.cerrar();
});

test("alerta por días hábiles sin éxito (salta festivos y fines de semana)", async () => {
  assert.equal(diasHabilesDesde("2026-10-09", "2026-10-13"), 1); // viernes → martes: el lunes 12 es festivo
  assert.equal(diasHabilesDesde("2026-10-14", "2026-10-14"), 0);
  assert.equal(diasHabilesDesde("2026-10-14", "2026-10-16"), 2);
  const db = await baseEnMemoria();
  await corrida(db, "2026-10-13", "completada");
  assert.equal(await evaluarFuente(db, "senado", "2026-10-14"), null);
  assert.match(await evaluarFuente(db, "senado", "2026-10-15"), /2 días hábiles sin una ejecución exitosa/);
  await db.cerrar();
});

test("la corrida notifica a través del canal configurado", async () => {
  const db = await baseEnMemoria();
  const mensajes = [];
  const r = reloj("2026-10-13T15:00:00Z");
  const roto = fuenteSenado({ [URL_LISTADO]: new FuenteNoDisponible("x") }).fuente;
  await ejecutarTodo(db, { senado: roto }, configPrueba(), { ahora: r.ahora, registro: silencio, notificar: (m) => mensajes.push(m) });
  assert.equal(mensajes.length, 1);
  assert.match(mensajes[0], /ninguna ejecución exitosa/); // la fuente nunca ha funcionado
  r.poner("2026-10-14T15:00:00Z");
  await ejecutarTodo(db, { senado: roto }, configPrueba(), { ahora: r.ahora, registro: silencio, notificar: (m) => mensajes.push(m) });
  assert.equal(mensajes.length, 2);
  assert.match(mensajes[1], /falló dos días de corrida seguidos/);
  await db.cerrar();
});

test("la alerta se envía al webhook y un fallo del webhook no rompe nada", async () => {
  const llamadas = [];
  await enviar("algo falló", { webhookUrl: "https://hook.test/x", fetchFn: async (url, o) => llamadas.push([url, JSON.parse(o.body)]), registro: silencio });
  assert.deepEqual(llamadas, [["https://hook.test/x", { text: "[Operador Legislativo] algo falló" }]]);
  await enviar("otra", { webhookUrl: "https://hook.test/x", fetchFn: async () => Promise.reject(new Error("red")), registro: silencio });
  await enviar("sin webhook", { registro: silencio });
});

// ------------------------------------------------------------------------------------------ anonimización de IP
test("a los 30 días se borra la IP y se conserva el resto del registro (D13-15)", async () => {
  const db = await baseEnMemoria();
  const ahora = new Date("2026-10-14T15:00:00Z");
  const hace = (dias) => aSql(new Date(ahora.getTime() - dias * 86_400_000));
  for (const [dias, ip] of [[31, "1.1.1.1"], [29, "2.2.2.2"], [60, null]]) {
    await db.ejecutar("INSERT INTO registro_evento (ocurrido_at, accion, objeto, ip, resultado) VALUES (?, 'GET /v1/proyectos', '/v1/proyectos', ?, 'ok 200')", [hace(dias), ip]);
  }
  assert.equal(await anonimizar(db, { ahora, dias: 30 }), 1);
  const filas = await db.todas("SELECT ip, accion, resultado FROM registro_evento ORDER BY ocurrido_at");
  assert.deepEqual(filas.map((f) => f.ip), [null, null, "2.2.2.2"]);
  assert.ok(filas.every((f) => f.accion === "GET /v1/proyectos" && f.resultado === "ok 200"));
  assert.equal(await anonimizar(db, { ahora, dias: 30 }), 0); // idempotente
  await db.cerrar();
});

// --------------------------------------------------------------------------- disparo desde un Cron Job del hosting
test("/interno/tareas está apagado sin token, exige el token y no corre dos tareas a la vez", async () => {
  const apagado = await iniciarApp({ tareas: { anonimizar: async () => {} } });
  try {
    assert.equal((await apagado.pedir("/interno/tareas/anonimizar", { metodo: "POST" })).status, 404);
  } finally {
    await apagado.cerrar();
  }

  let liberar;
  const lenta = new Promise((r) => {
    liberar = r;
  });
  const ejecutadas = [];
  const h = await iniciarApp({ env: { OL_TOKEN_TAREAS: "secreto-de-prueba-largo-123456" }, tareas: { anonimizar: async (op) => { ejecutadas.push(op); await lenta; } } });
  try {
    assert.equal((await h.pedir("/interno/tareas/anonimizar", { metodo: "POST" })).status, 403);
    assert.equal((await h.pedir("/interno/tareas/anonimizar", { metodo: "POST", cabeceras: { Authorization: "Bearer otro" } })).status, 403);
    const bien = { Authorization: "Bearer secreto-de-prueba-largo-123456" };
    assert.equal((await h.pedir("/interno/tareas/no-existe", { metodo: "POST", cabeceras: bien })).status, 404);
    assert.equal((await h.pedir("/interno/tareas/anonimizar", { metodo: "POST", cabeceras: { "X-Token-Tareas": "otro" } })).status, 403);
    const r = await h.pedir("/interno/tareas/anonimizar", { metodo: "POST", cabeceras: { "X-Token-Tareas": "secreto-de-prueba-largo-123456" } });
    assert.equal(r.status, 202);
    assert.deepEqual(r.json, { tarea: "anonimizar", estado: "iniciada" });
    assert.equal((await h.pedir("/interno/tareas/anonimizar", { metodo: "POST", cabeceras: bien })).status, 409);
    liberar();
    await new Promise((res) => setTimeout(res, 30));
    assert.equal((await h.pedir("/interno/tareas/anonimizar", { metodo: "POST", cabeceras: bien })).status, 202);
    assert.deepEqual(ejecutadas, [{ fuente: null, maxPaginas: null, maxSegundos: null }, { fuente: null, maxPaginas: null, maxSegundos: null }]);
    liberar();
    await new Promise((res) => setTimeout(res, 30));
    assert.equal((await h.pedir("/interno/tareas/anonimizar?fuente=camara&max_paginas=1&max_segundos=60&x=y", { metodo: "POST", cabeceras: bien })).status, 202);
    assert.deepEqual(ejecutadas[2], { fuente: "camara", maxPaginas: 1, maxSegundos: 60 });
  } finally {
    liberar();
    await h.cerrar();
  }
});
