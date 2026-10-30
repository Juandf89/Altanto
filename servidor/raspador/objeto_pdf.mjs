// Objeto del proyecto leído del texto radicado (PDF), no del campo del portal.
//
// Un proyecto de ley abre su articulado, después de «DECRETA:», con el artículo 1 (casi siempre «Objeto»). Se toma ese artículo y se
// guarda como texto corto: NO se guarda el PDF ni su texto completo (los textos legales dicen que no se guardan copias de documentos).
//
// Costo (medido el 29-oct con textos radicados reales del Senado de 18 a 63 MB): el PDF se lee POR PARTES (cabecera Range, que los dos
// portales aceptan), solo hasta el artículo 2, y se baja entre el 20 y el 45 % del archivo; un escaneo sin texto se reconoce en las
// tres primeras páginas y se deja. Todo corre en un hilo aparte con memoria limitada (objeto_pdf_hilo.mjs), así que no frena las
// respuestas de la API ni puede tumbar la app.

// Lo que se guarda del artículo 1: suficiente para entender de qué trata, sin copiar el articulado.
const MAX_OBJETO = 1500;
const MAX_PAGINAS = 120;
// Un escaneo no trae capa de texto: si en las primeras páginas no hay casi nada, no vale la pena seguir.
const PAGINAS_PARA_DESCARTAR = 3;
const TEXTO_MINIMO = 100;
export const TAMANO_TROZO = 256 * 1024;

const norm = (t) => String(t ?? "").split(/\s+/).filter(Boolean).join(" ");
// «Artículo 1.», «ARTÍCULO 1°.», «Artículo 1o.», «Artículo primero.»
const ARTICULO_1 = String.raw`art[ií]culo\s+(?:1|primero|uno)\s*(?:[°ºo.]|\b)`;
const ARTICULO_2 = new RegExp(String.raw`\bart[ií]culo\s+(?:2|segundo|dos)\s*(?:[°ºo.]|\b)`, "i");

/**
 * Artículo 1 del texto de un proyecto (sin la etiqueta «Artículo 1°.» ni el título «Objeto.»), o null si no se reconoce el
 * articulado. Entre «DECRETA» y el artículo 1 puede haber encabezados («TÍTULO 1 / DISPOSICIONES GENERALES», «CAPÍTULO I»).
 */
export function objetoDeTexto(texto) {
  const plano = String(texto ?? "");
  // «DECRETA» puede aparecer citado en la exposición de motivos: vale la primera aparición seguida (de cerca) del artículo 1.
  const re = new RegExp(String.raw`DECRETA\s*:?((?:(?!art[ií]culo)[\s\S]){0,400}?)${ARTICULO_1}([\s\S]*)`, "gi");
  let m;
  while ((m = re.exec(plano))) {
    let cuerpo = m[2];
    const fin = ARTICULO_2.exec(cuerpo);
    if (fin) cuerpo = cuerpo.slice(0, fin.index);
    cuerpo = norm(cuerpo).replace(/^[\s.\-–—:]+/, "").replace(/^objeto\s*[.:\-–—]\s*/i, "");
    if (cuerpo.length < 20) continue;
    if (cuerpo.length > MAX_OBJETO) cuerpo = `${cuerpo.slice(0, MAX_OBJETO - 1).trimEnd()}…`;
    return cuerpo;
  }
  return null;
}

/**
 * Une los fragmentos de texto de una página. Algunos PDF parten una palabra en varios fragmentos («parágra» «fo» «s»): se pone un
 * espacio solo si entre uno y el siguiente hay un hueco de verdad (más de ~un cuarto del alto de la letra) o cambia el renglón.
 */
export function unirFragmentos(items) {
  let salida = "";
  let finX = null;
  let y = null;
  for (const x of items) {
    if (typeof x.str !== "string") continue;
    const [, , , alto, posX, posY] = x.transform || [];
    const altoLetra = alto || 10;
    if (salida && finX !== null && posY !== undefined) {
      if (Math.abs(posY - y) > altoLetra * 0.5) salida += "\n";
      else if (posX - finX > altoLetra * 0.25 && !/\s$/.test(salida) && !/^\s/.test(x.str)) salida += " ";
    }
    salida += x.str;
    finX = posX !== undefined ? posX + (x.width || 0) : null;
    y = posY;
    if (x.hasEOL) salida += "\n";
  }
  return salida;
}

/**
 * Objeto de un PDF que se lee por partes. `largo` = tamaño del archivo; `leerRango(inicio, fin)` devuelve los bytes [inicio, fin).
 * Devuelve { estado: "ok", objeto } o { estado: "no_legible" } (escaneo sin texto, o sin articulado reconocible).
 */
