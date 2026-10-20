import assert from "node:assert/strict";
import test from "node:test";

import { crearCache } from "../cache.mjs";
import { configMysqlDesdeEntorno, leerConfig, motivoParaNoUsarSqlite } from "../config.mjs";
import { domingoDePascua, esDiaHabil, extrasDesde, festivosNacionales } from "../festivos.mjs";
import * as mapeo from "../mapeo.mjs";
import { Fetcher, FuenteNoDisponible, NoEncontrado, decodificar } from "../raspador/fetcher.mjs";
import { parseEntero, parseFecha, parseFechaHora, registroHito, registroProyecto, registroVotacion } from "../raspador/modelos.mjs";
import { validarPaginaListado } from "../raspador/validadores.mjs";
import { crearLimitador, ipCliente } from "../ratelimit.mjs";
import { bogotaAUtc, hoyBogota, isoBogota, limitesDiaUtc } from "../tiempo.mjs";

// ------------------------------------------------------------------------------------------------ festivos
test("festivos 2026 según la regla", () => {
  const esperados = [
    "2026-01-01", "2026-01-12", "2026-03-23", "2026-04-02", "2026-04-03", "2026-05-01", "2026-05-18", "2026-06-08", "2026-06-15",
    "2026-06-29", "2026-07-20", "2026-08-07", "2026-08-17", "2026-10-12", "2026-11-02", "2026-11-16", "2026-12-08", "2026-12-25",
  ];
  assert.deepEqual([...festivosNacionales(2026)].sort(), esperados);
});

test("pascua y días hábiles", () => {
  assert.equal(domingoDePascua(2026), "2026-04-05");
  assert.equal(domingoDePascua(2027), "2027-03-28");
  assert.ok(esDiaHabil("2026-10-14")); // miércoles
  assert.ok(!esDiaHabil("2026-10-17")); // sábado
  assert.ok(!esDiaHabil("2026-11-02")); // lunes festivo: la beta abre ese día pero la tarea no corre
  assert.ok(!esDiaHabil("2026-10-14", new Set(["2026-10-14"])));
});

test("las fechas extra de la configuración se validan a la vista", () => {
  assert.deepEqual([...extrasDesde(["2026-12-31", "2027-01-04"])].sort(), ["2026-12-31", "2027-01-04"]);
  assert.throws(() => extrasDesde(["2026-12-31", "mal"]));
  assert.throws(() => extrasDesde(["2026-02-30"]));
});

// -------------------------------------------------------------------------------------------------- tiempo
test("hora de Bogotá: UTC-5 todo el año", () => {
  assert.equal(isoBogota(new Date("2026-10-14T15:00:00Z")), "2026-10-14T10:00:00-05:00");
  assert.equal(isoBogota(null), null);
  assert.equal(hoyBogota(new Date("2026-10-15T03:00:00Z")), "2026-10-14"); // 22:00 del 14 en Bogotá
  const [ini, fin] = limitesDiaUtc("2026-10-14");
  assert.equal(ini.toISOString(), "2026-10-14T05:00:00.000Z");
  assert.equal(fin.toISOString(), "2026-10-15T05:00:00.000Z");
  assert.equal(bogotaAUtc("2026-10-14T10:00:00").toISOString(), "2026-10-14T15:00:00.000Z");
});

// -------------------------------------------------------------------------------------------------- mapeo
test("periodo legislativo", () => {
  const casos = [
    ["2026-2027", null, "2026-2027"],
    ["Legislatura 2026 - 2027", null, "2026-2027"],
    [null, "2026-07-19", "2025-2026"],
    [null, "2026-07-20", "2026-2027"],
    [null, "2027-03-01", "2026-2027"],
    ["2026-2030", "2026-08-01", "2026-2027"], // un texto que no es una legislatura se ignora
    [null, null, null],
  ];
  for (const [leg, fecha, esperado] of casos) assert.equal(mapeo.periodoLegislativo(leg, fecha), esperado, `${leg} ${fecha}`);
  assert.ok(mapeo.periodoValido("2026-2027"));
  assert.ok(!mapeo.periodoValido("2026-2028"));
});

test("enumerados neutros cuando no se reconoce", () => {
  assert.equal(mapeo.tipoHito("Algo raro", "sin pistas"), "otro");
  assert.equal(mapeo.tipoDocumento(null, "Cualquier cosa"), "texto_radicado");
  assert.equal(mapeo.tipoComision("Comisión de Paz"), "legal");
  assert.equal(mapeo.tipoComision("Comisión Séptima Constitucional"), "constitucional_permanente");
  assert.equal(mapeo.tipoParticipante("H.S. Ana Pérez"), "congresista");
  assert.equal(mapeo.tipoParticipante("Ministerio de Hacienda"), "entidad");
  assert.equal(mapeo.tipoSesion(null, null), "plenaria");
  assert.equal(mapeo.tipoSesion("Sesión de comisión", "Comisión Primera"), "comision");
});

