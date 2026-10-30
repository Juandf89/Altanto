// Objeto del proyecto leído del texto radicado (PDF): extracción, guardado y reintentos.

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { objetoAGuardar } from "../datos/etl.mjs";
import { FuenteSenado } from "../raspador/lectores.mjs";
import { objetoDesdePdf, objetoDeTexto, pdfDelTextoRadicado } from "../raspador/objeto_pdf.mjs";
import { cargarConfig } from "../raspador/portal.mjs";
import { ejecutarFuente } from "../tareas/programada.mjs";
import { DIR_CONFIG_REAL, FetcherFalso, baseEnMemoria } from "./ayudas.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const leer = (n) => fs.readFileSync(path.join(AQUI, "fixtures", "real", "2026-10-16", n), "utf8");
const silencio = { log() {}, warn() {}, error() {} };
const ahora = () => new Date("2026-10-27T12:00:00Z");

/** Un PDF mínimo de una página con una línea de texto por elemento (sin fuentes incrustadas). */
function pdfConLineas(lineas) {
  const esc = (t) => t.replace(/[\\()]/g, "\\$&").replace(/í/g, "\\355").replace(/°/g, "\\260");
  const flujo = `BT /F1 12 Tf 72 720 Td 16 TL ${lineas.map((l) => `(${esc(l)}) Tj T*`).join(" ")} ET`;
  const objetos = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];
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

const PDF_CON_OBJETO = pdfConLineas([
  "EXPOSICION DE MOTIVOS",
  "El Congreso de la Republica decreta lo siguiente en la exposicion.",
  "EL CONGRESO DE COLOMBIA",
  "DECRETA:",
  "Art\u00edculo 1\u00b0. Objeto. La presente ley regula el teletrabajo en zonas rurales",
  "y fija su regimen de seguridad social.",
  "Art\u00edculo 2\u00b0. Definiciones. Para efectos de esta ley.",
]);

test("objetoDeTexto: toma el artículo 1 después de DECRETA, sin la etiqueta y hasta el artículo 2", () => {
  const con = "Exposición…\nDECRETA: \nArtículo 1°. Objeto. El objeto de la presente ley es   establecer medidas \npara la mitigación de la erosión.\nArtículo 2°. Definiciones. Para efectos…";
  assert.equal(objetoDeTexto(con), "El objeto de la presente ley es establecer medidas para la mitigación de la erosión.");
  // Cámara: el artículo 1 no se titula «Objeto»
  const sin = "DECRETA:\nArtículo 1°. Adiciónese los siguientes parágrafos al artículo 122 de la Ley 30 de 1992, los cuales\nquedarán así:\nParágrafo 3°. Algo.\nARTÍCULO 2°. Vigencia.";
  assert.match(objetoDeTexto(sin), /^Adiciónese los siguientes parágrafos al artículo 122 de la Ley 30 de 1992.*Parágrafo 3°\. Algo\.$/);
  assert.equal(objetoDeTexto("sin articulado, solo exposición de motivos"), null);
  assert.equal(objetoDeTexto("El Congreso DECRETA: Artículo 1°."), null); // artículo vacío
  assert.equal(objetoDeTexto(null), null);
});

test("objetoDeTexto: el objeto largo se recorta con puntos suspensivos", () => {
  const largo = `DECRETA: Artículo 1°. ${"palabra ".repeat(2000)} Artículo 2°. Fin`;
  const o = objetoDeTexto(largo);
  assert.ok(o.length <= 1500 && o.endsWith("…"));
});

test("pdfDelTextoRadicado: el texto radicado del Senado o la primera publicación de la Cámara, no ponencias ni gacetas", () => {
  const d = (tipo, url, titulo = null) => ({ tipo, url, titulo });
  assert.equal(pdfDelTextoRadicado([d("Gaceta", "https://x.gov.co/g"), d("Texto radicado", "https://x.gov.co/a.pdf")]), "https://x.gov.co/a.pdf");
  assert.equal(
    pdfDelTextoRadicado([d("Publicación", "https://x.gov.co/p.pdf", "PONENCIA PRIMER DEBATE"), d("Publicación", "https://x.gov.co/b.pdf", "PL-X")]),
    "https://x.gov.co/b.pdf",
  );
  assert.equal(pdfDelTextoRadicado([d("Gaceta", "https://x.gov.co/g")]), null);
});

