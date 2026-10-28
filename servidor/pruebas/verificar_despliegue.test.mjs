// Verificador de despliegues (herramientas/verificar_despliegue.mjs): detecta una app nueva mal configurada antes de pasarle el dominio.
import assert from "node:assert/strict";
import test from "node:test";

import { verificarDespliegue } from "../../herramientas/verificar_despliegue.mjs";

const silencio = { log() {}, error() {} };
const ESTADO = { fuentes: [{ fuente: "senado", proyectosEnBase: 306, ultimaEjecucionAt: "2026-10-28T07:01:33-05:00", estado: "completada" }, { fuente: "camara", proyectosEnBase: 416, ultimaEjecucionAt: "2026-10-28T07:01:57-05:00", estado: "completada" }] };

/** Una app simulada: `cambios` sobrescribe respuestas por «METODO ruta» → [status, json|texto, cabeceras]. */
function app({ estado = ESTADO, cambios = {} } = {}) {
  const base = {
    "GET /health": [200, { status: "ok", db: true, cache: true }],
    "GET /v1/estado-datos": [200, estado],
    "GET /v1/proyectos": [200, { data: [{}], meta: { total: 722 } }],
    "POST /interno/tareas/programada": [403, { status: 403 }],
    "GET /interno/estado-tareas": [403, { status: 403 }],
    "GET /v1/proyectos/%25": [400, { status: 400 }],
    "GET /v1/proyectos/%": [400, { status: 400 }],
    "GET /v1/proyectos/export": [200, "id;numero", { "x-atribucion": "Datos publicos" }],
    "GET /": [200, '<html><div id="root"></div></html>', { "strict-transport-security": "max-age=1", "content-security-policy": "default-src 'self'", "x-content-type-options": "nosniff" }],
    "GET /privacidad": [200, "<html></html>"],
  };
  const rutas = { ...base, ...cambios };
  return async (url, opciones = {}) => {
    const u = new URL(url);
    const clave = `${opciones.method || "GET"} ${u.pathname}`;
    const [status, cuerpo, cabeceras = {}] = rutas[clave] || [404, {}];
    return { status, text: async () => (typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo)), headers: new Headers(cabeceras) };
  };
}

test("una app sana pasa todas las comprobaciones", async () => {
  const r = await verificarDespliegue({ base: "https://nueva.test", fetchFn: app(), registro: silencio });
  assert.equal(r.ok, true, JSON.stringify(r.resultados.filter((x) => !x.ok)));
});

test("falla si falta el token de las tareas (404), si la base no responde o si el código es anterior al arreglo del 4xx", async () => {
  const sinToken = await verificarDespliegue({ base: "https://nueva.test", fetchFn: app({ cambios: { "POST /interno/tareas/programada": [404, {}] } }), registro: silencio });
  assert.equal(sinToken.ok, false);
  assert.match(sinToken.resultados.find((x) => !x.ok).detalle, /OL_TOKEN_TAREAS no está definida/);

  const sinBase = await verificarDespliegue({ base: "https://nueva.test", fetchFn: app({ cambios: { "GET /health": [503, { status: "degradado", db: false }] } }), registro: silencio });
  assert.equal(sinBase.ok, false);

  const viejo = await verificarDespliegue({ base: "https://nueva.test", fetchFn: app({ cambios: { "GET /v1/proyectos/%": [500, {}], "GET /v1/proyectos/%25": [500, {}] } }), registro: silencio });
  assert.equal(viejo.ok, false);
});

test("con referencia compara los proyectos y la última ejecución: una base distinta se detecta", async () => {
  const mismaBase = await verificarDespliegue({ base: "https://nueva.test", referencia: "https://vieja.test", fetchFn: app(), registro: silencio });
  assert.equal(mismaBase.ok, true);
  const otraBase = { fuentes: [{ ...ESTADO.fuentes[0], proyectosEnBase: 0 }, ESTADO.fuentes[1]] };
  let n = 0;
  const fetchFn = async (url, o) => {
    n += 1;
    return (url.startsWith("https://vieja.test") ? app({ estado: otraBase }) : app())(url, o);
  };
  const r = await verificarDespliegue({ base: "https://nueva.test", referencia: "https://vieja.test", fetchFn, registro: silencio });
  assert.equal(r.ok, false);
  assert.ok(r.resultados.some((x) => !x.ok && /comparación/.test(x.nombre)));
  assert.ok(n > 0);
});

test("si la app no responde, falla sin lanzar", async () => {
  const r = await verificarDespliegue({ base: "https://nueva.test", fetchFn: async () => { throw Object.assign(new Error("red"), { name: "TypeError" }); }, registro: silencio });
  assert.equal(r.ok, false);
});
