// Ayudas de las pruebas: base SQLite en memoria, configuración, HTML sintético y servidor HTTP real en un puerto libre.
// El HTML NO es de los portales: sigue la estructura que asumen los YAML placeholder (se reemplaza con OL-102).

import path from "node:path";
import { fileURLToPath } from "node:url";

import { abrirSegunEntorno, aplicarEsquema } from "../base_datos.mjs";
import { crearCache } from "../cache.mjs";
import { crearEjecutor } from "../captura.mjs";
import { leerConfig } from "../config.mjs";
import { abrirSqlite } from "../conexion.mjs";
import { crearApp } from "../crear_app.mjs";
import { NoEncontrado } from "../raspador/fetcher.mjs";
import { Fuente, cargarConfig } from "../raspador/portal.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const DIR_CONFIG = path.join(AQUI, "fixtures", "config_html"); // configuración del lector genérico (HTML sintético)
export const DIR_CONFIG_REAL = path.join(AQUI, "..", "raspador", "config");
export const BASE = "https://www.senado.gov.co";

export async function baseEnMemoria() {
  if (process.env.OL_PRUEBAS_MOTOR === "mariadb") return baseMariadbVacia();
  const db = abrirSqlite(":memory:");
  await aplicarEsquema(db);
  return db;
}

// Tablas de datos en el orden que respeta las claves foráneas (esquema_version se conserva).
const ORDEN_VACIADO = [
  "noticia", "ranking_medios", "fuente_noticia", "cambio_proyecto", "sesion_proyecto", "sesion", "hito", "documento", "proyecto_participante", "ejecucion_scraping",
  "proyecto", "participante", "comision", "resumen_diario", "registro_evento",
];

/**
 * Opcional: con OL_PRUEBAS_MOTOR=mariadb las pruebas corren contra la base de PRUEBA del hosting (OL_MYSQL_*) en lugar de SQLite.
 * Vacía todas las tablas antes de cada prueba, así que SOLO se permite si el nombre de la base contiene «prueba». Las pruebas
 * no pueden correr en paralelo contra la misma base: usar `npm run test:mariadb`, que lo arregla.
 */
async function baseMariadbVacia() {
  if (process.env.OL_ENTORNO === "prod" || !/prueba/i.test(process.env.OL_MYSQL_DATABASE || "")) {
    throw new Error("OL_PRUEBAS_MOTOR=mariadb exige OL_MYSQL_DATABASE con «prueba» en el nombre y no estar en producción");
  }
  const db = await abrirSegunEntorno();
  await aplicarEsquema(db);
  for (const t of ORDEN_VACIADO) await db.ejecutar(`DELETE FROM ${t}`);
  return db;
}

export function configPrueba(env = {}) {
  return leerConfig({
    OL_LIMITE_GENERAL: "1000",
    OL_LIMITE_COSTOSO: "1000",
    OL_LIMITE_CAPTURA: "1000",
    OL_SCRAPER_DELAY_SEG: "0",
    ...env,
  });
}

// ------------------------------------------------------------------------------------------- HTML sintético
export function itemListado(numero, titulo, { estado = "Radicado", comision = "Comisión Séptima", tipo = "Proyecto de ley", fecha = "14 de octubre de 2026", autores = ["H.S. Ana Pérez"], href = null } = {}) {
  const enlace = href || `/proyectos-de-ley/${numero.split(" ")[0].replace("/", "-")}`;
  const aut = autores.map((a) => `<span class="autor">${a}</span>`).join("");
  return `<div class="proyecto-item"><a class="detalle" href="${enlace}"><h3 class="titulo">${titulo}</h3></a>
  <span class="numero">${numero}</span><span class="tipo">${tipo}</span><span class="estado">${estado}</span>
  <span class="comision">${comision}</span><span class="legislatura">2026-2027</span><span class="fecha">${fecha}</span>${aut}</div>`;
}

export const paginaListado = (...items) => `<html><body>${items.join("")}</body></html>`;

export function detalle(titulo, estado, { comision = "Comisión Séptima", hitos = [], votaciones = [], documentos = [], autores = ["H.S. Ana Pérez"] } = {}) {
  const h = hitos.map(([t, f, d]) => `<li><span class="hito-tipo">${t}</span><span class="hito-fecha">${f}</span><span class="hito-desc">${d}</span></li>`).join("");
  const v = votaciones
    .map(([i, f, a, c, ab, r]) => `<tr><td class="instancia">${i}</td><td class="fecha">${f}</td><td class="favor">${a}</td><td class="contra">${c}</td><td class="abstencion">${ab}</td><td class="resultado">${r}</td></tr>`)
    .join("");
  const d = documentos.map(([u, t, tp]) => `<li><a href="${u}">${t}</a><span class="doc-tipo">${tp}</span></li>`).join("");
  const au = autores.map((a) => `<li>${a}</li>`).join("");
  return `<html><body><h1 class="titulo">${titulo}</h1><div class="estado-actual">${estado}</div>
<div class="comision-actual">${comision}</div><div class="legislatura">2026-2027</div><div class="fecha-radicacion">14/10/2026</div>
<ul class="autores">${au}</ul><ul class="tramite">${h}</ul><table class="votaciones"><tbody>${v}</tbody></table><ul class="documentos">${d}</ul></body></html>`;
}

