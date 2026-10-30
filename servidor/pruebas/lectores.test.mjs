// Lectores reales (OL-102) contra capturas reales recortadas del 16-oct-2026 (pruebas/fixtures/real/2026-10-16).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { FuenteNoDisponible } from "../raspador/fetcher.mjs";
import { construirFuentes } from "../raspador/fuentes.mjs";
import { FuenteCamara, FuenteSenado, autoresSenado, nombreComisionSenado } from "../raspador/lectores.mjs";
import { cargarConfig } from "../raspador/portal.mjs";
import { ejecutarFuente } from "../tareas/programada.mjs";
import { DIR_CONFIG_REAL, FetcherFalso, baseEnMemoria, configPrueba } from "./ayudas.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const FX = path.join(AQUI, "fixtures", "real", "2026-10-16");
const leer = (n) => fs.readFileSync(path.join(FX, n), "utf8");
const ahora = () => new Date("2026-10-16T15:00:00Z");
const silencio = { error() {}, warn() {}, log() {} };

async function todos(fuente) {
  const paginas = [];
  for await (const p of fuente.listar()) paginas.push(p);
  return paginas;
}

// ------------------------------------------------------------------------------------------------ Cámara
const AJAX = "https://www.camara.gov.co/wp-admin/admin-ajax.php";
const LISTADO = "https://www.camara.gov.co/proyectos-de-ley/";

function paginaListadoCamara(nonce = "abc123") {
  const cat = JSON.parse(leer("camara_catalogos.json"));
  const opciones = cat.legislaturas.map((o) => `<option value="${o.valor}">${o.texto}</option>`).join("");
  return `<html><script>var PL_CFG = { AJAX_URL : "/wp-admin/admin-ajax.php", PL_NONCE : "${nonce}" };</script><select id="legislaturaField">${opciones}</select></html>`;
}

function camara(extra = {}) {
  const cfg = cargarConfig(path.join(DIR_CONFIG_REAL, "camara.yaml"));
  const crudo = JSON.parse(leer("camara_ajax_legislatura_p1.json"));
  const fetcher = new FetcherFalso({
    [LISTADO]: paginaListadoCamara(),
    [`POST ${AJAX}`]: (c) => {
      if (c.term) {
        const items = crudo.data.items.filter((i) => i.nro_camara === c.term);
        return JSON.stringify({ success: true, data: { items, total: items.length, total_pages: 1 } });
      }
      if (Number(c.page) === 1) return JSON.stringify(crudo);
      return JSON.stringify({ success: true, data: { items: [], total: 414, total_pages: 9 } });
    },
    "https://www.camara.gov.co/matricula-extraordinaria/": leer("camara_ficha_matricula-extraordinaria.html"),
    ...extra,
  });
  return { fuente: new FuenteCamara(cfg, fetcher, { ahora }), fetcher };
}

test("Cámara: el listado lee el nonce, resuelve la legislatura y envía el formulario que espera el portal", async () => {
  const { fuente, fetcher } = camara();
  const paginas = await todos(fuente);
  const p1 = fetcher.posts[0].campos;
  assert.equal(p1.action, "get_proyectos_ley_page");
  assert.equal(p1._ajax_nonce, "abc123");
  assert.equal(p1.legislatura, "20"); // 2026-2027 en el catálogo del formulario
  assert.equal(p1.per_page, 50);
  assert.equal(paginas[0].registros.length, 8);
  assert.deepEqual(paginas[0].problemas, []);
});

test("Cámara: campos del registro y estados del portal convertidos a etapa", async () => {
  const [p] = await todos(camara().fuente);
  const r = p.registros[0];
  assert.equal(r.numero, "447/2026C");
  assert.equal(r.tipoProyecto, "acto_legislativo");
  assert.equal(r.legislatura, "2026-2027");
  assert.equal(r.comision, "Comisión Primera Constitucional Permanente");
  assert.deepEqual(r.autores.slice(0, 2), ["Alejandra Gabriela Abasolo Gómez", "Alejandro Castillo Gaitán"]);
  assert.ok(r.autores.some((a) => a.startsWith("Ministro del Interior")));
  assert.equal(r.urlDetalle, "https://www.camara.gov.co/declaracion-publica-de-intereses-de-congresistas/");
  assert.equal(r.estadoCodigo, "primer_debate");
  assert.equal(r.enTramite, true);
  assert.equal(p.registros[1].comision, null);
  assert.equal(p.registros[6].tipoProyecto, "proyecto_de_ley");
});

