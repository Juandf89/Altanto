// Lectores de los portales reales (OL-102). Cada uno habla con el endpoint propio del portal:
//   * Cámara: POST a admin-ajax.php de WordPress (JSON) + ficha HTML del proyecto.
//   * Senado: api/search_pdly.php (JSON) + api/get_detalle_pdly.php (fragmento HTML).
// Contratos y capturas: documentos/OL-102-EVIDENCIA-2026-10-16.md. Son endpoints internos, no APIs documentadas:
// si falta un campo esperado, la página se reporta en `problemas` (RF-ING-06) y la corrida lo muestra.

import * as cheerio from "cheerio";

import { numeroDeGaceta, periodoDeFecha, plano } from "../mapeo.mjs";
import { hoyBogota } from "../tiempo.mjs";
import { leerAgendaCamara } from "./agenda_camara.mjs";
import { FuenteNoDisponible } from "./fetcher.mjs";
import { Fuente, crearAyudantes } from "./portal.mjs";
import { MAX_OBJETO, parseFecha, registroDocumento, registroHito, registroProyecto, urlDelPortal } from "./modelos.mjs";
import { validarPaginaListado } from "./validadores.mjs";

const norm = (t) => String(t ?? "").split(/\s+/).filter(Boolean).join(" ");
const sinNumeroVacio = (v) => {
  const t = norm(v);
  return !t || /^[-—–]+$/.test(t) ? null : t;
};
const claveNumero = (n) => norm(n).toLowerCase();

function jsonDe(texto, donde) {
  try {
    return JSON.parse(texto);
  } catch {
    throw new FuenteNoDisponible(`${donde} no devolvió JSON (el portal pudo cambiar o bloquear la solicitud)`);
  }
}

class FuenteApi extends Fuente {
  constructor(cfg, fetcher, { ahora = () => new Date() } = {}) {
    super(cfg, fetcher);
    this._ahora = ahora;
    this.soloSiCambia = Boolean(cfg.detalle_solo_si_cambia);
  }

  periodoActual() {
    return periodoDeFecha(hoyBogota(this._ahora()));
  }

  /** El patrón de cada estado se compara contra el texto del portal sin tildes y en minúsculas. */
  codigoEstado(estado) {
    if (!estado) return null;
    const p = plano(estado).trim();
    for (const [patron, codigo] of this._estados) if (patron.test(p)) return codigo;
    return null;
  }

  /**
   * ¿Basta con lo que dijo el listado? Solo si el proyecto ya está cargado con su detalle y ni el estado ni la
   * comisión ni la etapa cambiaron. `previo` = { estado_actual, comision, fecha_radicacion, etapa } de la base.
   * La etapa se compara porque sale de las reglas de los YAML: si se corrige una regla y el texto del estado no cambia, sin esto
   * la fila ya cargada se quedaría con la etapa vieja para siempre (Senado 073/26, «retirado por el autor»).
   */
  puedeOmitirDetalle(base, previo) {
    if (!this.soloSiCambia || !previo) return false;
    return (
      norm(previo.estado_actual) === norm(base.estado) &&
      norm(previo.comision) === norm(base.comision) &&
      (previo.etapa || null) === (base.estadoCodigo || null) &&
      Boolean(previo.fecha_radicacion)
    );
  }

  _cierre(estado) {
    const codigo = this.codigoEstado(estado);
    return { estadoCodigo: codigo, enTramite: !this._cerrados.has(codigo) };
  }
}

// ======================================================================================================= Cámara
const VIDA_NONCE_MS = 50 * 60 * 1000;

export class FuenteCamara extends FuenteApi {
  constructor(cfg, fetcher, opciones) {
    super(cfg, fetcher, opciones);
    this._contexto = null;
    this.porPagina = cfg.por_pagina || 50;
    this._ajax = this._url("/wp-admin/admin-ajax.php");
  }

