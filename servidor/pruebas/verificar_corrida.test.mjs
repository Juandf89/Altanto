// Verificador de la corrida diaria (herramientas/verificar_corrida.mjs): lo que corre GitHub Actions cada mañana.
import assert from "node:assert/strict";
import test from "node:test";

import { evaluarEstado, verificar } from "../../herramientas/verificar_corrida.mjs";

const TOKEN = "t0ken-de-prueba-muy-largo-que-no-debe-aparecer-en-el-log";
const MARTES = "2026-10-27T13:00:00Z"; // 8:00 de Bogotá
const DOMINGO = "2026-10-25T13:00:00Z";

const fuente = (nombre, instante, estado = "completada") => ({ fuente: nombre, ultimaEjecucionAt: instante, estado, proyectosEnBase: 1, ultimaCapturaAt: instante });
const conCorrida = (estado = "completada") => ({ fuentes: [fuente("senado", "2026-10-27T07:00:30-05:00", estado), fuente("camara", "2026-10-27T07:00:56-05:00", estado)], ultimoResumenDiario: "2026-10-27" });
const sinCorrida = () => ({ fuentes: [fuente("senado", "2026-10-26T02:00:30-05:00"), fuente("camara", "2026-10-26T02:00:56-05:00")], ultimoResumenDiario: "2026-10-26" });

/** Servidor simulado: estados sucesivos de estado-datos, respuesta del POST y lo que se llamó. */
function servidor({ estados, post = 202, estadoTareas = { diaHabil: true, ultimasTareas: [] }, estadoHttp = 200 }) {
  const llamadas = [];
  let i = 0;
  const fetchFn = async (url, opciones = {}) => {
    const ruta = new URL(url).pathname;
    llamadas.push({ ruta, metodo: opciones.method || "GET", cabeceras: opciones.headers || {} });
    const responder = (status, cuerpo) => ({ status, text: async () => JSON.stringify(cuerpo) });
    if (ruta === "/v1/estado-datos") return estadoHttp === 200 ? responder(200, estados[Math.min(i++, estados.length - 1)]) : responder(estadoHttp, {});
    if (ruta === "/interno/tareas/programada") return responder(post, {});
    if (ruta === "/interno/estado-tareas") return responder(200, estadoTareas);
    return responder(404, {});
  };
  return { fetchFn, llamadas };
}

function registroCapturado() {
  const lineas = [];
  const guardar = (...a) => lineas.push(a.join(" "));
  return { lineas, log: guardar, error: guardar };
}

const correr = (s, extra = {}) => {
  const registro = registroCapturado();
  const promesa = verificar({
    ahora: () => new Date(MARTES), fetchFn: s.fetchFn, dormirFn: async () => {}, registro, esperaMs: 20_000, maxEsperaMs: 100_000, ...extra,
  });
  return promesa.then((r) => ({ ...r, registro }));
};

test("evaluarEstado separa las fuentes con corrida de hoy, fallida, en curso y sin corrida (día de Bogotá)", () => {
  assert.deepEqual(evaluarEstado(conCorrida(), "2026-10-27"), { sinCorridaHoy: [], fallidas: [], enCurso: [], completadas: ["senado", "camara"] });
  assert.deepEqual(evaluarEstado(sinCorrida(), "2026-10-27").sinCorridaHoy, ["senado", "camara"]);
  assert.deepEqual(evaluarEstado(conCorrida("fallida"), "2026-10-27").fallidas, ["senado", "camara"]);
  assert.deepEqual(evaluarEstado(conCorrida("en_curso"), "2026-10-27").enCurso, ["senado", "camara"]);
  // 23:30 de Bogotá del lunes (04:30 UTC del martes) sigue siendo lunes.
  const tarde = { fuentes: [fuente("senado", "2026-10-26T23:30:00-05:00"), fuente("camara", "2026-10-26T23:30:00-05:00")] };
  assert.deepEqual(evaluarEstado(tarde, "2026-10-27").sinCorridaHoy, ["senado", "camara"]);
  assert.deepEqual(evaluarEstado({}, "2026-10-27").sinCorridaHoy, ["senado", "camara"]);
});

