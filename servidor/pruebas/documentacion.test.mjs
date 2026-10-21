import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

import { crearRouterV1 } from "../rutas_v1.mjs";
import { iniciarApp } from "./ayudas.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, "..", "..");
const METODOS = ["get", "post", "put", "delete", "patch"];
const normalizar = (ruta) => ruta.replace(/\{[^}]+\}|:[A-Za-z]+/g, "{}");

test("/openapi.yaml entrega la especificación publicada, solo con lo que existe", async () => {
  const h = await iniciarApp();
  try {
    const r = await h.pedir("/openapi.yaml");
    assert.equal(r.status, 200);
    assert.match(r.cabeceras.get("content-type"), /yaml/);
    const spec = parse(r.texto);
    assert.equal(spec.openapi, "3.1.0");
    assert.ok(spec.servers.length > 0);
    assert.ok(!r.texto.includes("x-ola"), "la copia publicada no trae las marcas internas de ola");
    assert.ok(!Object.keys(spec.paths).some((p) => /impacto|brief|ficha/.test(p)), "no anuncia rutas de la Ola 2");
  } finally {
    await h.cerrar();
  }
});

test("/docs muestra Swagger UI con sus archivos locales y bajo la política de seguridad de contenido", async () => {
  const h = await iniciarApp();
  try {
    const pagina = await h.pedir("/docs/");
    assert.equal(pagina.status, 200);
    assert.match(pagina.texto, /swagger-ui-bundle\.js/);
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(pagina.texto), "sin scripts en línea (la CSP no los admite)");
    assert.ok(!/https?:\/\/(?!www\.)/.test(pagina.texto.replace(/href="\/openapi\.yaml"/, "")), "sin recursos externos");
    assert.match(pagina.cabeceras.get("content-security-policy"), /default-src 'self'/);
    assert.equal((await h.pedir("/docs/swagger-ui/swagger-ui-bundle.js")).status, 200);
    assert.equal((await h.pedir("/docs/swagger-ui/swagger-ui.css")).status, 200);
    assert.equal((await h.pedir("/docs/iniciar.js")).status, 200);
  } finally {
    await h.cerrar();
  }
});

test("las operaciones de la especificación publicada son exactamente las rutas del servidor", () => {
  const spec = parse(fs.readFileSync(path.join(AQUI, "..", "documentacion", "openapi.yaml"), "utf8"));
  const enSpec = new Set();
  for (const [ruta, item] of Object.entries(spec.paths)) {
    for (const m of METODOS) if (item[m]) enSpec.add(`${m.toUpperCase()} ${normalizar(ruta)}`);
  }
  const router = crearRouterV1({ db: null, config: { fuentesCondicionesRegistradas: new Set() }, captura: null });
  const enServidor = new Set();
  for (const capa of router.stack) {
    if (!capa.route) continue;
    for (const m of METODOS) if (capa.route.methods[m]) enServidor.add(`${m.toUpperCase()} ${normalizar(capa.route.path)}`);
  }
  assert.deepEqual([...enSpec].sort(), [...enServidor].sort());
});

test("la copia publicada está al día con el contrato completo (documentos/openapi.yaml)", { skip: !fs.existsSync(path.join(RAIZ, "documentos", "openapi.yaml")) && "el contrato completo no está en este despliegue" }, () => {
  const r = spawnSync(process.execPath, [path.join(RAIZ, "herramientas", "publicar_openapi.mjs"), "--comprobar"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
});