test("los hitos unen la votación y omiten lo que no cabe", () => {
  const reg = registroProyecto({
    camara: "senado", numero: "1/2026", titulo: "T",
    hitos: [
      registroHito({ tipo: "Aprobación", fecha: "2026-10-21", descripcion: "Aprobado en primer debate" }),
      registroHito({ tipo: "Ponencia", fecha: null, descripcion: "sin fecha" }),
    ],
    votaciones: [
      registroVotacion({ instancia: "Comisión Séptima", fecha: "2026-10-21", aFavor: 9, enContra: 2, abstenciones: 1, resultado: "Aprobado" }),
      registroVotacion({ instancia: "Plenaria", fecha: null, resultado: "Negado" }),
    ],
  });
  const { hitos, advertencias } = mapeo.hitosNormalizados(reg);
  assert.equal(hitos.length, 1);
  const h = hitos[0];
  assert.deepEqual([h.tipo, h.instancia, h.votacionResultado, h.votosFavor, h.votosContra], ["aprobacion_comision", "Comisión Séptima", "aprobado", 9, 2]);
  assert.ok(advertencias.some((a) => a.includes("sin fecha")));
  assert.ok(advertencias.some((a) => a.includes("votación sin fecha")));
  assert.ok(advertencias.some((a) => a.includes("abstenciones")));
});

// -------------------------------------------------------------------------------------------------- modelos
test("fechas y enteros de los portales", () => {
  assert.equal(parseFecha("2026-10-14"), "2026-10-14");
  assert.equal(parseFecha("14/10/2026"), "2026-10-14");
  assert.equal(parseFecha("14-10-2026"), "2026-10-14");
  assert.equal(parseFecha("14 de octubre de 2026"), "2026-10-14");
  assert.equal(parseFecha("3 de Setiembre 2026"), "2026-09-03");
  assert.equal(parseFecha("30/02/2026"), null);
  assert.equal(parseFecha("sin fecha"), null);
  assert.equal(parseFechaHora("14/10/2026 9:30 am"), "2026-10-14T09:30:00");
  assert.equal(parseFechaHora("14/10/2026"), "2026-10-14T00:00:00");
  assert.equal(parseEntero("1.234 votos"), 1234);
  assert.equal(parseEntero("nada"), null);
});

test("un registro de proyecto se valida y normaliza", () => {
  const r = registroProyecto({ camara: "senado", numero: "  12 /2026 ", titulo: " Un   título " });
  assert.equal(r.numero, "12 /2026");
  assert.equal(r.titulo, "Un título");
  assert.throws(() => registroProyecto({ camara: "mundo", numero: "1", titulo: "t" }));
  assert.throws(() => registroProyecto({ camara: "senado", numero: "1", titulo: "   " }));
  assert.throws(() => registroProyecto({ camara: "senado", numero: "1", titulo: "t", tipoProyecto: "otro" }));
});

test("controles de calidad del listado", () => {
  assert.equal(validarPaginaListado(0, 0, true).length, 1);
  assert.equal(validarPaginaListado(0, 0, false).length, 0);
  assert.equal(validarPaginaListado(10, 6, false).length, 1);
  assert.equal(validarPaginaListado(10, 8, false).length, 0);
});

// ---------------------------------------------------------------------------------------------- caché y límite
test("la caché vence, cuenta por ventana y no crece sin límite", () => {
  let t = 1000;
  const c = crearCache({ ahora: () => t, maxClaves: 5 });
  assert.equal(c.incrWindow("a", 10), 1);
  assert.equal(c.incrWindow("a", 10), 2);
  assert.equal(c.ttl("a"), 10);
  t += 11_000;
  assert.equal(c.incrWindow("a", 10), 1); // la ventana venció
  assert.ok(c.claim("k", 5));
  assert.ok(!c.claim("k", 5));
  c.delete("k");
  assert.ok(c.claim("k", 5));
  for (let i = 0; i < 50; i += 1) c.setJson(`x${i}`, i, 60);
  assert.ok(c.tamano() <= 5);
});

