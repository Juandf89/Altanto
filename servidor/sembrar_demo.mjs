// Siembra datos de DEMOSTRACIÓN (ficticios) en la base SQLite local, para ver la aplicación completa sin portales.
//   npm run demo      siembra y arranca la app en http://localhost:3002
//
// NUNCA toca una base real: se niega a correr si hay variables OL_MYSQL_* o si el entorno es prod. Todos los títulos
// llevan «[DEMO]» y los autores son inventados.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { abrirSegunEntorno, aplicarEsquema } from "./base_datos.mjs";
import { upsertProyecto, upsertSesion } from "./datos/etl.mjs";
import { crearEjecucion } from "./datos/ejecuciones.mjs";
import { registroDocumento, registroHito, registroProyecto, registroSesion, registroVotacion } from "./raspador/modelos.mjs";
import { generarYGuardar } from "./resumen.mjs";
import { hoyBogota, sumarDias } from "./tiempo.mjs";

if (process.env.OL_ENTORNO === "prod" || Object.keys(process.env).some((k) => k.startsWith("OL_MYSQL_") && process.env[k])) {
  console.error("Este sembrador solo corre contra la base SQLite local. Hay variables de producción: no se hace nada.");
  process.exit(2);
}

// Empezar de cero: si existe la base de desarrollo, se borra.
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ruta = process.env.OL_RUTA_DB || path.join(AQUI, "datos-dev.db");
fs.rmSync(ruta, { force: true });

const db = await abrirSegunEntorno();
await aplicarEsquema(db);

const hoy = hoyBogota();
const ahora = new Date();
const dias = (n) => sumarDias(hoy, n);

function reg(camara, numero, titulo, estado, codigo, comision, rad, extra = {}) {
  return registroProyecto({
    camara, numero, titulo: `[DEMO] ${titulo}`, estado, estadoCodigo: codigo, comision, fechaRadicacion: rad,
    legislatura: "2026-2027", urlFuente: `https://portal.ejemplo.gov.co/${numero.replace("/", "-")}`, ...extra,
  });
}
const h = (tipo, fecha, descripcion, instancia = null) => registroHito({ tipo, fecha, descripcion, instancia });
const aprobado = (instancia, fecha, aFavor, enContra) => registroVotacion({ instancia, fecha, aFavor, enContra, resultado: "Aprobado" });

const PROYECTOS = [
  reg("senado", "014/2026", "Teletrabajo en zonas rurales", "Con ponencia positiva para primer debate", "primer_debate", "Comisión Séptima", dias(-60), {
    autores: ["H.S. Ana Pérez (ficticia)", "H.S. Luis Gómez (ficticio)"],
    hitos: [h("Radicación", dias(-60), "Radicado en la Secretaría General del Senado"), h("Ponencia", dias(-6), "Presentada ponencia positiva para primer debate", "Comisión Séptima")],
    documentos: [registroDocumento({ url: "https://portal.ejemplo.gov.co/014-2026/texto.pdf", titulo: "Texto radicado", tipo: "texto" })],
  }),
  reg("senado", "032/2026", "Protección de datos personales de menores en entornos digitales", "Aprobado en primer debate", "aprobado_primer_debate", "Comisión Primera", dias(-80), {
    autores: ["H.S. Marta Cifuentes (ficticia)"],
    hitos: [h("Radicación", dias(-80), "Radicado en la Secretaría General del Senado"), h("Aprobación comisión", dias(-1), "Aprobado en primer debate", "Comisión Primera")],
    votaciones: [aprobado("Comisión Primera", dias(-1), 11, 2)],
  }),
  reg("camara", "087/2026", "Incentivos a la movilidad eléctrica en el transporte público", "En espera de ponencia para segundo debate", "segundo_debate", "Comisión Tercera", dias(-85), {
    autores: ["H.R. Camilo Restrepo (ficticio)"],
    hitos: [h("Radicación", dias(-85), "Radicado en la Secretaría General de la Cámara"), h("Aprobación comisión", dias(-15), "Aprobado en primer debate", "Comisión Tercera")],
    votaciones: [aprobado("Comisión Tercera", dias(-15), 24, 3)],
  }),
  reg("camara", "101/2026", "Régimen de cobro de servicios públicos en estratos 1 y 2", "Radicado, pendiente de reparto", "radicado", "Comisión Cuarta", dias(-10), {
    autores: ["H.R. Julián Arango (ficticio)"],
    hitos: [h("Radicación", dias(-10), "Radicado en la Secretaría General de la Cámara")],
  }),
  reg("senado", "041/2026", "Restauración de humedales", "Aprobado en plenaria del Senado", "aprobado_plenaria", "Comisión Quinta", dias(-86), {
    autores: ["H.S. Ricardo Valencia (ficticio)"],
    hitos: [h("Radicación", dias(-86), "Radicado en la Secretaría General del Senado"), h("Aprobación plenaria", dias(-9), "Aprobado en segundo debate", "Plenaria del Senado")],
    votaciones: [aprobado("Plenaria del Senado", dias(-9), 71, 9)],
  }),
  reg("camara", "073/2026", "Uso de drones en vigilancia del espacio público", "Archivado por tránsito de legislatura", "archivado", "Comisión Segunda", dias(-300), {
    autores: ["H.R. Natalia Cuéllar (ficticia)"],
    hitos: [h("Radicación", dias(-300), "Radicado en la Secretaría General de la Cámara"), h("Archivo", dias(-100), "Archivado por vencimiento de términos")],
  }),
];

