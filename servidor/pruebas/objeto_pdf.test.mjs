// Objeto del proyecto leído del texto radicado (PDF): extracción por partes, hilo aparte, tarea «objetos» y guardado.

import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { objetoAGuardar } from "../datos/etl.mjs";
import { FuenteSenado } from "../raspador/lectores.mjs";
import { extraerObjeto, objetoDeTexto, objetoDeUrl, rangosDe } from "../raspador/objeto_pdf.mjs";
import { objetoEnHilo } from "../raspador/objeto_pdf_hilo.mjs";
import { cargarConfig } from "../raspador/portal.mjs";
import { pendientesDeObjeto, rellenarObjetos } from "../tareas/objetos.mjs";
import { ejecutarFuente } from "../tareas/programada.mjs";
import { crearTareaObjetos } from "../tareas/tarea_programada.mjs";
import { DIR_CONFIG_REAL, FetcherFalso, baseEnMemoria } from "./ayudas.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const leer = (n) => fs.readFileSync(path.join(AQUI, "fixtures", "real", "2026-10-16", n), "utf8");
const silencio = { log() {}, warn() {}, error() {} };
const ahora = () => new Date("2026-10-27T12:00:00Z");

/** Un PDF mínimo: una página por elemento de `paginas`, cada una con sus líneas de texto (sin fuentes incrustadas). */
function pdfConPaginas(paginas) {
  const esc = (t) => t.replace(/[\\()]/g, "\\$&").replace(/í/g, "\\355").replace(/°/g, "\\260");
  const objetos = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${paginas.map((_, i) => `${4 + i * 2} 0 R`).join(" ")}] /Count ${paginas.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];
  paginas.forEach((lineas, i) => {
    const flujo = lineas.length ? `BT /F1 12 Tf 72 720 Td 16 TL ${lineas.map((l) => `(${esc(l)}) Tj T*`).join(" ")} ET` : "";
    objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${5 + i * 2} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`);
    objetos.push(`<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`);
  });
  let cuerpo = "%PDF-1.4\n";
  const desplazamientos = [];
  objetos.forEach((o, i) => {
    desplazamientos.push(cuerpo.length);
    cuerpo += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = cuerpo.length;
  cuerpo += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${desplazamientos.map((d) => `${String(d).padStart(10, "0")} 00000 n \n`).join("")}`;
  cuerpo += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(cuerpo, "latin1");
}

const PDF_CON_OBJETO = pdfConPaginas([
  ["EXPOSICION DE MOTIVOS", "El Congreso de la Republica decreta lo siguiente en la exposicion."],
  [
    "EL CONGRESO DE COLOMBIA",
    "DECRETA:",
    "Art\u00edculo 1\u00b0. Objeto. La presente ley regula el teletrabajo en zonas rurales",
    "y fija su regimen de seguridad social.",
    "Art\u00edculo 2\u00b0. Definiciones. Para efectos de esta ley.",
  ],
]);
const PDF_ESCANEADO = pdfConPaginas([[], [], [], [], []]);
const PDF_SIN_ARTICULADO = pdfConPaginas([["Una carta de presentacion, sin articulado, con texto suficiente para no parecer un escaneo de nada."]]);
const OBJETO = "La presente ley regula el teletrabajo en zonas rurales y fija su regimen de seguridad social.";

// ------------------------------------------------------------------------------------------- el artículo 1
test("objetoDeTexto: el artículo 1 después de DECRETA, sin la etiqueta ni el título «Objeto.», hasta el artículo 2", () => {
  const con = "Exposición…\nDECRETA: \nArtículo 1°. Objeto. El objeto de la presente ley es   establecer medidas \npara la mitigación de la erosión.\nArtículo 2°. Definiciones.";
  assert.equal(objetoDeTexto(con), "El objeto de la presente ley es establecer medidas para la mitigación de la erosión.");
  // Cámara: el artículo 1 no se titula «Objeto»
  const sin = "DECRETA:\nArtículo 1°. Adiciónese los siguientes parágrafos al artículo 122 de la Ley 30 de 1992, los cuales\nquedarán así:\nParágrafo 3°. Algo.\nARTÍCULO 2°. Vigencia.";
  assert.match(objetoDeTexto(sin), /^Adiciónese los siguientes parágrafos al artículo 122 de la Ley 30 de 1992.*Parágrafo 3°\. Algo\.$/);
  assert.equal(objetoDeTexto("sin articulado, solo exposición de motivos"), null);
  assert.equal(objetoDeTexto("El Congreso DECRETA: Artículo 1°."), null); // artículo vacío
  assert.equal(objetoDeTexto(null), null);
});

test("objetoDeTexto: admite encabezados entre DECRETA y el artículo 1 (PL 313/26 del Senado)", () => {
  const t = "EL CONGRESO DE COLOMBIA\n\nDECRETA\n\nTÍTULO 1\n\nDISPOSICIONES GENERALES\n\nCAPÍTULO I\n\nArtículo 1°. Objeto. La presente ley tiene por objeto establecer las disposiciones\npara la integración de las Plantas Virtuales de Energía.\nArtículo 2°. Ámbito.";
  assert.equal(objetoDeTexto(t), "La presente ley tiene por objeto establecer las disposiciones para la integración de las Plantas Virtuales de Energía.");
  // no salta por encima de otro artículo: un «decreta» citado y seguido de otro artículo no vale
  assert.equal(objetoDeTexto("se DECRETA que el artículo 5 de la ley dice algo. Artículo 1. Otra cosa larga que no es el objeto"), null);
});

test("objetoDeTexto: el objeto largo se recorta con puntos suspensivos", () => {
  const o = objetoDeTexto(`DECRETA: Artículo 1°. ${"palabra ".repeat(2000)} Artículo 2°. Fin`);
  assert.ok(o.length <= 1500 && o.endsWith("…"));
});

test("extraerObjeto: lee por partes; un escaneo sin texto o un PDF sin articulado es «no_legible»", async () => {
  const leerDe = (pdf) => extraerObjeto({ largo: pdf.length, leerRango: rangosDe(pdf) });
  assert.deepEqual(await leerDe(PDF_CON_OBJETO), { estado: "ok", objeto: OBJETO });
  assert.deepEqual(await leerDe(PDF_ESCANEADO), { estado: "no_legible" });
  assert.deepEqual(await leerDe(PDF_SIN_ARTICULADO), { estado: "no_legible" });
});

// ------------------------------------------------------------------------------- por la red y en un hilo aparte
/** Servidor local que sirve PDF; `rangos` = si acepta la cabecera Range. Cuenta pedidos y anota el User-Agent. */
async function servidorPdf(rutas, { rangos = true } = {}) {
  const cuenta = { pedidos: 0, agentes: new Set() };
  const srv = http.createServer((req, res) => {
    cuenta.pedidos += 1;
    cuenta.agentes.add(req.headers["user-agent"]);
    const pdf = rutas[req.url];
    if (pdf === "caido") return res.writeHead(503).end();
    if (!pdf) return res.writeHead(404).end();
    const base = { "Content-Type": "application/pdf", ...(rangos ? { "Accept-Ranges": "bytes" } : {}) };
    if (req.method === "HEAD") return res.writeHead(200, { ...base, "Content-Length": pdf.length }).end();
    const m = rangos && /^bytes=(\d+)-(\d+)$/.exec(req.headers.range || "");
    const parte = m ? pdf.subarray(Number(m[1]), Number(m[2]) + 1) : pdf;
    res.writeHead(m ? 206 : 200, { ...base, "Content-Length": parte.length, ...(m ? { "Content-Range": `bytes ${m[1]}-${m[2]}/${pdf.length}` } : {}) });
    return res.end(parte);
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const url = (ruta) => `http://127.0.0.1:${srv.address().port}${ruta}`;
  return { url, cuenta, cerrar: () => new Promise((r) => srv.close(r)) };
}

test("objetoDeUrl: por partes, entero si el servidor no acepta Range, y un portal caído es «error» (se reintenta)", async () => {
  const rutas = { "/a.pdf": PDF_CON_OBJETO, "/escaneo.pdf": PDF_ESCANEADO, "/caido.pdf": "caido" };
  const conRangos = await servidorPdf(rutas);
  const sinRangos = await servidorPdf(rutas, { rangos: false });
  try {
    const op = { userAgent: "OperadorLegislativoBot/prueba", pausaMs: 0 };
    const r = await objetoDeUrl(conRangos.url("/a.pdf"), op);
    assert.equal(r.estado, "ok");
    assert.equal(r.objeto, OBJETO);
    assert.ok(r.pedidos >= 2); // HEAD + al menos una parte
    assert.deepEqual([...conRangos.cuenta.agentes], ["OperadorLegislativoBot/prueba"]);
    assert.equal((await objetoDeUrl(sinRangos.url("/a.pdf"), op)).estado, "ok");
    assert.equal((await objetoDeUrl(conRangos.url("/escaneo.pdf"), op)).estado, "no_legible");
    assert.equal((await objetoDeUrl(conRangos.url("/caido.pdf"), op)).estado, "error");
    assert.equal((await objetoDeUrl(conRangos.url("/no-existe.pdf"), op)).estado, "error");
    // sin Range y más grande que el tope: no se baja
    const grande = await objetoDeUrl(sinRangos.url("/a.pdf"), { ...op, maxBytes: 100 });
    assert.equal(grande.estado, "no_legible");
    assert.equal(grande.bajado, 0);
  } finally {
    await conRangos.cerrar();
    await sinRangos.cerrar();
  }
});

test("objetoEnHilo: lee en un hilo aparte; si el hilo pasa del tiempo, responde «error» sin colgar a quien lo llama", async () => {
  const srv = await servidorPdf({ "/a.pdf": PDF_CON_OBJETO });
  try {
    const r = await objetoEnHilo(srv.url("/a.pdf"), { userAgent: "OperadorLegislativoBot/prueba", pausaMs: 0 });
    assert.equal(r.estado, "ok");
    assert.equal(r.objeto, OBJETO);
    const lento = await objetoEnHilo(srv.url("/a.pdf"), { userAgent: "x", pausaMs: 0 }, { limiteMs: 1 });
    assert.equal(lento.estado, "error");
  } finally {
    await srv.cerrar();
  }
});

// ------------------------------------------------------------------------------------------ la tarea «objetos»
async function baseConSenado() {
  const db = await baseEnMemoria();
  const cfg = cargarConfig(path.join(DIR_CONFIG_REAL, "senado.yaml"));
  const crudo = JSON.parse(leer("senado_search_pdly_2026-2027.json"));
  crudo.data = crudo.data.filter((i) => i.id === 10222 || i.id === 10116);
  const det = (id) => `https://leyes.senado.gov.co/api/get_detalle_pdly.php?id=${id}`;
  const fetcher = new FetcherFalso({
    "POST https://leyes.senado.gov.co/api/search_pdly.php": JSON.stringify(crudo),
    [det(10222)]: leer("senado_detalle_pdly_inicial.html"),
    [det(10116)]: leer("senado_detalle_pdly_avanzado.html"),
  });
  await ejecutarFuente(db, new FuenteSenado(cfg, fetcher, { ahora }), { alcance: "en_tramite", baseline: true, ahora, registro: silencio });
  return db;
}
const fuentesFalsas = ({ permitido = true } = {}) => ({ senado: { fetcher: { userAgent: "OperadorLegislativoBot/prueba", permitido: async () => permitido } } });
const numeroDeUrl = (url) => `${/PL%20(\d+)-2026/.exec(url)?.[1]}/26`;

test("pendientesDeObjeto: el texto radicado de cada proyecto sin objeto leído, los más recientes primero", async () => {
  const db = await baseConSenado();
  const p = await pendientesDeObjeto(db, 10);
  assert.deepEqual(p.map((x) => x.numero), ["298/26", "193/26"]);
  assert.ok(p.every((x) => /\.pdf$/i.test(x.url) && x.corporacion === "senado"));
  assert.deepEqual(p.map((x) => numeroDeUrl(x.url)), ["298/26", "193/26"]);
  assert.equal((await pendientesDeObjeto(db, 1)).length, 1);
});

test("rellenarObjetos: guarda el artículo 1, marca lo ilegible, reintenta lo que falló por red y respeta robots.txt", async () => {
  const db = await baseConSenado();
  const pedidos = [];
  const respuestas = { "298/26": { estado: "ok", objeto: OBJETO }, "193/26": { estado: "error", motivo: "HTTP 503" } };
  const leerFalso = async (url, op) => {
    pedidos.push({ url, op });
    return respuestas[numeroDeUrl(url)];
  };
  const r1 = await rellenarObjetos(db, fuentesFalsas(), { leer: leerFalso, maxBytes: 123, registro: silencio });
  assert.deepEqual({ ...r1, segundos: 0 }, { intentos: 2, ok: 1, no_legible: 0, error: 1, pendientes: 1, segundos: 0 });
  assert.equal(pedidos[0].op.userAgent, "OperadorLegislativoBot/prueba");
  assert.equal(pedidos[0].op.maxBytes, 123);
  const filas = Object.fromEntries((await db.todas("SELECT numero, objeto, objeto_fuente FROM proyecto")).map((f) => [f.numero, f]));
  assert.equal(filas["298/26"].objeto, OBJETO);
  assert.equal(filas["298/26"].objeto_fuente, "pdf");
  assert.notEqual(filas["193/26"].objeto_fuente, "pdf");

  // el que falló por red se reintenta; ahora resulta un escaneo y queda «no_legible»
  respuestas["193/26"] = { estado: "no_legible" };
  pedidos.length = 0;
  const r2 = await rellenarObjetos(db, fuentesFalsas(), { leer: leerFalso, registro: silencio });
  assert.equal(pedidos.length, 1);
  assert.equal(r2.pendientes, 0);
  // ya no queda nada: ni un pedido más
  pedidos.length = 0;
  await rellenarObjetos(db, fuentesFalsas(), { leer: leerFalso, registro: silencio });
  assert.deepEqual(pedidos, []);

  // robots.txt que no lo permite: no se pide y se reintenta otro día
  const db2 = await baseConSenado();
  pedidos.length = 0;
  const r3 = await rellenarObjetos(db2, fuentesFalsas({ permitido: false }), { leer: leerFalso, registro: silencio });
  assert.deepEqual(pedidos, []);
  assert.equal(r3.error, 2);
  assert.equal(r3.pendientes, 2);
});

test("rellenarObjetos: respeta el tope de proyectos y el de tiempo", async () => {
  const db = await baseConSenado();
  assert.equal((await rellenarObjetos(db, fuentesFalsas(), { leer: async () => ({ estado: "no_legible" }), max: 1, registro: silencio })).intentos, 1);
  const lento = async () => {
    await new Promise((r) => setTimeout(r, 30));
    return { estado: "error", motivo: "x" };
  };
  const db2 = await baseConSenado();
  assert.equal((await rellenarObjetos(db2, fuentesFalsas(), { leer: lento, maxMs: 1, registro: silencio })).intentos, 1);
});

test("la tarea «objetos»: apagada sin OL_OBJETO_DESDE_PDF; encendida deja una línea con el conteo en el log", async () => {
  const lineas = [];
  const registro = { log: (m) => lineas.push(m), warn() {}, error: (m) => lineas.push(m) };
  const config = { objetoDesdePdf: false, objetoPdfPorCorrida: 7, objetoPdfMinutos: 2, objetoPdfMaxMb: 5 };
  let recibido = null;
  const objetos = async (_db, _f, op) => {
    recibido = op;
    return { intentos: 3, ok: 1, no_legible: 1, error: 1, pendientes: 9, segundos: 4 };
  };
  assert.equal(await crearTareaObjetos({ db: null, config, fuentes: {}, objetos, registro })(), "apagada");
  assert.equal(recibido, null);
  assert.match(lineas.at(-1), /objetos: apagada/);

  const tarea = crearTareaObjetos({ db: null, config: { ...config, objetoDesdePdf: true }, fuentes: {}, objetos, registro });
  assert.equal(await tarea({ maxSegundos: 30 }), "corrió");
  assert.deepEqual({ max: recibido.max, maxMs: recibido.maxMs, maxBytes: recibido.maxBytes }, { max: 7, maxMs: 30_000, maxBytes: 5 * 1024 * 1024 });
  assert.equal(lineas.at(-1), "[tareas] objetos: intentos=3 ok=1 no_legible=1 error=1 pendientes=9 (4 s)");
  assert.equal((await tarea()) && recibido.maxMs, 2 * 60_000); // sin tope en la petición: OL_OBJETO_PDF_MINUTOS

  const rota = crearTareaObjetos({ db: null, config: { ...config, objetoDesdePdf: true }, fuentes: {}, objetos: async () => { throw new Error("x"); }, registro });
  assert.equal(await rota(), "falló"); // nunca lanza
});

// ---------------------------------------------------------------------------------------------- el guardado
test("lo que decidió la tarea «objetos» no lo pisa el portal", () => {
  assert.deepEqual(objetoAGuardar({ objeto: "Del PDF", objeto_fuente: "pdf" }, { objeto: "Del portal" }), { objeto: "Del PDF", fuente: "pdf" });
  assert.deepEqual(objetoAGuardar({ objeto: null, objeto_fuente: "no_legible" }, { objeto: "Del portal" }), { objeto: "Del portal", fuente: "no_legible" });
  assert.deepEqual(objetoAGuardar(null, { objeto: "Del portal" }), { objeto: "Del portal", fuente: "portal" });
  assert.deepEqual(objetoAGuardar({ objeto: "Viejo", objeto_fuente: "portal" }, { objeto: null }), { objeto: "Viejo", fuente: "portal" });
  assert.deepEqual(objetoAGuardar(null, { objeto: null }), { objeto: null, fuente: null });
});
