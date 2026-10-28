// Agenda de la Cámara (raspador/agenda_camara.mjs) contra capturas reales recortadas del 28-oct-2026
// (pruebas/fixtures/real/2026-10-28, ver su MANIFIESTO.json). Donde la captura no trae el caso (cancelada, fecha mal
// digitada, madrugada) la prueba parte de un evento REAL y le cambia un campo en memoria: se dice en cada prueba.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { upsertProyecto, upsertSesion } from "../datos/etl.mjs";
import { crearEjecucion } from "../datos/ejecuciones.mjs";
import { FuenteNoDisponible } from "../raspador/fetcher.mjs";
import {
  estadoDelEvento, extraerNumerosProyecto, fechasDelTitulo, leerAgendaCamara, nombreComisionAgenda, parsearEventosAgenda, urlComisionesEvento, urlEventos,
} from "../raspador/agenda_camara.mjs";
import { FuenteCamara } from "../raspador/lectores.mjs";
import { registroProyecto } from "../raspador/modelos.mjs";
import { cargarConfig } from "../raspador/portal.mjs";
import { DIR_CONFIG_REAL, FetcherFalso, baseEnMemoria } from "./ayudas.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const FX = path.join(AQUI, "fixtures", "real", "2026-10-28");
const leer = (n) => fs.readFileSync(path.join(FX, n), "utf8");
const eventos = () => JSON.parse(leer("camara_agenda_eventos.json"));
const comisiones = () => JSON.parse(leer("camara_agenda_comisiones.json"));
const AHORA = new Date("2026-10-28T15:00:00Z"); // 10:00 en Bogotá
const evento = (id) => structuredClone(eventos().find((e) => e.id === id));
const parsear = (evs, extra = {}) => parsearEventosAgenda(evs, { terminosComision: comisiones(), ...extra });
const motivos = (r) => Object.fromEntries(r.omitidas.map((o) => [o.id, o.motivo]));

// ------------------------------------------------------------------------------------------ proyectos
test("extraerNumerosProyecto: el formato del listado de la Cámara («041/2026C»)", () => {
  assert.deepEqual(extraerNumerosProyecto("Audiencia Pública – P.L. 349/26 Cámara – Bogotá D.C."), ["349/2026C"]);
  assert.deepEqual(extraerNumerosProyecto("Audiencia Pública – P.A.L. 022/26 Cámara – Bogotá D.C."), ["022/2026C"]);
  assert.deepEqual(
    extraerNumerosProyecto("Audiencia Pública – P.L.E. 041/26 Cámara acum P.L.E. 055/26 C, P.L.E. 263/26 C P.L.E. 358/26 C– CALI"),
    ["041/2026C", "055/2026C", "263/2026C", "358/2026C"],
  );
  assert.deepEqual(extraerNumerosProyecto("Audiencia Pública P.L.E. 041/2026 C Acum P.L.E. 055/2026 C– Barrancabermeja"), ["041/2026C", "055/2026C"]);
  assert.deepEqual(extraerNumerosProyecto("AUDIENCIA PÚBLICA «Proyecto de Ley No. 422 de 2026 Cámara por la cual se decreta el presupuesto»"), ["422/2026C"]);
  assert.deepEqual(extraerNumerosProyecto("ORDEN DEL DIA – MARTES 13 DE OCTUBRE – PL 010 y 575 de 2026"), ["010/2026C", "575/2026C"]);
});

test("extraerNumerosProyecto: no inventa números (Senado, sin año, palabras sueltas, fechas)", () => {
  assert.deepEqual(extraerNumerosProyecto("Audiencia P.L. 123/26 Senado"), []);
  assert.deepEqual(extraerNumerosProyecto("Orden del día (2026.10.27) martes 27 de octubre 2026 Vot pls"), []);
  assert.deepEqual(extraerNumerosProyecto("Orden del Día Plenaria (28/10/2026)"), []);
  assert.deepEqual(extraerNumerosProyecto("Radicación PL Magistrados"), []);
  assert.deepEqual(extraerNumerosProyecto(""), []);
});

test("fechasDelTitulo lee fechas completas con año", () => {
  assert.deepEqual(fechasDelTitulo("Orden del Día Plenaria (28/10/2026)"), ["2026-10-28"]);
  assert.deepEqual(fechasDelTitulo("ORDEN DEL DIA 28 DE OCTUBRE DE 2026"), ["2026-10-28"]);
  assert.deepEqual(fechasDelTitulo("Orden del día – Octubre 28 de 2026"), []); // «Octubre 28 de 2026» no es el orden habitual: no se interpreta
  assert.deepEqual(fechasDelTitulo("Audiencia Pública – P.L. 349/26 Cámara"), []);
});