test("objetoDesdePdf: lee un PDF real de una página; sin articulado es «no_legible»; una caída es «error» y uno que supera el tope es «grande»", async () => {
  const documentos = [{ tipo: "Texto radicado", url: "https://x.gov.co/a.pdf", titulo: "Texto radicado" }];
  const ok = await objetoDesdePdf({ get: async () => PDF_CON_OBJETO }, documentos);
  assert.equal(ok.estado, "ok");
  assert.equal(ok.objeto, "La presente ley regula el teletrabajo en zonas rurales y fija su regimen de seguridad social.");

  const sinArticulado = pdfConLineas(["Solo una carta sin articulado"]);
  assert.equal((await objetoDesdePdf({ get: async () => sinArticulado }, documentos)).estado, "no_legible");
  assert.equal((await objetoDesdePdf({ get: async () => Buffer.from("no es un pdf") }, documentos)).estado, "error");
  assert.equal((await objetoDesdePdf({ get: async () => { throw new Error("HTTP 503 en x"); } }, documentos)).estado, "error");
  assert.equal((await objetoDesdePdf({ get: async () => { throw new Error("El archivo supera 100 bytes"); } }, documentos)).estado, "grande");
  assert.equal((await objetoDesdePdf({ get: async () => PDF_CON_OBJETO }, [{ tipo: "Gaceta", url: "https://x.gov.co/g" }])).estado, "no_legible"); // sin PDF
});

test("el objeto leído del PDF no lo pisa el campo del portal", () => {
  assert.deepEqual(objetoAGuardar({ objeto: "Del PDF", objeto_fuente: "pdf" }, { objeto: "Del portal" }), { objeto: "Del PDF", fuente: "pdf" });
  assert.deepEqual(objetoAGuardar({ objeto: "Del portal", objeto_fuente: "portal" }, { objeto: "Del PDF", objetoFuente: "pdf" }), { objeto: "Del PDF", fuente: "pdf" });
  assert.deepEqual(objetoAGuardar(null, { objeto: "Del portal" }), { objeto: "Del portal", fuente: "portal" });
  assert.deepEqual(objetoAGuardar({ objeto: "Del portal", objeto_fuente: "portal" }, { objeto: "Del portal", objetoFuente: "no_legible" }), { objeto: "Del portal", fuente: "no_legible" });
  assert.deepEqual(objetoAGuardar(null, { objeto: null }), { objeto: null, fuente: null });
});

// ------------------------------------------------------------------------------------- corrida programada
class FetcherConPdf extends FetcherFalso {
  async get(url, opciones = {}) {
    if (opciones.binario) {
      this.pedidas.push(url);
      if (this.caidoPdf) throw new Error("HTTP 503 en el portal");
      return this.pdf;
    }
    return super.get(url);
  }
}

function senadoConPdf(pdf) {
  const cfg = cargarConfig(path.join(DIR_CONFIG_REAL, "senado.yaml"));
  const crudo = JSON.parse(leer("senado_search_pdly_2026-2027.json"));
  crudo.data = crudo.data.filter((i) => i.id === 10222 || i.id === 10116);
  const det = (id) => `https://leyes.senado.gov.co/api/get_detalle_pdly.php?id=${id}`;
  const fetcher = new FetcherConPdf({
    "POST https://leyes.senado.gov.co/api/search_pdly.php": JSON.stringify(crudo),
    [det(10222)]: leer("senado_detalle_pdly_inicial.html"),
    [det(10116)]: leer("senado_detalle_pdly_avanzado.html"),
  });
  fetcher.pdf = pdf;
  return { fuente: new FuenteSenado(cfg, fetcher, { ahora }), fetcher };
}

test("corrida programada con la lectura del PDF encendida: guarda el artículo 1, respeta el tope y no lo repite", async () => {
  const db = await baseEnMemoria();
  const { fuente, fetcher } = senadoConPdf(PDF_CON_OBJETO);
  const opciones = { alcance: "en_tramite", baseline: true, ahora, registro: silencio, objetoPdf: { porCorrida: 1, maxBytes: 1_000_000 } };
  const pdfs = () => fetcher.pedidas.filter((u) => /\.pdf$/i.test(u));

  await ejecutarFuente(db, fuente, opciones);
  assert.equal(pdfs().length, 1); // el tope por corrida
  const filas = await db.todas("SELECT objeto, objeto_fuente FROM proyecto ORDER BY numero");
  assert.deepEqual(filas.map((f) => f.objeto_fuente).sort(), ["pdf", "portal"]);
  assert.match(filas.find((f) => f.objeto_fuente === "pdf").objeto, /^La presente ley regula el teletrabajo/);

  // la siguiente corrida completa el otro (aunque el estado no cambió) y no actualiza ninguno
  fetcher.pedidas.length = 0;
  const r2 = await ejecutarFuente(db, fuente, { ...opciones, baseline: false });
  assert.equal(pdfs().length, 1);
  assert.equal(r2.actualizados, 0);
  assert.deepEqual((await db.todas("SELECT objeto_fuente AS f FROM proyecto")).map((x) => x.f), ["pdf", "pdf"]);

  // ya están los dos: ni una descarga más
  fetcher.pedidas.length = 0;
  await ejecutarFuente(db, fuente, { ...opciones, baseline: false });
  assert.deepEqual(pdfs(), []);
});

