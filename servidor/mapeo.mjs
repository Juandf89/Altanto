// Traducción de los registros de los scrapers a los valores que exige el esquema.
//
// El esquema fija enumerados (tipo de hito, de documento, de comisión, de participante) que los portales no
// entregan con esos nombres. Las reglas de este módulo son HEURÍSTICAS DEL REDACTOR, escritas sin evidencia de
// OL-102: cuando haya HTML real hay que revisarlas una por una. Lo que no se reconoce cae en un valor neutro
// ('otro', 'texto_radicado', 'legal', 'congresista') y no se inventa.

export const TIPO_PROYECTO_A_DB = { proyecto_de_ley: "proyecto_ley", acto_legislativo: "proyecto_acto_legislativo" };
export const TIPO_PROYECTO_DE_DB = Object.fromEntries(Object.entries(TIPO_PROYECTO_A_DB).map(([k, v]) => [v, k]));

/** Minúsculas y sin tildes para comparar textos de los portales. */
export const plano = (texto) => (texto || "").toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "");

// ---------------------------------------------------------------------------------------------- periodo
export function periodoValido(texto) {
  const m = /^(\d{4})-(\d{4})$/.exec(texto);
  return Boolean(m) && Number(m[2]) === Number(m[1]) + 1;
}

/** La legislatura empieza el 20 de julio (Constitución art. 138, sin verificar en la fuente). `fecha` = «AAAA-MM-DD». */
export function periodoDeFecha(fecha) {
  const [a, m, d] = fecha.split("-").map(Number);
  const inicio = m > 7 || (m === 7 && d >= 20) ? a : a - 1;
  return `${inicio}-${inicio + 1}`;
}

/** ¿La fecha de radicación cae fuera de las fechas de su periodo (20-jul a 19-jul del año siguiente)? Falso si falta algún dato. */
export function fechaFueraDelPeriodo(fecha, periodo) {
  const m = /^(\d{4})-(\d{4})$/.exec(periodo || "");
  if (!fecha || !m) return false;
  return fecha < `${m[1]}-07-20` || fecha > `${m[2]}-07-19`;
}

/** '2026-2027' a partir del texto del portal o, si no lo trae, de la fecha de radicación. */
export function periodoLegislativo(legislatura, fechaRadicacion) {
  if (legislatura) {
    const m = /(\d{4})\D{1,4}(\d{4})/.exec(legislatura);
    if (m && Number(m[2]) === Number(m[1]) + 1) return `${m[1]}-${m[2]}`;
  }
  if (fechaRadicacion) return periodoDeFecha(fechaRadicacion);
  return null;
}

// ---------------------------------------------------------------------------------- comisiones y participantes
export function tipoComision(nombre) {
  const n = plano(nombre);
  if (n.includes("accidental")) return "accidental";
  if (/\b(primera|segunda|tercera|cuarta|quinta|sexta|septima)\b/.test(n)) return "constitucional_permanente";
  return "legal";
}

const ENTIDADES = ["ministerio", "fiscalia", "contraloria", "procuraduria", "defensoria", "consejo", "corte", "registraduria"];

export function tipoParticipante(nombre) {
  const n = plano(nombre);
  if (/^(el |la )?(ministro|ministra)\b/.test(n)) return "ministro";
  if (ENTIDADES.some((e) => n.startsWith(e)) || /^(el |la )?(fiscal|contralor|procurador|defensor)/.test(n)) return "entidad";
  if (n.includes("iniciativa popular") || n.includes("iniciativa ciudadana")) return "iniciativa_popular";
  return "congresista";
}

// ---------------------------------------------------------------------------------------------- documentos
/**
 * Número de la Gaceta del Congreso que nombra un texto, como lo muestra el portal: «Primera Ponencia — GACETA 1302/2026»
 * → «1302/2026» (número/año). Null si no hay un número reconocible. La fecha de la Gaceta no se deduce: el portal solo da el año.
 * El Senado también la escribe con el año de 2 dígitos («Gaceta 1610/26»): se normaliza a 4 para que sea un solo formato.
 */
export function numeroDeGaceta(texto) {
  const m = /\bgaceta(?:\s+del\s+congreso)?\s*(?:n[o.°º]*\s*)?(\d{1,5})\s*(?:\/|-|\bde\b)\s*(\d{4}|\d{2})\b/.exec(plano(texto));
  return m ? `${Number(m[1])}/${m[2].length === 2 ? `20${m[2]}` : m[2]}` : null;
}