test("Cámara: catálogo completo de estados del portal → etapa", () => {
  const { fuente } = camara();
  const esperado = {
    "Pendiente por designar ponentes": "radicado",
    "Trámite en Comisión": "primer_debate",
    "Pendiente ponencia primer debate": "primer_debate",
    "Debate de Comisión": "primer_debate",
    "Trámite en Plenaria": "segundo_debate",
    "Pendiente ponencia segundo debate": "segundo_debate",
    "Debate de Plenaria": "segundo_debate",
    "Debate de Sesión Conjunta": "segundo_debate",
    "Trámite en Senado": "aprobado_plenaria",
    "Trámite conciliación": "conciliacion",
    "Revisión corte constitucional": "aprobado_plenaria",
    "Trámite objeciones presidenciales": "aprobado_plenaria",
    "Sanción Presidencial": "aprobado_plenaria",
    Ley: "sancionado",
    "Acto Legislativo": "sancionado",
    Archivado: "archivado",
    Acumulado: "archivado",
    Retirado: "retirado",
    Otro: null,
    "Solicitud de Audiencia Pública": null,
  };
  for (const [estado, etapa] of Object.entries(esperado)) assert.equal(fuente.codigoEstado(estado), etapa, estado);
  // todo estado del catálogo real está contemplado (los que no tienen etapa se muestran con el texto del portal)
  const cat = JSON.parse(leer("camara_catalogos.json")).estados.map((e) => e.texto).filter((t) => t && !/^(todos|seleccion)/i.test(t));
  for (const t of cat) assert.ok(t in esperado, `estado sin contemplar: ${t}`);
});

test("Cámara: la ficha aporta fecha de radicación, hito y documentos", async () => {
  const { fuente } = camara();
  const [p] = await todos(fuente);
  const base = p.registros[1];
  assert.equal(base.numero, "435/2026C");
  const completo = await fuente.detalle(base);
  assert.equal(completo.fechaRadicacion, "2026-10-13");
  assert.equal(completo.estado, "Trámite en Comisión");
  assert.equal(completo.hitos.length, 1);
  assert.equal(completo.hitos[0].fecha, "2026-10-13");
  assert.equal(completo.documentos.length, 1);
  assert.match(completo.documentos[0].url, /PL-MATRICULA-EXTRAORDINARIA\.pdf$/);
  assert.equal(completo.documentos[0].titulo, "PL-MATRICULA-EXTRAORDINARIA");
  // «Objeto del proyecto»: la tarjeta de la ficha, en una sola línea y sin recortar
  assert.match(completo.objeto, /^El objeto principal de este proyecto de ley es adicionar dos par.grafos al art.culo 122 de la Ley 30 de 1992/);
  assert.ok(!/\s{2}|\n/.test(completo.objeto));
  const sinTarjeta = fuente.parsearDetalle("<html><body><div class='pl-banner-status'></div></body></html>", base);
  assert.equal(sinTarjeta.objeto, ""); // ficha leída sin objeto: '' (no null), para no pedirla otra vez solo por eso
});

test("Cámara: si el código de seguridad caducó se renueva una vez", async () => {
  let llamadas = 0;
  const crudo = leer("camara_ajax_legislatura_p1.json");
  const { fuente, fetcher } = camara({
    [`POST ${AJAX}`]: () => {
      llamadas += 1;
      return llamadas === 1 ? JSON.stringify({ success: false, data: "nonce" }) : crudo;
    },
  });
  const [p] = await todos(fuente);
  assert.equal(p.registros.length, 8);
  assert.equal(fetcher.pedidas.filter((u) => u === LISTADO).length, 2);
});

test("Cámara: una respuesta sin la estructura esperada se reporta como cambio del portal", async () => {
  const { fuente } = camara({ [`POST ${AJAX}`]: JSON.stringify({ success: true, data: { total: 1 } }) });
  const [p] = await todos(fuente);
  assert.equal(p.registros.length, 0);
  assert.match(p.problemas[0], /estructura/);
  const { fuente: f2 } = camara({ [`POST ${AJAX}`]: "<html>bloqueado</html>" });
  await assert.rejects(todos(f2), FuenteNoDisponible);
});

test("Cámara: sin el código de seguridad en la página, la fuente falla de forma visible", async () => {
  const { fuente } = camara({ [LISTADO]: "<html>sin nonce</html>" });
  await assert.rejects(todos(fuente), /PL_NONCE/);
});