export function agenda(...sesiones) {
  const c = sesiones
    .map(([t, co, f, l, u, p]) => `<div class="sesion"><span class="sesion-tipo">${t}</span><span class="sesion-comision">${co}</span><span class="sesion-fecha">${f}</span><span class="sesion-lugar">${l}</span><a class="orden-dia" href="${u}">Orden del día</a><span class="sesion-proyectos">${p}</span></div>`)
    .join("");
  return `<html><body>${c}</body></html>`;
}

/** Sustituto de Fetcher: devuelve el HTML por URL exacta; NoEncontrado si no está; lanza si el valor es un Error. */
export class FetcherFalso {
  constructor(paginas) {
    this.paginas = paginas;
    this.pedidas = [];
  }
  async get(url) {
    this.pedidas.push(url);
    if (!(url in this.paginas)) throw new NoEncontrado(`404 en ${url}`);
    const valor = this.paginas[url];
    if (valor instanceof Error) throw valor;
    return valor;
  }
  /** POST: la entrada es «POST <url>» y su valor es el texto, un Error o una función (campos) => texto. */
  async post(url, campos) {
    this.posts = this.posts || [];
    this.posts.push({ url, campos });
    const clave = `POST ${url}`;
    if (!(clave in this.paginas)) throw new NoEncontrado(`404 en ${url}`);
    const valor = this.paginas[clave];
    if (valor instanceof Error) throw valor;
    return typeof valor === "function" ? valor(campos) : valor;
  }
}

export function fuenteSenado(paginas, { cfg = null } = {}) {
  const fetcher = new FetcherFalso(paginas);
  return { fuente: new Fuente(cfg || cargarConfig(path.join(DIR_CONFIG, "senado.yaml")), fetcher), fetcher };
}

/** Un registro de proyecto de prueba (ya normalizado), para el ETL. */
export async function registro(numero, titulo, extra = {}) {
  const { registroProyecto } = await import("../raspador/modelos.mjs");
  return registroProyecto({
    camara: "senado", numero, titulo, estado: "Radicado", estadoCodigo: "radicado", comision: "Comisión Séptima",
    legislatura: "2026-2027", fechaRadicacion: "2026-10-14", urlFuente: `${BASE}/p/${numero}`, urlDetalle: `${BASE}/p/${numero}`, ...extra,
  });
}

// ------------------------------------------------------------------------------------------- servidor HTTP
/** Levanta la app en un puerto libre con una base en memoria. */
export async function iniciarApp({ env = {}, fuentes = {}, tareas = {}, dirPublica = null, ahora = undefined, registro = null } = {}) {
  const db = await baseEnMemoria();
  const config = configPrueba(env);
  const cache = crearCache();
  const ejecutor = crearEjecutor(2);
  const silencio = registro || { error() {}, warn() {}, log() {} };
  // `tareas` puede ser una función que recibe { db, config }: las tareas reales necesitan la base que crea esta ayuda.
  const app = crearApp({ config, db, cache, fuentes, ejecutor, tareas: typeof tareas === "function" ? tareas({ db, config }) : tareas, registro: silencio, ...(dirPublica ? { dirPublica } : { dirPublica: path.join(AQUI, "no-existe") }), ...(ahora ? { ahora } : {}) });
  const servidor = await new Promise((resolver) => {
    const s = app.listen(0, "127.0.0.1", () => resolver(s));
  });
  const url = `http://127.0.0.1:${servidor.address().port}`;
  return {
    db, app, config, cache, url,
    captura: app.locals.captura,
    /** fetch con la IP simulada por X-Forwarded-For: el hosting agrega la IP real al final (medido el 21-oct), lo anterior lo escribe el cliente. */
    async pedir(ruta, { metodo = "GET", cuerpo = undefined, ip = "203.0.113.7", cabeceras = {} } = {}) {
      const r = await fetch(`${url}${ruta}`, {
        method: metodo,
        headers: { "X-Forwarded-For": ip, ...(cuerpo !== undefined ? { "Content-Type": "application/json" } : {}), ...cabeceras },
        body: cuerpo !== undefined ? (typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo)) : undefined,
      });
      const texto = await r.text();
      let json = null;
      try {
        json = JSON.parse(texto);
      } catch {
        /* no es JSON */
      }
      return { status: r.status, json, texto, cabeceras: r.headers };
    },
    async cerrar() {
      await new Promise((r) => servidor.close(r));
      await db.cerrar();
    },
  };
}
