/**
 * Etiquetas PROVISIONALES de la etapa (pregunta P-01 abierta). El backend guarda en `etapa` el código que deduce el
 * scraper (ver scrapers/config/*.yaml); cuando no se conoce, se muestra tal cual lo publica el portal.
 */
const ETAPAS: Record<string, string> = {
  radicado: "Radicado",
  primer_debate: "En primer debate",
  aprobado_primer_debate: "Aprobado en primer debate",
  segundo_debate: "En segundo debate",
  aprobado_plenaria: "Aprobado en plenaria",
  conciliacion: "En conciliación",
  sancionado: "Sancionado",
  archivado: "Archivado",
  retirado: "Retirado",
};

export function etiquetaEtapa(etapa: string | null | undefined): string {
  if (!etapa) return "Sin dato";
  return ETAPAS[etapa] ?? etapa;
}

export type EstadoPaso = "hecho" | "actual" | "pendiente";
export interface Paso {
  etiqueta: string;
  estado: EstadoPaso;
}

/**
 * Cinco etapas de NUESTRA clasificación (provisional, P-01), de la primera a la última. No es el recorrido completo del
 * trámite (la otra cámara no se desglosa) ni todos los proyectos pasan por todas (p. ej. la conciliación).
 * Devuelve null cuando la etapa no es una de estas (archivado, retirado, sin etapa o un código no reconocido): ahí no
 * se dibuja una línea de avance que no corresponde.
 */
export function pasosDeEtapa(etapa: string | null | undefined): Paso[] | null {
  const ETIQUETAS = ["Radicado", "Primer debate", "Segundo debate", "Conciliación", "Sancionado"];
  const POSICION: Record<string, [number, "actual" | "hecho"]> = {
    radicado: [0, "actual"],
    primer_debate: [1, "actual"],
    aprobado_primer_debate: [1, "hecho"],
    segundo_debate: [2, "actual"],
    aprobado_plenaria: [2, "hecho"],
    conciliacion: [3, "actual"],
    sancionado: [4, "hecho"],
  };
  const pos = etapa ? POSICION[etapa] : undefined;
  if (!pos) return null;
  const [i, como] = pos;
  return ETIQUETAS.map((etiqueta, k) => ({
    etiqueta,
    estado: k < i ? "hecho" : k === i ? como : "pendiente",
  }));
}

/** Un proyecto sin comisión (campo vacío o nulo) se muestra como «no informada por el portal»: puede faltar porque aún no se asignó o porque el portal no la publica. */
export function textoComision(comision: string | null | undefined): string {
  return comision?.trim() ? comision : "No informada por el portal";
}

const HITOS: Record<string, string> = {
  radicacion: "Radicación",
  publicacion_gaceta: "Publicación en la Gaceta",
  reparto: "Reparto a comisión",
  ponencia_primer_debate: "Ponencia para primer debate",
  aprobacion_comision: "Aprobación en comisión",
  ponencia_segundo_debate: "Ponencia para segundo debate",
  aprobacion_plenaria: "Aprobación en plenaria",
  conciliacion: "Conciliación",
  sancion: "Sanción",
  archivo: "Archivo",
  otro: "Otro hito",
};

export const etiquetaHito = (tipo: string): string => HITOS[tipo] ?? tipo;

const DOCUMENTOS: Record<string, string> = {
  texto_radicado: "Texto radicado",
  ficha_tecnica_ley: "Ficha técnica",
  ficha_tecnica_acto_legislativo: "Ficha técnica",
  gaceta_congreso: "Gaceta del Congreso",
  informe_legislativo_senado: "Informe legislativo",
};

export const etiquetaDocumento = (tipo: string): string => DOCUMENTOS[tipo] ?? tipo;

export const RESULTADO: Record<string, string> = {
  aprobado: "Aprobado",
  negado: "Negado",
  otro: "Otro resultado",
};
