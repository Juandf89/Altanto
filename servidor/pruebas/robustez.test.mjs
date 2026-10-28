// Endurecimiento del 27-oct-2026 (cuatro correcciones pequeñas, sin tocar el contrato ni el esquema):
//   1. corridas programadas huérfanas tras un reinicio   2. tope de tiempo de la bandera «tarea en curso»
//   3. orden determinista de los documentos              4. errores 4xx de Express/body-parser que salían como 500
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { TOPE_TAREA_MS } from "../crear_app.mjs";
import { ERROR_REINICIO, crearEjecucion, recuperarProgramadasAlArrancar, recuperarProgramadasHuerfanas } from "../datos/ejecuciones.mjs";
import { upsertProyecto } from "../datos/etl.mjs";
import { jsonDe } from "../datos/util.mjs";
import { manejadorDeErrores } from "../problemas.mjs";
import { registroDocumento } from "../raspador/modelos.mjs";
import { evaluarFuente } from "../tareas/alerta_interna.mjs";
import { baseEnMemoria, iniciarApp, registro as proyectoDePrueba } from "./ayudas.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const TOKEN = "token-de-prueba-para-tareas";
const cabecera = { "X-Token-Tareas": TOKEN };

const registroCapturado = () => {
  const lineas = [];
  const guardar = (...a) => lineas.push(a.join(" "));
  return { lineas, log: guardar, warn: guardar, error: guardar };
};
const esperar = async (condicion, ms = 3000) => {
  const limite = Date.now() + ms;
  for (;;) {
    const r = await condicion();
    if (r) return r;
    if (Date.now() > limite) throw new Error("tiempo agotado esperando la condición");
    await new Promise((res) => setTimeout(res, 15));
  }
};

// =============================================================================================== 1. corridas huérfanas
const a7 = (dia) => new Date(`${dia}T12:00:00Z`); // 7:00 de Bogotá

async function sembrar(db, { objetivo = "proyectos", disparador = "programado", estado, dia = "2026-10-14", fuente = "senado" }) {
  return crearEjecucion(db, { objetivo, disparador, estado, iniciadaAt: a7(dia), parametros: { fuente, alcance: "en_tramite", baseline: false } });
}
const leer = (db, id) => db.una("SELECT estado, finalizada_at, error, parametros FROM ejecucion_scraping WHERE id = ?", [id]);

test("al arrancar, las corridas programadas «en_curso» (proyectos y noticias) quedan fallidas por reinicio; lo demás no se toca", async () => {
  const db = await baseEnMemoria();
  const proyectos = await sembrar(db, { estado: "en_curso" });
  const noticias = await sembrar(db, { objetivo: "noticias", estado: "en_curso" });
  const completada = await sembrar(db, { estado: "completada", dia: "2026-10-13" });
  const fallidaPrevia = await sembrar(db, { estado: "fallida", dia: "2026-10-12" });
  await db.ejecutar("UPDATE ejecucion_scraping SET error = 'portal caído' WHERE id = ?", [fallidaPrevia]);
  const demanda = await sembrar(db, { objetivo: "captura_proyecto", disparador: "demanda", estado: "en_curso" }); // lo recupera captura.mjs

  const ahora = () => new Date("2026-10-15T12:00:00Z");
  assert.equal(await recuperarProgramadasHuerfanas(db, { ahora }), 2);

  for (const id of [proyectos, noticias]) {
    const f = await leer(db, id);
    assert.equal(f.estado, "fallida");
    assert.equal(f.error, ERROR_REINICIO);
    assert.equal(ERROR_REINICIO, "interrumpida por reinicio del servicio");
    assert.ok(f.finalizada_at, "queda con hora de fin");
  }
  assert.equal(jsonDe((await leer(db, proyectos)).parametros).fuente, "senado"); // sigue siendo identificable por fuente
  assert.equal((await leer(db, completada)).estado, "completada");
  assert.deepEqual([(await leer(db, fallidaPrevia)).estado, (await leer(db, fallidaPrevia)).error], ["fallida", "portal caído"]);
  assert.equal((await leer(db, demanda)).estado, "en_curso");

  // Idempotente: un segundo arranque no encuentra nada y no vuelve a escribir.
  const antes = await db.todas("SELECT id, estado, finalizada_at, error FROM ejecucion_scraping ORDER BY id");
  assert.equal(await recuperarProgramadasHuerfanas(db, { ahora: () => new Date("2026-10-16T12:00:00Z") }), 0);
  assert.deepEqual(await db.todas("SELECT id, estado, finalizada_at, error FROM ejecucion_scraping ORDER BY id"), antes);
  await db.cerrar();
});