export async function extraerObjeto({ largo, leerRango }) {
  const { getDocument, PDFDataRangeTransport } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const inicial = await leerRango(0, Math.min(largo, TAMANO_TROZO));
  const transporte = new PDFDataRangeTransport(largo, inicial);
  let errorDeRed = null;
  transporte.requestDataRange = (inicio, fin) => {
    leerRango(inicio, fin).then(
      (datos) => transporte.onDataRange(inicio, datos),
      (e) => {
        errorDeRed = e;
        transporte.abort();
      },
    );
  };
  const doc = await getDocument({
    range: transporte,
    rangeChunkSize: TAMANO_TROZO,
    disableAutoFetch: true,
    disableStream: true,
    disableFontFace: true,
    useSystemFonts: false,
    verbosity: 0,
  }).promise;
  try {
    let texto = "";
    const paginas = Math.min(doc.numPages, MAX_PAGINAS);
    for (let i = 1; i <= paginas; i += 1) {
      const pagina = await doc.getPage(i);
      texto += `${unirFragmentos((await pagina.getTextContent()).items)}\n`;
      pagina.cleanup();
      const decreta = texto.search(/DECRETA/i);
      if (decreta >= 0 && ARTICULO_2.test(texto.slice(decreta))) break; // ya está el artículo 1 completo
      if (i >= PAGINAS_PARA_DESCARTAR && texto.trim().length < TEXTO_MINIMO) break; // escaneo
    }
    const objeto = objetoDeTexto(texto);
    return objeto ? { estado: "ok", objeto } : { estado: "no_legible" };
  } catch (e) {
    throw errorDeRed || e; // si falló una parte, el error que importa es el de la red, no el de pdf.js
  } finally {
    await doc.destroy();
  }
}

/** `leerRango` sobre bytes que ya están en memoria (pruebas, y servidores que no aceptan Range). */
export const rangosDe = (datos) => async (inicio, fin) => new Uint8Array(datos.subarray(inicio, fin));

/**
 * Objeto del PDF en `url`, leído por partes con `fetch`. Si el servidor no acepta Range, se baja entero (hasta `maxBytes`).
 * `maxBytes` también limita lo que se baja por partes. Devuelve { estado, objeto?, motivo?, bajado, pedidos }:
 * "ok" | "no_legible" (no se repite) | "error" (red o portal caído: se reintenta otro día).
 */
export async function objetoDeUrl(url, { userAgent, maxBytes = 40 * 1024 * 1024, timeoutMs = 30_000, pausaMs = 250, fetchFn = globalThis.fetch } = {}) {
  let bajado = 0;
  let pedidos = 0;
  const cabeceras = { "User-Agent": userAgent, Accept: "application/pdf,*/*;q=0.8" };
  const pedir = async (init = {}) => {
    if (pedidos > 0 && pausaMs) await new Promise((r) => setTimeout(r, pausaMs));
    pedidos += 1;
    const resp = await fetchFn(url, { ...init, headers: { ...cabeceras, ...(init.headers || {}) }, redirect: "follow", signal: AbortSignal.timeout(timeoutMs) });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp;
  };
  const leerCuerpo = async (resp) => {
    const datos = new Uint8Array(await resp.arrayBuffer());
    bajado += datos.length;
    if (bajado > maxBytes) throw new Error(`se bajaron más de ${maxBytes} bytes`);
    return datos;
  };
  try {
    const cabeza = await pedir({ method: "HEAD" });
    const largo = Number(cabeza.headers.get("content-length"));
    const porPartes = /bytes/i.test(cabeza.headers.get("accept-ranges") || "") && largo > 0;
    let leerRango;
    if (porPartes) {
      leerRango = async (inicio, fin) => {
        const resp = await pedir({ headers: { Range: `bytes=${inicio}-${fin - 1}` } });
        if (resp.status !== 206) throw new Error(`el servidor no devolvió la parte pedida (HTTP ${resp.status})`);
        return leerCuerpo(resp);
      };
    } else {
      if (largo > maxBytes) return { estado: "no_legible", motivo: "archivo demasiado grande y sin lectura por partes", bajado, pedidos };
      const todo = await leerCuerpo(await pedir());
      leerRango = rangosDe(todo);
    }
    const r = await extraerObjeto({ largo: porPartes ? largo : bajado, leerRango });
    return { ...r, bajado, pedidos };
  } catch (e) {
    // Un PDF dañado o uno que exige bajar más del tope no se va a leer mañana tampoco: no se repite. Lo demás (red) sí.
    const definitivo = /InvalidPDF|FormatError|MissingPDF|se bajaron más/.test(`${e?.name} ${e?.message}`);
    return { estado: definitivo ? "no_legible" : "error", motivo: e?.message || e?.name || "error", bajado, pedidos };
  }
}
