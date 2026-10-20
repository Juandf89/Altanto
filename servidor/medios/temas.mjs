// Tema de una noticia = la comisión constitucional permanente cuyo asunto toca el titular.
//
// Las materias de cada comisión salen del artículo 2 de la Ley 3 de 1992 modificado por la Ley 754 de 2002 (las mismas
// siete comisiones en Senado y Cámara). Las palabras clave son una HEURÍSTICA DEL REDACTOR, revisable por el Product Lead:
// sirven para ordenar titulares, no para decidir a qué comisión llega un proyecto. Se compara sin tildes ni mayúsculas.
//
// Sintaxis de las palabras: «frase» exige esa palabra o frase completa; «raiz*» acepta cualquier palabra que empiece así.

export const COMISIONES_TEMAS = [
  {
    clave: "primera",
    nombre: "Comisión Primera",
    materias: "Reforma constitucional, leyes estatutarias, organización territorial, organismos de control, contratación administrativa, notariado y registro, derechos y garantías, rama legislativa, paz, propiedad intelectual, asuntos étnicos",
    palabras: [
      "reforma constitucional", "ley estatutaria", "constituyente", "organizacion territorial", "ordenamiento territorial", "notariado",
      "registro civil", "registraduria", "procuraduria", "contraloria", "defensoria del pueblo", "fiscalia", "contratacion publica",
      "contratacion estatal", "derechos humanos", "tutela", "acuerdo de paz", "proceso de paz", "paz total", "jep", "propiedad intelectual",
      "derechos de autor", "pueblos indigenas", "indigena*", "afrocolombian*", "consulta previa", "reforma politica", "partidos politicos",
      "participacion ciudadana", "referendo", "consulta popular", "revocatoria", "codigo penal", "reforma a la justicia", "carcel*",
      "penitenciari*", "congreso de la republica", "estatuto de la oposicion",
    ],
  },
  {
    clave: "segunda",
    nombre: "Comisión Segunda",
    materias: "Política internacional, tratados, defensa nacional y fuerza pública, carrera diplomática, comercio exterior, política portuaria, fronteras, nacionalidad, extranjería y migración, honores y monumentos públicos, servicio militar, zonas francas",
    palabras: [
      "tratado*", "relaciones internacionales", "politica exterior", "cancilleria", "fuerza publica", "fuerzas militares", "defensa nacional",
      "ejercito", "armada", "fuerza aerea", "policia nacional", "servicio militar", "diplomatic*", "consular*", "comercio exterior",
      "integracion economica", "politica portuaria", "puertos", "frontera*", "nacionalidad", "extranjer*", "migrante*", "migracion",
      "zona franca", "zonas francas", "libre comercio", "acuerdo comercial", "honores", "homenaje*", "monumento*", "busto*", "conmemor*",
    ],
  },
  {
    clave: "tercera",
    nombre: "Comisión Tercera",
    materias: "Hacienda y crédito público, impuestos y exenciones, régimen monetario y Banco de la República, monopolios y empréstitos, mercado de valores, planeación nacional, régimen de cambios y actividad financiera, bursátil y aseguradora",
    palabras: [
      "hacienda publica", "ministerio de hacienda", "credito publico", "deuda publica", "impuesto*", "tributari*", "reforma tributaria", "iva",
      "exencion*", "banco de la republica", "banca central", "politica monetaria", "monopolio*", "emprestito*", "mercado de valores",
      "sector financiero", "superintendencia financiera", "aseguradora*", "seguros", "planeacion nacional", "regimen de cambios",
      "captacion de ahorro", "dian", "gravamen*", "arancel*",
    ],
  },
  {
    clave: "cuarta",
    nombre: "Comisión Cuarta",
    materias: "Presupuesto, control fiscal, bienes nacionales, propiedad industrial, patentes y marcas, establecimientos públicos, control de calidad y de precios, contratación administrativa",
    palabras: [
      "presupuesto*", "control fiscal", "bienes nacionales", "propiedad industrial", "patente*", "marcas", "establecimientos publicos",
      "control de calidad", "control de precios", "regulacion de precios", "regimen de precios", "regalias",
    ],
  },
  {
    clave: "quinta",
    nombre: "Comisión Quinta",
    materias: "Régimen agropecuario, ecología, medio ambiente y recursos naturales, adjudicación de tierras, recursos ictiológicos y asuntos del mar, minas y energía, corporaciones autónomas regionales",
    palabras: [
      "agropecuari*", "agricult*", "campesin*", "reforma agraria", "tierras", "baldios", "medio ambiente", "ambiental*", "ecolog*",
      "recursos naturales", "biodiversidad", "deforestacion", "cambio climatico", "pesca", "pesquer*", "ictiolog*", "asuntos del mar", "minas",
      "mineri*", "mineria", "energia*", "energetic*", "hidrocarburo*", "petroleo", "fracking", "corporaciones autonomas regionales",
      "bienestar animal", "maltrato animal", "fauna", "animales",
    ],
  },
  {
    clave: "sexta",
    nombre: "Comisión Sexta",
    materias: "Comunicaciones y medios de comunicación, espectro, sistemas digitales e informática, investigación científica y tecnológica, calamidades públicas, servicios públicos, obras públicas y transporte, turismo, educación y cultura",
    palabras: [
      "comunicaciones", "telecomunicacion*", "espectro", "internet", "conectividad", "medios de comunicacion", "television", "inteligencia artificial",
      "informatica", "digital*", "ciencia", "tecnologia*", "investigacion cientifica", "calamidad*", "servicios publicos", "acueducto*",
      "alcantarillado", "obras publicas", "infraestructura", "transporte*", "transito", "vias", "peaje*", "aeropuerto*", "aviacion", "turismo",
      "turistic*", "educacion", "universidad*", "colegio*", "docente*", "escolar*", "icfes", "cultura", "patrimonio cultural",
    ],
  },
  {
    clave: "septima",
    nombre: "Comisión Séptima",
    materias: "Estatuto del servidor público y del trabajador, régimen salarial y prestacional, sindicatos, seguridad social, carrera administrativa, recreación y deportes, salud, vivienda y economía solidaria, asuntos de la mujer y de la familia",
    palabras: [
      "servidor publico", "servidores publicos", "trabajador*", "laboral*", "trabajo", "empleo", "salario*", "pension*", "pensional*", "prestacional*",
      "sindicat*", "seguridad social", "cesantias", "carrera administrativa", "recreacion", "deporte*", "deportivo*", "salud", "eps", "hospital*",
      "medicamento*", "vivienda", "economia solidaria", "cooperativa*", "mujer*", "familia*", "violencia de genero", "licencia de maternidad",
      "licencia de paternidad", "cuidado", "adulto mayor", "adultos mayores",
    ],
  },
];

