// Contrato de la API /v1 (openapi.yaml 0.2.0; espejo de app/schemas.py del backend). Nombres en camelCase, ids uuid.
export type Corporacion = "senado" | "camara";
export type TipoProyecto = "proyecto_ley" | "proyecto_acto_legislativo";
export type OrigenCaptura = "programada" | "demanda";

export interface Pagina<T> {
  data: T[];
  meta: { pagina: number; tamanoPagina: number; total: number };
}

export interface ProyectoResumen {
  id: string;
  corporacionOrigen: Corporacion;
  tipo: TipoProyecto;
  numero: string;
  periodoLegislativo: string;
  titulo: string | null;
  fechaRadicacion: string | null;
  comision: string | null;
  etapa: string | null;
  /** Avisos sobre la calidad del dato de la fuente; solo viene cuando hay alguno. */
  advertencias?: { codigo: string; mensaje: string }[];
}

export interface Participante {
  nombre: string;
  tipo: string | null;
  bancada: string | null;
  rol: string;
}

export interface Proyecto extends ProyectoResumen {
  numeroCruzado: string | null;
  estadoActual: string | null;
  urlFuente: string | null;
  ultimaCapturaAt: string | null;
  origenUltimaCaptura: OrigenCaptura | null;
  participantes: Participante[];
}

export interface EstadoProyecto {
  proyectoId: string;
  estadoActual: string;
  etapa: string | null;
  /** Objeto del proyecto según el portal; null si no lo informa o aún no se ha leído su ficha. */
  objeto?: string | null;
  ultimaCapturaAt: string | null;
  origenUltimaCaptura: OrigenCaptura | null;
}

export interface Documento {
  id: string;
  tipo: string;
  titulo: string | null;
  gacetaNumero: string | null;
  gacetaFecha: string | null;
  urlOrigen: string;
  urlDescarga: string | null;
  hashSha256: string | null;
  capturadoAt: string;
}

export interface Votacion {
  resultado: "aprobado" | "negado" | "otro";
  votosFavor: number | null;
  votosContra: number | null;
}

export interface Hito {
  id: string;
  tipo: string;
  fecha: string;
  corporacion: Corporacion | null;
  instancia: string | null;
  descripcion: string | null;
  documentoId: string | null;
  votacion: Votacion | null;
}

export interface Sesion {
  id: string;
  tipo: "comision" | "plenaria";
  corporacion: Corporacion;
  comision: string | null;
  fechaHora: string;
  ordenDelDiaUrl: string | null;
  proyectoIds: string[];
}

export interface FuenteNoticia {
  id: number;
  nombre: string;
  tipo: "institucional" | "medio";
  alcance?: "nacional" | "internacional";
  urlBase: string;
  activa: boolean;
}

export interface Noticia {
  id: string;
  fuenteId: number;
  titular: string;
  url: string;
  fechaPublicacion: string;
  tema?: string;
}

export interface ItemRanking {
  posicion: number;
  fuente: FuenteNoticia;
  metrica?: string;
  valor?: number;
}

export interface RankingMedios {
  fechaCorte: string;
  fuenteRanking: string | null;
  nacional: ItemRanking[];
  internacional: ItemRanking[];
}

export interface SolicitudCaptura {
  corporacion: Corporacion;
  tipo: TipoProyecto;
  numero: string;
  periodoLegislativo: string;
}

export interface EstadoCaptura {
  ejecucionId: string;
  estado: "en_cola" | "en_curso" | "completada" | "fallida";
  proyectoId: string | null;
  iniciadaAt: string | null;
  finalizadaAt: string | null;
  mensaje: string | null;
}

/** Respuesta de POST /proyectos/captura: 200 con lo guardado y vigente, o 202 con el seguimiento de la captura. */
export type RespuestaCaptura =
  { vigente: true; proyecto: ProyectoResumen } | { vigente: false; captura: EstadoCaptura };

export interface FuenteEstado {
  fuente: Corporacion;
  ultimaEjecucionAt: string | null;
  estado: string | null;
  proyectosEnBase: number;
  ultimaCapturaAt: string | null;
}

export interface EstadoDatos {
  fuentes: FuenteEstado[];
  ultimoResumenDiario: string | null;
}

export interface Comision {
  id: number;
  corporacion: Corporacion;
  nombre: string;
  tipo: string;
}

export interface FiltrosBusqueda {
  q?: string;
  corporacion?: Corporacion;
  comisionId?: number;
  numero?: string;
  tipo?: TipoProyecto;
  radicadoDesde?: string;
  radicadoHasta?: string;
  pagina?: number;
  tamanoPagina?: number;
}