test("Cámara: captura por número", async () => {
  const { fuente, fetcher } = camara();
  const r = await fuente.capturar("435/2026C", "proyecto_de_ley", "2026-2027");
  assert.equal(r.fechaRadicacion, "2026-10-13");
  assert.equal(fetcher.posts[0].campos.term, "435/2026C");
  assert.equal(await fuente.capturar("999/2026C", "proyecto_de_ley", "2026-2027"), null);
  assert.equal(await fuente.capturar("435/2026C", "proyecto_de_ley", "1999-2000"), null); // legislatura inexistente
});

// ------------------------------------------------------------------------------------------------ Senado
const BUSQUEDA = "POST https://leyes.senado.gov.co/api/search_pdly.php";
const DET = (id) => `https://leyes.senado.gov.co/api/get_detalle_pdly.php?id=${id}`;

function senado(extra = {}, { soloDosDetalles = false } = {}) {
  const cfg = cargarConfig(path.join(DIR_CONFIG_REAL, "senado.yaml"));
  const crudo = JSON.parse(leer("senado_search_pdly_2026-2027.json"));
  if (soloDosDetalles) crudo.data = crudo.data.filter((i) => i.id === 10222 || i.id === 10116);
  const fetcher = new FetcherFalso({
    [BUSQUEDA]: JSON.stringify(crudo),
    [DET(10222)]: leer("senado_detalle_pdly_inicial.html"),
    [DET(10116)]: leer("senado_detalle_pdly_avanzado.html"),
    ...extra,
  });
  return { fuente: new FuenteSenado(cfg, fetcher, { ahora }), fetcher };
}

test("Senado: el listado envía la legislatura y trae los 8 proyectos con su etapa", async () => {
  const { fuente, fetcher } = senado();
  const [p] = await todos(fuente);
  assert.equal(fetcher.posts[0].campos.legislatura, "2026-2027");
  assert.equal(p.registros.length, 8);
  assert.deepEqual(p.problemas, []);
  const etapa = Object.fromEntries(p.registros.map((r) => [r.numero, r.estadoCodigo]));
  assert.deepEqual(etapa, {
    "298/26": "radicado",
    "296/26": "primer_debate",
    "293/26": "radicado",
    "266/26": "primer_debate",
    "209/26": "retirado",
    "193/26": "aprobado_primer_debate",
    "113/26": "segundo_debate",
    "073/26": "aprobado_plenaria",
  });
  const retirado = p.registros.find((r) => r.numero === "209/26");
  assert.equal(retirado.enTramite, false);
  assert.equal(p.registros[0].comision, null);
  assert.equal(p.registros[1].comision, "Comisión Primera Constitucional Permanente");
  assert.equal(p.registros[0].legislatura, "2026-2027");
});

test("Senado: comisiones y autores", () => {
  assert.equal(nombreComisionSenado("QUINTA"), "Comisión Quinta Constitucional Permanente");
  assert.equal(nombreComisionSenado("SÉPTIMA"), "Comisión Séptima Constitucional Permanente");
  assert.equal(nombreComisionSenado("ECONÓMICAS"), "Económicas");
  // El portal entrega a veces «SEPTIMA» sin tilde: el nombre sale siempre con su tilde y no hay dos escrituras de la misma comisión.
  assert.equal(nombreComisionSenado("SEPTIMA"), "Comisión Séptima Constitucional Permanente");
  assert.equal(nombreComisionSenado("septima"), "Comisión Séptima Constitucional Permanente");
  assert.equal(nombreComisionSenado("ECONOMICAS"), "Económicas");
  assert.equal(nombreComisionSenado("PRIMERA"), nombreComisionSenado("Primera"));
  assert.equal(nombreComisionSenado(""), null);
  assert.deepEqual(autoresSenado("H.S. MARCOS PINEDA, NADIA BLEL, H.R. ALEJANDRO DE LA OSSA"), ["MARCOS PINEDA", "NADIA BLEL", "ALEJANDRO DE LA OSSA"]);
});

test("Senado: el detalle avanzado aporta fechas de radicación, reparto y primer debate, y documentos", async () => {
  const { fuente } = senado();
  const [p] = await todos(fuente);
  const base = p.registros.find((r) => r.numero === "193/26");
  const d = await fuente.detalle(base);
  assert.equal(d.fechaRadicacion, "2026-08-19");
  assert.equal(d.estadoCodigo, "aprobado_primer_debate");
  assert.deepEqual(d.hitos.map((h) => [h.tipo, h.fecha]), [
    ["radicacion", "2026-08-19"],
    ["reparto", "2026-08-28"],
    ["aprobacion_comision", "2026-09-29"],
  ]);
  assert.equal(d.autores.length, 9);
  assert.equal(d.autores[0], "MARCOS DANIEL PINEDA GARCÍA");
  const titulos = d.documentos.map((x) => x.titulo);
  assert.deepEqual(titulos, ["Exposición de motivos — GACETA 1143/2026", "Primera Ponencia — GACETA 1302/2026", "Texto radicado"]);
  assert.equal(new Set(d.documentos.map((x) => x.url)).size, 3); // las gacetas comparten página: se distinguen por fragmento
  assert.match(d.documentos[2].url, /PL%20193-2026/);
});

