// H-04 / T-01: una regla de etapa corregida debe llegar a los proyectos ya cargados. La corrida programada no vuelve a pedir el
// detalle de un proyecto cuyo estado y comisión no cambiaron; si además no mirara la etapa, la fila guardada con las reglas
// anteriores se quedaría así para siempre (caso del Senado 073/26, «retirado por el autor» guardado como «aprobado en plenaria»).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { FuenteSenado } from "../raspador/lectores.mjs";
import { cargarConfig } from "../raspador/portal.mjs";
import { ejecutarFuente } from "../tareas/programada.mjs";
import { DIR_CONFIG_REAL, FetcherFalso, baseEnMemoria } from "./ayudas.mjs";

const FX = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "real", "2026-10-16");
const leer = (n) => fs.readFileSync(path.join(FX, n), "utf8");
const ahora = () => new Date("2026-10-27T12:00:00Z");
const silencio = { error() {}, warn() {}, log() {} };

/** Un portal del Senado con un solo proyecto: el 298/26, «PENDIENTE DE ENVIAR A COMISIÓN» → radicado (fixture real). */
function portalConUnProyecto() {
  const crudo = JSON.parse(leer("senado_search_pdly_2026-2027.json"));
  const item = crudo.data.find((i) => i.numero_senado === "298/26");
  crudo.data = [item];
  const fetcher = new FetcherFalso({
    "POST https://leyes.senado.gov.co/api/search_pdly.php": JSON.stringify(crudo),
    [`https://leyes.senado.gov.co/api/get_detalle_pdly.php?id=${item.id}`]: leer("senado_detalle_pdly_inicial.html"),
  });
  const fuente = new FuenteSenado(cargarConfig(path.join(DIR_CONFIG_REAL, "senado.yaml")), fetcher, { ahora });
  const detalles = () => fetcher.pedidas.filter((u) => u.includes("get_detalle")).length;
  return { fuente, fetcher, detalles };
}

const opciones = { alcance: "en_tramite", ahora, registro: silencio };

test("una etapa guardada con reglas anteriores se recalcula en la siguiente corrida aunque el estado no cambie (H-04)", async () => {
  const { fuente, fetcher, detalles } = portalConUnProyecto();
  const db = await baseEnMemoria();
  // Primera carga con unas reglas anteriores (la etapa sale distinta), como las filas que hoy están en producción.
  const reglasHoy = fuente.codigoEstado.bind(fuente);
  fuente.codigoEstado = () => "primer_debate";
  await ejecutarFuente(db, fuente, { ...opciones, baseline: true });
  assert.equal((await db.una("SELECT etapa FROM proyecto")).etapa, "primer_debate");

  // Se corrige la regla; el texto del estado en el portal es el mismo.
  fuente.codigoEstado = reglasHoy;
  fetcher.pedidas.length = 0;
  await ejecutarFuente(db, fuente, { ...opciones, baseline: false });
  assert.equal((await db.una("SELECT etapa FROM proyecto")).etapa, "radicado"); // la etapa que dan las reglas de hoy
  assert.equal(detalles(), 1); // se pidió el detalle una sola vez, solo de este proyecto

  // Y a la tercera vuelta ya no hace falta pedirlo.
  fetcher.pedidas.length = 0;
  await ejecutarFuente(db, fuente, { ...opciones, baseline: false });
  assert.equal(detalles(), 0);
  await db.cerrar();
});

test("con la etapa ya correcta la corrida sigue sin pedir el detalle (no aumentan las solicitudes al portal)", async () => {
  const { fuente, fetcher, detalles } = portalConUnProyecto();
  const db = await baseEnMemoria();
  await ejecutarFuente(db, fuente, { ...opciones, baseline: true });
  fetcher.pedidas.length = 0;
  const r = await ejecutarFuente(db, fuente, { ...opciones, baseline: false });
  assert.equal(detalles(), 0);
  assert.equal(r.exitos, 1);
  await db.cerrar();
});

test("una etapa guardada vacía y calculada vacía cuenta como igual (estados sin regla no vuelven a pedirse cada día)", async () => {
  const { fuente, fetcher, detalles } = portalConUnProyecto();
  const db = await baseEnMemoria();
  await ejecutarFuente(db, fuente, { ...opciones, baseline: true });
  // Si el estado del portal no tuviera regla, la etapa se guarda vacía (null) y el listado también calcula vacío.
  const original = fuente.codigoEstado.bind(fuente);
  fuente.codigoEstado = () => null;
  await db.ejecutar("UPDATE proyecto SET etapa = NULL");
  fetcher.pedidas.length = 0;
  await ejecutarFuente(db, fuente, { ...opciones, baseline: false });
  assert.equal(detalles(), 0);
  fuente.codigoEstado = original;
  await db.cerrar();
});