// Dos corridas programadas: la primera es la línea base; la segunda introduce cambios que el resumen diario reporta.
async function corrida(proyectos, baseline, momento) {
  const ejecucionId = await crearEjecucion(db, { objetivo: "proyectos", disparador: "programado", estado: "completada", iniciadaAt: momento, parametros: { fuente: "senado", baseline } });
  for (const p of proyectos) await db.transaccion((tx) => upsertProyecto(tx, p, { ejecucionId, origen: "programada", ahora: momento }));
}
await corrida(PROYECTOS, true, new Date(ahora.getTime() - 86_400_000));

const CAMBIADOS = PROYECTOS.map((p) => {
  if (p.numero === "032/2026") return { ...p, estado: "Con ponencia para segundo debate", estadoCodigo: "segundo_debate", hitos: [...p.hitos, h("Ponencia", dias(0), "Designados ponentes para segundo debate", "Plenaria del Senado")] };
  if (p.numero === "014/2026") return { ...p, hitos: [...p.hitos, h("Reparto", dias(-3), "Repartido a la Comisión Séptima Constitucional Permanente")] };
  return p;
});
await corrida(CAMBIADOS, false, ahora);

// Agenda: sesiones de los próximos días con los proyectos del orden del día.
const SESIONES = [
  ["Sesión de comisión", "Comisión Séptima", dias(1), "09:00", "senado", ["014/2026"]],
  ["Sesión de comisión", "Comisión Tercera", dias(1), "14:00", "camara", ["087/2026"]],
  ["Plenaria", "", dias(6), "15:00", "camara", ["087/2026"]],
  ["Sesión de comisión", "Comisión Primera", dias(5), "10:00", "senado", ["032/2026"]],
];
for (const [tipo, comision, dia, hora, camara, numeros] of SESIONES) {
  await db.transaccion((tx) => upsertSesion(tx, registroSesion({ camara, tipo, comision: comision || null, fechaHora: `${dia}T${hora}:00`, proyectosNumeros: numeros }), { baseline: false, ahora }));
}

await generarYGuardar(db, hoy, ahora);
const n = await db.una("SELECT COUNT(*) AS n FROM proyecto");
console.log(`Datos de demostración sembrados en ${path.basename(ruta)}: ${n.n} proyectos, ${SESIONES.length} sesiones y el resumen diario de ${hoy}.`);
await db.cerrar();