test("corrida programada: un PDF que no se pudo bajar se reintenta; uno sin articulado queda como «no_legible» y no se repite", async () => {
  const db = await baseEnMemoria();
  const { fuente, fetcher } = senadoConPdf(PDF_CON_OBJETO);
  const opciones = { alcance: "en_tramite", baseline: true, ahora, registro: silencio, objetoPdf: { porCorrida: 5, maxBytes: 1_000_000 } };
  const pdfs = () => fetcher.pedidas.filter((u) => /\.pdf$/i.test(u));

  fetcher.caidoPdf = true;
  const r1 = await ejecutarFuente(db, fuente, opciones);
  assert.equal(r1.estado, "completada"); // la caída del PDF no estropea la corrida
  assert.equal(r1.errores, 0);
  assert.deepEqual((await db.todas("SELECT objeto_fuente AS f FROM proyecto")).map((x) => x.f), ["portal", "portal"]);

  fetcher.caidoPdf = false;
  fetcher.pdf = pdfConLineas(["Una carta sin articulado"]);
  fetcher.pedidas.length = 0;
  await ejecutarFuente(db, fuente, { ...opciones, baseline: false });
  assert.equal(pdfs().length, 2); // se reintentó
  assert.deepEqual((await db.todas("SELECT objeto_fuente AS f FROM proyecto")).map((x) => x.f), ["no_legible", "no_legible"]);

  fetcher.pedidas.length = 0;
  await ejecutarFuente(db, fuente, { ...opciones, baseline: false });
  assert.deepEqual(pdfs(), []); // no vale la pena repetir
});

test("corrida programada: un PDF más grande que el tope se marca con el tope y se reintenta si se sube; los «sin_texto» del 29-oct se reintentan", async () => {
  const db = await baseEnMemoria();
  const { fuente, fetcher } = senadoConPdf(PDF_CON_OBJETO);
  const pdfs = () => fetcher.pedidas.filter((u) => /\.pdf$/i.test(u));
  const base = { alcance: "en_tramite", ahora, registro: silencio };
  const chico = { porCorrida: 5, maxBytes: 1 * 1024 * 1024 };

  // tope de 1 MB y un archivo que lo supera
  fetcher.get = async (url, opciones = {}) => {
    if (opciones.binario) {
      fetcher.pedidas.push(url);
      throw new Error("El archivo supera 1048576 bytes");
    }
    return FetcherConPdf.prototype.get.call(fetcher, url, opciones);
  };
  await ejecutarFuente(db, fuente, { ...base, baseline: true, objetoPdf: chico });
  assert.deepEqual((await db.todas("SELECT objeto_fuente AS f FROM proyecto")).map((x) => x.f), ["grande:1", "grande:1"]);
  fetcher.pedidas.length = 0;
  await ejecutarFuente(db, fuente, { ...base, baseline: false, objetoPdf: chico });
  assert.deepEqual(pdfs(), []); // con el mismo tope no se repite

  // se sube el tope: se vuelven a intentar y esta vez se leen
  delete fetcher.get; // vuelve el de la clase
  fetcher.pedidas.length = 0;
  await ejecutarFuente(db, fuente, { ...base, baseline: false, objetoPdf: { porCorrida: 5, maxBytes: 30 * 1024 * 1024 } });
  assert.equal(pdfs().length, 2);
  assert.deepEqual((await db.todas("SELECT objeto_fuente AS f FROM proyecto")).map((x) => x.f), ["pdf", "pdf"]);

  // los marcados «sin_texto» por la primera versión (que también marcaba así los archivos grandes) se reintentan una vez
  await db.ejecutar("UPDATE proyecto SET objeto_fuente = 'sin_texto'");
  fetcher.pedidas.length = 0;
  await ejecutarFuente(db, fuente, { ...base, baseline: false, objetoPdf: { porCorrida: 5, maxBytes: 30 * 1024 * 1024 } });
  assert.equal(pdfs().length, 2);
});
