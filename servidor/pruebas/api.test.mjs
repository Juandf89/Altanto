import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { upsertProyecto, upsertSesion } from "../datos/etl.mjs";
import { crearEjecucion } from "../datos/ejecuciones.mjs";
import { jsonDe } from "../datos/util.mjs";
import { FuenteNoDisponible, NoEncontrado } from "../raspador/fetcher.mjs";
import { registroDocumento, registroHito, registroProyecto, registroSesion, registroVotacion } from "../raspador/modelos.mjs";
import { generarYGuardar } from "../resumen.mjs";
import { hoyBogota, sumarDias } from "../tiempo.mjs";
import { detalle, fuenteSenado, iniciarApp } from "./ayudas.mjs";

const F = "2026-10-14";
const URL_DETALLE = "https://www.senado.gov.co/proyectos-de-ley/001%2F2026";
const CUERPO = { corporacion: "senado", tipo: "proyecto_ley", numero: "001/2026", periodoLegislativo: "2026-2027" };

function proyecto(numero, titulo, { camara = "senado", estado = "Radicado", codigo = "radicado", comision = "Comisión Séptima", ...extra } = {}) {
  return registroProyecto({
    camara, numero, titulo, estado, estadoCodigo: codigo, comision, urlFuente: `https://x.test/${numero}`,
    fechaRadicacion: F, legislatura: "2026-2027", ...extra,
  });
}

async function cargar(db, reg, origen = "programada") {
  const ejecucionId = await crearEjecucion(db, { objetivo: "proyectos", disparador: "programado", estado: "completada" });
  return (await db.transaccion((tx) => upsertProyecto(tx, reg, { ejecucionId, origen }))).proyectoId;
}

/** Los mismos datos que la fixture `datos` del backend Python. */
async function sembrar(h) {
  const ids = {};
  ids.uno = await cargar(
    h.db,
    proyecto("001/2026", "Teletrabajo rural", {
      autores: ["H.S. Ana Pérez"],
      hitos: [registroHito({ tipo: "Radicación", fecha: F, descripcion: "Radicado" })],
      votaciones: [registroVotacion({ instancia: "Comisión Séptima", fecha: F, aFavor: 12, enContra: 3, resultado: "Aprobado" })],
      documentos: [registroDocumento({ url: "https://x.test/t.pdf", titulo: "Texto radicado", tipo: "texto" })],
    }),
  );
  ids.dos = await cargar(h.db, proyecto("002/2025", "Reforma tributaria territorial", { camara: "camara", comision: "Comisión Tercera", fechaRadicacion: "2025-08-01", legislatura: "2025-2026", estado: "Archivado", codigo: "archivado" }));
  await h.db.transaccion((tx) =>
    upsertSesion(tx, registroSesion({ camara: "senado", tipo: "comisión", comision: "Comisión Séptima", fechaHora: `${sumarDias(hoyBogota(), 2)}T09:00:00`, proyectosNumeros: ["001/2026"] }), { baseline: false }),
  );
  await h.db.ejecutar("UPDATE documento SET texto_extraido = ?", ["El presente proyecto regula el teletrabajo en zonas rurales"]);
  await generarYGuardar(h.db, hoyBogota());
  return ids;
}

async function conDatos(opciones, prueba) {
  const h = await iniciarApp(opciones);
  try {
    await prueba(h, await sembrar(h));
  } finally {
    await h.cerrar();
  }
}

