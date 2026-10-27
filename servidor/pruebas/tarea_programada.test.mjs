// Misterio de los 202 sin ejecución (26-oct-2026): POST /interno/tareas/programada respondió 202 y no quedó ninguna ejecución
// ni línea en el log. Estas pruebas fijan que (1) con el reloj de ese momento la tarea SÍ crea la ejecución, (2) cada salida que
// no ejecuta (fin de semana, festivo, día extra, sin fuentes) deja una línea en el log y (3) la ruta deja constancia de que la
// tarea arrancó y de cómo terminó, en el log y en registro_evento, aunque la tarea falle con un error de la base.
import assert from "node:assert/strict";
import test from "node:test";

import { FuenteNoDisponible } from "../raspador/fetcher.mjs";
import { crearTareaProgramada } from "../tareas/tarea_programada.mjs";
import { BASE, agenda, baseEnMemoria, configPrueba, detalle, fuenteSenado, iniciarApp, itemListado, paginaListado } from "./ayudas.mjs";

const URL_LISTADO = `${BASE}/proyectos-de-ley?page=1`;
const TOKEN = "token-de-prueba-para-tareas";
const LUNES_26_OCT_1030_BOGOTA = "2026-10-26T15:30:00Z"; // el momento de los 202 sin ejecución

const portalBueno = () =>
  fuenteSenado({
    [URL_LISTADO]: paginaListado(itemListado("001/2026 Senado", "Teletrabajo rural")),
    [`${BASE}/proyectos-de-ley/001-2026`]: detalle("Teletrabajo rural", "Radicado"),
    [`${BASE}/agenda`]: agenda(),
  }).fuente;

function registroCapturado() {
  const lineas = [];
  const guardar = (...a) => lineas.push(a.join(" "));
  return { lineas, log: guardar, warn: guardar, error: guardar };
}

/** Una tarea con la base en memoria y contadores de lo que llamó. */
async function montar({ instante = LUNES_26_OCT_1030_BOGOTA, env = {}, fuentes = { senado: portalBueno() } } = {}) {
  const db = await baseEnMemoria();
  const llamadas = { anonimizar: 0, medios: 0 };
  const registro = registroCapturado();
  const tarea = crearTareaProgramada({
    db, config: configPrueba(env), fuentes, registro, ahora: () => new Date(instante),
    anonimizarSeguro: async () => { llamadas.anonimizar += 1; },
    recolectarMediosSeguro: async () => { llamadas.medios += 1; },
  });
  const ejecuciones = () => db.todas("SELECT estado, parametros FROM ejecucion_scraping WHERE disparador = 'programado'");
  return { db, tarea, llamadas, registro, ejecuciones };
}

