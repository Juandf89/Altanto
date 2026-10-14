// Scraper genérico guiado por YAML. Cada portal (Senado, Cámara) es una configuración.
// Los selectores de scrapers/config son PLACEHOLDERS (`verificado: false`) hasta tener el HTML real de OL-102.

import fs from "node:fs";

import * as cheerio from "cheerio";
import YAML from "yaml";

import { NoEncontrado } from "./fetcher.mjs";
import {
  parseEntero, parseFecha, parseFechaHora, registroDocumento, registroHito, registroProyecto, registroSesion, registroVotacion,
} from "./modelos.mjs";
import { validarPaginaListado } from "./validadores.mjs";

const normalizar = (t) => String(t).split(/\s+/).filter(Boolean).join(" ");

/** Equivale a BeautifulSoup.get_text(" ", strip=True): los textos de cada nodo se unen con un espacio. */
function recogerTexto(nodo, salida) {
  for (const hijo of nodo.children || []) {
    if (hijo.type === "text") {
      const t = hijo.data.trim();
      if (t) salida.push(t);
    } else if (hijo.type === "tag" && hijo.name !== "script" && hijo.name !== "style") {
      recogerTexto(hijo, salida);
    }
  }
}

export function crearAyudantes($) {
  const texto = ($el) => {
    const partes = [];
    for (const n of $el.toArray()) recogerTexto(n, partes);
    return partes.join(" ");
  };

  /** Primer valor no vacío entre selectores de respaldo. 'css@atributo' lee un atributo; '@atributo' lee el del propio nodo. */
  function extraer($nodo, selectores) {
    if (!selectores) return null;
    const lista = typeof selectores === "string" ? [selectores] : selectores;
    for (const sel of lista) {
      const i = sel.indexOf("@");
      const css = (i < 0 ? sel : sel.slice(0, i)).trim();
      const attr = i < 0 ? "" : sel.slice(i + 1);
      const $el = css ? $nodo.find(css).first() : $nodo;
      if (!$el.length) continue;
      const valor = attr ? $el.attr(attr) : texto($el);
      if (valor && String(valor).trim()) return normalizar(valor);
    }
    return null;
  }

  /** Nodos del primer selector de respaldo que encuentre algo. */
  function seleccionar($nodo, selectores) {
    if (!selectores) return [];
    const lista = typeof selectores === "string" ? [selectores] : selectores;
    for (const sel of lista) {
      const encontrados = $nodo.find(sel);
      if (encontrados.length) return encontrados.toArray().map((e) => $(e));
    }
    return [];
  }

  return { texto, extraer, seleccionar };
}

export class Fuente {
  constructor(cfg, fetcher) {
    this.cfg = cfg;
    this.fetcher = fetcher;
    this.nombre = cfg.fuente;
    this.camara = cfg.camara;
    this.verificado = Boolean(cfg.verificado);
    this.baseUrl = cfg.base_url;
    this._estados = (cfg.estados || []).map((e) => [new RegExp(e.patron, "i"), e.codigo]);
    this._cerrados = new Set(cfg.estados_cerrados || []);
  }

  _url(ruta) {
    return new URL(ruta, this.baseUrl).toString();
  }

  codigoEstado(estado) {
    if (!estado) return null;
    for (const [patron, codigo] of this._estados) if (patron.test(estado)) return codigo;
    return null;
  }

  // ------------------------------------------------------------------------------------------- listado
  parsearListado(html, pagina) {
    const cfg = this.cfg.listado;
    const $ = cheerio.load(html);
    const { extraer, seleccionar, texto } = crearAyudantes($);
    const items = seleccionar($.root(), cfg.item);
    const registros = [];
    for (const item of items) {
      const reg = this._registroDeListado(item, cfg.campos, { extraer, seleccionar, texto });
      if (reg) registros.push(reg);
    }
    const problemas = validarPaginaListado(items.length, registros.length, pagina === (cfg.pagina_inicial ?? 1));
    return { pagina, registros, itemsEncontrados: items.length, problemas };
  }

  _registroDeListado($item, campos, { extraer, seleccionar, texto }) {
    const numero = extraer($item, campos.numero);
    const titulo = extraer($item, campos.titulo);
    if (!numero || !titulo) return null;
    const estado = extraer($item, campos.estado);
    const href = extraer($item, campos.url_detalle);
    const tipo = extraer($item, campos.tipo);
    const codigo = this.codigoEstado(estado);
    try {
      return registroProyecto({
        camara: this.camara,
        numero,
        tipoProyecto: tipo && tipo.toLowerCase().includes("acto") ? "acto_legislativo" : "proyecto_de_ley",
        titulo,
        autores: seleccionar($item, campos.autores).map((n) => texto(n)).filter(Boolean),
        comision: extraer($item, campos.comision),
        estado,
        estadoCodigo: codigo,
        legislatura: extraer($item, campos.legislatura),
        fechaRadicacion: parseFecha(extraer($item, campos.fecha_radicacion)),
        enTramite: !this._cerrados.has(codigo),
        urlDetalle: href ? this._url(href) : null,
        urlFuente: href ? this._url(href) : null,
      });
    } catch {
      return null;
    }
  }

