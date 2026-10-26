// RF-ALT-06: alerta interna si una fuente no tiene corrida exitosa dos días hábiles seguidos.
// Cada «jornada» corre la tarea completa (ejecutarTodo) con un reloj simulado a las 7:00 de Bogotá de ese día, una fuente que
// funciona o que falla, y un webhook falso. Así se prueba lo que de verdad ocurre en el cron, no solo evaluarFuente.
import assert from "node:assert/strict";
import test from "node:test";

import { FuenteNoDisponible } from "../raspador/fetcher.mjs";
import { enviar } from "../tareas/alerta_interna.mjs";
import { ejecutarTodo } from "../tareas/programada.mjs";
import { esDiaHabil, extrasDesde } from "../festivos.mjs";
import { BASE, agenda, baseEnMemoria, configPrueba, detalle, fuenteSenado, itemListado, paginaListado } from "./ayudas.mjs";

const URL_LISTADO = `${BASE}/proyectos-de-ley?page=1`;
const HOOK = "https://hooks.example.test/servicios/T000/B000/clave-secreta-123";

const bien = () =>
  fuenteSenado({
    [URL_LISTADO]: paginaListado(itemListado("001/2026 Senado", "Teletrabajo rural")),
    [`${BASE}/proyectos-de-ley/001-2026`]: detalle("Teletrabajo rural", "Radicado"),
    [`${BASE}/agenda`]: agenda(),
  }).fuente;
const roto = () => fuenteSenado({ [URL_LISTADO]: new FuenteNoDisponible("sin servicio") }).fuente;

/** Un entorno de prueba: base, webhook falso y registro que guarda lo que se imprimiría. */
async function entorno(env = {}) {
  const db = await baseEnMemoria();
  const config = configPrueba({ OL_ALERTA_WEBHOOK_URL: HOOK, ...env });
  const webhook = [];
  const impreso = [];
  const registro = { log: (...a) => impreso.push(a.join(" ")), warn: (...a) => impreso.push(a.join(" ")), error: (...a) => impreso.push(a.join(" ")) };
  const fetchAlerta = async (url, opciones) => {
    webhook.push({ url, cuerpo: JSON.parse(opciones.body), metodo: opciones.method });
    return { ok: true, status: 200 };
  };
  const extras = extrasDesde(config.diasSinCorridaExtra);
  /**
   * Lo que haría el cron ese día: si no es hábil no corre (como la tarea real); si lo es, corre y devuelve los mensajes de
   * alerta que salieron por el webhook en esa corrida.
   */
  async function jornada(dia, funciona) {
    if (!esDiaHabil(dia, extras)) return null;
    const antes = webhook.length;
    const reloj = new Date(`${dia}T12:00:00Z`); // 7:00 de Bogotá
    await ejecutarTodo(db, { senado: funciona ? bien() : roto() }, config, { ahora: () => reloj, fetchAlerta, registro });
    return webhook.slice(antes).map((w) => w.cuerpo.text);
  }
  /** Una corrida forzada (--forzar) en un día no hábil: la tarea real normalmente no corre, pero el cron manual puede forzarla. */
  async function forzada(dia, funciona) {
    const antes = webhook.length;
    const reloj = new Date(`${dia}T12:00:00Z`);
    await ejecutarTodo(db, { senado: funciona ? bien() : roto() }, config, { ahora: () => reloj, fetchAlerta, registro });
    return webhook.slice(antes).map((w) => w.cuerpo.text);
  }
  return { db, config, webhook, impreso, jornada, forzada, cerrar: () => db.cerrar() };
}

const sinAlerta = (mensajes, etiqueta) => assert.deepEqual(mensajes, [], etiqueta);
const conAlerta = (mensajes, patron, etiqueta) => {
  assert.equal(mensajes.length, 1, etiqueta);
  assert.match(mensajes[0], patron, etiqueta);
};

test("dos días hábiles seguidos fallidos → alerta; un solo día → no", async () => {
  const e = await entorno();
  sinAlerta(await e.jornada("2026-10-13", true), "martes ok");
  sinAlerta(await e.jornada("2026-10-14", false), "un solo día fallido");
  conAlerta(await e.jornada("2026-10-15", false), /falló dos días de corrida seguidos \(2026-10-14 y 2026-10-15\)/, "segundo día fallido");
  await e.cerrar();
});