test("en fin de semana, festivo o día extra no se espera corrida y no se llama a nada", async () => {
  const s = servidor({ estados: [sinCorrida()] });
  const r = await verificar({ ahora: () => new Date(DOMINGO), fetchFn: s.fetchFn, registro: registroCapturado() });
  assert.deepEqual([r.codigo, r.motivo], [0, "no hábil"]);
  assert.equal(s.llamadas.length, 0);
  const extra = await correr(servidor({ estados: [sinCorrida()] }), { extras: ["2026-10-27"], token: TOKEN });
  assert.equal(extra.motivo, "no hábil");
});

test("si la corrida de hoy ya está completada, termina bien sin disparar nada", async () => {
  const s = servidor({ estados: [conCorrida()] });
  const r = await correr(s, { token: TOKEN });
  assert.equal(r.codigo, 0);
  assert.deepEqual(s.llamadas.map((l) => l.metodo), ["GET"]);
});

test("una corrida de hoy fallida hace fallar el verificador (para que avise) sin volver a disparar", async () => {
  const s = servidor({ estados: [conCorrida("fallida")] });
  const r = await correr(s, { token: TOKEN });
  assert.deepEqual([r.codigo, r.motivo], [1, "corrida fallida"]);
  assert.ok(!s.llamadas.some((l) => l.metodo === "POST"));
});

test("sin corrida de hoy y sin token: falla y lo dice, sin llamar a la tarea", async () => {
  const s = servidor({ estados: [sinCorrida()] });
  const r = await correr(s);
  assert.deepEqual([r.codigo, r.motivo], [1, "sin corrida y sin token"]);
  assert.ok(!s.llamadas.some((l) => l.metodo === "POST"));
});

test("sin corrida de hoy y con token: dispara la tarea, espera, y termina bien cuando aparece; el token no sale en el log", async () => {
  const s = servidor({ estados: [sinCorrida(), sinCorrida(), conCorrida("en_curso"), conCorrida()] });
  const r = await correr(s, { token: TOKEN });
  assert.deepEqual([r.codigo, r.motivo], [0, "completada"]);
  const post = s.llamadas.find((l) => l.metodo === "POST");
  assert.equal(post.ruta, "/interno/tareas/programada");
  assert.equal(post.cabeceras["X-Token-Tareas"], TOKEN);
  const texto = r.registro.lineas.join("\n");
  assert.match(texto, /POST \/interno\/tareas\/programada → HTTP 202 \(aceptada\)/);
  assert.ok(!texto.includes(TOKEN));
});

test("un 403 o un 404 al disparar dicen qué pasa con el token", async () => {
  const forbidden = await correr(servidor({ estados: [sinCorrida()], post: 403 }), { token: TOKEN });
  assert.deepEqual([forbidden.codigo, forbidden.motivo], [1, "disparo 403"]);
  assert.match(forbidden.registro.lineas.join("\n"), /el token NO coincide/);
  const apagado = await correr(servidor({ estados: [sinCorrida()], post: 404 }), { token: TOKEN });
  assert.match(apagado.registro.lineas.join("\n"), /OL_TOKEN_TAREAS no está definida/);
});

test("un 202 que no deja ejecución termina en fallo con el diagnóstico de la app impreso (el caso del 26-oct)", async () => {
  const diag = { diaHabil: false, diasSinCorridaConfigurados: 1, fuentesHabilitadas: ["senado", "camara"], ultimasTareas: [{ tarea: "programada", resultado: "terminada: omitida" }] };
  const s = servidor({ estados: [sinCorrida()], estadoTareas: diag });
  const r = await correr(s, { token: TOKEN });
  assert.deepEqual([r.codigo, r.motivo], [1, "la tarea no dejó ejecución"]);
  const texto = r.registro.lineas.join("\n");
  assert.match(texto, /terminada: omitida/);
  assert.match(texto, /"diaHabil": false/);
  assert.ok(!texto.includes(TOKEN));
});

test("si estado-datos no responde, falla en vez de dar por buena la corrida", async () => {
  const r = await correr(servidor({ estados: [], estadoHttp: 500 }), { token: TOKEN });
  assert.deepEqual([r.codigo, r.motivo], [1, "estado ilegible"]);
});