// ------------------------------------------------------------------------------------------------ consulta
test("búsqueda y filtros", () =>
  conDatos({}, async (h, ids) => {
    const r = (await h.pedir("/v1/proyectos")).json;
    assert.deepEqual(r.meta, { pagina: 1, tamanoPagina: 25, total: 2 });
    assert.equal(r.data[0].numero, "001/2026");
    assert.equal(r.data[0].corporacionOrigen, "senado");
    assert.equal((await h.pedir("/v1/proyectos?q=tributaria")).json.meta.total, 1);
    assert.equal((await h.pedir("/v1/proyectos?q=zonas%20rurales")).json.data[0].id, ids.uno); // texto del documento
    assert.equal((await h.pedir("/v1/proyectos?corporacion=camara")).json.data[0].numero, "002/2025");
    assert.equal((await h.pedir("/v1/proyectos?numero=001")).json.meta.total, 1);
    assert.equal((await h.pedir("/v1/proyectos?radicadoDesde=2026-01-01")).json.meta.total, 1);
    assert.equal((await h.pedir("/v1/proyectos?radicadoHasta=2025-12-31")).json.meta.total, 1);
    assert.equal((await h.pedir("/v1/proyectos?tipo=proyecto_acto_legislativo")).json.meta.total, 0);
    assert.equal((await h.pedir("/v1/proyectos?q=%25%25")).json.meta.total, 0); // el % no actúa como comodín
    const pag = (await h.pedir("/v1/proyectos?tamanoPagina=1&pagina=2")).json;
    assert.equal(pag.data[0].numero, "002/2025");
    assert.equal(pag.meta.total, 2);
    const comisiones = (await h.pedir("/v1/comisiones")).json;
    const tercera = comisiones.find((c) => c.nombre.includes("Tercera")).id;
    assert.equal((await h.pedir(`/v1/proyectos?comisionId=${tercera}`)).json.meta.total, 1);
  }));

test("los parámetros inválidos son problem+json", () =>
  conDatos({}, async (h) => {
    for (const url of ["/v1/proyectos?tamanoPagina=500", "/v1/proyectos?corporacion=otra", "/v1/proyectos?q=a", "/v1/proyectos?radicadoDesde=ayer", "/v1/proyectos?pagina=0"]) {
      const r = await h.pedir(url);
      assert.equal(r.status, 422, url);
      assert.match(r.cabeceras.get("content-type"), /^application\/problem\+json/);
      assert.equal(r.json.status, 422);
      assert.ok(r.json.title);
    }
    const nf = await h.pedir("/v1/proyectos/no-existe");
    assert.equal(nf.status, 404);
    assert.equal(nf.json.status, 404);
    assert.match(nf.json.detail, /captura/);
  }));

test("detalle, estado, documentos e hitos", () =>
  conDatos({}, async (h, ids) => {
    const d = (await h.pedir(`/v1/proyectos/${ids.uno}`)).json;
    assert.equal(d.titulo, "Teletrabajo rural");
    assert.equal(d.comision, "Comisión Séptima");
    assert.equal(d.periodoLegislativo, "2026-2027");
    assert.equal(d.origenUltimaCaptura, "programada");
    assert.ok(d.ultimaCapturaAt.endsWith("-05:00"));
    assert.deepEqual(d.participantes, [{ nombre: "H.S. Ana Pérez", tipo: "congresista", bancada: null, rol: "autor" }]);
    const estado = (await h.pedir(`/v1/proyectos/${ids.uno}/estado`)).json;
    assert.equal(estado.estadoActual, "Radicado");
    assert.equal(estado.objeto, null); // sin objeto leído (o vacío en el portal) la API dice null, no ""
    await h.db.ejecutar("UPDATE proyecto SET objeto = ? WHERE id = ?", ["Regular el teletrabajo en zonas rurales.", ids.uno]);
    assert.equal((await h.pedir(`/v1/proyectos/${ids.uno}/estado`)).json.objeto, "Regular el teletrabajo en zonas rurales.");
    await h.db.ejecutar("UPDATE proyecto SET objeto = '' WHERE id = ?", [ids.uno]);
    assert.equal((await h.pedir(`/v1/proyectos/${ids.uno}/estado`)).json.objeto, null);
    const docs = (await h.pedir(`/v1/proyectos/${ids.uno}/documentos`)).json;
    assert.equal(docs.length, 1);
    assert.equal(docs[0].urlDescarga, null); // los documentos no se guardan como archivo (D14-8)
    assert.equal(docs[0].urlOrigen, "https://x.test/t.pdf");
    const hitos = (await h.pedir(`/v1/proyectos/${ids.uno}/hitos`)).json;
    assert.equal(Object.fromEntries(hitos.map((x) => [x.tipo, x.descripcion])).radicacion, "Radicado");
    const aprob = (await h.pedir(`/v1/proyectos/${ids.uno}/hitos?tipo=aprobacion_comision`)).json;
    assert.deepEqual(aprob[0].votacion, { resultado: "aprobado", votosFavor: 12, votosContra: 3 });
    assert.deepEqual((await h.pedir(`/v1/proyectos/${ids.uno}/hitos?tipo=sancion`)).json, []);
  }));

