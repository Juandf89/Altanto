// Registros normalizados que producen los scrapers y consume el ETL (RF-ING-04).
// Las fechas son «AAAA-MM-DD»; las fechas con hora son texto «AAAA-MM-DDTHH:MM:SS» en hora de Bogotá, sin zona.

export const CAMARAS = new Set(["senado", "camara"]);
export const TIPOS_PROYECTO = new Set(["proyecto_de_ley", "acto_legislativo"]);

const MESES = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8,
  septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
};

const sinTildes = (t) => t.normalize("NFD").replace(/\p{Mn}/gu, "");
const dos = (n) => String(n).padStart(2, "0");

function fechaSegura(a, m, d) {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const f = new Date(Date.UTC(a, m - 1, d));
  if (f.getUTCFullYear() !== a || f.getUTCMonth() !== m - 1 || f.getUTCDate() !== d) return null;
  return `${a}-${dos(m)}-${dos(d)}`;
}

/** Acepta 2026-10-14, 2026/10/14, 14/10/2026, 14-10-2026 y «14 de octubre de 2026». */
export function parseFecha(texto) {
  if (!texto) return null;
  const t = sinTildes(String(texto).trim().toLowerCase());
  let m = t.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return fechaSegura(+m[1], +m[2], +m[3]);
  m = t.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) return fechaSegura(+m[3], +m[2], +m[1]);
  m = t.match(/(\d{1,2})\s+de\s+([a-z]+)\s+(?:de\s+)?(\d{4})/);
  if (m && MESES[m[2]]) return fechaSegura(+m[3], MESES[m[2]], +m[1]);
  return null;
}

/** Fecha con hora opcional (HH:MM). Sin hora, 00:00. Texto «AAAA-MM-DDTHH:MM:00» en hora de Bogotá. */
export function parseFechaHora(texto) {
  const fecha = parseFecha(texto);
  if (fecha === null) return null;
  const m = String(texto).match(/(\d{1,2}):(\d{2})/);
  const hora = m && +m[1] < 24 && +m[2] < 60 ? `${dos(+m[1])}:${m[2]}` : "00:00";
  return `${fecha}T${hora}:00`;
}

export function parseEntero(texto) {
  if (!texto) return null;
  const m = String(texto).match(/\d[\d.]*/);
  return m ? Number(m[0].replace(/\./g, "")) : null;
}

/** Tope del objeto que se guarda (la columna es TEXT: 64 KB; el objeto de una ficha ronda los 1.000 caracteres). */
export const MAX_OBJETO = 8000;
const limpiar = (v) => String(v).split(/\s+/).filter(Boolean).join(" ");

function obligatorio(valor, nombre) {
  const v = limpiar(valor ?? "");
  if (!v) throw new Error(`campo obligatorio vacío: ${nombre}`);
  return v;
}

export function registroHito({ tipo = null, fecha = null, instancia = null, descripcion, fuenteUrl = null }) {
  return { tipo, fecha, instancia, descripcion, fuenteUrl };
}

export function registroVotacion({ instancia = null, fecha = null, aFavor = null, enContra = null, abstenciones = null, resultado = null, fuenteUrl = null }) {
  return { instancia, fecha, aFavor, enContra, abstenciones, resultado, fuenteUrl };
}

/**
 * URL tomada de un portal: solo http(s), y del mismo origen que el portal o de uno de los `dominios` permitidos.
 * Devuelve un objeto URL o null. Evita que un dato manipulado haga pedir otro host (la barra invertida cambia el host
 * en WHATWG) o guarde enlaces javascript: o data:.
 */
export function urlDelPortal(href, baseUrl, { dominios = [] } = {}) {
  let u;
  try {
    u = new URL(href, baseUrl);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const mismo = u.origin === new URL(baseUrl).origin;
  const permitido = mismo || dominios.some((d) => u.hostname === d || u.hostname.endsWith(`.${d}`));
  return permitido ? u : null;
}

export function registroDocumento({ url, tipo = null, titulo = null, gacetaNumero = null }) {
  return { url, tipo, titulo, gacetaNumero };
}

export function registroSesion({ camara, tipo = null, comision = null, fechaHora, lugar = null, ordenDelDiaUrl = null, proyectosNumeros = [] }) {
  if (!CAMARAS.has(camara)) throw new Error(`cámara inválida: ${camara}`);
  return { camara, tipo, comision, fechaHora, lugar, ordenDelDiaUrl, proyectosNumeros };
}

/** Valida y normaliza (espacios) como el modelo de Pydantic del backend Python. Lanza Error si no cumple. */
export function registroProyecto(d) {
  if (!CAMARAS.has(d.camara)) throw new Error(`cámara inválida: ${d.camara}`);
  const tipoProyecto = d.tipoProyecto ?? "proyecto_de_ley";
  if (!TIPOS_PROYECTO.has(tipoProyecto)) throw new Error(`tipo de proyecto inválido: ${tipoProyecto}`);
  return {
    camara: d.camara,
    numero: obligatorio(d.numero, "numero"),
    tipoProyecto,
    titulo: obligatorio(d.titulo, "titulo"),
    // null = la ficha no se leyó; '' = se leyó y el portal no informa el objeto.
    objeto: d.objeto == null ? null : limpiar(d.objeto).slice(0, MAX_OBJETO),
    objetoFuente: d.objetoFuente ?? null, // 'pdf' | 'no_legible' | 'grande:N' cuando se intentó leer el texto radicado
    autores: d.autores ?? [],
    comision: d.comision ?? null,
    estado: d.estado ?? null,
    estadoCodigo: d.estadoCodigo ?? null,
    legislatura: d.legislatura ?? null,
    fechaRadicacion: d.fechaRadicacion ?? null,
    enTramite: d.enTramite ?? true,
    urlFuente: d.urlFuente ?? null,
    urlDetalle: d.urlDetalle ?? null,
    hitos: d.hitos ?? [],
    votaciones: d.votaciones ?? [],
    documentos: d.documentos ?? [],
  };
}
