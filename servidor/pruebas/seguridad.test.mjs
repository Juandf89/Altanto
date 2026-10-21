import assert from "node:assert/strict";
import test from "node:test";

import { ipCliente } from "../ratelimit.mjs";
import { iniciarApp } from "./ayudas.mjs";

const req = (xff, extra = {}, socket = "10.0.0.1") => ({ headers: { ...(xff !== undefined ? { "x-forwarded-for": xff } : {}), ...extra }, socket: { remoteAddress: socket } });

// ----------------------------------------------------------------------------------------------- IP del visitante
test("regresión del 21-oct: con la cadena real del hosting (una dirección agregada) saltos=1 se deja engañar y saltos=0 no", () => {
  // El visitante escribe «198.51.100.9»; el hosting agrega UNA dirección al final (X).
  const cadena = "198.51.100.9, 203.0.113.50";
  assert.equal(ipCliente(req(cadena), 1), "198.51.100.9", "con saltos=1 manda lo que escribió el visitante (el fallo medido)");
  assert.equal(ipCliente(req(cadena), 0), "203.0.113.50", "con saltos=0 manda lo agregado por la infraestructura");
});

test("OL_IP_CABECERA: la cabecera que fija el borde manda sobre X-Forwarded-For y se ignora si no es una IP", () => {
  const r = req("198.51.100.9, 203.0.113.50", { "x-real-ip": "192.0.2.44" });
  assert.equal(ipCliente(r, 1, "X-Real-IP"), "192.0.2.44");
  assert.equal(ipCliente(r, 1, "x-real-ip"), "192.0.2.44");
  assert.equal(ipCliente(req("198.51.100.9, 203.0.113.50", { "x-real-ip": "no-es-ip" }), 0, "x-real-ip"), "203.0.113.50");
  assert.equal(ipCliente(req("198.51.100.9, 203.0.113.50"), 0, "x-real-ip"), "203.0.113.50", "sin la cabecera, vuelve a X-Forwarded-For");
  assert.equal(ipCliente(req(undefined, { "x-real-ip": "192.0.2.44, 10.1.1.1" }), 1, "x-real-ip"), "192.0.2.44", "toma la primera de una lista");
});

test("el límite por IP no se evade con un X-Forwarded-For distinto en cada solicitud cuando la IP sale de OL_IP_CABECERA", async () => {
  const h = await iniciarApp({ env: { OL_LIMITE_GENERAL: "3", OL_IP_CABECERA: "x-real-ip" } });
  try {
    const estados = [];
    for (let i = 0; i < 6; i += 1) {
      estados.push((await h.pedir("/v1/comisiones", { cabeceras: { "X-Real-IP": "192.0.2.44", "X-Forwarded-For": `198.51.100.${i + 1}` } })).status);
    }
    assert.deepEqual(estados, [200, 200, 200, 429, 429, 429]);
    assert.equal((await h.pedir("/v1/comisiones", { cabeceras: { "X-Real-IP": "192.0.2.45" } })).status, 200, "otro visitante tiene su propio cupo");
  } finally {
    await h.cerrar();
  }
});

test("OL_IP_CABECERA se descarta si no parece un nombre de cabecera", async () => {
  const { leerConfig } = await import("../config.mjs");
  assert.equal(leerConfig({ OL_IP_CABECERA: "x-real-ip" }).ipCabecera, "x-real-ip");
  assert.equal(leerConfig({ OL_IP_CABECERA: "x real\nip" }).ipCabecera, null);
  assert.equal(leerConfig({}).ipCabecera, null);
});