test("la exportación se habilita por fuente (D13-16)", async () => {
  // Por defecto (decisión del 26-oct) está habilitada para la Cámara y el Senado, con la atribución en una cabecera.
  await conDatos({}, async (h) => {
    const r = await h.pedir("/v1/proyectos/export");
    assert.equal(r.status, 200);
    assert.match(r.cabeceras.get("x-atribucion"), /Camara de Representantes y del Senado.*CC BY-SA 4\.0/);
    assert.equal((await h.pedir("/v1/proyectos/export?corporacion=camara")).status, 200);
  });
  // Con la variable vacía la exportación queda apagada (interruptor de emergencia)
  await conDatos({ env: { OL_FUENTES_CONDICIONES_REGISTRADAS: "" } }, async (h) => {
    assert.equal((await h.pedir("/v1/proyectos/export")).status, 403);
  });
  await conDatos({ env: { OL_FUENTES_CONDICIONES_REGISTRADAS: "senado" } }, async (h) => {
    assert.deepEqual((await h.pedir("/v1/proyectos/export")).json.map((p) => p.numero), ["001/2026"]);
    assert.equal((await h.pedir("/v1/proyectos/export?corporacion=camara")).status, 403);
    assert.equal((await h.pedir("/v1/proyectos/export?ano=2026")).json[0].corporacionOrigen, "senado");
    assert.match((await h.pedir("/v1/proyectos/export")).cabeceras.get("content-disposition"), /attachment/);
    assert.equal((await h.pedir("/v1/proyectos/export?formato=csv")).status, 422); // beta: solo JSON
  });
});

test("la agenda, el resumen diario, el estado de los datos y las comisiones", () =>
  conDatos({}, async (h, ids) => {
    const s = (await h.pedir("/v1/agenda/sesiones")).json;
    assert.equal(s.length, 1);
    assert.deepEqual(s[0].proyectoIds, [ids.uno]);
    assert.ok(s[0].fechaHora.endsWith("T09:00:00-05:00"));
    assert.equal(s[0].tipo, "comision");
    assert.equal(s[0].comision, "Comisión Séptima");
    assert.deepEqual((await h.pedir("/v1/agenda/sesiones?corporacion=camara")).json, []);
    assert.equal((await h.pedir(`/v1/agenda/sesiones?proyectoId=${ids.uno}`)).json[0].id, s[0].id);
    assert.equal((await h.pedir("/v1/agenda/sesiones?desde=2026-12-01&hasta=2026-11-01")).status, 422);

    const r = await h.pedir("/v1/resumen-diario");
    assert.equal(r.status, 200);
    assert.equal(r.json.schemaVersion, "1");
    assert.equal(r.json.fecha, hoyBogota());
    assert.deepEqual(r.json.cambios, []);
    assert.equal(r.json.sesionesNuevas.length, 1);
    assert.equal(r.json.sinNovedad, false);
    assert.equal(r.cabeceras.get("cache-control"), "public, max-age=300");
    assert.deepEqual((await h.pedir(`/v1/resumen-diario?fecha=${hoyBogota()}`)).json, r.json);
    assert.equal((await h.pedir("/v1/resumen-diario?fecha=2020-01-01")).status, 404);
    assert.equal((await h.pedir("/v1/resumen-diario?fecha=no-es-fecha")).status, 422);

    const e = (await h.pedir("/v1/estado-datos")).json;
    assert.deepEqual(Object.fromEntries(e.fuentes.map((f) => [f.fuente, f.proyectosEnBase])), { senado: 1, camara: 1 });
    assert.equal(e.ultimoResumenDiario, hoyBogota());
    assert.equal((await h.pedir("/v1/comisiones")).json.length, 2);
    assert.equal((await h.pedir("/v1/comisiones?corporacion=camara")).json.length, 1);
  }));

test("sin resumen diario la API responde 404", async () => {
  const h = await iniciarApp();
  try {
    assert.equal((await h.pedir("/v1/resumen-diario")).status, 404);
  } finally {
    await h.cerrar();
  }
});

