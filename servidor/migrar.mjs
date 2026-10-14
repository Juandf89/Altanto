// Aplica el esquema a la base configurada.  Uso:  npm run migrar
// Con las variables OL_MYSQL_* va a la base del hosting; sin ellas, a SQLite local (desarrollo).

import { abrirSegunEntorno, aplicarEsquema } from "./base_datos.mjs";

const db = await abrirSegunEntorno();
try {
  const version = await aplicarEsquema(db);
  const tablas = db.motor === "sqlite"
    ? await db.todas("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    : await db.todas("SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()");
  console.log(`Esquema versión ${version} aplicado en ${db.motor}: ${tablas.length} tablas.`);
} catch (e) {
  console.error("No se pudo aplicar el esquema:", e?.code || e?.name);
  process.exitCode = 1;
} finally {
  await db.cerrar();
}
