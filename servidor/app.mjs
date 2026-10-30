// Operador Legislativo (beta) — un solo proceso Express para el hosting compartido de Hostinger (lsnode).
// Mismos patrones que los otros monolitos de la cuenta: sin dotenv, sin paquete cors, arranque en el socket Unix
// de lsnode, listen() sin guarda de «is-main» (con guarda Hostinger devuelve 503).

import { leerConfig } from "./config.mjs";
import { abrirSegunEntorno, aplicarEsquema, codigoDeError, resumenErrorBase } from "./base_datos.mjs";
import { crearApp } from "./crear_app.mjs";
import { recuperarProgramadasAlArrancar } from "./datos/ejecuciones.mjs";
import { repararNombresDeComision, repararNumerosDeGaceta } from "./datos/reparaciones.mjs";
import { crearCache } from "./cache.mjs";
import { construirFuentes, fetcherDesde } from "./raspador/fuentes.mjs";
import { anonimizar } from "./tareas/anonimizar.mjs";
import { crearTareaObjetos, crearTareaProgramada } from "./tareas/tarea_programada.mjs";
import { recolectarMedios } from "./tareas/medios.mjs";
import { cargarCatalogo } from "./medios/catalogo.mjs";

const PUERTO = process.env.LSNODE_SOCKET || process.env.PORT || 3002;

const config = leerConfig();
console.log(`[arranque] entorno ${config.entorno}`);
if (config.tokenTareasCorto) console.warn("[arranque] OL_TOKEN_TAREAS tiene menos de 24 caracteres: /interno/* queda apagado.");

let db;
try {
  db = await abrirSegunEntorno();
  await aplicarEsquema(db);
} catch (e) {
  // Nunca se imprime el mensaje de mysql2: trae usuario y host. El de SIN_CONFIG_MYSQL es nuestro y solo trae
  // NOMBRES de variables que faltan (nunca valores), así que ese sí se imprime.
  console.error("[arranque] no se pudo abrir la base:", resumenErrorBase(e));
  if (e?.code === "SIN_CONFIG_MYSQL") console.error(`[arranque] ${e.message}`);
  process.exit(1);
}

try {
  const rep = await repararNombresDeComision(db);
  if (rep.renombradas || rep.fusionadas) console.log(`[arranque] comisiones con el nombre corregido: ${rep.renombradas}; fusionadas: ${rep.fusionadas}`);
} catch (e) {
  console.error("[arranque] la reparación de nombres de comisión falló (no impide arrancar):", e?.code || e?.name);
}

try {
  const rep = await repararNumerosDeGaceta(db);
  if (rep.completadas) console.log(`[arranque] gacetas con el número completado: ${rep.completadas}`);
} catch (e) {
  console.error("[arranque] la reparación de números de gaceta falló (no impide arrancar):", codigoDeError(e));
}

// Antes de escuchar: ninguna corrida de este proceso puede estar en marcha, así que las programadas «en_curso» son de un
// proceso que murió (despliegue, reinicio de lsnode). Solo se imprime la cantidad; nunca el mensaje del error.
await recuperarProgramadasAlArrancar(db);

const fuentes = construirFuentes(config);
console.log(`[arranque] fuentes habilitadas: ${Object.keys(fuentes).join(", ") || "ninguna"}`);

const fetcherDeMedios = fetcherDesde(config);
const cache = crearCache();
/** La IP del registro de eventos se borra a los 30 días (D13-15): sin un cron propio, la dispara el propio proceso. */
async function anonimizarSeguro() {
  try {
    const n = await anonimizar(db, { dias: config.ipAnonimizarDias });
    if (n) console.log(`[anonimizar] eventos con IP anonimizada: ${n}`);
  } catch (e) {
    console.error("[anonimizar] falló:", codigoDeError(e));
  }
}

/** Un medio caído o un catálogo dañado nunca debe tumbar la corrida de proyectos. */
async function recolectarMediosSeguro() {
  try {
    const r = await recolectarMedios(db, cargarCatalogo(), fetcherDeMedios, { entorno: config.entorno, retencionDias: config.noticiasRetencionDias });
    console.log(`[medios] ${r.estado}: feeds=${r.feedsLeidos} nuevas=${r.nuevas} errores=${r.errores}`);
  } catch (e) {
    console.error("[medios] falló:", codigoDeError(e));
  }
}

const tareas = {
  anonimizar: () => anonimizar(db, { dias: config.ipAnonimizarDias }),
  programada: crearTareaProgramada({ db, config, fuentes, anonimizarSeguro, recolectarMediosSeguro }),
  objetos: crearTareaObjetos({ db, config, fuentes }),
};

const app = crearApp({ config, db, cache, fuentes, tareas });
const n = await app.locals.captura.recuperarHuerfanas();
if (n) console.log(`[arranque] capturas interrumpidas por el reinicio: ${n}`);

await anonimizarSeguro();
setInterval(anonimizarSeguro, 6 * 3600 * 1000).unref();

const servidor = app.listen(PUERTO, () => console.log(`[arranque] escuchando en ${PUERTO}`));

for (const senal of ["SIGTERM", "SIGINT"]) {
  process.on(senal, () => {
    servidor.close(async () => {
      await db.cerrar().catch(() => {});
      process.exit(0);
    });
  });
}