// ----------------------------------------------------------------------- límite de solicitudes y registro de eventos
test("el límite por IP responde 429 con Retry-After y no limita la salud", () =>
  conDatos({ env: { OL_LIMITE_GENERAL: "3" } }, async (h) => {
    const codigos = [];
    for (let i = 0; i < 5; i += 1) codigos.push((await h.pedir("/v1/proyectos")).status);
    assert.deepEqual(codigos, [200, 200, 200, 429, 429]);
    const r = await h.pedir("/v1/proyectos");
    assert.ok(Number(r.cabeceras.get("retry-after")) >= 1);
    assert.match(r.cabeceras.get("content-type"), /^application\/problem\+json/);
    assert.equal((await h.pedir("/health")).status, 200); // el monitor externo no se limita
  }));

test("el límite es por IP y lo que el visitante escriba en X-Forwarded-For no lo evade", () =>
  conDatos({ env: { OL_LIMITE_GENERAL: "2" } }, async (h) => {
    let r;
    for (const falsa of ["1.1.1.1", "2.2.2.2", "3.3.3.3"]) {
      r = await h.pedir("/v1/proyectos", { cabeceras: { "X-Forwarded-For": `${falsa}, 203.0.113.7` } });
    }
    assert.equal(r.status, 429);
    assert.equal((await h.pedir("/v1/proyectos", { ip: "203.0.113.99" })).status, 200); // otra IP real
  }));

test("los límites son por alcance", () =>
  conDatos({ env: { OL_LIMITE_COSTOSO: "1", OL_FUENTES_CONDICIONES_REGISTRADAS: "senado" } }, async (h) => {
    assert.equal((await h.pedir("/v1/proyectos/export")).status, 200);
    assert.equal((await h.pedir("/v1/proyectos/export")).status, 429);
    assert.equal((await h.pedir("/v1/proyectos")).status, 200); // el alcance general no se afecta
  }));

test("el registro de eventos no guarda la cadena de consulta y guarda la IP del visitante", () =>
  conDatos({ env: { OL_LIMITE_GENERAL: "1" } }, async (h) => {
    await h.pedir("/v1/proyectos?q=busqueda-privada");
    await h.pedir("/v1/proyectos?q=otra"); // 429
    await h.pedir("/health");
    await new Promise((r) => setTimeout(r, 50)); // el registro se escribe al terminar la respuesta
    const eventos = await h.db.todas("SELECT accion, objeto, ip, resultado FROM registro_evento ORDER BY id");
    assert.deepEqual(eventos.map((e) => [e.accion, e.resultado]), [["GET /v1/proyectos", "ok 200"], ["GET /v1/proyectos", "limitado 429"]]);
    assert.ok(eventos.every((e) => e.ip === "203.0.113.7" && !e.objeto.includes("busqueda")));
  }));

// ------------------------------------------------------------------------------------- captura bajo demanda
function conPortal(paginas, env = {}) {
  const { fuente, fetcher } = fuenteSenado(paginas);
  return { opciones: { fuentes: { senado: fuente }, env }, fetcher };
}

test("una captura nueva responde 202 y su estado se consulta", async () => {
  const { opciones, fetcher } = conPortal({ [URL_DETALLE]: detalle("Título en el portal", "Radicado") });
  const h = await iniciarApp(opciones);
  try {
    const r = await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: CUERPO });
    assert.equal(r.status, 202);
    const ejecucion = r.json.ejecucionId;
    assert.equal(r.cabeceras.get("location"), `/v1/proyectos/captura/${ejecucion}`);
    await h.captura.esperar();
    const estado = (await h.pedir(r.cabeceras.get("location"))).json;
    assert.equal(estado.estado, "completada");
    assert.ok(estado.proyectoId);
    const p = (await h.pedir(`/v1/proyectos/${estado.proyectoId}`)).json;
    assert.equal(p.titulo, "Título en el portal");
    assert.equal(p.origenUltimaCaptura, "demanda");
    assert.equal((await h.db.una("SELECT linea_base_programada AS b FROM proyecto")).b, null); // no toca la línea base (H-35)
    assert.equal(fetcher.pedidas.length, 1);
  } finally {
    await h.cerrar();
  }
});