// ------------------------------------------------------------------------------------------ comisión y estado
test("nombre canónico de la comisión: igual al del listado (comisiones_pack)", () => {
  assert.equal(nombreComisionAgenda("comision-primera", "Comisión Primera"), "Comisión Primera Constitucional Permanente");
  assert.equal(nombreComisionAgenda("comision-septima", "Comisión Séptima"), "Comisión Séptima Constitucional Permanente");
  assert.equal(nombreComisionAgenda("comision-legal-de-cuentas", "Comisión legal de cuentas"), "Comisión Legal de Cuentas");
  assert.equal(nombreComisionAgenda("comision-legal-de-paz-y-posconflicto", "COMISION LEGAL DE PAZ Y POSCONFLICTO"), "Comisión Legal de Paz y Posconflicto");
  assert.equal(nombreComisionAgenda("comision-legal-paz-postconflicto", "Comisión legal de Paz y Posconflicto"), "Comisión Legal de Paz y Posconflicto");
  assert.equal(nombreComisionAgenda("salon-eliptico", "Salón Elíptico"), null);
  assert.equal(nombreComisionAgenda("secretaria-general", "Secretaría General"), null);
  assert.equal(nombreComisionAgenda("comision-accidental-x", ""), null);
});

test("estadoDelEvento: cancelado > aplazado > programado/vigente; sin término, vigente", () => {
  const c = (...x) => ({ class_list: x.map((s) => `evento-estado-${s}`) });
  assert.equal(estadoDelEvento(c("vigente")), "vigente");
  assert.equal(estadoDelEvento(c("programado", "vigente")), "vigente");
  assert.equal(estadoDelEvento(c("programado")), "programado");
  assert.equal(estadoDelEvento(c("aplazado", "vigente")), "aplazado");
  assert.equal(estadoDelEvento(c("cancelado", "aplazado")), "cancelado");
  assert.equal(estadoDelEvento({ class_list: [] }), "vigente");
});

// ------------------------------------------------------------------------------------------ captura real
test("captura real: sesiones de comisión y plenaria con hora de Bogotá, comisión canónica y URL del orden del día", () => {
  const r = parsear(eventos(), { desde: "2026-10-27" });
  const sesiones = r.sesiones;
  assert.equal(sesiones.length, 15);
  assert.ok(sesiones.every((s) => s.camara === "camara" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00$/.test(s.fechaHora)));
  assert.deepEqual(sesiones.map((s) => s.fechaHora), [...sesiones.map((s) => s.fechaHora)].sort());

  const plenaria = sesiones.find((s) => s.tipo === "Plenaria" && s.fechaHora === "2026-10-28T10:00:00");
  assert.equal(plenaria.comision, null);
  assert.equal(plenaria.ordenDelDiaUrl, "https://www.camara.gov.co/wp-content/uploads/2026/10/Plenaria-Orden-del-Dia-Proyectos-2026-10-28.pdf");

  const septima = sesiones.find((s) => s.comision === "Comisión Séptima Constitucional Permanente" && s.fechaHora.startsWith("2026-10-28"));
  assert.equal(septima.fechaHora, "2026-10-28T08:00:00"); // «se reprograma para las 8:00 a.m.» y el campo ya trae las 8
  assert.match(septima.ordenDelDiaUrl, /ORDEN-DEL-DIA-octubre-28-de-2026\.pdf$/);

  const accidental = sesiones.find((s) => /Accidental Bicameral/.test(s.comision));
  assert.match(accidental.comision, /^Comisión Accidental Bicameral para el Seguimiento/);
  assert.equal(sesiones.find((s) => s.comision === "Comisión Legal de Cuentas").fechaHora, "2026-10-28T07:00:00");
  assert.equal(sesiones.find((s) => s.tipo === "Debate de control político").comision, "Comisión Legal para la Equidad de la Mujer");
});

