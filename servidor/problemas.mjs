// Errores en formato RFC 7807 (application/problem+json), como exige openapi.yaml 0.2.0.

export const TITULOS = {
  400: "Solicitud inválida",
  403: "No disponible para esta fuente",
  404: "Recurso inexistente",
  405: "Método no permitido",
  409: "Conflicto",
  422: "Parámetros inválidos",
  413: "Cuerpo demasiado grande",
  414: "Dirección demasiado larga",
  415: "Tipo de contenido no soportado",
  429: "Límite de solicitudes excedido",
  500: "Error interno",
  502: "El portal de origen no respondió",
  503: "Servicio no disponible por ahora",
};

/** Error con código HTTP que las rutas lanzan y el manejador convierte en problem+json. */
export class ErrorHttp extends Error {
  constructor(status, detalle, cabeceras = {}) {
    super(detalle || TITULOS[status] || "Error");
    this.status = status;
    this.detalle = detalle || null;
    this.cabeceras = cabeceras;
  }
}

export function enviarProblema(res, status, detalle = null, instancia = null, cabeceras = {}) {
  const cuerpo = { type: "about:blank", title: TITULOS[status] || "Error", status };
  if (detalle) cuerpo.detail = detalle;
  if (instancia) cuerpo.instance = instancia;
  res.status(status);
  for (const [k, v] of Object.entries(cabeceras)) res.set(k, v);
  res.set("Cache-Control", "no-store");
  res.type("application/problem+json").send(JSON.stringify(cuerpo));
}

/** Manejador de errores de Express: nunca devuelve la página con el stack ni rutas del servidor. */
export function manejadorDeErrores(registro = console) {
  // eslint-disable-next-line no-unused-vars
  return (err, req, res, _next) => {
    if (res.headersSent) return;
    if (err instanceof ErrorHttp) return enviarProblema(res, err.status, err.detalle, req.path, err.cabeceras);
    if (err?.type === "entity.parse.failed") return enviarProblema(res, 400, "El cuerpo no es un JSON válido.", req.path);
    if (err?.type === "entity.too.large") return enviarProblema(res, 413, "El cuerpo es demasiado grande.", req.path);
    // Express y body-parser marcan los errores del cliente con `status`/`statusCode` 4xx (URL con «%» mal codificado, cuerpo
    // de una codificación no soportada, etc.): son culpa de la solicitud, no del servidor, y no deben verse como un 500. El
    // mensaje del error es interno y NO se devuelve; solo el código (los 5xx siguen el camino de abajo).
    const codigo = Number(err?.status ?? err?.statusCode);
    if (Number.isInteger(codigo) && codigo >= 400 && codigo < 500) {
      const detalle = err instanceof URIError || err?.code === "DECODE_PARAM_FAILED" ? "La dirección tiene caracteres mal codificados." : null;
      return enviarProblema(res, codigo, detalle, req.path);
    }
    registro.error("[error]", err?.code || err?.name || "desconocido");
    return enviarProblema(res, 500, null, req.path);
  };
}