test("una captura vigente devuelve lo guardado sin ir al portal", async () => {
  const { opciones, fetcher } = conPortal({ [URL_DETALLE]: detalle("Visto en el portal", "Radicado") });
  const h = await iniciarApp(opciones);
  try {
    await cargar(h.db, proyecto("001/2026", "Cargado por la tarea programada"));
    const r = await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: CUERPO });
    assert.equal(r.status, 200);
    assert.equal(r.json.titulo, "Cargado por la tarea programada");
    assert.deepEqual(fetcher.pedidas, []); // una captura no reemplaza datos recientes de la programada
  } finally {
    await h.cerrar();
  }
});

test("una captura vencida actualiza con origen demanda", async () => {
  const { opciones, fetcher } = conPortal({ [URL_DETALLE]: detalle("Visto en el portal", "Con ponencia") });
  const h = await iniciarApp(opciones);
  try {
    const pid = await cargar(h.db, proyecto("001/2026", "Cargado por la tarea programada"));
    await h.db.ejecutar("UPDATE proyecto SET ultima_captura_at = '2026-01-01 00:00:00.000000' WHERE id = ?", [pid]);
    const r = await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: CUERPO });
    assert.equal(r.status, 202);
    await h.captura.esperar();
    assert.equal(fetcher.pedidas.length, 1);
    const p = (await h.pedir(`/v1/proyectos/${pid}`)).json;
    assert.equal(p.estadoActual, "Con ponencia");
    assert.equal(p.origenUltimaCaptura, "demanda");
  } finally {
    await h.cerrar();
  }
});

test("errores de la captura: fuente, validación, portal caído y proyecto inexistente", async () => {
  const sin = await iniciarApp({ fuentes: {} });
  try {
    assert.equal((await sin.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: CUERPO })).status, 503);
    for (const malo of [{ ...CUERPO, periodoLegislativo: "2026" }, { ...CUERPO, corporacion: "otra" }, { ...CUERPO, numero: "" }, []]) {
      assert.equal((await sin.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: malo })).status, 422);
    }
    const roto = await sin.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: "{no es json" });
    assert.equal(roto.status, 400);
    assert.match(roto.cabeceras.get("content-type"), /problem\+json/);
  } finally {
    await sin.cerrar();
  }

  const caido = conPortal({ [URL_DETALLE]: new FuenteNoDisponible("caído") });
  const h2 = await iniciarApp(caido.opciones);
  try {
    const ej = (await h2.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: CUERPO })).json.ejecucionId;
    await h2.captura.esperar();
    const estado = (await h2.pedir(`/v1/proyectos/captura/${ej}`)).json;
    assert.equal(estado.estado, "fallida");
    assert.match(estado.mensaje, /no respondió/);
    assert.ok(!estado.mensaje.includes("caído"));
  } finally {
    await h2.cerrar();
  }

  const vacio = conPortal({});
  const h3 = await iniciarApp(vacio.opciones);
  try {
    const ej = (await h3.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: CUERPO })).json.ejecucionId;
    await h3.captura.esperar();
    const estado = (await h3.pedir(`/v1/proyectos/captura/${ej}`)).json;
    assert.equal(estado.estado, "fallida");
    assert.match(estado.mensaje, /no tiene un proyecto/);
    assert.equal((await h3.pedir("/v1/proyectos/captura/no-existe")).status, 404);
  } finally {
    await h3.cerrar();
  }
});

test("con la cola llena la captura responde 503 con Retry-After y se libera al terminar", async () => {
  let liberar;
  const bloqueada = new Promise((r) => {
    liberar = r;
  });
  const { fuente } = fuenteSenado({});
  fuente.fetcher = { get: () => bloqueada.then(() => Promise.reject(new NoEncontrado("404"))) };
  const h = await iniciarApp({ fuentes: { senado: fuente }, env: { OL_CAPTURA_MAX_EN_COLA: "1" } });
  try {
    const primera = await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: CUERPO });
    assert.equal(primera.status, 202);
    const segunda = await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: { ...CUERPO, numero: "2/2026" } });
    assert.equal(segunda.status, 503);
    assert.equal(segunda.cabeceras.get("retry-after"), "10");
    // la misma captura en curso devuelve la misma ejecución en lugar de crear otra
    const repetida = await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: CUERPO });
    assert.equal(repetida.json.ejecucionId, primera.json.ejecucionId);
    liberar();
    await h.captura.esperar();
    const tercera = await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: { ...CUERPO, numero: "3/2026" } });
    assert.equal(tercera.status, 202); // el cupo se liberó
    await h.captura.esperar();
  } finally {
    liberar();
    await h.cerrar();
  }
});

