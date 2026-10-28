// Número de la Gaceta (documento.gaceta_numero): del detalle real del Senado a la API, con las capturas del 16-oct-2026.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { crearEjecucion } from "../datos/ejecuciones.mjs";
import { hashRegistro, upsertProyecto } from "../datos/etl.mjs";
import { repararNumerosDeGaceta } from "../datos/reparaciones.mjs";
import { numeroDeGaceta } from "../mapeo.mjs";
import { FuenteSenado } from "../raspador/lectores.mjs";
import { registroDocumento, registroProyecto } from "../raspador/modelos.mjs";
import { cargarConfig } from "../raspador/portal.mjs";
import { DIR_CONFIG_REAL, FetcherFalso, baseEnMemoria, iniciarApp } from "./ayudas.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const FX = path.join(AQUI, "fixtures", "real", "2026-10-16");
const ahora = () => new Date("2026-10-16T15:00:00Z");

function fuenteSenado() {
  const cfg = cargarConfig(path.join(DIR_CONFIG_REAL, "senado.yaml"));
  return new FuenteSenado(cfg, new FetcherFalso({}), { ahora });
}

const baseSenado = () =>
  registroProyecto({ camara: "senado", numero: "193/26", titulo: "Proyecto de prueba", legislatura: "2026-2027", urlFuente: "https://leyes.senado.gov.co/" });

/** Parsea la captura real del detalle avanzado (PL 193/26) como lo hace la corrida. */
function detalleReal() {
  return fuenteSenado().parsearDetalle(fs.readFileSync(path.join(FX, "senado_detalle_pdly_avanzado.html"), "utf8"), baseSenado());
}

test("numeroDeGaceta lee «número/año» del texto del portal y no inventa nada", () => {
  assert.equal(numeroDeGaceta("Primera Ponencia — GACETA 1302/2026"), "1302/2026");
  assert.equal(numeroDeGaceta("GACETA 1143/2026"), "1143/2026");
  assert.equal(numeroDeGaceta("Gaceta del Congreso No. 0085 de 2026"), "85/2026");
  assert.equal(numeroDeGaceta("gaceta 12-2025"), "12/2025");
  assert.equal(numeroDeGaceta("Segunda Ponencia — Gaceta 1610/26"), "1610/2026"); // año de 2 dígitos y «Gaceta» en minúscula (PL 021/26)
  assert.equal(numeroDeGaceta("GACETA"), null);
  assert.equal(numeroDeGaceta("GACETA 1302"), null); // sin año no se adivina
  assert.equal(numeroDeGaceta("Texto radicado"), null);
  assert.equal(numeroDeGaceta(null), null);
});

test("Senado: el detalle real trae el número de cada Gaceta y el texto radicado no lleva ninguno", () => {
  const d = detalleReal();
  assert.deepEqual(
    d.documentos.map((x) => [x.titulo, x.gacetaNumero]),
    [["Exposición de motivos — GACETA 1143/2026", "1143/2026"], ["Primera Ponencia — GACETA 1302/2026", "1302/2026"], ["Texto radicado", null]],
  );
});

test("la huella del registro no cambia por traer el número de Gaceta", () => {
  const d = detalleReal();
  const sinNumero = { ...d, documentos: d.documentos.map((x) => ({ url: x.url, tipo: x.tipo, titulo: x.titulo })) };
  assert.equal(hashRegistro(d), hashRegistro(sinNumero)); // los proyectos ya cargados no se marcan como actualizados
});

async function cargar(db, reg) {
  const ejecucionId = await crearEjecucion(db, { objetivo: "proyectos", disparador: "programado", estado: "en_curso" });
  return db.transaccion((tx) => upsertProyecto(tx, reg, { ejecucionId, origen: "programada", ahora: ahora() }));
}

test("el ETL guarda el número y la API lo expone en /v1/proyectos/{id}/documentos", async () => {
  const h = await iniciarApp();
  try {
    const { proyectoId } = await cargar(h.db, detalleReal());
    const docs = (await h.pedir(`/v1/proyectos/${proyectoId}/documentos`)).json;
    // Los tres documentos se capturan en el mismo instante: la API los ordena por tipo (texto radicado primero), título y enlace.
    assert.deepEqual(
      docs.map((x) => [x.tipo, x.gacetaNumero, x.gacetaFecha]),
      [["texto_radicado", null, null], ["gaceta_congreso", "1143/2026", null], ["gaceta_congreso", "1302/2026", null]], // la fecha no se inventa
    );
    const filtradas = (await h.pedir(`/v1/proyectos/${proyectoId}/documentos?tipo=gaceta_congreso`)).json;
    assert.deepEqual(filtradas.map((x) => x.gacetaNumero), ["1143/2026", "1302/2026"]);
  } finally {
    await h.cerrar();
  }
});

test("una Gaceta ya guardada sin número lo recibe al volver a leerla o con la reparación del arranque", async () => {
  const db = await baseEnMemoria();
  const { proyectoId } = await cargar(db, detalleReal());
  await db.ejecutar("UPDATE documento SET gaceta_numero = NULL"); // como quedaron los documentos cargados antes de esta mejora
  const faltan = async () => (await db.todas("SELECT titulo FROM documento WHERE tipo = 'gaceta_congreso' AND gaceta_numero IS NULL")).length;
  assert.equal(await faltan(), 2);

  // 1) Reparación del arranque: sale del título, sin red.
  assert.deepEqual(await repararNumerosDeGaceta(db), { completadas: 2 });
  assert.equal(await faltan(), 0);
  assert.deepEqual(await repararNumerosDeGaceta(db), { completadas: 0 }); // idempotente

  // 2) Relectura con contenido nuevo (el ETL completa los documentos existentes sin duplicarlos).
  await db.ejecutar("UPDATE documento SET gaceta_numero = NULL");
  await cargar(db, { ...detalleReal(), estado: "Otro estado" });
  assert.equal(await faltan(), 0);
  assert.equal((await db.todas("SELECT id FROM documento WHERE proyecto_id = ?", [proyectoId])).length, 3);
  await db.cerrar();
});

test("sin número reconocible la Gaceta queda con el campo vacío (no rompe la carga)", async () => {
  const db = await baseEnMemoria();
  const reg = registroProyecto({
    camara: "senado", numero: "7/26", titulo: "Sin número", legislatura: "2026-2027", fechaRadicacion: "2026-10-14",
    documentos: [registroDocumento({ url: "https://x.test/g#1", tipo: "Gaceta", titulo: "Ponencia — GACETA", gacetaNumero: null })],
  });
  await cargar(db, reg);
  const fila = await db.una("SELECT tipo, gaceta_numero AS n FROM documento");
  assert.deepEqual([fila.tipo, fila.n], ["gaceta_congreso", null]);
  await db.cerrar();
});