test("el lunes 26-oct a las 10:30 de Bogotá la tarea corre, crea la ejecución y recolecta medios", async () => {
  const t = await montar();
  assert.equal(await t.tarea({}), "corrió");
  const e = await t.ejecuciones();
  assert.deepEqual(e.map((x) => x.estado), ["completada"]);
  assert.equal(t.llamadas.anonimizar, 1);
  assert.equal(t.llamadas.medios, 1);
  assert.ok(t.registro.lineas.some((l) => /\[tareas\] programada: inicia \(senado\)/.test(l)));
  assert.ok(t.registro.lineas.some((l) => /\[tareas\] programada: completada \(vistos=1 nuevos=1/.test(l)));
  await t.db.cerrar();
});

test("con los parámetros de la prueba manual (fuente=senado&max_segundos=30) corre solo esa fuente y no recolecta medios", async () => {
  const t = await montar({ fuentes: { senado: portalBueno(), camara: portalBueno() } });
  assert.equal(await t.tarea({ fuente: "senado", maxSegundos: 30 }), "corrió");
  assert.equal((await t.ejecuciones()).length, 1);
  assert.equal(t.llamadas.medios, 0);
  assert.ok(t.registro.lineas.some((l) => /inicia \(senado, tope 30 s\)/.test(l)));
  await t.db.cerrar();
});

test("fin de semana, festivo y día extra: no hay ejecución, pero sí una línea que lo dice (y la IP se anonimiza igual)", async () => {
  const casos = [
    ["domingo", "2026-10-25T15:30:00Z", {}],
    ["festivo (lunes 2-nov)", "2026-11-02T15:30:00Z", {}],
    // 22:00 del domingo en Bogotá ya es lunes en UTC: la tarea mira el día de Bogotá.
    ["domingo en la noche de Bogotá (lunes en UTC)", "2026-10-26T03:00:00Z", {}],
    ["día extra configurado", LUNES_26_OCT_1030_BOGOTA, { OL_DIAS_SIN_CORRIDA_EXTRA: "2026-10-26" }],
  ];
  for (const [nombre, instante, env] of casos) {
    const t = await montar({ instante, env });
    assert.equal(await t.tarea({}), "omitida", nombre);
    assert.equal((await t.ejecuciones()).length, 0, nombre);
    assert.equal(t.llamadas.anonimizar, 1, nombre);
    assert.equal(t.llamadas.medios, 0, nombre);
    assert.ok(t.registro.lineas.some((l) => /programada: 20\d\d-\d\d-\d\d es fin de semana, festivo o un día sin corrida configurado; no corre/.test(l)), nombre);
    await t.db.cerrar();
  }
});

test("pedir una fuente que no está habilitada no ejecuta nada y lo dice en el log", async () => {
  const t = await montar();
  assert.equal(await t.tarea({ fuente: "camara" }), "sin fuentes");
  assert.equal((await t.ejecuciones()).length, 0);
  assert.equal(t.llamadas.medios, 0);
  assert.ok(t.registro.lineas.some((l) => /no hay fuentes para correr \(pedida: camara; habilitadas: senado\)/.test(l)));
  await t.db.cerrar();

  const sin = await montar({ fuentes: {} });
  assert.equal(await sin.tarea({}), "sin fuentes");
  assert.ok(sin.registro.lineas.some((l) => /pedida: todas; habilitadas: ninguna/.test(l)));
  await sin.db.cerrar();
});

// ------------------------------------------------------------------------------------------------ la ruta HTTP
const esperar = async (condicion, ms = 3000) => {
  const limite = Date.now() + ms;
  for (;;) {
    const r = await condicion();
    if (r) return r;
    if (Date.now() > limite) throw new Error("tiempo agotado esperando la condición");
    await new Promise((res) => setTimeout(res, 15));
  }
};
const huellas = (db) => db.todas("SELECT accion, objeto, ip, resultado FROM registro_evento WHERE accion LIKE 'TAREA %' ORDER BY id");
const cabecera = { "X-Token-Tareas": TOKEN };

test("la ruta registra en el log y en registro_evento que la tarea arrancó y cómo terminó", async () => {
  const registro = registroCapturado();
  const h = await iniciarApp({
    env: { OL_TOKEN_TAREAS: TOKEN }, registro,
    tareas: ({ db, config }) => ({
      programada: crearTareaProgramada({ db, config, fuentes: { senado: portalBueno() }, registro, ahora: () => new Date(LUNES_26_OCT_1030_BOGOTA) }),
    }),
  });
  try {
    const r = await h.pedir("/interno/tareas/programada?fuente=senado&max_segundos=30", { metodo: "POST", cabeceras: cabecera });
    assert.equal(r.status, 202);
    assert.deepEqual(r.json, { tarea: "programada", estado: "iniciada" });
    await esperar(async () => (await huellas(h.db)).length === 2);
    const filas = await huellas(h.db);
    assert.deepEqual(filas.map((f) => [f.accion, f.objeto, f.ip, f.resultado]), [
      ["TAREA programada", "/interno/tareas/programada", null, "iniciada"],
      ["TAREA programada", "/interno/tareas/programada", null, "terminada: corrió"],
    ]);
    assert.equal((await h.db.todas("SELECT id FROM ejecucion_scraping WHERE disparador = 'programado'")).length, 1);
    assert.ok(registro.lineas.some((l) => /\[tareas\] programada: aceptada \(fuente senado\)/.test(l)));
    assert.ok(registro.lineas.some((l) => /\[tareas\] programada: terminó en \d+ s/.test(l)));
    // El token no aparece en nada de lo impreso.
    assert.ok(!registro.lineas.join("\n").includes(TOKEN));
  } finally {
    await h.cerrar();
  }
});

test("una tarea que sale sin hacer nada deja constancia de que lo hizo (domingo)", async () => {
  const registro = registroCapturado();
  const h = await iniciarApp({
    env: { OL_TOKEN_TAREAS: TOKEN }, registro,
    tareas: ({ db, config }) => ({
      programada: crearTareaProgramada({ db, config, fuentes: { senado: portalBueno() }, registro, ahora: () => new Date("2026-10-25T15:30:00Z") }),
    }),
  });
  try {
    assert.equal((await h.pedir("/interno/tareas/programada", { metodo: "POST", cabeceras: cabecera })).status, 202);
    await esperar(async () => (await huellas(h.db)).length === 2);
    assert.equal((await huellas(h.db))[1].resultado, "terminada: omitida");
    assert.equal((await h.db.todas("SELECT id FROM ejecucion_scraping")).length, 0);
  } finally {
    await h.cerrar();
  }
});

test("si la base falla al crear la ejecución, el log y registro_evento traen el código del error y nada más", async () => {
  const registro = registroCapturado();
  const h = await iniciarApp({
    env: { OL_TOKEN_TAREAS: TOKEN }, registro,
    tareas: ({ db, config }) => {
      // Una base que rechaza justo el INSERT de la ejecución, como lo haría MariaDB: el mensaje de mysql2 trae usuario y host.
      const rota = {
        ...db,
        async ejecutar(sql, params) {
          if (/INSERT INTO ejecucion_scraping/.test(sql)) {
            throw Object.assign(new Error("Access denied for user 'ol_usuario'@'10.9.8.7' to database 'ol_prod' (using password: YES)"), { code: "ER_DBACCESS_DENIED_ERROR", errno: 1044 });
          }
          return db.ejecutar(sql, params);
        },
      };
      return { programada: crearTareaProgramada({ db: rota, config, fuentes: { senado: portalBueno() }, registro, ahora: () => new Date(LUNES_26_OCT_1030_BOGOTA) }) };
    },
  });
  try {
    assert.equal((await h.pedir("/interno/tareas/programada", { metodo: "POST", cabeceras: cabecera })).status, 202);
    await esperar(async () => (await huellas(h.db)).length === 2);
    assert.equal((await huellas(h.db))[1].resultado, "falló: ER_DBACCESS_DENIED_ERROR · errno 1044");
    const impreso = registro.lineas.join("\n");
    assert.match(impreso, /\[tareas\] programada: falló tras \d+ s: ER_DBACCESS_DENIED_ERROR · errno 1044/);
    for (const secreto of ["ol_usuario", "10.9.8.7", "ol_prod", "using password"]) assert.ok(!impreso.includes(secreto), secreto);
    // La ruta sigue sirviendo y la tarea siguiente puede arrancar (la bandera «en curso» se libera).
    assert.equal((await h.pedir("/interno/tareas/programada", { metodo: "POST", cabeceras: cabecera })).status, 202);
  } finally {
    await h.cerrar();
  }
});

test("un listado caído del portal deja ejecución fallida y la línea de resultado en el log", async () => {
  const t = await montar({ fuentes: { senado: fuenteSenado({ [URL_LISTADO]: new FuenteNoDisponible("sin servicio") }).fuente } });
  assert.equal(await t.tarea({}), "corrió");
  assert.deepEqual((await t.ejecuciones()).map((x) => x.estado), ["fallida"]);
  assert.ok(t.registro.lineas.some((l) => /programada: fallida \(vistos=0/.test(l)));
  await t.db.cerrar();
});

test("GET /interno/estado-tareas exige el token y cuenta lo que la app sabe de sus tareas, sin secretos", async () => {
  const registro = registroCapturado();
  const h = await iniciarApp({
    env: { OL_TOKEN_TAREAS: TOKEN, OL_DIAS_SIN_CORRIDA_EXTRA: "2026-12-24", OL_MYSQL_PASSWORD: "clave-de-la-base" }, registro,
    ahora: () => new Date(LUNES_26_OCT_1030_BOGOTA), fuentes: { senado: portalBueno() },
    tareas: ({ db, config }) => ({
      programada: crearTareaProgramada({ db, config, fuentes: { senado: portalBueno() }, registro, ahora: () => new Date(LUNES_26_OCT_1030_BOGOTA) }),
    }),
  });
  try {
    assert.equal((await h.pedir("/interno/estado-tareas")).status, 403);
    assert.equal((await h.pedir("/interno/estado-tareas", { cabeceras: { "X-Token-Tareas": "otro" } })).status, 403);
    assert.equal((await h.pedir("/interno/tareas/programada", { metodo: "POST", cabeceras: cabecera })).status, 202);
    await esperar(async () => (await huellas(h.db)).length === 2);
    const r = await h.pedir("/interno/estado-tareas", { cabeceras: cabecera });
    assert.equal(r.status, 200);
    assert.equal(r.json.hoyBogota, "2026-10-26");
    assert.equal(r.json.diaHabil, true);
    assert.equal(r.json.diasSinCorridaConfigurados, 1);
    assert.equal(r.json.diasSinCorridaInvalidos, false);
    assert.deepEqual(r.json.fuentesHabilitadas, ["senado"]);
    assert.deepEqual(r.json.ultimasTareas.map((t) => [t.tarea, t.resultado]), [["programada", "terminada: corrió"], ["programada", "iniciada"]]);
    for (const secreto of [TOKEN, "clave-de-la-base"]) assert.ok(!r.texto.includes(secreto));
  } finally {
    await h.cerrar();
  }
});

test("estado-tareas avisa si OL_DIAS_SIN_CORRIDA_EXTRA está mal escrita (la tarea fallaría por eso)", async () => {
  const h = await iniciarApp({ env: { OL_TOKEN_TAREAS: TOKEN, OL_DIAS_SIN_CORRIDA_EXTRA: "24/12/2026" } });
  try {
    const r = (await h.pedir("/interno/estado-tareas", { cabeceras: cabecera })).json;
    assert.deepEqual([r.diaHabil, r.diasSinCorridaInvalidos], [null, true]);
  } finally {
    await h.cerrar();
  }
});