  /** Nonce de WordPress y catálogo de legislaturas, de la página del listado. Caduca: se renueva cada 50 min. */
  async _ctx(forzar = false) {
    if (!forzar && this._contexto && this._ahora().getTime() - this._contexto.en < VIDA_NONCE_MS) return this._contexto;
    const html = await this.fetcher.get(this._url("/proyectos-de-ley/"));
    const nonce = /PL_NONCE\s*:\s*["']([0-9A-Za-z]+)["']/.exec(html)?.[1];
    if (!nonce) throw new FuenteNoDisponible("La página de proyectos de la Cámara ya no trae el código de seguridad (PL_NONCE)");
    const $ = cheerio.load(html);
    const legislaturas = new Map();
    $("#legislaturaField option").each((_, o) => {
      const valor = ($(o).attr("value") || "").trim();
      const texto = norm($(o).text());
      if (valor && /\d{4}-\d{4}/.test(texto)) legislaturas.set(/\d{4}-\d{4}/.exec(texto)[0], valor);
    });
    this._contexto = { nonce, legislaturas, en: this._ahora().getTime() };
    return this._contexto;
  }

  async _pedirPagina({ pagina, periodo, termino = "" }) {
    for (let intento = 0; intento < 2; intento += 1) {
      const ctx = await this._ctx(intento > 0);
      const legislatura = ctx.legislaturas.get(periodo);
      if (!legislatura) return { sinLegislatura: true };
      const texto = await this.fetcher.post(this._ajax, {
        action: "get_proyectos_ley_page", _ajax_nonce: ctx.nonce, page: pagina, per_page: this.porPagina, term: termino,
        comision: "", tipo: "", estado: "", origen: "", legislatura, ley_numero: "", ley_fecha: "",
      });
      const cuerpo = jsonDe(texto, "El listado de la Cámara");
      if (cuerpo && cuerpo.success === true && cuerpo.data && Array.isArray(cuerpo.data.items)) return { cuerpo: cuerpo.data };
      if (intento === 0) continue; // probablemente caducó el código de seguridad: se renueva y se reintenta una vez
      return { estructura: true };
    }
    return { estructura: true };
  }

  _registroDeItem(it) {
    const numero = sinNumeroVacio(it.nro_camara);
    const titulo = norm(it.titulo || it.proyecto);
    if (!numero || !titulo || !it.link_web) return null;
    const autores = (it.autores_pack ? String(it.autores_pack).split("::") : []).map((p) => norm(p.split("||")[1])).filter(Boolean);
    const otros = norm(it.otros_autores);
    if (otros) autores.push(otros);
    const comision = norm(String(it.comisiones_pack || "").split("::")[0].split("||")[1]) || null;
    const url = urlDelPortal(`/${String(it.link_web).replace(/^\/+|\/+$/g, "")}/`, this.baseUrl)?.toString();
    if (!url) return null;
    const estado = norm(it.estado) || null;
    try {
      return registroProyecto({
        camara: this.camara, numero, titulo,
        tipoProyecto: plano(it.tipo).includes("acto") ? "acto_legislativo" : "proyecto_de_ley",
        autores, comision, estado, legislatura: norm(it.vigencia) || null,
        ...this._cierre(estado), urlDetalle: url, urlFuente: url,
      });
    } catch {
      return null;
    }
  }

  async *listar({ maxPaginas = null } = {}) {
    const periodo = this.periodoActual();
    const tope = maxPaginas || 200;
    let total = 1;
    for (let pagina = 1; pagina <= Math.min(total, tope); pagina += 1) {
      const r = await this._pedirPagina({ pagina, periodo });
      if (r.sinLegislatura) {
        yield { pagina, registros: [], itemsEncontrados: 0, problemas: [`La legislatura ${periodo} no aparece en el formulario de la Cámara.`] };
        return;
      }
      if (r.estructura) {
        yield { pagina, registros: [], itemsEncontrados: 0, problemas: ["La respuesta del listado de la Cámara no tiene la estructura esperada (success/data/items)."] };
        return;
      }
      const items = r.cuerpo.items;
      const registros = items.map((it) => this._registroDeItem(it)).filter(Boolean);
      total = Number(r.cuerpo.total_pages) || 1;
      yield { pagina, registros, itemsEncontrados: items.length, problemas: validarPaginaListado(items.length, registros.length, pagina === 1) };
      if (!items.length) return;
    }
  }

  /** Ficha del proyecto: fecha de radicación y enlaces a los PDF de la publicación. */
  parsearDetalle(html, base) {
    const $ = cheerio.load(html);
    const { texto } = crearAyudantes($);
    const datos = structuredClone(base);
    const estado = norm(texto($(".pl-banner-status .estado-valor").first()));
    if (estado) Object.assign(datos, { estado }, this._cierre(estado));
    // «Objeto del proyecto»: tarjeta de la ficha. '' = la ficha se leyó y no trae objeto.
    datos.objeto = norm(texto($(".pl-card.is-objeto .pl-body").first())).slice(0, MAX_OBJETO);

    let fecha = null;
    $(".pl-nums-group").each((_, g) => {
      if (!/fecha de radicaci/i.test(plano($(g).find(".pl-nums-title").first().text()))) return;
      $(g).find(".pl-kpi-card").each((__, k) => {
        if (plano($(k).find(".pl-kpi-label").text()).trim() === "camara") fecha = parseFecha($(k).find(".pl-kpi-value").text());
      });
    });
    if (fecha) {
      datos.fechaRadicacion = fecha;
      datos.hitos = [
        ...datos.hitos,
        registroHito({ tipo: "radicacion", fecha, instancia: null, descripcion: "Radicación en la Cámara de Representantes", fuenteUrl: datos.urlFuente }),
      ];
    }

    const vistos = new Set(datos.documentos.map((d) => d.url));
    $(".pl-pub-item a[href]").each((_, a) => {
      const url = urlDelPortal($(a).attr("href"), this.baseUrl)?.toString();
      if (!url) return;
      if (vistos.has(url)) return;
      vistos.add(url);
      const archivo = decodeURIComponent(url.split("/").pop() || "").replace(/\.pdf$/i, "");
      datos.documentos.push(registroDocumento({ url, tipo: "Publicación", titulo: archivo || "Publicación" }));
    });
    return datos;
  }

  async detalle(base) {
    if (!base.urlDetalle) return base;
    return this.parsearDetalle(await this.fetcher.get(base.urlDetalle), base);
  }

  async capturar(numero, tipoProyecto = "proyecto_de_ley", periodo = null) {
    const periodoPedido = periodo || this.periodoActual();
    const r = await this._pedirPagina({ pagina: 1, periodo: periodoPedido, termino: numero });
    if (r.sinLegislatura) return null;
    if (r.estructura) throw new FuenteNoDisponible("La respuesta del listado de la Cámara no tiene la estructura esperada");
    const buscado = claveNumero(numero);
    for (const it of r.cuerpo.items) {
      const reg = this._registroDeItem(it);
      if (reg && claveNumero(reg.numero) === buscado) return this.detalle(reg);
    }
    return null;
  }

  /** Agenda de la Cámara: eventos de la API REST de WordPress del propio sitio (ver agenda_camara.mjs y documentos/AGENDA-FUENTE-CAMARA-2026-10-28.md). */
  async agenda() {
    const r = await leerAgendaCamara(this.fetcher, { baseUrl: this.baseUrl, ahora: this._ahora() });
    return r.sesiones;
  }
}

// ======================================================================================================= Senado
// Nombre canónico de cada comisión constitucional, con su tilde. El portal del Senado entrega a veces «SEPTIMA» y a veces
// «SÉPTIMA»; con la colación de MariaDB (sin tildes) la base no distingue ambas escrituras, así que el nombre se fija aquí.
export const ORDINALES_COMISION = {
  PRIMERA: "Primera", SEGUNDA: "Segunda", TERCERA: "Tercera", CUARTA: "Cuarta", QUINTA: "Quinta", SEXTA: "Sexta", SEPTIMA: "Séptima",
};

export function nombreComisionSenado(texto) {
  const t = norm(texto);
  if (!t) return null;
  const sinTilde = t.normalize("NFD").replace(/\p{Mn}/gu, "").toUpperCase();
  if (ORDINALES_COMISION[sinTilde]) return `Comisión ${ORDINALES_COMISION[sinTilde]} Constitucional Permanente`;
  if (sinTilde === "ECONOMICAS") return "Económicas";
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
}

/** «H.S. A, B, H.R. C» → ['A', 'B', 'C']. */
export function autoresSenado(texto) {
  return norm(texto)
    .split(",")
    .map((p) => norm(p).replace(/^H\.\s?[SR]\.\s*/i, ""))
    .filter(Boolean);
}

export class FuenteSenado extends FuenteApi {
  constructor(cfg, fetcher, opciones) {
    super(cfg, fetcher, opciones);
    this._busqueda = this._url("/api/search_pdly.php");
  }

