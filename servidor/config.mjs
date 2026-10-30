// Configuración por variables de entorno (sin dotenv: en el hosting se ponen en el panel de la app).
// Prefijo OL_ para no cruzarse con las variables de los otros proyectos de la cuenta (SECOP_MYSQL_*, CG_MYSQL_*).
// Un valor numérico mal escrito se ignora y se usa el valor por defecto; el aviso NUNCA imprime el valor.

function entero(env, nombre, porDefecto, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const crudo = env[nombre];
  if (crudo === undefined || crudo === "") return porDefecto;
  const n = Number(crudo);
  if (!Number.isInteger(n) || n < min || n > max) {
    console.warn(`[config] ${nombre} no es un entero válido (${min} a ${max}): se usa el valor por defecto.`);
    return porDefecto;
  }
  return n;
}

function decimal(env, nombre, porDefecto) {
  const crudo = env[nombre];
  if (crudo === undefined || crudo === "") return porDefecto;
  const n = Number(crudo);
  if (!Number.isFinite(n) || n < 0) {
    console.warn(`[config] ${nombre} no es un número válido: se usa el valor por defecto.`);
    return porDefecto;
  }
  return n;
}

function lista(env, nombre) {
  return (env[nombre] || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}

function booleano(env, nombre, porDefecto) {
  const v = (env[nombre] ?? "").toString().trim().toLowerCase();
  if (v === "") return porDefecto;
  return ["1", "true", "si", "sí", "yes"].includes(v);
}

/** Variables de la base MySQL/MariaDB del plan: OL_MYSQL_HOST, _USER, _DATABASE (obligatorias), _PASSWORD y _PORT. */
export function configMysqlDesdeEntorno(env = process.env) {
  const { OL_MYSQL_HOST: host, OL_MYSQL_USER: user, OL_MYSQL_DATABASE: database } = env;
  if (!host || !user || !database) return null;
  return { host, user, database, password: env.OL_MYSQL_PASSWORD, port: Number(env.OL_MYSQL_PORT) || 3306 };
}

/**
 * Por qué NO se puede caer a SQLite en este entorno, o null si se puede (misma regla que server_grafos/almacen.mjs):
 * en el hosting el disco no persiste, así que una variable olvidada no puede convertirse en una base vacía que se
 * borra en el siguiente despliegue. Nunca se imprime un valor, solo qué nombres faltan.
 */
export function motivoParaNoUsarSqlite(env = process.env) {
  const nombres = ["OL_MYSQL_HOST", "OL_MYSQL_USER", "OL_MYSQL_DATABASE"];
  const puestas = Object.keys(env).filter((k) => k.startsWith("OL_MYSQL_") && env[k]);
  if (puestas.length) {
    return `hay variables OL_MYSQL_* pero faltan: ${nombres.filter((n) => !env[n]).join(", ")}. No se usa SQLite como respaldo.`;
  }
  if (env.LSNODE_SOCKET || env.OL_ENTORNO === "prod") {
    return "en producción la base tiene que estar en MySQL: faltan OL_MYSQL_HOST, OL_MYSQL_USER y OL_MYSQL_DATABASE.";
  }
  return null;
}

export function leerConfig(env = process.env) {
  const alcance = env.OL_ALCANCE_PROYECTOS === "todos" ? "todos" : "en_tramite";
  if (env.OL_ALCANCE_PROYECTOS && !["todos", "en_tramite"].includes(env.OL_ALCANCE_PROYECTOS)) {
    console.warn("[config] OL_ALCANCE_PROYECTOS tiene un valor desconocido: se usa en_tramite (valores: en_tramite, todos).");
  }
  return Object.freeze({
    entorno: env.OL_ENTORNO === "prod" ? "prod" : "dev",
    // IP del visitante: cuántas direcciones desde la DERECHA de X-Forwarded-For son de la infraestructura (no del visitante).
    // MEDIDO el 21-oct-2026 en el hosting: 0 (el servidor del hosting agrega la IP real al final y no hay CDN en medio).
    proxySaltos: entero(env, "OL_PROXY_SALTOS", 0, { max: 5 }),
    ipCabecera: /^[A-Za-z0-9-]{1,60}$/.test(env.OL_IP_CABECERA || "") ? env.OL_IP_CABECERA : null,
    limiteGeneralPorMin: entero(env, "OL_LIMITE_GENERAL", 60, { min: 1 }),
    limiteCostosoPorMin: entero(env, "OL_LIMITE_COSTOSO", 10, { min: 1 }),
    limiteCapturaPorMin: entero(env, "OL_LIMITE_CAPTURA", 5, { min: 1 }),
    capturaVigenciaHoras: entero(env, "OL_CAPTURA_VIGENCIA_HORAS", 24, { min: 1 }),
    capturaMaxConcurrentes: entero(env, "OL_CAPTURA_MAX_CONCURRENTES", 2, { min: 1, max: 8 }),
    capturaMaxEnCola: entero(env, "OL_CAPTURA_MAX_EN_COLA", 10, { min: 1 }),
    capturaMaxPorMinuto: entero(env, "OL_CAPTURA_MAX_POR_MIN", 20, { min: 1 }), // tope global, sin importar la IP
    ipAnonimizarDias: entero(env, "OL_IP_ANONIMIZAR_DIAS", 30, { min: 1 }),
    // Decisión del Product Lead (26-oct-2026): la exportación queda habilitada para la Cámara y el Senado (datos públicos, con
    // atribución; ver documentos/FUENTES-CONDICIONES-DE-USO-2026-10-26.md). Si la variable existe manda su valor: vacía = apagada.
    fuentesCondicionesRegistradas: new Set(env.OL_FUENTES_CONDICIONES_REGISTRADAS === undefined ? ["camara", "senado"] : lista(env, "OL_FUENTES_CONDICIONES_REGISTRADAS")),
    // Objeto del proyecto leído del texto radicado (PDF): tarea «objetos», al final de la corrida diaria (tareas/objetos.mjs).
    // Apagada por defecto (OL_OBJETO_DESDE_PDF=1 la enciende). Tope de proyectos y de minutos por corrida; OL_OBJETO_PDF_MAX_MB
    // limita lo que se baja de UN PDF (se lee por partes: de uno de 63 MB se bajaron 14).
    objetoDesdePdf: booleano(env, "OL_OBJETO_DESDE_PDF", false),
    objetoPdfPorCorrida: entero(env, "OL_OBJETO_PDF_POR_CORRIDA", 100, { min: 1, max: 1000 }),
    objetoPdfMinutos: entero(env, "OL_OBJETO_PDF_MINUTOS", 10, { min: 1, max: 50 }),
    objetoPdfMaxMb: entero(env, "OL_OBJETO_PDF_MAX_MB", 40, { min: 1, max: 100 }),
    noticiasRetencionDias: entero(env, "OL_NOTICIAS_RETENCION_DIAS", 90, { min: 1 }),
    diasSinCorridaExtra: lista(env, "OL_DIAS_SIN_CORRIDA_EXTRA"),
    alcanceProyectos: alcance,
    scraperUserAgent: env.OL_SCRAPER_USER_AGENT || "OperadorLegislativoBot/0.1 (+contacto por definir)",
    scraperDelaySeg: decimal(env, "OL_SCRAPER_DELAY_SEG", 2),
    scraperTimeoutSeg: entero(env, "OL_SCRAPER_TIMEOUT_SEG", 20, { min: 1 }),
    scraperReintentos: entero(env, "OL_SCRAPER_REINTENTOS", 3, { max: 10 }),
    scraperRespetarRobots: booleano(env, "OL_SCRAPER_RESPETAR_ROBOTS", true),
    exportMaxFilas: entero(env, "OL_EXPORT_MAX_FILAS", 100_000, { min: 1 }),
    // Un token de menos de 24 caracteres se trata como no configurado (se adivina con facilidad): /interno queda apagado.
    tokenTareas: (env.OL_TOKEN_TAREAS || "").length >= 24 ? env.OL_TOKEN_TAREAS : null,
    tokenTareasCorto: Boolean(env.OL_TOKEN_TAREAS) && env.OL_TOKEN_TAREAS.length < 24,
    alertaWebhookUrl: env.OL_ALERTA_WEBHOOK_URL || null,
  });
}