test("captura real: la circular no es el orden del día y el lugar sale del título cuando lo trae", () => {
  const cuarta = parsear(eventos()).sesiones.find((s) => s.comision === "Comisión Cuarta Constitucional Permanente");
  assert.equal(cuarta.fechaHora, "2026-10-28T09:00:00"); // «CIRCULAR MODIFICACIÓN HORA … Hora: 09:00 a.m.»
  assert.match(cuarta.ordenDelDiaUrl, /ORDEN-DEL-DIA-28-DE-OCTUBRE-2026-\.pdf$/);
  assert.doesNotMatch(cuarta.ordenDelDiaUrl, /CIRCULAR/i);
  assert.equal(cuarta.lugar, "Recinto Salón Elíptico del Capitolio Nacional");
});

test("captura real: audiencias públicas traen los proyectos del título, con el formato del listado", () => {
  const aud = parsear(eventos()).sesiones.filter((s) => s.tipo === "Audiencia pública");
  assert.equal(aud.length, 4); // 244707 (26-oct) incluida: sin «desde»
  const porFecha = Object.fromEntries(aud.map((s) => [s.fechaHora, s.proyectosNumeros]));
  assert.deepEqual(porFecha["2026-10-29T08:00:00"], ["349/2026C"]);
  assert.deepEqual(porFecha["2026-10-29T14:00:00"], ["022/2026C"]);
  assert.deepEqual(porFecha["2026-10-30T08:00:00"], ["041/2026C", "055/2026C", "263/2026C", "358/2026C"]);
  assert.deepEqual(porFecha["2026-10-26T15:00:00"], ["124/2026C"]);
  assert.ok(aud.every((s) => s.comision === "Comisión Primera Constitucional Permanente"));
  // Las órdenes del día de comisión y de plenaria NO traen proyectos en el título: la lista queda vacía.
  const ordenes = parsear(eventos()).sesiones.filter((s) => s.tipo !== "Audiencia pública");
  assert.ok(ordenes.every((s) => s.proyectosNumeros.length === 0));
});

test("captura real: se omiten, con motivo, lo aplazado, las agendas semanales, las reservas de salón y lo que no es sesión", () => {
  const r = parsear(eventos(), { desde: "2026-10-27" });
  const m = motivos(r);
  assert.equal(m[244862], "aplazada"); // Comisión Sexta, orden del día del 28-oct, término «aplazado»
  assert.equal(m[244753], "agenda_semanal");
  assert.equal(m[244711], "no_es_sesion"); // «AGENDA LEGISLATIVA COMISIÓN II DEL 26 AL 30 DE OCTUBRE» (tipo «eventos»)
  assert.equal(m[244817], "no_es_sesion"); // Capacitación en el Salón Luis Carlos Galán
  assert.equal(m[244801], "no_es_sesion"); // «Audiencia Pública» en el Salón Elíptico, tipo «eventos», sin comisión
  assert.equal(m[244793], "no_es_sesion"); // «Sesión Comisión de Paz» en el Salón Boyacá
  assert.equal(m[244905], "no_es_sesion");
  assert.equal(m[244846], "no_es_sesion"); // reunión de coordinadores y ponentes (sin tipo)
  assert.equal(m[244553], "no_es_sesion"); // inscripción a la audiencia (sin tipo)
  assert.equal(m[244707], "pasada");
  assert.ok(!r.sesiones.some((s) => s.comision === "Comisión Sexta Constitucional Permanente" && s.fechaHora === "2026-10-28T08:00:00"));
  assert.deepEqual(r.advertencias, []);
});

test("captura real: un evento sin término de estado se trata como vigente", () => {
  const septima27 = parsear(eventos()).sesiones.find((s) => s.comision === "Comisión Séptima Constitucional Permanente" && s.fechaHora === "2026-10-27T10:00:00");
  assert.ok(septima27); // 244576: «se reprograma para las 10:00 a.m.», sin evento-estado
});

// ------------------------------------------------------------------------------------------ casos derivados (un evento real con un campo cambiado)
test("derivado: cancelada por el término de estado o por la palabra CANCELADA en el título", () => {
  const a = evento(244866);
  a.class_list = a.class_list.filter((c) => c !== "evento-estado-vigente").concat("evento-estado-cancelado");
  const b = evento(244876);
  b.title.rendered = "C3 – ORDEN DEL DÍA SESIÓN CONJUNTA 28 DE OCTUBRE DE 2026 -CANCELADA";
  const r = parsear([a, b]);
  assert.equal(r.sesiones.length, 0);
  assert.deepEqual(motivos(r), { [a.id]: "cancelada", [b.id]: "cancelada" });
  assert.equal(r.omitidas[0].comision, "Comisión Segunda Constitucional Permanente"); // se informa cuál fue
});