  async _buscar(periodo) {
    const cuerpo = jsonDe(await this.fetcher.post(this._busqueda, { legislatura: periodo }), "La búsqueda del Senado");
    if (!cuerpo || cuerpo.success !== true || !Array.isArray(cuerpo.data)) return null;
    return cuerpo.data;
  }

  _registroDeItem(it, periodo) {
    const numero = sinNumeroVacio(it.numero_senado);
    const titulo = norm(it.titulo);
    if (!numero || !titulo || it.id == null) return null;
    const estado = norm(it.estado) || null;
    try {
      return registroProyecto({
        camara: this.camara, numero, titulo, tipoProyecto: "proyecto_de_ley",
        autores: autoresSenado(it.autor), comision: nombreComisionSenado(it.comision), estado, legislatura: periodo,
        ...this._cierre(estado),
        urlDetalle: this._url(`/api/get_detalle_pdly.php?id=${encodeURIComponent(it.id)}`), urlFuente: this._url("/"),
      });
    } catch {
      return null;
    }
  }

  async *listar() {
    const periodo = this.periodoActual();
    const items = await this._buscar(periodo);
    if (items === null) {
      yield { pagina: 1, registros: [], itemsEncontrados: 0, problemas: ["La respuesta de la búsqueda del Senado no tiene la estructura esperada (success/data)."] };
      return;
    }
    const registros = items.map((it) => this._registroDeItem(it, periodo)).filter(Boolean);
    yield { pagina: 1, registros, itemsEncontrados: items.length, problemas: validarPaginaListado(items.length, registros.length, true) };
  }