test("el arranque deja una línea con la cantidad y, si la base falla, solo el código del error y sigue", async () => {
  const db = await baseEnMemoria();
  await sembrar(db, { estado: "en_curso" });
  const registro = registroCapturado();
  assert.equal(await recuperarProgramadasAlArrancar(db, { registro }), 1);
  assert.deepEqual(registro.lineas, ["[arranque] corridas programadas interrumpidas por el reinicio: 1"]);

  const limpio = registroCapturado();
  assert.equal(await recuperarProgramadasAlArrancar(db, { registro: limpio }), 0);
  assert.deepEqual(limpio.lineas, [], "sin nada que recuperar no se imprime nada");

  // Una base que falla como mysql2: el mensaje trae usuario, host y base.
  const rota = {
    async ejecutar() {
      throw Object.assign(new Error("Access denied for user 'ol_usuario'@'10.9.8.7' to database 'ol_prod' (using password: YES)"), { code: "ER_DBACCESS_DENIED_ERROR", errno: 1044 });
    },
  };
  const falla = registroCapturado();
  assert.equal(await recuperarProgramadasAlArrancar(rota, { registro: falla }), 0); // no lanza: no impide arrancar
  const impreso = falla.lineas.join("\n");
  assert.match(impreso, /no impide arrancar.*ER_DBACCESS_DENIED_ERROR · errno 1044/);
  for (const secreto of ["ol_usuario", "10.9.8.7", "ol_prod", "using password"]) assert.ok(!impreso.includes(secreto), secreto);
  await db.cerrar();
});

test("alerta interna: una corrida interrumpida cuenta como fallida (antes, «en_curso» eternamente hacía que no contara como tal)", async () => {
  const extras = new Set();
  const hoy = "2026-10-15"; // jueves
  const montar = async () => {
    const db = await baseEnMemoria();
    await sembrar(db, { estado: "completada", dia: "2026-10-13" }); // martes bien
    await sembrar(db, { estado: "en_curso", dia: "2026-10-14" }); // miércoles: el despliegue mató la corrida
    await sembrar(db, { estado: "en_curso", dia: "2026-10-15" }); // jueves: otra vez
    return db;
  };

  // Sin recuperar, las filas «en_curso» no son «fallida»: la regla de «dos días seguidos» no las ve y solo salta la de los días sin éxito.
  const sin = await montar();
  assert.match(await evaluarFuente(sin, "senado", hoy, extras), /lleva 2 días hábiles sin una ejecución exitosa/);
  await sin.cerrar();

  // Recuperadas, cuentan como los dos días fallidos seguidos que fueron, con el mensaje de siempre y sin datos nuevos.
  const con = await montar();
  assert.equal(await recuperarProgramadasHuerfanas(con), 2);
  assert.equal(await evaluarFuente(con, "senado", hoy, extras), "El scraper 'senado' falló dos días de corrida seguidos (2026-10-14 y 2026-10-15).");
  await con.cerrar();

  // Un reinicio aislado entre corridas buenas no alerta: el día siguiente completo borra la sospecha.
  const sano = await baseEnMemoria();
  await sembrar(sano, { estado: "completada", dia: "2026-10-13" });
  await sembrar(sano, { estado: "en_curso", dia: "2026-10-14" });
  await sembrar(sano, { estado: "completada", dia: "2026-10-15" });
  await recuperarProgramadasHuerfanas(sano);
  assert.equal(await evaluarFuente(sano, "senado", hoy, extras), null);
  await sano.cerrar();
});