test("derivado: fecha del título distinta de la del campo (año mal digitado) y hora de madrugada se omiten con advertencia", () => {
  const a = evento(244871);
  a.meta.evento_datetime_start = "2025-10-28T08:00"; // en la fuente real hubo un «2025-10-20» para un orden del día de 2026
  const b = evento(244901);
  b.meta.evento_datetime_start = "2026-10-28T00:10"; // y una plenaria con inicio a las 00:10
  const r = parsear([a, b]);
  assert.equal(r.sesiones.length, 0);
  assert.deepEqual(motivos(r), { [a.id]: "fecha_incoherente", [b.id]: "hora_implausible" });
  assert.equal(r.advertencias.length, 2);
});

test("derivado: fecha ausente o ilegible, y estructura distinta de la esperada", () => {
  const a = evento(244871);
  a.meta.evento_datetime_start = "";
  assert.deepEqual(motivos(parsear([a])), { [a.id]: "fecha_invalida" });
  const r = parsear([{ id: 1, title: { rendered: "x" } }]);
  assert.equal(motivos(r)[1], "estructura");
  assert.equal(r.advertencias.length, 1);
  assert.throws(() => parsearEventosAgenda({ code: "rest_no_route" }), FuenteNoDisponible);
});

test("derivado: dos eventos de la misma sesión (orden del día y su circular) se funden en una", () => {
  const a = evento(244876);
  const b = evento(244876);
  b.id = 999;
  b.title.rendered = "C3 – CIRCULAR orden del día sesión conjunta 28 de octubre de 2026";
  b.content.rendered = b.content.rendered.replace(/ORDEN-DEL-DIA-ANUNCIO-28-DE-OCTUBRE\.pdf/g, "CIRCULAR-otra.pdf");
  const r = parsear([b, a]);
  assert.equal(r.sesiones.length, 1);
  assert.equal(motivos(r)[999] ?? motivos(r)[a.id], "duplicada");
});

test("derivado: un proyecto en el título de una orden del día de comisión llega a proyectosNumeros", () => {
  const a = evento(244866);
  a.title.rendered = "COMISION II ORDEN DEL DIA MIERCOLES 28 DE OCTUBRE DE 2026 – PL 010 y 575 de 2026";
  assert.deepEqual(parsear([a]).sesiones[0].proyectosNumeros, ["010/2026C", "575/2026C"]);
});

// ------------------------------------------------------------------------------------------ lectura con el Fetcher
function fetcherCamara({ eventosTxt = leer("camara_agenda_eventos.json"), extra = {} } = {}) {
  return new FetcherFalso({
    [urlComisionesEvento()]: leer("camara_agenda_comisiones.json"),
    [urlEventos({ desdePublicacion: "2026-10-21" })]: eventosTxt,
    ...extra,
  });
}

test("leerAgendaCamara: 2 solicitudes GET (comisiones + una página de eventos) y la misma lista que el parseo directo", async () => {
  const f = fetcherCamara();
  const r = await leerAgendaCamara(f, { ahora: AHORA, diasAtras: 7 });
  assert.equal(r.solicitudes, 2);
  assert.equal(r.eventosLeidos, 25);
  assert.equal(f.pedidas.length, 2);
  assert.ok(f.pedidas[1].startsWith("https://www.camara.gov.co/wp-json/wp/v2/evento?per_page=100&page=1&orderby=date&order=desc&after=2026-10-21T00:00:00&_fields="));
  assert.deepEqual(r.sesiones, parsear(eventos(), { desde: "2026-10-27" }).sesiones);
  assert.ok(!f.posts); // nada de POST
});

test("leerAgendaCamara: pagina mientras la página venga llena y tolera el 400 de «página inexistente» de WordPress", async () => {
  const evs = eventos();
  const pagina1 = JSON.stringify(evs.slice(0, 5));
  const f = new FetcherFalso({
    [urlComisionesEvento()]: leer("camara_agenda_comisiones.json"),
    [urlEventos({ desdePublicacion: "2026-10-21", porPagina: 5 })]: pagina1,
    [urlEventos({ desdePublicacion: "2026-10-21", porPagina: 5, pagina: 2 })]: new FuenteNoDisponible("HTTP 400 en x"),
  });
  const r = await leerAgendaCamara(f, { ahora: AHORA, diasAtras: 7, porPagina: 5 });
  assert.equal(r.eventosLeidos, 5);
  assert.equal(r.solicitudes, 2);
});