  /** Fragmento HTML: tabla de pares etiqueta/valor con las fechas del trámite y tablas de publicaciones. */
  parsearDetalle(html, base) {
    const $ = cheerio.load(html);
    const datos = structuredClone(base);
    const valores = new Map();
    const tabla = $("table").first();
    tabla.find("tr").each((_, tr) => {
      const celdas = $(tr).children("td").toArray();
      for (let i = 0; i + 1 < celdas.length; i += 2) {
        const etiqueta = plano($(celdas[i]).text()).replace(/:\s*$/, "").trim();
        const valor = $(celdas[i + 1]);
        if (etiqueta) valores.set(etiqueta, etiqueta === "autor" ? norm(valor.find("span[id^='fullautor']").clone().children().remove().end().text()) || norm(valor.text()) : norm(valor.text()));
      }
    });
    const v = (k) => sinNumeroVacio(valores.get(k));

    const estado = v("estado");
    if (estado) Object.assign(datos, { estado }, this._cierre(estado));
    const comision = nombreComisionSenado(v("comision"));
    if (comision) datos.comision = comision;
    const autores = autoresSenado(valores.get("autor"));
    if (autores.length) datos.autores = autores;
    // «Resumen del proyecto de ley»: tabla de una sola celda bajo ese encabezado. '' = el portal la deja vacía (&nbsp;).
    let objeto = "";
    $("table").each((_, t) => {
      if (!/^resumen del proyecto/.test(plano($(t).find("th").first().text()).trim())) return;
      objeto = norm($(t).find("td").first().text());
      return false;
    });
    datos.objeto = objeto.slice(0, MAX_OBJETO);

    const hito = (clave, descripcion, tipo, instancia = null) => {
      const fecha = parseFecha(valores.get(clave));
      if (fecha) datos.hitos.push(registroHito({ tipo, fecha, instancia, descripcion, fuenteUrl: datos.urlFuente }));
      return fecha;
    };
    const radicacion = hito("fecha de presentacion", "Radicación en el Senado de la República", "radicacion");
    if (radicacion) datos.fechaRadicacion = radicacion;
    hito("fecha de envio comision", "Envío a comisión (reparto)", "reparto", comision);
    hito("fecha de aprobacion primer debate", "Aprobación en primer debate en el Senado", "aprobacion_comision", comision);
    hito("fecha de aprobacion segundo debate", "Aprobación en segundo debate en el Senado", "aprobacion_plenaria", "Plenaria del Senado");
    hito("fecha de conciliacion senado", "Conciliación en el Senado", "conciliacion");

    const vistos = new Set(datos.documentos.map((d) => d.url));
    const agregar = (url, tipo, titulo, gacetaNumero = null) => {
      if (vistos.has(url)) return;
      vistos.add(url);
      datos.documentos.push(registroDocumento({ url, tipo, titulo, gacetaNumero }));
    };
    // Todas las gacetas enlazan a la misma página de la Imprenta: se distinguen con un fragmento (no cambia el destino).
    $("table.detalle-desplegable").slice(0, 1).find("td.celda-dato a[href]").each((_, a) => {
      const gaceta = norm($(a).text());
      if (!gaceta) return;
      const etiqueta = norm($(a).closest("td").prev("td.celda-etiqueta").text());
      // Las Gacetas pueden estar en la Imprenta Nacional (otro host): solo se admiten dominios gov.co.
      const url = urlDelPortal($(a).attr("href"), this.baseUrl, { dominios: ["gov.co"] });
      if (!url) return;
      url.hash = `${etiqueta}-${gaceta}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      agregar(url.toString(), "Gaceta", `${etiqueta} — ${gaceta}`, numeroDeGaceta(gaceta));
    });
    const texto = $("#textoRadicadoBtn").attr("data-link");
    if (texto) {
      const enlace = urlDelPortal(texto, this.baseUrl);
      if (enlace) agregar(enlace.toString(), "Texto radicado", "Texto radicado");
    }
    return datos;
  }

  async detalle(base) {
    if (!base.urlDetalle) return base;
    return this.parsearDetalle(await this.fetcher.get(base.urlDetalle), base);
  }

  async capturar(numero, tipoProyecto = "proyecto_de_ley", periodo = null) {
    const periodoPedido = periodo || this.periodoActual();
    const items = await this._buscar(periodoPedido);
    if (items === null) throw new FuenteNoDisponible("La respuesta de la búsqueda del Senado no tiene la estructura esperada");
    const buscado = claveNumero(numero);
    for (const it of items) {
      const reg = this._registroDeItem(it, periodoPedido);
      if (reg && claveNumero(reg.numero) === buscado) return this.detalle(reg);
    }
    return null;
  }

  async agenda() {
    return [];
  }
}