// ======================================================================================== 2. tope de la bandera «en curso»
test("la tarea colgada deja de bloquear pasadas 2 horas: 409 antes del tope, 202 después, con log y constancia", async () => {
  assert.equal(TOPE_TAREA_MS, 2 * 3600 * 1000);
  const registro = registroCapturado();
  let reloj = Date.parse("2026-10-27T12:00:00Z");
  const colgada = new Promise(() => {}); // nunca resuelve: la tarea que el hosting dejó a medias
  let liberarSegunda;
  const segunda = new Promise((r) => {
    liberarSegunda = r;
  });
  let llamadas = 0;
  const h = await iniciarApp({
    env: { OL_TOKEN_TAREAS: TOKEN }, registro, ahora: () => new Date(reloj),
    tareas: { lenta: async () => { llamadas += 1; await (llamadas === 1 ? colgada : segunda); return "corrió"; } },
  });
  const pedir = () => h.pedir("/interno/tareas/lenta", { metodo: "POST", cabeceras: cabecera });
  const huellas = () => h.db.todas("SELECT accion, ip, resultado FROM registro_evento WHERE accion LIKE 'TAREA %' ORDER BY id");
  try {
    assert.equal((await pedir()).status, 202);
    assert.equal((await pedir()).status, 409, "recién iniciada");
    assert.equal((await h.pedir("/interno/estado-tareas", { cabeceras: cabecera })).json.enCurso, true);

    reloj += TOPE_TAREA_MS - 1;
    assert.equal((await pedir()).status, 409, "un milisegundo antes del tope");
    assert.equal(llamadas, 1);
    assert.equal(registro.lineas.filter((l) => /abandonada/.test(l)).length, 0);

    reloj += 1; // justo el tope: 2 horas
    assert.equal((await h.pedir("/interno/estado-tareas", { cabeceras: cabecera })).json.enCurso, false, "estado-tareas ve lo mismo que la ruta");
    const r = await pedir();
    assert.equal(r.status, 202);
    assert.deepEqual(r.json, { tarea: "lenta", estado: "iniciada" });
    assert.equal(llamadas, 2);

    // Queda en el log (sin credenciales) y en registro_evento como «abandonada por tiempo».
    const abandonos = registro.lineas.filter((l) => /abandonada/.test(l));
    assert.equal(abandonos.length, 1);
    assert.match(abandonos[0], /\[tareas\] lenta: abandonada tras 120 min sin terminar/);
    assert.ok(!registro.lineas.join("\n").includes(TOKEN));
    await esperar(async () => (await huellas()).some((f) => f.resultado === "abandonada por tiempo"));
    const filas = await huellas();
    assert.deepEqual(filas.map((f) => f.resultado).sort(), ["abandonada por tiempo", "iniciada", "iniciada"]);
    assert.ok(filas.every((f) => f.accion === "TAREA lenta" && f.ip === null));

    // La tarea nueva sigue protegida: la segunda solicitud vuelve a recibir 409 mientras ella corra.
    assert.equal((await pedir()).status, 409);
    liberarSegunda();
    await esperar(async () => (await pedir()).status === 202);
  } finally {
    liberarSegunda();
    await h.cerrar();
  }
});

test("si la tarea abandonada termina después, no libera la bandera de la tarea nueva", async () => {
  let reloj = Date.parse("2026-10-27T12:00:00Z");
  const liberar = [];
  const h = await iniciarApp({
    env: { OL_TOKEN_TAREAS: TOKEN }, ahora: () => new Date(reloj),
    tareas: { lenta: () => new Promise((r) => liberar.push(r)) },
  });
  const pedir = () => h.pedir("/interno/tareas/lenta", { metodo: "POST", cabeceras: cabecera });
  try {
    assert.equal((await pedir()).status, 202); // la vieja
    reloj += TOPE_TAREA_MS;
    assert.equal((await pedir()).status, 202); // la nueva, tras abandonar la vieja
    liberar[0](); // la vieja por fin termina
    await new Promise((res) => setTimeout(res, 40));
    assert.equal((await pedir()).status, 409, "la nueva sigue en curso");
    liberar[1]();
    await esperar(async () => (await pedir()).status === 202);
  } finally {
    liberar.forEach((r) => r());
    await h.cerrar();
  }
});

