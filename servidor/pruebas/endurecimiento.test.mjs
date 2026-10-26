// Correcciones de la revisión de seguridad del 26-oct (documentos/REVISION-SEGURIDAD-CODIGO-2026-10-26.md).
import assert from "node:assert/strict";
import test from "node:test";

import { crearCache } from "../cache.mjs";
import { leerConfig } from "../config.mjs";
import { crearLimitador } from "../ratelimit.mjs";
import { Fetcher } from "../raspador/fetcher.mjs";
import { urlDelPortal } from "../raspador/modelos.mjs";
import { fuenteSenado, iniciarApp } from "./ayudas.mjs";

const cuerpo = (numero) => ({ corporacion: "senado", tipo: "proyecto_ley", numero, periodoLegislativo: "2026-2027" });

test("RS-01: el alcance del límite no depende de mayúsculas ni de barras finales", () => {
  const { alcance } = crearLimitador(crearCache(), { general: 60, captura: 5, costoso: 10 });
  for (const ruta of ["/v1/proyectos/captura", "/V1/PROYECTOS/CAPTURA", "/v1/Proyectos/Captura/"]) {
    assert.equal(alcance("POST", ruta), "captura", ruta);
  }
  for (const ruta of ["/v1/proyectos/export", "/V1/Proyectos/EXPORT", "/v1/proyectos/abc/documentos", "/V1/Proyectos/abc/Documentos"]) {
    assert.equal(alcance("GET", ruta), "costoso", ruta);
  }
  assert.equal(alcance("GET", "/v1/proyectos"), "general");
});

test("RS-05: un token de tareas de menos de 24 caracteres deja /interno apagado", async () => {
  const corto = leerConfig({ OL_TOKEN_TAREAS: "corto-123" });
  assert.equal(corto.tokenTareas, null);
  assert.equal(corto.tokenTareasCorto, true);
  const largo = leerConfig({ OL_TOKEN_TAREAS: "x".repeat(24) });
  assert.equal(largo.tokenTareas, "x".repeat(24));
  assert.equal(largo.tokenTareasCorto, false);
  assert.equal(leerConfig({}).tokenTareasCorto, false);

  const h = await iniciarApp({ env: { OL_TOKEN_TAREAS: "corto-123" }, tareas: { anonimizar: async () => {} } });
  try {
    const r = await h.pedir("/interno/tareas/anonimizar", { metodo: "POST", cabeceras: { "X-Token-Tareas": "corto-123" } });
    assert.equal(r.status, 404);
  } finally {
    await h.cerrar();
  }
});

test("RS-06: una página fuera de rango da 422 y no un error del servidor", async () => {
  const h = await iniciarApp();
  try {
    for (const ruta of ["/v1/proyectos?pagina=99999999999999999", "/v1/proyectos?pagina=100001", "/v1/noticias?pagina=100001"]) {
      assert.equal((await h.pedir(ruta)).status, 422, ruta);
    }
    assert.equal((await h.pedir("/v1/proyectos?pagina=100000")).status, 200);
  } finally {
    await h.cerrar();
  }
});

test("RS-09: solo se aceptan URLs http(s) del mismo origen o de dominios permitidos", () => {
  const base = "https://www.camara.gov.co";
  assert.equal(urlDelPortal("/matricula-extraordinaria/", base).toString(), "https://www.camara.gov.co/matricula-extraordinaria/");
  assert.equal(urlDelPortal("https://www.camara.gov.co/wp-content/a.pdf", base).hostname, "www.camara.gov.co");
  for (const malo of ["javascript:alert(1)", "data:text/html,hola", "http://evil.example/a.pdf", "/\\evil.example/", "//evil.example/x", "ftp://www.camara.gov.co/a"]) {
    assert.equal(urlDelPortal(malo, base), null, malo);
  }
  // Las Gacetas viven en la Imprenta Nacional: se admite el dominio gov.co, no otros
  assert.equal(urlDelPortal("https://svrpubindc.imprenta.gov.co/senado/", "https://leyes.senado.gov.co", { dominios: ["gov.co"] }).hostname, "svrpubindc.imprenta.gov.co");
  assert.equal(urlDelPortal("https://gov.co.evil.example/x", "https://leyes.senado.gov.co", { dominios: ["gov.co"] }), null);
});

test("RS-08: las solicitudes simultáneas hacen fila y respetan la pausa", async () => {
  const f = new Fetcher({ userAgent: "Prueba/1", delaySeg: 0.06, reintentos: 0, respetarRobots: false, fetchFn: async () => new Response("ok") });
  const t0 = Date.now();
  const marcas = await Promise.all([f._esperar(), f._esperar(), f._esperar()].map((p) => p.then(() => Date.now() - t0)));
  const ordenadas = [...marcas].sort((a, b) => a - b);
  assert.ok(ordenadas[1] - ordenadas[0] >= 45, `segunda y primera: ${ordenadas}`);
  assert.ok(ordenadas[2] - ordenadas[1] >= 45, `tercera y segunda: ${ordenadas}`);
});

test("RS-03: /health reutiliza el resultado 5 s y no consulta la base en cada llamada", async () => {
  const h = await iniciarApp();
  try {
    let consultas = 0;
    const una = h.db.una.bind(h.db);
    h.db.una = async (...args) => {
      consultas += 1;
      return una(...args);
    };
    for (let i = 0; i < 6; i += 1) assert.equal((await h.pedir("/health")).status, 200);
    assert.equal(consultas, 1);
  } finally {
    await h.cerrar();
  }
});

test("RS-02: un número inexistente no se vuelve a pedir al portal durante 10 min y hay un tope global de capturas por minuto", async () => {
  const { fuente, fetcher } = fuenteSenado({});
  const h = await iniciarApp({ fuentes: { senado: fuente }, env: { OL_CAPTURA_MAX_POR_MIN: "3" } });
  try {
    const a = await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: cuerpo("901/2026") });
    assert.equal(a.status, 202);
    await h.captura.esperar();
    const pedidasTras1 = fetcher.pedidas.length;
    assert.ok(pedidasTras1 >= 1);

    const otra = await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: cuerpo("901/2026") });
    assert.equal(otra.status, 202, "se devuelve la misma ejecución fallida, sin ir al portal");
    assert.equal(otra.json.ejecucionId, a.json.ejecucionId);
    await h.captura.esperar();
    assert.equal(fetcher.pedidas.length, pedidasTras1);

    // tope global: la 1.ª (901) contó; la 2.ª (902) y la 3.ª (903) también; la 4.ª se rechaza
    assert.equal((await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: cuerpo("902/2026"), ip: "198.51.100.2" })).status, 202);
    assert.equal((await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: cuerpo("903/2026"), ip: "198.51.100.3" })).status, 202);
    const cuarta = await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: cuerpo("904/2026"), ip: "198.51.100.4" });
    assert.equal(cuarta.status, 503);
    await h.captura.esperar();
  } finally {
    await h.cerrar();
  }
});
