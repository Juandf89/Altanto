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