// ============================================================================================= 3. orden de los documentos
test("GET /v1/proyectos/{id}/documentos ordena por tipo, título y enlace, sin depender del id ni de la captura", async () => {
  const h = await iniciarApp();
  try {
    const url = (x) => `https://x.test/${x}`;
    const reg = await proyectoDePrueba("501/2026 Senado", "Con documentos", {
      documentos: [
        registroDocumento({ url: url("texto"), tipo: "Texto radicado", titulo: "Texto radicado" }),
        registroDocumento({ url: url("g-b"), tipo: "Gaceta", titulo: "Ponencia — GACETA 5/2026" }),
        registroDocumento({ url: url("ficha"), tipo: "Ficha técnica", titulo: "Ficha técnica" }),
        registroDocumento({ url: url("g-a"), tipo: "Gaceta", titulo: "Ponencia — GACETA 5/2026" }), // mismo título: desempata el enlace
        registroDocumento({ url: url("g-0"), tipo: "Gaceta", titulo: "Exposición de motivos — GACETA 4/2026" }),
      ],
    });
    const ejecucionId = await crearEjecucion(h.db, { objetivo: "proyectos", disparador: "programado", estado: "en_curso" });
    const { proyectoId } = await h.db.transaccion((tx) => upsertProyecto(tx, reg, { ejecucionId, origen: "programada", ahora: new Date("2026-10-27T15:00:00Z") }));

    const esperado = ["texto", "ficha", "g-0", "g-a", "g-b"]; // texto_radicado < ficha_tecnica_ley < gaceta_congreso (igual en SQLite y MariaDB)
    // Los ids se reparten al revés del orden esperado y todos comparten `capturado_at`: con el criterio anterior salían al revés.
    for (const [i, x] of esperado.entries()) await h.db.ejecutar("UPDATE documento SET id = ? WHERE url_origen = ?", [`doc-${9 - i}`, url(x)]);
    assert.equal(new Set((await h.db.todas("SELECT capturado_at FROM documento")).map((f) => f.capturado_at)).size, 1);

    const ordenados = async (ruta) => (await h.pedir(ruta)).json.map((d) => d.urlOrigen.replace("https://x.test/", ""));
    for (let i = 0; i < 3; i += 1) assert.deepEqual(await ordenados(`/v1/proyectos/${proyectoId}/documentos`), esperado, `lectura ${i + 1}`);
    assert.deepEqual(await ordenados(`/v1/proyectos/${proyectoId}/documentos?tipo=gaceta_congreso`), ["g-0", "g-a", "g-b"]);
    // El JSON no cambia de forma.
    assert.deepEqual(Object.keys((await h.pedir(`/v1/proyectos/${proyectoId}/documentos`)).json[0]), [
      "id", "tipo", "titulo", "gacetaNumero", "gacetaFecha", "urlOrigen", "urlDescarga", "hashSha256", "capturadoAt",
    ]);
  } finally {
    await h.cerrar();
  }
});

// ============================================================================================= 4. errores 4xx, no 500
test("una URL con «%» mal codificado responde 400 problem+json, no 500, y no filtra el mensaje interno", async () => {
  const registro = registroCapturado();
  const h = await iniciarApp({ registro });
  try {
    for (const ruta of ["/v1/proyectos/%E0%A4%A", "/v1/proyectos/%", "/v1/proyectos/abc%zz/documentos"]) {
      const r = await h.pedir(ruta);
      assert.equal(r.status, 400, ruta);
      assert.match(r.cabeceras.get("content-type"), /^application\/problem\+json/, ruta);
      assert.equal(r.json.status, 400);
      assert.equal(r.json.title, "Solicitud inválida");
      assert.equal(r.json.detail, "La dirección tiene caracteres mal codificados.");
      assert.ok(!/URIError|decode|Failed|stack|\.mjs/i.test(r.texto), `${ruta}: ${r.texto}`);
    }
    // No es un fallo del servidor: no se registra como «[error]» (eso es para los 500).
    assert.deepEqual(registro.lineas.filter((l) => l.startsWith("[error]")), []);
  } finally {
    await h.cerrar();
  }
});