test("el límite por IP responde con reintento y cuenta por alcance", () => {
  const c = crearCache();
  const l = crearLimitador(c, { general: 2, costoso: 1, captura: 1 });
  assert.equal(l.alcance("POST", "/v1/proyectos/captura"), "captura");
  assert.equal(l.alcance("GET", "/v1/proyectos/export"), "costoso");
  assert.equal(l.alcance("GET", "/v1/proyectos/abc/documentos"), "costoso");
  assert.equal(l.alcance("GET", "/v1/proyectos"), "general");
  assert.ok(l.evaluar("1.1.1.1", "GET", "/v1/proyectos").permitida);
  assert.ok(l.evaluar("1.1.1.1", "GET", "/v1/proyectos").permitida);
  const d = l.evaluar("1.1.1.1", "GET", "/v1/proyectos");
  assert.ok(!d.permitida);
  assert.ok(d.reintentarEn >= 1);
  assert.ok(l.evaluar("2.2.2.2", "GET", "/v1/proyectos").permitida); // otra IP
  assert.ok(l.evaluar("1.1.1.1", "GET", "/v1/proyectos/export").permitida); // otro alcance
});

test("la IP del visitante sale de X-Forwarded-For descartando los saltos de la infraestructura", () => {
  const req = (xff, directa = "10.0.0.1") => ({ headers: xff === undefined ? {} : { "x-forwarded-for": xff }, socket: { remoteAddress: directa } });
  assert.equal(ipCliente(req("203.0.113.7, 198.51.100.1"), 1), "203.0.113.7");
  assert.equal(ipCliente(req("203.0.113.7, 198.51.100.1"), 0), "198.51.100.1");
  // lo que el visitante escriba a la izquierda no cuenta
  assert.equal(ipCliente(req("6.6.6.6, 203.0.113.7, 198.51.100.1"), 1), "203.0.113.7");
  assert.equal(ipCliente(req("198.51.100.1"), 1), "198.51.100.1"); // cadena corta
  assert.equal(ipCliente(req("no-es-ip, 198.51.100.1"), 1), "198.51.100.1");
  assert.equal(ipCliente(req(undefined), 1), "10.0.0.1");
});

// ------------------------------------------------------------------------------------------------- configuración
test("la configuración valida los números y no imprime los valores", () => {
  const avisos = [];
  const original = console.warn;
  console.warn = (m) => avisos.push(m);
  try {
    const c = leerConfig({ OL_LIMITE_GENERAL: "abc", OL_CAPTURA_VIGENCIA_HORAS: "12", OL_ALCANCE_PROYECTOS: "raro", OL_FUENTES_CONDICIONES_REGISTRADAS: "senado, camara" });
    assert.equal(c.limiteGeneralPorMin, 60);
    assert.equal(c.capturaVigenciaHoras, 12);
    assert.equal(c.alcanceProyectos, "en_tramite");
    assert.deepEqual([...c.fuentesCondicionesRegistradas].sort(), ["camara", "senado"]);
    assert.ok(avisos.length >= 2);
    assert.ok(avisos.every((m) => !m.includes("abc") && !m.includes("raro")));
  } finally {
    console.warn = original;
  }
});

test("no se cae a SQLite en el hosting ni con variables a medias", () => {
  assert.equal(configMysqlDesdeEntorno({}), null);
  assert.deepEqual(configMysqlDesdeEntorno({ OL_MYSQL_HOST: "h", OL_MYSQL_USER: "u", OL_MYSQL_DATABASE: "d", OL_MYSQL_PASSWORD: "p" }), {
    host: "h", user: "u", database: "d", password: "p", port: 3306,
  });
  assert.equal(motivoParaNoUsarSqlite({}), null);
  assert.match(motivoParaNoUsarSqlite({ LSNODE_SOCKET: "/tmp/x" }), /OL_MYSQL_HOST/);
  const m = motivoParaNoUsarSqlite({ OL_MYSQL_HOST: "secreto-host" });
  assert.match(m, /OL_MYSQL_USER/);
  assert.ok(!m.includes("secreto-host"));
});

test("el resumen del error de la base no filtra usuario, servidor ni clave", async () => {
  const { resumenErrorBase } = await import("../base_datos.mjs");
  const denegado = Object.assign(new Error("Access denied for user 'u_secreto'@'203.0.113.9' (using password: YES)"), { code: "ER_ACCESS_DENIED_ERROR", errno: 1045 });
  const r = resumenErrorBase(denegado);
  assert.match(r, /ER_ACCESS_DENIED_ERROR · errno 1045 · conexión desde '203\.0\.113\.9', con contraseña: YES/);
  assert.ok(!r.includes("u_secreto"));
  assert.equal(resumenErrorBase(Object.assign(new Error("getaddrinfo ENOTFOUND host-secreto.example"), { code: "ENOTFOUND" })), "ENOTFOUND");
  assert.equal(resumenErrorBase(new TypeError("x")), "TypeError");
});