// -------------------------------------------------------------------------------------------- diagnóstico de red
test("/interno/diagnostico-red: 404 sin token configurado, 403 con token malo y, con el bueno, no devuelve credenciales", async () => {
  const sin = await iniciarApp();
  try {
    assert.equal((await sin.pedir("/interno/diagnostico-red")).status, 404);
  } finally {
    await sin.cerrar();
  }
  const h = await iniciarApp({ env: { OL_TOKEN_TAREAS: "token-largo-de-prueba-123456", OL_IP_CABECERA: "x-real-ip" } });
  try {
    assert.equal((await h.pedir("/interno/diagnostico-red")).status, 403);
    assert.equal((await h.pedir("/interno/diagnostico-red", { cabeceras: { "X-Token-Tareas": "otro" } })).status, 403);
    const ok = await h.pedir("/interno/diagnostico-red", { cabeceras: { "X-Token-Tareas": "token-largo-de-prueba-123456", Cookie: "sesion=secreta", "X-Real-IP": "192.0.2.44" } });
    assert.equal(ok.status, 200);
    assert.equal(ok.json.ipCalculada, "192.0.2.44");
    assert.equal(ok.json.ipCabecera, "x-real-ip");
    assert.equal(ok.json.cabeceras["x-real-ip"], "192.0.2.44");
    assert.ok(!JSON.stringify(ok.json).includes("token-largo-de-prueba"), "no devuelve el token");
    assert.ok(!JSON.stringify(ok.json).includes("secreta"), "no devuelve cookies");
    assert.ok(!("authorization" in ok.json.cabeceras) && !("x-token-tareas" in ok.json.cabeceras));
    assert.match(ok.cabeceras.get("cache-control"), /no-store/);
  } finally {
    await h.cerrar();
  }
});

// ---------------------------------------------------------------------------------------- registro de eventos
test("insistir tras el límite no llena la tabla de eventos: se registra un solo evento «limitado» por IP y ventana", async () => {
  const h = await iniciarApp({ env: { OL_LIMITE_GENERAL: "2" } });
  try {
    for (let i = 0; i < 12; i += 1) await h.pedir("/v1/comisiones");
    await new Promise((r) => setTimeout(r, 100)); // los eventos se escriben sin esperar la respuesta
    const limitados = await h.db.una("SELECT COUNT(*) AS n FROM registro_evento WHERE resultado = 'limitado 429'");
    assert.equal(Number(limitados.n), 1);
    const total = await h.db.una("SELECT COUNT(*) AS n FROM registro_evento");
    assert.ok(Number(total.n) <= 3, `se esperaban 2 ok y 1 limitado, hay ${total.n}`);
  } finally {
    await h.cerrar();
  }
});

// ------------------------------------------------------------------------------------------------ entradas y cabeceras
test("la captura rechaza un periodo con años no consecutivos antes de pedir nada al portal", async () => {
  const h = await iniciarApp();
  try {
    const r = await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: { corporacion: "camara", tipo: "proyecto_ley", numero: "1/26", periodoLegislativo: "2026-2099" } });
    assert.equal(r.status, 422);
    assert.match(r.json.detail, /consecutivos/);
  } finally {
    await h.cerrar();
  }
});

test("las respuestas llevan las cabeceras de seguridad y no abren CORS", async () => {
  const h = await iniciarApp();
  try {
    const r = await h.pedir("/v1/comisiones", { cabeceras: { Origin: "https://otro.test" } });
    const c = (k) => r.cabeceras.get(k);
    assert.match(c("strict-transport-security"), /max-age=\d+/);
    assert.equal(c("x-content-type-options"), "nosniff");
    assert.equal(c("x-frame-options"), "DENY");
    assert.equal(c("referrer-policy"), "no-referrer");
    assert.match(c("permissions-policy"), /camera=\(\)/);
    assert.equal(c("access-control-allow-origin"), null);
    assert.equal(c("x-powered-by"), null);
    assert.match(c("cache-control"), /no-store/);
  } finally {
    await h.cerrar();
  }
});

test("los errores no revelan rutas, pilas ni mensajes de la base", async () => {
  const h = await iniciarApp();
  try {
    for (const [ruta, init] of [
      ["/v1/proyectos?q=%27%20OR%201%3D1%20--", {}],
      ["/v1/proyectos/x%27%20OR%20%271%27%3D%271", {}],
      ["/v1/proyectos/captura", { metodo: "POST", cuerpo: "{no es json" }],
      ["/v1/no-existe", {}],
    ]) {
      const r = await h.pedir(ruta, init);
      assert.ok(!/stack|node_modules|C:\\|SQLITE|ER_|at \w+ \(/i.test(r.texto), `${ruta}: ${r.texto.slice(0, 120)}`);
    }
  } finally {
    await h.cerrar();
  }
});