export function tipoDocumento(tipo, titulo) {
  const t = plano(`${tipo || ""} ${titulo || ""}`);
  if (t.includes("gaceta")) return "gaceta_congreso";
  if (t.includes("ficha")) return t.includes("acto legislativo") ? "ficha_tecnica_acto_legislativo" : "ficha_tecnica_ley";
  if (t.includes("informe")) return "informe_legislativo_senado";
  return "texto_radicado";
}

// ------------------------------------------------------------------------------------ hitos y votaciones
export function tipoHito(tipo, descripcion) {
  const t = plano(`${tipo || ""} ${descripcion || ""}`);
  if (t.includes("radic")) return "radicacion";
  if (t.includes("gaceta")) return "publicacion_gaceta";
  if (t.includes("repart")) return "reparto";
  if (t.includes("ponencia") && t.includes("segundo")) return "ponencia_segundo_debate";
  if (t.includes("ponencia")) return "ponencia_primer_debate";
  if (t.includes("aprob") && (t.includes("plenaria") || t.includes("segundo debate"))) return "aprobacion_plenaria";
  if (t.includes("aprob") && (t.includes("comision") || t.includes("primer debate"))) return "aprobacion_comision";
  if (t.includes("concilia")) return "conciliacion";
  if (t.includes("sanci")) return "sancion";
  if (t.includes("archiv")) return "archivo";
  return "otro";
}

export function resultadoVotacion(texto) {
  const t = plano(texto);
  if (t.includes("aprob")) return "aprobado";
  if (["negad", "hundid", "rechaz", "archiv"].some((p) => t.includes(p))) return "negado";
  return "otro";
}

export function tipoHitoDeVotacion(instancia) {
  const t = plano(instancia);
  if (t.includes("plenaria")) return "aprobacion_plenaria";
  if (t.includes("comision")) return "aprobacion_comision";
  return "otro";
}

/**
 * Hitos listos para la tabla `hito` (con la votación del debate dentro, D13-20) y las advertencias de lo que no
 * se pudo guardar (el esquema exige fecha en cada hito).
 */
export function hitosNormalizados(reg) {
  const advertencias = [];
  const hitos = new Map(); // «tipo|fecha|instancia» → hito (el orden de inserción importa)

  const clave = (tipo, fecha, instancia) => `${tipo}|${fecha}|${instancia || ""}`;

  for (const h of reg.hitos) {
    if (!h.fecha) {
      advertencias.push(`hito sin fecha omitido: ${h.descripcion.slice(0, 80)}`);
      continue;
    }
    const tipo = tipoHito(h.tipo, h.descripcion);
    const k = clave(tipo, h.fecha, h.instancia);
    if (!hitos.has(k)) {
      hitos.set(k, {
        tipo, fecha: h.fecha, corporacion: reg.camara, instancia: h.instancia, descripcion: h.descripcion,
        votacionResultado: null, votosFavor: null, votosContra: null,
      });
    }
  }

  for (const v of reg.votaciones) {
    if (!v.fecha) {
      advertencias.push(`votación sin fecha omitida: ${v.instancia || "sin instancia"}`);
      continue;
    }
    const tipo = tipoHitoDeVotacion(v.instancia);
    let destino = null;
    for (const h of hitos.values()) {
      if (h.tipo === tipo && h.fecha === v.fecha && (!h.instancia || h.instancia === (v.instancia || ""))) {
        destino = h;
        break;
      }
    }
    if (destino === null) {
      destino = {
        tipo, fecha: v.fecha, corporacion: reg.camara, instancia: v.instancia,
        descripcion: `Votación: ${v.resultado || "sin resultado informado"}`,
        votacionResultado: null, votosFavor: null, votosContra: null,
      };
      hitos.set(clave(tipo, v.fecha, v.instancia), destino);
    } else if (!destino.instancia) {
      destino.instancia = v.instancia;
    }
    destino.votacionResultado = resultadoVotacion(v.resultado);
    destino.votosFavor = v.aFavor;
    destino.votosContra = v.enContra;
    if (v.abstenciones != null) {
      advertencias.push("las abstenciones no se guardan (D13-20: solo resultado y conteo a favor/en contra)");
    }
  }

  const ordenados = [...hitos.values()].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.tipo < b.tipo ? -1 : a.tipo > b.tipo ? 1 : 0));
  return { hitos: ordenados, advertencias: [...new Set(advertencias)].sort() };
}

// ---------------------------------------------------------------------------------------------- sesiones
export function tipoSesion(texto, comision) {
  const t = plano(texto);
  if (t.includes("plenaria")) return "plenaria";
  if (t.includes("comision") || comision) return "comision";
  return "plenaria";
}