// ----------------------------------------------------------------------------------------------------- descarga
function respuesta(status, cuerpo = "", cabeceras = {}) {
  return { status, headers: { get: (k) => cabeceras[k.toLowerCase()] ?? null }, text: async () => cuerpo, arrayBuffer: async () => new TextEncoder().encode(cuerpo).buffer };
}

function fetcher(rutas, extra = {}) {
  const llamadas = [];
  const dormidas = [];
  const f = new Fetcher({
    userAgent: "Bot/1.0 (+x)", delaySeg: 1, reintentos: 2, respetarRobots: true,
    fetchFn: async (url, opts) => {
      llamadas.push({ url, ua: opts.headers["User-Agent"] });
      const r = rutas[url];
      if (typeof r === "function") return r();
      return r ?? respuesta(404);
    },
    dormir: async (ms) => dormidas.push(ms),
    ...extra,
  });
  return { f, llamadas, dormidas };
}

test("el fetcher se identifica, respeta robots.txt y reintenta con espera exponencial", async () => {
  let intentos = 0;
  const { f, llamadas, dormidas } = fetcher({
    "https://x.co/robots.txt": respuesta(200, "User-agent: *\nDisallow: /privado/\n"),
    "https://x.co/pagina": () => (++intentos < 3 ? respuesta(503) : respuesta(200, "<p>hola</p>", { "content-type": "text/html; charset=utf-8" })),
    "https://x.co/privado/a": respuesta(200, "no"),
  });
  assert.equal(await f.get("https://x.co/pagina"), "<p>hola</p>");
  assert.equal(intentos, 3);
  assert.ok(llamadas.every((l) => l.ua === "Bot/1.0 (+x)"));
  assert.ok(dormidas.includes(1000) && dormidas.includes(2000)); // 1 s y 2 s entre reintentos
  await assert.rejects(f.get("https://x.co/privado/a"), FuenteNoDisponible);
  assert.ok(!llamadas.some((l) => l.url.endsWith("/privado/a"))); // nunca se pidió
});

test("el fetcher no esquiva un 403 de robots.txt ni confunde 404 con caída", async () => {
  const { f } = fetcher({ "https://y.co/robots.txt": respuesta(403) });
  await assert.rejects(f.get("https://y.co/a"), /robots\.txt no permite/);
  const { f: g } = fetcher({ "https://z.co/robots.txt": respuesta(404), "https://z.co/falta": respuesta(404) });
  await assert.rejects(g.get("https://z.co/falta"), NoEncontrado);
  const { f: h } = fetcher({ "https://w.co/robots.txt": respuesta(503) });
  await assert.rejects(h.get("https://w.co/a"), /robots\.txt de https:\/\/w\.co respondió 503/);
});

test("el fetcher no responde 404 como éxito y falla tras agotar reintentos", async () => {
  const { f } = fetcher({ "https://q.co/robots.txt": respuesta(200, ""), "https://q.co/a": respuesta(502) });
  await assert.rejects(f.get("https://q.co/a"), /Sin respuesta útil/);
});

test("se decodifica según el charset", () => {
  const latin1 = Buffer.from("Comisión", "latin1");
  assert.equal(decodificar(latin1, "text/html; charset=iso-8859-1"), "Comisión");
  assert.equal(decodificar(Buffer.from('<meta charset="windows-1252">Año', "latin1")), '<meta charset="windows-1252">Año');
  assert.equal(decodificar(Buffer.from("Año", "utf8"), "text/html"), "Año");
});

test("fechaFueraDelPeriodo: el periodo va del 20 de julio al 19 de julio del año siguiente", async () => {
  const { fechaFueraDelPeriodo } = await import("../mapeo.mjs");
  assert.equal(fechaFueraDelPeriodo("2026-07-20", "2026-2027"), false);
  assert.equal(fechaFueraDelPeriodo("2027-07-19", "2026-2027"), false);
  assert.equal(fechaFueraDelPeriodo("2026-07-19", "2026-2027"), true);
  assert.equal(fechaFueraDelPeriodo("2025-11-26", "2026-2027"), true);
  assert.equal(fechaFueraDelPeriodo("2027-07-20", "2026-2027"), true);
  assert.equal(fechaFueraDelPeriodo(null, "2026-2027"), false);
  assert.equal(fechaFueraDelPeriodo("2026-10-01", null), false);
});
