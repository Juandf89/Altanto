// Objeto del proyecto leído del texto radicado (PDF), no del campo del portal.
//
// Un proyecto de ley abre su articulado, después de «DECRETA:», con el artículo 1 (casi siempre «Objeto»). Se toma ese artículo y se
// guarda como texto corto: NO se guarda el PDF ni su texto completo (los textos legales dicen que no se guardan copias de documentos).
//
// pdfjs-dist se carga solo cuando hace falta (import dinámico): con la función apagada no cuesta memoria ni arranque, y si el paquete
// faltara, la lectura del objeto falla sola sin tumbar la corrida.

// Lo que se guarda del artículo 1: suficiente para entender de qué trata, sin copiar el articulado.
const MAX_OBJETO = 1500;

const MAX_PAGINAS = 120;
const norm = (t) => String(t ?? "").split(/\s+/).filter(Boolean).join(" ");
// «Artículo 1.», «ARTÍCULO 1°.», «Artículo 1o.», «Artículo primero.»
const ARTICULO_1 = String.raw`art[ií]culo\s+(?:1|primero|uno)\s*(?:[°ºo.]|\b)`;
const ARTICULO_2 = new RegExp(String.raw`\bart[ií]culo\s+(?:2|segundo|dos)\s*(?:[°ºo.]|\b)`, "i");

/**
 * Artículo 1 del texto de un proyecto (sin la etiqueta «Artículo 1°.»), o null si no se reconoce el articulado.
 * `texto` es el texto del PDF; el artículo va desde «DECRETA:» hasta «Artículo 2».
 */
export function objetoDeTexto(texto) {
  const plano = String(texto ?? "");
  // «DECRETA» aparece una vez, pero un ponente puede citarlo en la exposición de motivos: se prueba cada aparición
  // y vale la primera que va seguida del artículo 1.
  const re = new RegExp(String.raw`DECRETA\s*:?\s*(?:EL\s+CONGRESO[^\n]{0,40}\s*)?${ARTICULO_1}([\s\S]*)`, "gi");
  let m;
  while ((m = re.exec(plano))) {
    let cuerpo = m[1];
    const fin = ARTICULO_2.exec(cuerpo);
    if (fin) cuerpo = cuerpo.slice(0, fin.index);
    // Sin el título del artículo («Objeto.», «Objeto y ámbito de aplicación.» se deja: solo se quita el «Objeto.» suelto).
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

/** Texto de las primeras páginas del PDF hasta que aparezca el artículo 2 (el articulado), con tope de páginas. */
export async function textoDePdf(datos) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await getDocument({
    data: new Uint8Array(datos),
    useSystemFonts: false,
    disableFontFace: true,
    verbosity: 0,
  }).promise;
  try {
    let texto = "";
    const paginas = Math.min(doc.numPages, MAX_PAGINAS);
    for (let i = 1; i <= paginas; i += 1) {
      const pagina = await doc.getPage(i);
      const contenido = await pagina.getTextContent();
      texto += `${unirFragmentos(contenido.items)}\n`;
      pagina.cleanup();
      const decreta = texto.search(/DECRETA/i);
      if (decreta >= 0 && ARTICULO_2.test(texto.slice(decreta))) break; // ya está el artículo 1 completo
    }
    return texto;
  } finally {
    await doc.destroy();
  }
}

/** El PDF del texto radicado entre los documentos del proyecto: «Texto radicado» (Senado) o la primera «Publicación» (Cámara). */
export function pdfDelTextoRadicado(documentos) {
  const esPdf = (d) => /\.pdf(?:$|[?#])/i.test(d.url);
  const radicado = documentos.find((d) => d.tipo === "Texto radicado" && esPdf(d));
  if (radicado) return radicado.url;
  const publicacion = documentos.find((d) => d.tipo === "Publicación" && esPdf(d) && !/ponencia|informe|pliego|gaceta/i.test(d.titulo || ""));
  return publicacion ? publicacion.url : null;
}

/**
 * Objeto de un proyecto desde su texto radicado. Devuelve { objeto, estado }:
 *  - estado "ok": `objeto` es el artículo 1;
 *  - estado "no_legible": se leyó el PDF (o no hay PDF) y no se reconoce el articulado. Lo normal es un escaneo sin capa de texto
 *    (medido el 29-oct: así vienen casi todos los textos radicados recientes del Senado); leerlo exigiría OCR. No se repite;
 *  - estado "grande": el archivo supera `maxBytes`. No se repite mientras el tope siga igual;
 *  - estado "error": no se pudo descargar o leer ahora (caída del portal): se reintenta otro día.
 */
export async function objetoDesdePdf(fetcher, documentos, { maxBytes = 30 * 1024 * 1024 } = {}) {
  const url = pdfDelTextoRadicado(documentos);
  if (!url) return { objeto: null, estado: "no_legible" };
  let datos;
  try {
    datos = await fetcher.get(url, { binario: true, maxBytes });
  } catch (e) {
    if (/supera/.test(String(e?.message))) return { objeto: null, estado: "grande" };
    return { objeto: null, estado: "error", motivo: e?.message || "descarga" };
  }
  try {
    const objeto = objetoDeTexto(await textoDePdf(datos));
    return objeto ? { objeto, estado: "ok" } : { objeto: null, estado: "no_legible" };
  } catch (e) {
    return { objeto: null, estado: "error", motivo: e?.name || "lectura del PDF" };
  }
}