  async *listar({ maxPaginas = null } = {}) {
    const cfg = this.cfg.listado;
    let pagina = cfg.pagina_inicial ?? 1;
    const tope = maxPaginas || cfg.max_paginas || 500;
    for (let i = 0; i < tope; i += 1) {
      const url = this._url(cfg.url.replace("{pagina}", String(pagina)));
      let html;
      try {
        html = await this.fetcher.get(url);
      } catch (e) {
        if (e instanceof NoEncontrado) return;
        throw e;
      }
      const resultado = this.parsearListado(html, pagina);
      yield resultado;
      if (resultado.itemsEncontrados === 0) return;
      pagina += 1;
    }
  }

  // ------------------------------------------------------------------------------------------- detalle
  parsearDetalle(html, base) {
    const cfg = this.cfg.detalle || {};
    const $ = cheerio.load(html);
    const { extraer, seleccionar, texto } = crearAyudantes($);
    const raiz = $.root();
    const datos = structuredClone(base);
    const campos = cfg.campos || {};

    for (const campo of ["titulo", "estado", "comision", "legislatura"]) {
      const valor = extraer(raiz, campos[campo]);
      if (valor) datos[campo] = valor;
    }
    const fecha = parseFecha(extraer(raiz, campos.fecha_radicacion));
    if (fecha) datos.fechaRadicacion = fecha;
    const autores = seleccionar(raiz, cfg.autores).map((n) => texto(n));
    if (autores.length) datos.autores = autores.filter(Boolean);
    datos.estadoCodigo = this.codigoEstado(datos.estado);
    datos.enTramite = !this._cerrados.has(datos.estadoCodigo);

    const h = cfg.hitos || {};
    datos.hitos = [];
    for (const n of seleccionar(raiz, h.item)) {
      const descripcion = extraer(n, h.descripcion);
      if (!descripcion) continue;
      datos.hitos.push(
        registroHito({
          tipo: extraer(n, h.tipo),
          fecha: parseFecha(extraer(n, h.fecha)),
          instancia: extraer(n, h.instancia),
          descripcion,
          fuenteUrl: datos.urlFuente,
        }),
      );
    }
    const v = cfg.votaciones || {};
    datos.votaciones = seleccionar(raiz, v.item).map((n) =>
      registroVotacion({
        instancia: extraer(n, v.instancia),
        fecha: parseFecha(extraer(n, v.fecha)),
        aFavor: parseEntero(extraer(n, v.a_favor)),
        enContra: parseEntero(extraer(n, v.en_contra)),
        abstenciones: parseEntero(extraer(n, v.abstenciones)),
        resultado: extraer(n, v.resultado),
        fuenteUrl: datos.urlFuente,
      }),
    );
    const d = cfg.documentos || {};
    datos.documentos = [];
    for (const n of seleccionar(raiz, d.item)) {
      const href = extraer(n, d.url);
      if (href) datos.documentos.push(registroDocumento({ url: this._url(href), tipo: extraer(n, d.tipo), titulo: extraer(n, d.titulo) }));
    }
    return datos;
  }

  async detalle(base) {
    if (!base.urlDetalle) return base;
    return this.parsearDetalle(await this.fetcher.get(base.urlDetalle), base);
  }

  // ------------------------------------------------------------------------------ captura bajo demanda
  /** Extrae un proyecto por su número. Devuelve null si el portal responde 404. */
  async capturar(numero, tipoProyecto = "proyecto_de_ley") {
    const cfg = this.cfg.captura;
    if (!cfg) throw new Error(`La fuente ${this.nombre} no define 'captura' en su YAML.`);
    const url = this._url(cfg.url.replace("{numero}", encodeURIComponent(numero)));
    let html;
    try {
      html = await this.fetcher.get(url);
    } catch (e) {
      if (e instanceof NoEncontrado) return null;
      throw e;
    }
    const base = registroProyecto({ camara: this.camara, numero, tipoProyecto, titulo: "(sin título)", urlFuente: url, urlDetalle: url });
    const datos = this.parsearDetalle(html, base);
    if (datos.titulo === "(sin título)") return null; // la página existe pero no tiene el contenido esperado
    return datos;
  }

  // ------------------------------------------------------------------------------------------- agenda
  parsearAgenda(html) {
    const cfg = this.cfg.agenda;
    if (!cfg) return [];
    const $ = cheerio.load(html);
    const { extraer, seleccionar } = crearAyudantes($);
    const sesiones = [];
    for (const n of seleccionar($.root(), cfg.item)) {
      const fechaHora = parseFechaHora(extraer(n, cfg.fecha_hora));
      if (fechaHora === null) continue;
      const href = extraer(n, cfg.orden_del_dia_url);
      const proyectos = extraer(n, cfg.proyectos);
      sesiones.push(
        registroSesion({
          camara: this.camara,
          tipo: extraer(n, cfg.tipo),
          comision: extraer(n, cfg.comision),
          fechaHora,
          lugar: extraer(n, cfg.lugar),
          ordenDelDiaUrl: href ? this._url(href) : null,
          proyectosNumeros: (proyectos || "").split(/[;,]/).map((p) => p.trim()).filter(Boolean),
        }),
      );
    }
    return sesiones;
  }

  async agenda() {
    const cfg = this.cfg.agenda;
    if (!cfg) return [];
    return this.parsearAgenda(await this.fetcher.get(this._url(cfg.url)));
  }
}

export function cargarConfig(ruta) {
  return YAML.parse(fs.readFileSync(ruta, "utf8"));
}