test("body-parser: JSON inválido → 400, cuerpo grande → 413, charset o codificación no soportados → 415", async () => {
  const registro = registroCapturado();
  const h = await iniciarApp({ registro });
  try {
    const captura = (extra) => h.pedir("/v1/proyectos/captura", { metodo: "POST", ...extra });
    const malo = await captura({ cuerpo: "{ no es json" });
    assert.equal(malo.status, 400);
    assert.equal(malo.json.detail, "El cuerpo no es un JSON válido.");

    const grande = await captura({ cuerpo: JSON.stringify({ numero: "x".repeat(12_000) }) });
    assert.equal(grande.status, 413);
    assert.match(grande.cabeceras.get("content-type"), /^application\/problem\+json/);
    assert.equal(grande.json.title, "Cuerpo demasiado grande");

    const charset = await captura({ cuerpo: "{}", cabeceras: { "Content-Type": "application/json; charset=iso-8859-1" } });
    assert.equal(charset.status, 415);
    const codificacion = await captura({ cuerpo: "{}", cabeceras: { "Content-Encoding": "zzz" } });
    assert.equal(codificacion.status, 415);
    for (const r of [charset, codificacion]) {
      assert.match(r.cabeceras.get("content-type"), /^application\/problem\+json/);
      assert.equal(r.json.title, "Tipo de contenido no soportado");
      assert.ok(!/iso-8859-1|zzz|unsupported/i.test(r.texto), "no devuelve el mensaje interno");
    }
    assert.deepEqual(registro.lineas.filter((l) => l.startsWith("[error]")), []);
  } finally {
    await h.cerrar();
  }
});

test("también con la web servida: una ruta estática mal codificada no es un 500", async () => {
  const h = await iniciarApp({ dirPublica: AQUI });
  try {
    for (const ruta of ["/%E0%A4%A", "/%"]) {
      const r = await h.pedir(ruta);
      assert.ok(r.status >= 400 && r.status < 500, `${ruta} → ${r.status}`);
    }
  } finally {
    await h.cerrar();
  }
});

test("manejadorDeErrores: un error con status 4xx sale con ese código y sin su mensaje; los 5xx y los desconocidos siguen siendo 500", () => {
  const llamar = (err) => {
    const log = registroCapturado();
    const salida = { status: null, cuerpo: null, cabeceras: {}, headersSent: false };
    const res = {
      headersSent: false,
      status(s) { salida.status = s; return this; },
      set(k, v) { salida.cabeceras[k] = v; return this; },
      type() { return this; },
      send(c) { salida.cuerpo = JSON.parse(c); },
    };
    manejadorDeErrores(log)(err, { path: "/v1/x" }, res, () => {});
    return { ...salida, log };
  };
  const secreto = "ruta C:\\secreto\\servidor y usuario ol_usuario";

  const a = llamar(Object.assign(new Error(secreto), { status: 431 }));
  assert.equal(a.status, 431);
  assert.equal(a.cuerpo.status, 431);
  assert.ok(!JSON.stringify(a.cuerpo).includes("secreto"));
  assert.deepEqual(a.log.lineas, []);

  const b = llamar(Object.assign(new Error(secreto), { statusCode: 416 }));
  assert.equal(b.status, 416);

  for (const err of [
    Object.assign(new Error(secreto), { status: 503 }), // un 5xx de una librería no se reenvía
    Object.assign(new Error(secreto), { status: 200 }), // ni un código que no es de error
    Object.assign(new Error(secreto), { status: "abc" }),
    new Error(secreto),
  ]) {
    const r = llamar(err);
    assert.equal(r.status, 500);
    assert.ok(!JSON.stringify(r.cuerpo).includes("secreto"));
    assert.ok(!r.log.lineas.join("\n").includes("secreto"));
    assert.equal(r.log.lineas.length, 1);
  }
});