test("Senado: el resumen del proyecto es el objeto; vacío (&nbsp;) queda como '' y uno con texto se lee entero", async () => {
  const { fuente, fetcher } = senado();
  const [p] = await todos(fuente);
  const base = p.registros.find((r) => r.numero === "193/26");
  assert.equal((await fuente.detalle(base)).objeto, ""); // el portal lo deja vacío en las dos fichas de referencia
  const html = fetcher.paginas[DET(10222)] ?? Object.values(fetcher.paginas).find((h) => /RESUMEN DEL PROYECTO DE LEY/.test(h));
  const conTexto = html.replace(/(RESUMEN DEL PROYECTO DE LEY<\/th><\/tr><tr><td[^>]*>)(&nbsp;)/, "$1Por medio de la cual se   crea el   programa\n de empleo rural.");
  assert.notEqual(conTexto, html);
  assert.equal(fuente.parsearDetalle(conTexto, base).objeto, "Por medio de la cual se crea el programa de empleo rural.");
});

test("Senado: el detalle inicial solo trae la radicación", async () => {
  const { fuente } = senado();
  const [p] = await todos(fuente);
  const d = await fuente.detalle(p.registros.find((r) => r.numero === "298/26"));
  assert.ok(d.fechaRadicacion);
  assert.equal(d.hitos[0].tipo, "radicacion");
  assert.ok(d.hitos.length <= 2);
});

test("Senado: captura por número y estructura inesperada", async () => {
  const { fuente } = senado();
  const r = await fuente.capturar("193/26", "proyecto_de_ley", "2026-2027");
  assert.equal(r.fechaRadicacion, "2026-08-19");
  assert.equal(await fuente.capturar("999/26", "proyecto_de_ley", "2026-2027"), null);
  const roto = senado({ [BUSQUEDA]: JSON.stringify({ success: false }) }).fuente;
  const [p] = await todos(roto);
  assert.match(p.problemas[0], /estructura/);
  await assert.rejects(roto.capturar("193/26"), FuenteNoDisponible);
});

// ------------------------------------------------------------------------------------- configuración y corrida
test("las configuraciones reales están verificadas y se construyen con su lector", () => {
  const fuentes = construirFuentes(configPrueba({ OL_ENTORNO: "prod" }), { dirConfig: DIR_CONFIG_REAL, aviso: () => assert.fail("no debía avisar") });
  assert.ok(fuentes.senado instanceof FuenteSenado);
  assert.ok(fuentes.camara instanceof FuenteCamara);
  assert.ok(fuentes.senado.cfg.captura && fuentes.camara.cfg.captura);
});

test("corrida programada: la segunda vuelta no pide el detalle de lo que no cambió", async () => {
  const db = await baseEnMemoria();
  const { fuente, fetcher } = senado({}, { soloDosDetalles: true });
  const opciones = { alcance: "en_tramite", baseline: true, ahora, registro: silencio };
  const detalles = () => fetcher.pedidas.filter((u) => u.includes("get_detalle_pdly"));

  const r1 = await ejecutarFuente(db, fuente, opciones);
  assert.equal(r1.estado, "completada");
  assert.equal(r1.nuevos, 2);
  assert.equal(detalles().length, 2);

  fetcher.pedidas.length = 0;
  const r2 = await ejecutarFuente(db, fuente, { ...opciones, baseline: false });
  assert.equal(r2.estado, "completada");
  assert.equal(r2.exitos, 2);
  assert.equal(r2.nuevos, 0);
  assert.deepEqual(detalles(), []); // sin cambios: ni una ficha

  // el estado de uno cambia en el portal → solo se pide el detalle de ese
  const crudo = JSON.parse(leer("senado_search_pdly_2026-2027.json"));
  crudo.data = crudo.data.filter((i) => i.id === 10222 || i.id === 10116);
  crudo.data.find((i) => i.id === 10116).estado = "PENDIENTE DISCUTIR PONENCIA PARA SEGUNDO DEBATE EN SENADO";
  fetcher.paginas[BUSQUEDA] = JSON.stringify(crudo);
  fetcher.paginas[DET(10116)] = fetcher.paginas[DET(10116)].replace("PENDIENTE RENDIR PONENCIA PARA SEGUNDO DEBATE", "PENDIENTE DISCUTIR PONENCIA PARA SEGUNDO DEBATE");
  fetcher.pedidas.length = 0;
  const r3 = await ejecutarFuente(db, fuente, { ...opciones, baseline: false });
  assert.equal(r3.exitos, 2);
  assert.deepEqual(detalles(), [DET(10116)]);
  const cambios = await db.todas("SELECT tipo_cambio FROM cambio_proyecto");
  assert.deepEqual(cambios.map((c) => c.tipo_cambio).sort(), ["cambio_estado", "cambio_etapa"]);
  // lo ya cargado no se pierde ni se reporta como nuevo
  const hitos = await db.una("SELECT COUNT(*) AS n FROM hito");
  assert.equal(Number(hitos.n), 4); // 193/26: 3 hitos; 298/26: radicación
});