test("la captura tiene su propio límite", async () => {
  const h = await iniciarApp({ fuentes: conPortal({}).opciones.fuentes, env: { OL_LIMITE_CAPTURA: "1" } });
  try {
    await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: CUERPO });
    assert.equal((await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: { ...CUERPO, numero: "2/2026" } })).status, 429);
    await h.captura.esperar();
  } finally {
    await h.cerrar();
  }
});

test("una captura huérfana se marca fallida al arrancar", async () => {
  const h = await iniciarApp();
  try {
    const id = await crearEjecucion(h.db, { objetivo: "captura_proyecto", disparador: "demanda", estado: "en_curso" });
    assert.equal(await h.captura.recuperarHuerfanas(), 1);
    const e = await h.db.una("SELECT estado, parametros FROM ejecucion_scraping WHERE id = ?", [id]);
    assert.equal(e.estado, "fallida");
    assert.ok(jsonDe(e.parametros).mensaje);
  } finally {
    await h.cerrar();
  }
});

// --------------------------------------------------------------------------------------- salud y estructura
test("salud, rutas desconocidas y ninguna ruta de administración", async () => {
  const h = await iniciarApp();
  try {
    assert.deepEqual((await h.pedir("/health")).json, { status: "ok", db: true, cache: true });
    for (const ruta of ["/v1/admin", "/v1/login", "/v1/usuarios", "/v1/alertas/suscripciones", "/v1/documentos/x/archivo"]) {
      const r = await h.pedir(ruta);
      assert.equal(r.status, 404, ruta);
      assert.match(r.cabeceras.get("content-type"), /problem\+json/);
    }
    const r = await h.pedir("/v1/proyectos");
    assert.equal(r.cabeceras.get("cache-control"), "no-store"); // la CDN no debe cachear la API
    assert.equal(r.cabeceras.get("x-content-type-options"), "nosniff");
    assert.equal(r.cabeceras.get("x-powered-by"), null);
  } finally {
    await h.cerrar();
  }
});

test("sirve la web compilada con CSP, caché de assets y regreso a index.html, sin tapar /v1", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ol-public-"));
  fs.mkdirSync(path.join(dir, "assets"));
  fs.writeFileSync(path.join(dir, "index.html"), "<html><body>app</body></html>");
  fs.writeFileSync(path.join(dir, "assets", "a.js"), "console.log(1)");
  const h = await iniciarApp({ dirPublica: dir });
  try {
    const raiz = await h.pedir("/");
    assert.equal(raiz.status, 200);
    assert.match(raiz.texto, /app/);
    assert.match(raiz.cabeceras.get("content-security-policy"), /default-src 'self'/);
    assert.equal(raiz.cabeceras.get("cache-control"), "no-cache");
    const ruta = await h.pedir("/proyecto/abc"); // ruta del cliente
    assert.equal(ruta.status, 200);
    assert.match(ruta.texto, /app/);
    const activo = await h.pedir("/assets/a.js");
    assert.equal(activo.status, 200);
    assert.match(activo.cabeceras.get("cache-control"), /immutable/);
    assert.equal((await h.pedir("/v1/no-existe")).status, 404);
    assert.match((await h.pedir("/v1/no-existe")).cabeceras.get("content-type"), /problem\+json/);
  } finally {
    await h.cerrar();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------------------- calidad del dato
test("una fecha de radicación fuera de su periodo se conserva y se marca con una advertencia", () =>
  conDatos({}, async (h, ids) => {
    const raro = await cargar(h.db, proyecto("293/2026", "Fecha dudosa", { fechaRadicacion: "2025-11-26" }));
    const lista = (await h.pedir("/v1/proyectos?tamanoPagina=100")).json.data;
    const r = lista.find((p) => p.id === raro);
    assert.equal(r.fechaRadicacion, "2025-11-26");
    assert.deepEqual(r.advertencias.map((a) => a.codigo), ["fecha_radicacion_fuera_del_periodo"]);
    assert.ok(r.advertencias[0].mensaje.includes("2026-2027"));
    assert.equal(lista.find((p) => p.id === ids.uno).advertencias, undefined);
    assert.equal((await h.pedir(`/v1/proyectos/${raro}`)).json.advertencias.length, 1);
  }));
