// Operador Legislativo (beta) — un solo proceso Express para el hosting compartido de Hostinger (lsnode).
// Mismos patrones que los otros monolitos de la cuenta: sin dotenv, sin paquete cors, arranque en el socket Unix
// de lsnode, listen() sin guarda de «is-main» (con guarda Hostinger devuelve 503).

import { leerConfig } from "./config.mjs";
import { abrirSegunEntorno, aplicarEsquema, resumenErrorBase } from "./base_datos.mjs";
import { crearApp } from "./crear_app.mjs";
import { repararNombresDeComision } from "./datos/reparaciones.mjs";
import { crearCache } from "./cache.mjs";
import { construirFuentes, fetcherDesde } from "./raspador/fuentes.mjs";
import { anonimizar } from "./tareas/anonimizar.mjs";
import { ejecutarTodo } from "./tareas/programada.mjs";
import { recolectarMedios } from "./tareas/medios.mjs";
import { cargarCatalogo } from "./medios/catalogo.mjs";
import { esDiaHabil, extrasDesde } from "./festivos.mjs";
import { hoyBogota } from "./tiempo.mjs";

const PUERTO = process.env.LSNODE_SOCKET || process.env.PORT || 3002;

const config = leerConfig();
console.log(`[arranque] entorno ${config.entorno}`);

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
    console.error("[anonimizar] falló:", e?.code || e?.name);
  }
}

/** Un medio caído o un catálogo dañado nunca debe tumbar la corrida de proyectos. */
async function recolectarMediosSeguro() {
  try {
    const r = await recolectarMedios(db, cargarCatalogo(), fetcherDeMedios, { entorno: config.entorno, retencionDias: config.noticiasRetencionDias });
    console.log(`[medios] ${r.estado}: feeds=${r.feedsLeidos} nuevas=${r.nuevas} errores=${r.errores}`);
  } catch (e) {
    console.error("[medios] falló:", e?.code || e?.name);
  }
}

const tareas = {
  anonimizar: () => anonimizar(db, { dias: config.ipAnonimizarDias }),
  programada: async ({ fuente = null, maxPaginas = null, maxSegundos = null } = {}) => {
    await anonimizarSeguro(); // la anonimización corre todos los días, también en los que la corrida no trabaja
    const hoy = hoyBogota();
    if (!esDiaHabil(hoy, extrasDesde(config.diasSinCorridaExtra))) {
      console.log(`[tareas] programada: ${hoy} es fin de semana o festivo; no corre.`);
      return;
    }
    const elegidas = fuente ? Object.fromEntries(Object.entries(fuentes).filter(([k]) => k === fuente)) : fuentes;
    console.log(`[tareas] programada: inicia (${Object.keys(elegidas).join(", ") || "sin fuentes"}${maxSegundos ? `, tope ${maxSegundos} s` : ""}).`);
    const resultados = await ejecutarTodo(db, elegidas, config, { maxPaginas, maxMs: (maxSegundos || 10 * 60) * 1000 });
    for (const r of resultados) console.log(`[tareas] programada: ${r.estado} (vistos=${r.vistos} nuevos=${r.nuevos} actualizados=${r.actualizados} errores=${r.errores}${r.truncada ? " TRUNCADA" : ""})`);
    if (!fuente) await recolectarMediosSeguro(); // los medios no cuentan en el resultado de las fuentes legislativas
  },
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
