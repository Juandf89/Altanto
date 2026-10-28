/**
 * Funciones de PRESENTACIÓN de texto. Nunca cambian el dato: solo cómo se ve en pantalla.
 * Los portales entregan títulos del Senado y estados en MAYÚSCULAS, autores en mayúsculas y puntos finales, y nombres de
 * archivo como título de documento (QA H-07, H-13, H-15). Estas funciones los hacen legibles sin inventar nada.
 *
 * Límite conocido (suposición, no verificada contra todos los títulos): al pasar un texto de MAYÚSCULAS a oración se
 * pierden las mayúsculas de nombres propios que no estén en las listas de abajo (p. ej. un municipio poco común).
 */

const LETRA_MAYUS = /\p{Lu}/u;
const LETRA = /\p{L}/u;

/** Cierto si casi todas las letras son mayúsculas (texto de 8 letras o más). */
export function esMayusculas(s: string): boolean {
  const letras = [...s].filter((c) => LETRA.test(c));
  if (letras.length < 8) return false;
  return letras.filter((c) => LETRA_MAYUS.test(c)).length / letras.length > 0.8;
}

const SIGLAS = new Set(
  (
    "DIAN SENA ICBF IVA EPS IPS DANE PIB ONU OIT OMS OCDE TIC TICS UVT SMLMV JEP ESAL UNAL SISBEN SGSSS SGP PYMES MIPYMES " +
    "CAR ANLA INVIMA ICETEX FOMAG ADRES SOAT RUNT UPME CRC CREG CRA ICA IDEAM IGAC DNP DAFP UNGRD ARL AFP UTL CNE ESE " +
    "TLC PND POT ZOMAC PDET EEUU UE ELN FARC CONPES UARIV SIC SSF ICFES MEN MINTIC"
  ).split(" "),
);

// Nombres propios frecuentes en títulos de proyectos. Se buscan sobre el texto ya en minúscula.
const PROPIOS = [
  "Colombia",
  "Bogotá",
  "Medellín",
  "Cali",
  "Barranquilla",
  "Cartagena",
  "Manizales",
  "Pereira",
  "Bucaramanga",
  "Cúcuta",
  "Santa Marta",
  "Amazonas",
  "Antioquia",
  "Arauca",
  "Atlántico",
  "Bolívar",
  "Boyacá",
  "Caldas",
  "Caquetá",
  "Casanare",
  "Cauca",
  "Cesar",
  "Chocó",
  "Córdoba",
  "Cundinamarca",
  "Guainía",
  "Guaviare",
  "Huila",
  "La Guajira",
  "Magdalena",
  "Meta",
  "Nariño",
  "Norte de Santander",
  "Putumayo",
  "Quindío",
  "Risaralda",
  "San Andrés",
  "Santander",
  "Sucre",
  "Tolima",
  "Valle del Cauca",
  "Vaupés",
  "Vichada",
  "Catatumbo",
  "Congreso de la República",
  "Congreso",
  "República",
  "Constitución Política",
  "Constitución",
  "Senado",
  "Cámara de Representantes",
  "Gobierno Nacional",
  "Estado colombiano",
  "Pacífico",
  "Caribe",
  "Amazonía",
  "Orinoquía",
  "Latinoamérica",
  "América Latina",
  "Unión Europea",
  "Naciones Unidas",
].sort((a, b) => b.length - a.length);

const PARTICULAS = new Set([
  "de",
  "del",
  "la",
  "las",
  "los",
  "el",
  "y",
  "e",
  "da",
  "di",
  "do",
  "van",
  "von",
  "der",
  "den",
]);

const mayus1 = (s: string) => (s ? s.charAt(0).toLocaleUpperCase("es-CO") + s.slice(1) : s);

/** «H.S.», «D.C.», «P.L.193-2026SC»: abreviaturas y códigos se dejan tal cual. */
const esCodigo = (t: string) => /\d/.test(t) || /^(?:\p{Lu}\.)+\p{Lu}?\.?$/u.test(t);

