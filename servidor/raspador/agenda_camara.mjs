// Agenda de sesiones de la Cámara de Representantes (comisiones y plenaria).
//
// Fuente: la API REST de WordPress del propio sitio, tipo de contenido «evento»:
//   GET https://www.camara.gov.co/wp-json/wp/v2/evento?...        (JSON, sin nonce, sin sesión)
//   GET https://www.camara.gov.co/wp-json/wp/v2/comision_evento   (términos: id → nombre de la comisión o del salón)
// El sitio publica ahí las «órdenes del día» (PDF) de cada comisión y de la plenaria, las audiencias públicas y las
// reservas de salones. Hora de inicio: `meta.evento_datetime_start` («AAAA-MM-DDTHH:MM», hora de Bogotá, sin zona).
// Estado (vigente, programado, aplazado, cancelado), tipo y comisión salen de las clases de WordPress (`class_list`).
// Evidencia, límites y capturas: documentos/AGENDA-FUENTE-CAMARA-2026-10-28.md y pruebas/fixtures/real/2026-10-28/.
//
// Todo lo de este archivo es puro salvo `leerAgendaCamara`, que pide la fuente con el Fetcher del repo.
// Es un endpoint interno de WordPress, no una API documentada: si la estructura cambia, la lectura falla de forma visible.

import * as cheerio from "cheerio";

import { plano } from "../mapeo.mjs";
import { hoyBogota, sumarDias } from "../tiempo.mjs";
import { FuenteNoDisponible } from "./fetcher.mjs";
import { registroSesion, urlDelPortal } from "./modelos.mjs";

export const BASE_CAMARA = "https://www.camara.gov.co";
export const CAMPOS_EVENTO = "id,date,modified,link,title,content,meta.evento_datetime_start,meta.evento_datetime_end,class_list,comision_evento";

const TIPOS_DE_SESION = new Set(["orden-del-dia", "plenaria", "audiencia-publica", "control-politico", "debates-de-control-politico", "sesiones-conjuntas"]);

const ORDINALES = new Map([
  ["primera", "Primera"], ["segunda", "Segunda"], ["tercera", "Tercera"], ["cuarta", "Cuarta"], ["quinta", "Quinta"], ["sexta", "Sexta"], ["septima", "Séptima"],
]);

// Variantes de la misma comisión en el catálogo de la Cámara (hay términos repetidos o en mayúsculas) → nombre único.
// Clave: nombre sin tildes y en minúsculas.
const CANONICAS = new Map(
  [
    "Comisión de Derechos Humanos",
    "Comisión de Investigación y Acusación",
    "Comisión Legal Afro",
    "Comisión Legal de Acreditación Documental",
    "Comisión Legal de Cuentas",
    "Comisión Legal de Ética y Estatuto del Congresista",
    "Comisión Legal de Inteligencia y Contrainteligencia del Congreso",
    "Comisión Legal de Paz y Posconflicto",
    "Comisión Legal para la Equidad de la Mujer",
    "Comisión Especial de Vigilancia Organismo Electoral",
    "Comisión Especial Ordenamiento Territorial",
    "Comisión Especial Vigilancia de Organismos Control Público",
  ].map((n) => [plano(n), n]),
);

// Términos de «comision_evento» que NO son una comisión: salones (lugar), la Secretaría General (plenaria) y etiquetas sueltas.
const NO_COMISION = /^(salon-|secretaria-general$|agenda-diplomatica$|estatuto$|etica$)/;

const norm = (t) => String(t ?? "").replace(/\s+/g, " ").trim();
const textoHtml = (html) => norm(cheerio.load(`<div>${String(html ?? "")}</div>`)("div").text());

// ------------------------------------------------------------------------------------------ comisión y estado
/** Nombre canónico de la comisión a partir del término de WordPress. null si el término no es una comisión (salón, Secretaría General…). */
export function nombreComisionAgenda(slug, nombreTermino = null) {
  const s = String(slug ?? "");
  if (!s || NO_COMISION.test(s)) return null;
  const m = /^comision-(primera|segunda|tercera|cuarta|quinta|sexta|septima)$/.exec(s);
  if (m) return `Comisión ${ORDINALES.get(m[1])} Constitucional Permanente`;
  const nombre = norm(nombreTermino);
  if (!nombre) return null;
  return CANONICAS.get(plano(nombre)) ?? nombre;
}

function clasesDe(ev) {
  return Array.isArray(ev.class_list) ? ev.class_list.map(String) : [];
}
const sufijos = (ev, prefijo) => clasesDe(ev).filter((c) => c.startsWith(`${prefijo}-`)).map((c) => c.slice(prefijo.length + 1));