test("leerAgendaCamara: si la fuente cambia (no es JSON, no es lista, bloqueo) falla de forma visible", async () => {
  await assert.rejects(leerAgendaCamara(fetcherCamara({ eventosTxt: "<html>Acceso denegado</html>" }), { ahora: AHORA, diasAtras: 7 }), FuenteNoDisponible);
  await assert.rejects(
    leerAgendaCamara(fetcherCamara({ eventosTxt: JSON.stringify({ code: "rest_no_route", message: "x" }) }), { ahora: AHORA, diasAtras: 7 }),
    /no devolvió una lista/,
  );
  const bloqueado = new FetcherFalso({ [urlComisionesEvento()]: new FuenteNoDisponible("HTTP 403 en x") });
  await assert.rejects(leerAgendaCamara(bloqueado, { ahora: AHORA }), /403/); // no se esquiva
  assert.equal(bloqueado.pedidas.length, 1);
});

// ------------------------------------------------------------------------------------------ ETL
test("las sesiones de la captura entran por upsertSesion y enlazan los proyectos ya cargados", async () => {
  const db = await baseEnMemoria();
  const ejecucionId = await crearEjecucion(db, { objetivo: "proyectos", disparador: "programado", estado: "en_curso" });
  // Proyecto de la Cámara con el MISMO formato de número que usa el listado.
  const p = registroProyecto({
    camara: "camara", numero: "349/2026C", titulo: "Proyecto de prueba", comision: "Comisión Primera Constitucional Permanente",
    estado: "Trámite en Comisión", estadoCodigo: "primer_debate", legislatura: "2026-2027", fechaRadicacion: "2026-09-02",
    urlFuente: "https://www.camara.gov.co/p/", urlDetalle: "https://www.camara.gov.co/p/",
  });
  await db.transaccion((tx) => upsertProyecto(tx, p, { ejecucionId, origen: "programada" }));

  const { sesiones } = parsear(eventos(), { desde: "2026-10-27" });
  for (const s of sesiones) await db.transaccion((tx) => upsertSesion(tx, s));
  const filas = await db.todas("SELECT tipo, fecha_hora, orden_del_dia_url FROM sesion ORDER BY fecha_hora");
  assert.equal(filas.length, sesiones.length);
  assert.equal(filas.filter((f) => f.tipo === "plenaria").length, 2);
  assert.ok(filas.every((f) => f.orden_del_dia_url));
  assert.equal((await db.todas("SELECT proyecto_id FROM sesion_proyecto")).length, 1); // 349/2026C; el resto aún no está cargado
  const comisiones = (await db.todas("SELECT nombre, tipo FROM comision WHERE corporacion = 'camara'")).map((c) => c.nombre);
  assert.ok(comisiones.includes("Comisión Primera Constitucional Permanente"));
  assert.ok(comisiones.includes("Comisión Legal de Cuentas"));

  // Volver a cargar no duplica.
  for (const s of sesiones) await db.transaccion((tx) => upsertSesion(tx, s));
  assert.equal((await db.todas("SELECT id FROM sesion")).length, sesiones.length);
  await db.cerrar?.();
});

// ------------------------------------------------------------------------------------------ conexión con FuenteCamara
test("las líneas de conexión propuestas para FuenteCamara.agenda() funcionan con la fuente real de pruebas", async () => {
  const f = fetcherCamara({ extra: { [urlEventos({ desdePublicacion: "2026-10-14" })]: leer("camara_agenda_eventos.json") } });
  const fuente = new FuenteCamara(cargarConfig(path.join(DIR_CONFIG_REAL, "camara.yaml")), f, { ahora: () => AHORA });
  // Lo que iría dentro de `async agenda()` (valores por defecto: 14 días de publicación hacia atrás, 1 día de sesiones pasadas).
  fuente.agenda = async function agenda() {
    const r = await leerAgendaCamara(this.fetcher, { baseUrl: this.baseUrl, ahora: this._ahora() });
    return r.sesiones;
  };
  const sesiones = await fuente.agenda();
  assert.equal(sesiones.length, 15); // desde el 27-oct (ayer): las mismas 15 del parseo directo con desde=2026-10-27
  assert.ok(sesiones.every((s) => s.camara === "camara"));
});