/** Minúsculas, sin tildes y con todo lo que no es letra o dígito convertido en un espacio. */
export function planoParaTemas(texto) {
  const t = String(texto || "").toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "").replace(/[^a-z0-9ñ]+/g, " ").trim();
  return ` ${t} `;
}

function compilar(palabra) {
  const prefijo = palabra.endsWith("*");
  const base = planoParaTemas(prefijo ? palabra.slice(0, -1) : palabra).trimEnd();
  return prefijo ? base : `${base} `;
}

const COMPILADAS = COMISIONES_TEMAS.map((c) => ({ ...c, patrones: c.palabras.map(compilar) }));

/**
 * Comisión que mejor encaja con el titular (la de más palabras distintas coincidentes; en un empate gana la de
 * número más bajo), o null si ninguna coincide. `exigir` = texto que el titular debe contener para asignarle tema.
 */
export function temaDeTitular(titular, { exigir = null } = {}) {
  const plano = planoParaTemas(titular);
  if (exigir && !plano.includes(planoParaTemas(exigir).trimEnd())) return null;
  let mejor = null;
  let puntaje = 0;
  for (const c of COMPILADAS) {
    const n = c.patrones.filter((p) => plano.includes(p)).length;
    if (n > puntaje) {
      mejor = c;
      puntaje = n;
    }
  }
  return mejor ? mejor.nombre : null;
}

export const NOMBRES_DE_TEMAS = COMISIONES_TEMAS.map((c) => c.nombre);

/** «Comisión Séptima Constitucional Permanente» → «Comisión Séptima»; null si no es una de las siete constitucionales. */
export function temaDeComision(nombre) {
  const plano = planoParaTemas(nombre);
  if (!plano.startsWith(" comision ")) return null;
  const c = COMISIONES_TEMAS.find((x) => plano.startsWith(` comision ${x.clave} `));
  return c ? c.nombre : null;
}