test("corrida programada: el objeto se rellena en los proyectos ya cargados, con tope por corrida, sin marcarlos como actualizados", async () => {
  const db = await baseEnMemoria();
  const { fuente, fetcher } = senado({}, { soloDosDetalles: true });
  const opciones = { alcance: "en_tramite", baseline: true, ahora, registro: silencio };
  const detalles = () => fetcher.pedidas.filter((u) => u.includes("get_detalle_pdly"));
  await ejecutarFuente(db, fuente, opciones);
  // como estaban antes de que existiera la columna: sin objeto leído
  await db.ejecutar("UPDATE proyecto SET objeto = NULL");

  fetcher.pedidas.length = 0;
  const r2 = await ejecutarFuente(db, fuente, { ...opciones, baseline: false, rellenoObjeto: 1 });
  assert.equal(detalles().length, 1); // el tope: solo uno por corrida
  assert.equal(r2.actualizados, 0); // leer el objeto no cambia la huella ni cuenta como actualización
  assert.equal((await db.una("SELECT COUNT(*) AS n FROM cambio_proyecto")).n, 0);

  fetcher.pedidas.length = 0;
  await ejecutarFuente(db, fuente, { ...opciones, baseline: false, rellenoObjeto: 1 });
  assert.equal(detalles().length, 1); // el otro
  fetcher.pedidas.length = 0;
  await ejecutarFuente(db, fuente, { ...opciones, baseline: false, rellenoObjeto: 1 });
  assert.deepEqual(detalles(), []); // ya están todos: vuelve a no pedir nada
  assert.equal((await db.una("SELECT COUNT(*) AS n FROM proyecto WHERE objeto IS NULL")).n, 0);
});

test("Fetcher.post envía el formulario codificado, con robots y pausa como el GET", async () => {
  const { Fetcher } = await import("../raspador/fetcher.mjs");
  const llamadas = [];
  const fetchFn = async (url, init) => {
    llamadas.push({ url, init });
    if (url.endsWith("/robots.txt")) return new Response("User-agent: *\nDisallow: /privado/\n", { status: 200 });
    return new Response('{"ok":true}', { status: 200, headers: { "content-type": "application/json; charset=utf-8" } });
  };
  const f = new Fetcher({ userAgent: "Prueba/1", delaySeg: 0, reintentos: 0, fetchFn, dormir: async () => {} });
  const texto = await f.post("https://x.test/api", { a: "1 2", b: null, c: "ñ" });
  assert.equal(texto, '{"ok":true}');
  const envio = llamadas.find((l) => l.url === "https://x.test/api");
  assert.equal(envio.init.method, "POST");
  assert.equal(envio.init.body, "a=1+2&b=&c=%C3%B1");
  assert.equal(envio.init.headers["Content-Type"], "application/x-www-form-urlencoded");
  assert.equal(envio.init.headers["User-Agent"], "Prueba/1");
  await assert.rejects(f.post("https://x.test/privado/x", {}), /robots/);
});

test("Senado: «radicado en Cámara» retirado por el autor es retirado y no «aprobado en plenaria» (QA 27-oct, 073/26)", () => {
  const { fuente } = senado();
  const retirado = fuente._cierre("RADICADO EN CÁMARA RETIRADO POR EL AUTOR MEDIANTE OFICIO DEL 18 DE AGOSTO DE 2026");
  assert.equal(retirado.estadoCodigo, "retirado");
  assert.equal(retirado.enTramite, false);
  assert.equal(fuente._cierre("RADICADO EN CÁMARA").estadoCodigo, "aprobado_plenaria"); // el caso normal no cambia
  assert.equal(fuente._cierre("ARCHIVADO POR RETIRO DEL AUTOR").estadoCodigo, "retirado");
});