// ------------------------------------------------------------------------------------------------ T-02: salir de trámite
/** Dos proyectos reales del fixture (298/26 y 193/26); `estados` cambia lo que dicen el listado y el detalle del portal. */
function portalDosProyectos(estados = {}) {
  const crudo = JSON.parse(leer("senado_search_pdly_2026-2027.json"));
  const ids = { "298/26": 10222, "193/26": 10116 };
  crudo.data = crudo.data.filter((i) => Object.values(ids).includes(i.id));
  const detallePlano = { 10222: leer("senado_detalle_pdly_inicial.html"), 10116: leer("senado_detalle_pdly_avanzado.html") };
  const paginas = { "POST https://leyes.senado.gov.co/api/search_pdly.php": null };
  for (const item of crudo.data) {
    const nuevo = estados[item.numero_senado];
    const antes = item.estado;
    if (nuevo) item.estado = nuevo;
    // El detalle del portal repite el estado del listado: se reescribe igual para que ambos digan lo mismo.
    paginas[`https://leyes.senado.gov.co/api/get_detalle_pdly.php?id=${item.id}`] = nuevo
      ? detallePlano[item.id].replace(`${antes} <`, `${nuevo} <`)
      : detallePlano[item.id];
  }
  paginas["POST https://leyes.senado.gov.co/api/search_pdly.php"] = JSON.stringify(crudo);
  const fetcher = new FetcherFalso(paginas);
  const fuente = new FuenteSenado(cargarConfig(path.join(DIR_CONFIG_REAL, "senado.yaml")), fetcher, { ahora });
  const detalles = () => fetcher.pedidas.filter((u) => u.includes("get_detalle")).length;
  return { fuente, fetcher, detalles };
}

test("un proyecto ya cargado que el portal archiva o retira se actualiza una última vez, con etapas distintas (T-02)", async () => {
  const db = await baseEnMemoria();
  await ejecutarFuente(db, portalDosProyectos().fuente, { ...opciones, baseline: true });
  const etapas = async () => Object.fromEntries((await db.todas("SELECT numero, etapa, estado_actual FROM proyecto")).map((p) => [p.numero, p.etapa]));
  assert.deepEqual(await etapas(), { "298/26": "radicado", "193/26": "aprobado_primer_debate" });

  // El portal archiva el 193/26 y el autor retira el 298/26: son dos acciones distintas.
  const cerrado = portalDosProyectos({ "193/26": "ARCHIVADO", "298/26": "ARCHIVADO POR RETIRO DEL AUTOR" });
  const r = await ejecutarFuente(db, cerrado.fuente, { ...opciones, baseline: false });
  assert.deepEqual(await etapas(), { "298/26": "retirado", "193/26": "archivado" });
  assert.equal(r.vistos, 2);
  assert.equal((await db.todas("SELECT id FROM cambio_proyecto")).length >= 2, true); // quedan como cambios del día

  // Ya cerrados, las vueltas siguientes no vuelven a pedir su detalle (siguen fuera del alcance «en trámite»).
  const otra = portalDosProyectos({ "193/26": "ARCHIVADO", "298/26": "ARCHIVADO POR RETIRO DEL AUTOR" });
  const r2 = await ejecutarFuente(db, otra.fuente, { ...opciones, baseline: false });
  assert.equal(otra.detalles(), 0);
  assert.equal(r2.vistos, 0);
  await db.cerrar();
});

test("un proyecto que nunca se cargó y llega ya cerrado sigue fuera del alcance «en trámite»", async () => {
  const db = await baseEnMemoria();
  const cerrado = portalDosProyectos({ "193/26": "ARCHIVADO", "298/26": "ARCHIVADO POR RETIRO DEL AUTOR" });
  const r = await ejecutarFuente(db, cerrado.fuente, { ...opciones, baseline: true });
  assert.equal(r.vistos, 0);
  assert.equal(cerrado.detalles(), 0);
  assert.equal((await db.todas("SELECT id FROM proyecto")).length, 0);
  await db.cerrar();
});