/** cancelado > aplazado > programado/vigente. Sin término de estado se trata como vigente (se vio en un evento real). */
export function estadoDelEvento(ev) {
  const e = new Set(sufijos(ev, "evento-estado"));
  if (e.has("cancelado")) return "cancelado";
  if (e.has("aplazado")) return "aplazado";
  if (e.has("programado") && !e.has("vigente")) return "programado";
  return "vigente";
}

// ------------------------------------------------------------------------------------------ proyectos
// «P.L.E. 041/26 Cámara acum P.L.E. 055/26 C», «P.A.L. 022/26 Cámara», «Proyecto de Ley No. 422 de 2026 Cámara»,
// «PL 010 y 575 de 2026». Los de «Senado» se descartan. Formato de salida = el del listado: «041/2026C» (3 cifras, año de 4, «C»).
const PREFIJO = String.raw`(?:P\.?\s?A\.?\s?L\.?|P\.?\s?L\.?\s?E\.?|P\.?\s?L\.?|Proyectos?\s+de\s+Acto\s+Legislativo|Proyectos?\s+de\s+Ley(?:\s+Estatutaria|\s+Org[aá]nica)?)`;
const RE_PROYECTO = new RegExp(
  String.raw`(?<![A-Za-zÁÉÍÓÚáéíóú.])${PREFIJO}(?![A-Za-z])\s*(?:No\.?|N[º°o]\.?)?\s*(\d{1,4})(?:\s*\/\s*(\d{4}|\d{2})|(?:\s+y\s+(\d{1,4}))?\s+de\s+(\d{4}))`,
  "gi",
);

export function formatoNumeroCamara(n, anio) {
  return `${String(Number(n)).padStart(3, "0")}/${anio}C`;
}

export function extraerNumerosProyecto(texto) {
  const t = norm(texto);
  const salida = [];
  const agregar = (n, anio) => {
    if (Number(n) < 1) return;
    const clave = formatoNumeroCamara(n, anio);
    if (!salida.includes(clave)) salida.push(clave);
  };
  for (const m of t.matchAll(RE_PROYECTO)) {
    const resto = t.slice(m.index + m[0].length, m.index + m[0].length + 14);
    if (/^\s*(Senado|S\b)/i.test(resto)) continue; // del Senado: no es un número de la Cámara
    const anioCorto = m[2];
    const anio = anioCorto ? (anioCorto.length === 2 ? `20${anioCorto}` : anioCorto) : m[4];
    agregar(m[1], anio);
    if (m[3]) agregar(m[3], anio);
  }
  return salida;
}

// ------------------------------------------------------------------------------------------ fecha y hora
const MESES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
const dos = (n) => String(n).padStart(2, "0");

/** Fechas completas (con año) escritas en un título: «28/10/2026», «28 de octubre de 2026». Como «AAAA-MM-DD». */
export function fechasDelTitulo(titulo) {
  const t = plano(titulo);
  const fechas = new Set();
  for (const m of t.matchAll(/(?<!\d)(\d{1,2})\/(\d{1,2})\/(\d{4})(?!\d)/g)) fechas.add(`${m[3]}-${dos(m[2])}-${dos(m[1])}`);
  for (const m of t.matchAll(/(?<!\d)(\d{1,2})\s+de\s+([a-z]+)\s+(?:de|del)\s+(\d{4})(?!\d)/g)) if (MESES[m[2]]) fechas.add(`${m[3]}-${dos(MESES[m[2]])}-${dos(m[1])}`);
  return [...fechas];
}

/** «2026-10-28T10:00» → «2026-10-28T10:00:00»; null si no tiene esa forma. */
export function fechaHoraBogota(valor) {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::\d{2})?$/.exec(String(valor ?? "").trim());
  if (!m || Number.isNaN(Date.parse(`${m[1]}T${m[2]}:${m[3]}:00Z`))) return null;
  return `${m[1]}T${m[2]}:${m[3]}:00`;
}

