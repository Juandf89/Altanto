// Anonimiza la IP del registro de eventos a los 30 días y conserva el resto del registro (D13-15, RF-CMP-06).
//
// Uso (cron del hosting, una vez al día):  node tareas/anonimizar.mjs
// Después de restaurar una copia de seguridad hay que correrla de inmediato: la copia puede traer IP vencidas.

import { pathToFileURL } from "node:url";

import { leerConfig } from "../config.mjs";
import { abrirSegunEntorno } from "../base_datos.mjs";
import { aSql } from "../datos/util.mjs";

export async function anonimizar(db, { ahora = new Date(), dias = 30 } = {}) {
  const limite = new Date(ahora.getTime() - dias * 86_400_000);
  const r = await db.ejecutar("UPDATE registro_evento SET ip = NULL WHERE ip IS NOT NULL AND ocurrido_at < ?", [aSql(limite)]);
  return r.cambios;
}

async function principal() {
  const config = leerConfig();
  const db = await abrirSegunEntorno();
  try {
    const n = await anonimizar(db, { dias: config.ipAnonimizarDias });
    console.log(`Eventos con IP anonimizada: ${n}`);
  } finally {
    await db.cerrar();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal().catch((e) => {
    console.error("Falla al anonimizar:", e?.code || e?.name);
    process.exit(1);
  });
}