test("el segundo día fallido sigue alertando mientras no haya éxito, y un éxito apaga la alerta", async () => {
  const e = await entorno();
  await e.jornada("2026-10-13", true);
  await e.jornada("2026-10-14", false);
  conAlerta(await e.jornada("2026-10-15", false), /seguidos/, "jueves");
  conAlerta(await e.jornada("2026-10-16", false), /seguidos|3 días hábiles/, "viernes: sigue sin éxito");
  sinAlerta(await e.jornada("2026-10-19", true), "el lunes se recupera");
  await e.cerrar();
});

test("una corrida exitosa en medio reinicia la cuenta", async () => {
  const e = await entorno();
  await e.jornada("2026-10-13", true);
  sinAlerta(await e.jornada("2026-10-14", false), "falla 1");
  sinAlerta(await e.jornada("2026-10-15", true), "éxito en medio");
  sinAlerta(await e.jornada("2026-10-16", false), "vuelve a ser el primer día fallido");
  conAlerta(await e.jornada("2026-10-19", false), /falló dos días de corrida seguidos \(2026-10-16 y 2026-10-19\)/, "dos seguidos otra vez");
  await e.cerrar();
});

test("el fin de semana no cuenta: viernes fallido + lunes fallido alertan, viernes ok + lunes fallido no", async () => {
  const e = await entorno();
  await e.jornada("2026-10-15", true);
  sinAlerta(await e.jornada("2026-10-16", false), "viernes fallido");
  assert.equal(await e.jornada("2026-10-17", false), null); // sábado: no corre
  assert.equal(await e.jornada("2026-10-18", false), null); // domingo: no corre
  conAlerta(await e.jornada("2026-10-19", false), /2026-10-16 y 2026-10-19/, "lunes: dos días hábiles seguidos");
  await e.cerrar();

  const f = await entorno();
  await f.jornada("2026-10-16", true);
  sinAlerta(await f.jornada("2026-10-19", false), "viernes ok + lunes fallido es un solo día");
  conAlerta(await f.jornada("2026-10-20", false), /falló dos días de corrida seguidos \(2026-10-19 y 2026-10-20\)/, "con el martes ya son dos");
  await f.cerrar();
});

test("un festivo entre dos corridas no cuenta como día sin éxito", async () => {
  // El lunes 12 de octubre de 2026 es festivo (Día de la Raza trasladado al lunes).
  assert.equal(esDiaHabil("2026-10-12"), false);
  const e = await entorno();
  sinAlerta(await e.jornada("2026-10-09", true), "viernes ok");
  assert.equal(await e.jornada("2026-10-12", false), null); // festivo: no corre
  sinAlerta(await e.jornada("2026-10-13", false), "martes fallido: solo un día hábil desde el éxito");
  conAlerta(await e.jornada("2026-10-14", false), /seguidos|2 días hábiles/, "miércoles: ya son dos");
  await e.cerrar();

  // Viernes fallido + martes fallido (con el festivo en medio) son dos días hábiles seguidos.
  const f = await entorno();
  await f.jornada("2026-10-08", true);
  sinAlerta(await f.jornada("2026-10-09", false), "viernes fallido");
  conAlerta(await f.jornada("2026-10-13", false), /2026-10-09 y 2026-10-13/, "martes tras el festivo");
  await f.cerrar();
});

test("las fechas de OL_DIAS_SIN_CORRIDA_EXTRA tampoco cuentan", async () => {
  const e = await entorno({ OL_DIAS_SIN_CORRIDA_EXTRA: "2026-10-14" });
  await e.jornada("2026-10-13", true);
  assert.equal(await e.jornada("2026-10-14", false), null); // día extra sin corrida
  sinAlerta(await e.jornada("2026-10-15", false), "jueves: un solo día hábil sin éxito");
  conAlerta(await e.jornada("2026-10-16", false), /seguidos|2 días hábiles/, "viernes");
  await e.cerrar();
});

test("una corrida forzada en sábado o festivo no cuenta como un día fallido", async () => {
  const e = await entorno();
  await e.jornada("2026-10-15", true);
  sinAlerta(await e.jornada("2026-10-16", false), "viernes fallido");
  // Alguien fuerza la corrida a mano el sábado y falla: no es un día hábil, no puede completar «dos días seguidos».
  sinAlerta(await e.forzada("2026-10-17", false), "sábado forzado");
  await e.cerrar();
});