/** De MAYÚSCULAS a oración: «POR LA CUAL SE MODIFICA LA LEY 1751» → «Por la cual se modifica la Ley 1751». */
export function aOracion(texto: string): string {
  if (!esMayusculas(texto)) return texto;
  const partes = texto.split(/(\s+|[(),;:«»"“”/])/);
  let r = partes.map((t) => (SIGLAS.has(t) || esCodigo(t) ? t : t.toLocaleLowerCase("es-CO"))).join("");
  for (const p of PROPIOS) {
    const re = new RegExp(`(?<![\\p{L}])${p.toLocaleLowerCase("es-CO")}(?![\\p{L}])`, "gu");
    r = r.replace(re, p);
  }
  // «ley 1751», «decreto 2591», «ley estatutaria 1751»: la norma citada lleva mayúscula inicial.
  r = r.replace(/(?<![\p{L}])(ley|decreto|resolución|acuerdo|código)(?=\s+(?:\d|estatutaria|orgánica|marco))/gu, (m) =>
    mayus1(m),
  );
  // Inicio de texto y de oración.
  r = r.replace(/^(\s*)(\p{L})/u, (_, a: string, b: string) => a + b.toLocaleUpperCase("es-CO"));
  r = r.replace(/([.!?]\s+)(\p{Ll})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase("es-CO"));
  return r;
}

/** Nombre de persona: quita el punto final de «ÁLVAREZ BARRERA.» y pasa MAYÚSCULAS a «Álvarez Barrera». */
export function nombrePropio(nombre: string): string {
  let n = nombre.trim().replace(/\s+/g, " ");
  if (/\p{L}{3,}\.$/u.test(n)) n = n.slice(0, -1); // «Barrera.»; las abreviaturas («Jr.», «H.S.») conservan su punto
  if (!esMayusculas(n)) return n;
  return n
    .split(" ")
    .map((palabra, i) => {
      if (esCodigo(palabra)) return palabra;
      const bajo = palabra.toLocaleLowerCase("es-CO");
      if (i > 0 && PARTICULAS.has(bajo)) return bajo;
      return bajo.replace(/(^|[-'’])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase("es-CO"));
    })
    .join(" ");
}

const EXTENSION = /\.(pdf|docx?|xlsx?|pptx?|odt|rtf|xhtml|html?|zip|rar|txt)$/i;

/** ¿El «título» es en realidad un nombre de archivo? (sin espacios y con guiones o guiones bajos, o con extensión). */
export function pareceNombreDeArchivo(t: string): boolean {
  const s = t.trim();
  return EXTENSION.test(s) || (!/\s/.test(s) && /[_-]/.test(s) && s.length > 12);
}

/** Título legible de un documento: sin extensión, sin guiones bajos y en oración si venía en mayúsculas. */
export function tituloDocumento(titulo: string): string {
  const t = titulo.trim();
  if (!pareceNombreDeArchivo(t)) return aOracion(t);
  const limpio = t
    .replace(EXTENSION, "")
    .replace(/_+/g, " ")
    .replace(/(?<=\p{L})-(?=\p{L})/gu, " ") // los guiones entre cifras («2026-2027») se conservan
    .replace(/\s+/g, " ")
    .trim();
  return mayus1(aOracion(limpio));
}

/** Entradas de la Imprenta que no son un documento sino su portada («index.xhtml», «Publicación»). */
export function esPortadaDeImprenta(titulo: string | null, urlOrigen: string): boolean {
  let host = "";
  let ruta = "";
  try {
    const u = new URL(urlOrigen);
    host = u.hostname;
    ruta = u.pathname;
  } catch {
    return false;
  }
  if (!host.endsWith("imprenta.gov.co")) return false;
  const generico = !titulo || /^(index\.x?html?|publicaci[oó]n)$/i.test(titulo.trim());
  const portada = ruta === "/" || ruta === "" || /\/(index\.x?html?)?$/i.test(ruta);
  return generico && portada;
}
