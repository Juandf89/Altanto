import type {
  Comision,
  Documento,
  EstadoCaptura,
  EstadoDatos,
  EstadoProyecto,
  FiltrosBusqueda,
  FuenteNoticia,
  Hito,
  Noticia,
  Pagina,
  Proyecto,
  ProyectoResumen,
  RankingMedios,
  RespuestaCaptura,
  Sesion,
  SolicitudCaptura,
} from "./types";

const BASE: string = (import.meta.env.VITE_API_BASE as string | undefined) ?? "/v1";

export class ApiError extends Error {
  status: number;
  retryAfter: number | null;
  constructor(status: number, message: string, retryAfter: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

/** Mensaje para la persona usuaria: qué pasó y qué hacer (nunca el texto técnico del servidor). */
export function mensajeError(e: unknown): string {
  if (e instanceof ApiError) {
    switch (e.status) {
      case 0:
        return "No hay conexión con el servicio. Revisa tu internet e inténtalo de nuevo.";
      case 400:
        return "La solicitud no es válida. Revísala e inténtalo de nuevo.";
      case 413:
        return "La solicitud es demasiado grande. Acórtala e inténtalo de nuevo.";
      case 403:
        return "Esta descarga todavía no está habilitada para esa fuente. Se habilita cuando se registran sus condiciones de uso.";
      case 404:
        return e.message || "No encontramos lo que buscabas.";
      case 422:
        return "Alguno de los filtros no es válido. Revísalos e inténtalo de nuevo.";
      case 429:
        return e.retryAfter
          ? `Hiciste muchas consultas seguidas. Espera ${e.retryAfter} segundos e inténtalo de nuevo.`
          : "Hiciste muchas consultas seguidas. Espera un momento e inténtalo de nuevo.";
      case 502:
        return "El portal del Congreso no respondió. Inténtalo más tarde.";
      case 503:
        return e.message || "El servicio está ocupado. Inténtalo en unos segundos.";
      default:
        return "Algo falló de nuestro lado. Inténtalo de nuevo en unos minutos.";
    }
  }
  return "Algo falló. Inténtalo de nuevo.";
}

function consulta(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === "" || v === null) continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

async function enviar(ruta: string, init?: RequestInit): Promise<Response> {
  let resp: Response;
  try {
    resp = await fetch(`${BASE}${ruta}`, {
      ...init,
      headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}) },
      credentials: "omit", // API anónima: nunca se envían cookies
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError(0, "sin conexión");
  }
  if (!resp.ok) {
    let detalle = "";
    try {
      // Errores en formato RFC 7807 (application/problem+json): el texto para la persona está en `detail`.
      const j = (await resp.json()) as { detail?: unknown };
      if (typeof j.detail === "string") detalle = j.detail;
    } catch {
      /* cuerpo no JSON */
    }
    const ra = Number(resp.headers.get("Retry-After"));
    throw new ApiError(resp.status, detalle, Number.isFinite(ra) && ra > 0 ? ra : null);
  }
  return resp;
}

async function pedir<T>(ruta: string, init?: RequestInit): Promise<T> {
  return (await (await enviar(ruta, init)).json()) as T;
}

export const api = {
  buscar: (f: FiltrosBusqueda, signal?: AbortSignal) =>
    pedir<Pagina<ProyectoResumen>>(`/proyectos${consulta({ ...f })}`, { signal }),
  detalle: (id: string, signal?: AbortSignal) => pedir<Proyecto>(`/proyectos/${id}`, { signal }),
  estado: (id: string, signal?: AbortSignal) => pedir<EstadoProyecto>(`/proyectos/${id}/estado`, { signal }),
  hitos: (id: string, signal?: AbortSignal) => pedir<Hito[]>(`/proyectos/${id}/hitos`, { signal }),
  documentos: (id: string, signal?: AbortSignal) =>
    pedir<Documento[]>(`/proyectos/${id}/documentos`, { signal }),
  agenda: (p: { desde?: string; hasta?: string; corporacion?: string }, signal?: AbortSignal) =>
    pedir<Sesion[]>(`/agenda/sesiones${consulta(p)}`, { signal }),
  noticias: (p: { tema?: string; fuenteId?: number; pagina?: number; tamanoPagina?: number }, signal?: AbortSignal) =>
    pedir<Pagina<Noticia>>(`/noticias${consulta(p)}`, { signal }),
  medios: (signal?: AbortSignal) => pedir<FuenteNoticia[]>(`/medios`, { signal }),
  /** 404 mientras no haya un ranking cargado. */
  masLeidos: (signal?: AbortSignal) => pedir<RankingMedios>(`/medios/mas-leidos`, { signal }),
  comisiones: (signal?: AbortSignal) => pedir<Comision[]>(`/comisiones`, { signal }),
  estadoDatos: (signal?: AbortSignal) => pedir<EstadoDatos>(`/estado-datos`, { signal }),
  /** 200: el proyecto guardado sigue vigente. 202: se inició una captura; se consulta con `estadoCaptura`. */
  async capturar(entrada: SolicitudCaptura, signal?: AbortSignal): Promise<RespuestaCaptura> {
    const resp = await enviar(`/proyectos/captura`, {
      method: "POST",
      body: JSON.stringify(entrada),
      signal,
    });
    return resp.status === 200
      ? { vigente: true, proyecto: (await resp.json()) as ProyectoResumen }
      : { vigente: false, captura: (await resp.json()) as EstadoCaptura };
  },
  estadoCaptura: (ejecucionId: string, signal?: AbortSignal) =>
    pedir<EstadoCaptura>(`/proyectos/captura/${ejecucionId}`, { signal }),
  /** Exportación en formato abierto: solo JSON en la beta; 403 si la fuente aún no tiene condiciones registradas. */
  async exportar(ano?: number, corporacion?: string, signal?: AbortSignal): Promise<Blob> {
    const resp = await enviar(`/proyectos/export${consulta({ formato: "json", ano, corporacion })}`, {
      signal,
    });
    return resp.blob();
  },
  /** Enlace de descarga de la copia propia de un documento (se abre en otra pestaña). */
  urlDocumento: (descargaUrl: string) =>
    descargaUrl.startsWith("/") ? descargaUrl : `${BASE}/${descargaUrl}`,
};