test("una fuente que nunca tuvo éxito alerta desde la primera falla", async () => {
  const e = await entorno();
  conAlerta(await e.jornada("2026-10-13", false), /ninguna ejecución exitosa/, "nunca ha funcionado");
  await e.cerrar();
});

test("sin webhook configurado la alerta solo se escribe en el log y la corrida termina bien", async () => {
  const e = await entorno({ OL_ALERTA_WEBHOOK_URL: "" });
  await e.jornada("2026-10-13", true);
  await e.jornada("2026-10-14", false);
  const mensajes = await e.jornada("2026-10-15", false);
  assert.deepEqual(mensajes, []); // nada salió por el webhook
  assert.equal(e.webhook.length, 0);
  assert.ok(e.impreso.some((l) => /ALERTA INTERNA: .*falló dos días de corrida seguidos/.test(l)));
  await e.cerrar();
});

test("el mensaje de alerta no incluye datos sensibles: ni el webhook, ni errores del portal, ni credenciales", async () => {
  const e = await entorno({ OL_TOKEN_TAREAS: "token-de-prueba-que-no-debe-salir", OL_MYSQL_HOST: "db.interno.test", OL_MYSQL_PASSWORD: "clave-de-la-base" });
  await e.jornada("2026-10-13", true);
  await e.jornada("2026-10-14", false);
  await e.jornada("2026-10-15", false);
  assert.equal(e.webhook.length, 1);
  const { url, cuerpo, metodo } = e.webhook[0];
  assert.equal(url, HOOK); // el destino es el configurado…
  assert.equal(metodo, "POST");
  assert.deepEqual(Object.keys(cuerpo), ["text"]);
  // …pero ni el cuerpo ni nada de lo impreso lo repite, ni trae secretos ni el detalle del error del portal.
  const todo = `${cuerpo.text}\n${e.impreso.join("\n")}`;
  for (const secreto of ["clave-secreta-123", "hooks.example.test", "token-de-prueba", "db.interno.test", "clave-de-la-base", "sin servicio"]) {
    assert.ok(!todo.includes(secreto), `no debe aparecer «${secreto}»`);
  }
  assert.match(cuerpo.text, /^\[Operador Legislativo\] El scraper 'senado' falló dos días de corrida seguidos \(2026-10-14 y 2026-10-15\)\.$/);
  await e.cerrar();
});

test("un webhook caído o que responde con error no rompe la corrida ni filtra la URL", async () => {
  const impreso = [];
  const registro = { error: (...a) => impreso.push(a.join(" ")), log() {}, warn() {} };
  await enviar("algo falló", { webhookUrl: HOOK, fetchFn: async () => Promise.reject(Object.assign(new TypeError(`fetch failed ${HOOK}`), { cause: { code: "ECONNREFUSED" } })), registro });
  await enviar("algo falló", { webhookUrl: HOOK, fetchFn: async () => ({ ok: false, status: 500 }), registro });
  assert.ok(impreso.some((l) => /No se pudo enviar la alerta interna/.test(l)));
  assert.ok(impreso.some((l) => /500/.test(l)), "un 500 del webhook debe quedar en el log");
  assert.ok(!impreso.join("\n").includes("clave-secreta-123"));
});

test("si el envío o la evaluación de la alerta fallan, la corrida igual devuelve su resultado", async () => {
  const db = await baseEnMemoria();
  const impreso = [];
  const registro = { error: (...a) => impreso.push(a.join(" ")), log() {}, warn() {} };
  const resultados = await ejecutarTodo(db, { senado: roto() }, configPrueba(), {
    ahora: () => new Date("2026-10-13T12:00:00Z"), registro, notificar: () => Promise.reject(Object.assign(new Error("host.interno"), { code: "ER_PRUEBA" })),
  });
  assert.equal(resultados.length, 1);
  assert.equal(resultados[0].estado, "fallida");
  assert.ok(impreso.some((l) => /no se pudo evaluar o enviar la alerta de senado.*ER_PRUEBA/.test(l)));
  assert.ok(!impreso.join("\n").includes("host.interno"));
  await db.cerrar();
});