// ------------------------------------------------------------------------------------------ evento → sesión
/** Primer PDF del contenido que no sea una circular (las circulares modifican el orden del día pero no lo son). */
function urlOrdenDelDia(ev, baseUrl) {
  const $ = cheerio.load(String(ev.content?.rendered ?? ""));
  const pdfs = [];
  $("a[href]").each((_, a) => {
    const href = ($(a).attr("href") || "").trim();
    if (!/\.pdf(\?|#|$)/i.test(href)) return;
    const url = urlDelPortal(href, baseUrl)?.toString();
    if (url) pdfs.push({ url, texto: norm(`${$(a).text()} ${decodeURIComponent(url.split("/").pop() || "")}`) });
  });
  const orden = pdfs.find((p) => !/circular/i.test(p.texto)) ?? null;
  return orden?.url ?? null;
}

function lugarDelTitulo(titulo) {
  const m = /\bLugar:\s*(.+?)(?=\.?\s*(?:Hora:|Fecha:)|\.\s|$)/i.exec(titulo);
  return m ? norm(m[1]).replace(/[.\s]+$/, "") || null : null;
}

function tipoDeSesion(ev, titulo, esPlenaria) {
  if (esPlenaria) return "Plenaria";
  const tipos = sufijos(ev, "evento_tipo");
  if (tipos.includes("audiencia-publica")) return "Audiencia pública";
  if (tipos.includes("control-politico") || tipos.includes("debates-de-control-politico") || /control politico/.test(plano(titulo))) return "Debate de control político";
  return "Sesión de comisión";
}

/**
 * Convierte los eventos de la API en sesiones. Devuelve { sesiones, omitidas, advertencias }.
 *  - `terminosComision`: lista de { id, slug, name } de /wp/v2/comision_evento (para el nombre de las comisiones que no son las 7 constitucionales).
 *  - `desde`: «AAAA-MM-DD»; las sesiones de días anteriores se omiten (motivo «pasada»).
 * Una sesión es un evento de tipo orden del día, plenaria, audiencia pública o control político con comisión (o plenaria) y hora.
 * Se omiten, con motivo: canceladas, aplazadas (la fecha nueva no viene en el evento), reservas de salón y demás eventos,
 * agendas semanales, y datos incoherentes (fecha del título distinta de la del campo, hora de madrugada).
 */
export function parsearEventosAgenda(eventos, { terminosComision = [], desde = null, baseUrl = BASE_CAMARA } = {}) {
  if (!Array.isArray(eventos)) throw new FuenteNoDisponible("La agenda de la Cámara no devolvió una lista de eventos");
  const terminos = new Map(terminosComision.map((t) => [Number(t.id), t]));
  const omitidas = [];
  const advertencias = [];
  const porClave = new Map();

  for (const ev of eventos) {
    const titulo = textoHtml(ev?.title?.rendered);
    const omitir = (motivo, extra = {}) => omitidas.push({ id: ev?.id ?? null, motivo, titulo, ...extra });
    if (!ev || typeof ev !== "object" || !ev.meta || !Array.isArray(ev.class_list)) {
      omitir("estructura");
      advertencias.push(`El evento ${ev?.id ?? "?"} no trae meta ni class_list: la estructura de la API pudo cambiar.`);
      continue;
    }

    const tipos = sufijos(ev, "evento_tipo");
    if (!tipos.some((t) => TIPOS_DE_SESION.has(t))) {
      omitir("no_es_sesion");
      continue;
    }
    const esPlenaria = tipos.includes("plenaria");
    const slugs = sufijos(ev, "comision_evento");
    const ids = (Array.isArray(ev.comision_evento) ? ev.comision_evento : []).map(Number);
    let comision = null;
    if (!esPlenaria) {
      for (let i = 0; i < Math.max(slugs.length, ids.length) && !comision; i += 1) {
        comision = nombreComisionAgenda(slugs[i], terminos.get(ids[i])?.name);
      }
      if (!comision) {
        omitir("sin_comision");
        continue;
      }
    }

    const fechaHora = fechaHoraBogota(ev.meta.evento_datetime_start);
    if (!fechaHora) {
      omitir("fecha_invalida", { valor: ev.meta.evento_datetime_start ?? null });
      continue;
    }
    const describe = { fechaHora, comision };

    if (/\bagenda\b[^|]*\b(semana|del\s+\d{1,2}\s+al\s+\d{1,2})\b/i.test(plano(titulo)) && !esPlenaria) {
      omitir("agenda_semanal", describe);
      continue;
    }
    const estado = /cancelad[ao]/i.test(plano(titulo)) ? "cancelado" : estadoDelEvento(ev);
    if (estado === "cancelado") {
      omitir("cancelada", describe);
      continue;
    }
    if (estado === "aplazado") {
      omitir("aplazada", describe);
      continue;
    }
    const fechasTitulo = fechasDelTitulo(titulo);
    if (fechasTitulo.length && !fechasTitulo.includes(fechaHora.slice(0, 10))) {
      omitir("fecha_incoherente", { ...describe, fechasDelTitulo: fechasTitulo });
      advertencias.push(`Evento ${ev.id}: el título dice ${fechasTitulo.join(", ")} y el campo de fecha ${fechaHora.slice(0, 10)}; se omite.`);
      continue;
    }
    if (fechaHora.slice(11, 13) < "05") {
      omitir("hora_implausible", describe);
      advertencias.push(`Evento ${ev.id}: hora de inicio ${fechaHora.slice(11, 16)} (madrugada); se omite.`);
      continue;
    }
    if (desde && fechaHora.slice(0, 10) < desde) {
      omitir("pasada", describe);
      continue;
    }

    const tipo = tipoDeSesion(ev, titulo, esPlenaria);
    const numeros = extraerNumerosProyecto(`${titulo} ${textoHtml(ev.content?.rendered)}`);
    const clave = `${esPlenaria ? "plenaria" : "comision"}|${comision ?? ""}|${fechaHora}`;
    const url = urlOrdenDelDia(ev, baseUrl);
    const previa = porClave.get(clave);
    if (previa) {
      // Dos eventos para la misma sesión (p. ej. el orden del día y su circular): se funden.
      previa.ordenDelDiaUrl ??= url;
      previa.lugar ??= lugarDelTitulo(titulo);
      for (const n of numeros) if (!previa.proyectosNumeros.includes(n)) previa.proyectosNumeros.push(n);
      omitir("duplicada", describe);
      continue;
    }
    porClave.set(
      clave,
      registroSesion({
        camara: "camara", tipo, comision, fechaHora, lugar: lugarDelTitulo(titulo), ordenDelDiaUrl: url, proyectosNumeros: numeros,
      }),
    );
  }

  const sesiones = [...porClave.values()].sort((a, b) => a.fechaHora.localeCompare(b.fechaHora) || String(a.comision).localeCompare(String(b.comision)));
  return { sesiones, omitidas, advertencias };
}

// ------------------------------------------------------------------------------------------ lectura de la fuente
export const urlComisionesEvento = (baseUrl = BASE_CAMARA) => `${baseUrl}/wp-json/wp/v2/comision_evento?per_page=100&_fields=id,slug,name,count,parent,link`;

/** `desdePublicacion`: «AAAA-MM-DD». La API filtra por fecha de PUBLICACIÓN del evento, no por la de la sesión. */
export const urlEventos = ({ baseUrl = BASE_CAMARA, desdePublicacion, pagina = 1, porPagina = 100 }) =>
  `${baseUrl}/wp-json/wp/v2/evento?per_page=${porPagina}&page=${pagina}&orderby=date&order=desc&after=${desdePublicacion}T00:00:00&_fields=${CAMPOS_EVENTO}`;

function jsonLista(texto, donde) {
  let cuerpo;
  try {
    cuerpo = JSON.parse(texto);
  } catch {
    throw new FuenteNoDisponible(`${donde} no devolvió JSON (el sitio pudo cambiar o bloquear la solicitud)`);
  }
  if (!Array.isArray(cuerpo)) throw new FuenteNoDisponible(`${donde} no devolvió una lista (${String(cuerpo?.code ?? "estructura inesperada")})`);
  return cuerpo;
}

/**
 * Pide la agenda: 1 solicitud por los términos de comisión y 1 por cada 100 eventos publicados en los últimos `diasAtras` días
 * (lo normal es 1 o 2 páginas). Solo GET, con el Fetcher del repo (User-Agent, robots.txt, pausa, reintentos).
 * Devuelve { sesiones, omitidas, advertencias, solicitudes }.
 */
export async function leerAgendaCamara(fetcher, { baseUrl = BASE_CAMARA, ahora = new Date(), diasAtras = 14, diasPasados = 1, porPagina = 100, maxPaginas = 3 } = {}) {
  const hoy = hoyBogota(ahora);
  const desdePublicacion = sumarDias(hoy, -diasAtras);
  const terminos = jsonLista(await fetcher.get(urlComisionesEvento(baseUrl)), "El catálogo de comisiones de la agenda de la Cámara");
  let solicitudes = 1;
  const eventos = [];
  const vistos = new Set();
  for (let pagina = 1; pagina <= maxPaginas; pagina += 1) {
    let texto;
    try {
      texto = await fetcher.get(urlEventos({ baseUrl, desdePublicacion, pagina, porPagina }));
    } catch (e) {
      // WordPress responde 400 («rest_post_invalid_page_number») al pedir una página que no existe: la anterior estaba justo llena.
      if (pagina > 1 && e instanceof FuenteNoDisponible && /HTTP 400/.test(e.message)) break;
      throw e;
    }
    const lista = jsonLista(texto, "La agenda de la Cámara");
    solicitudes += 1;
    for (const ev of lista) if (!vistos.has(ev?.id)) {
      vistos.add(ev?.id);
      eventos.push(ev);
    }
    if (lista.length < porPagina) break;
  }
  const r = parsearEventosAgenda(eventos, { terminosComision: terminos, desde: sumarDias(hoy, -diasPasados), baseUrl });
  return { ...r, solicitudes, eventosLeidos: eventos.length };
}
