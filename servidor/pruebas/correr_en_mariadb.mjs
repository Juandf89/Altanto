// Corre las pruebas de la aplicación que usan la base (ETL, API y tareas) contra la base de PRUEBA del hosting,
// de una en una (comparten la misma base). Uso:  npm run test:mariadb   (con las variables OL_MYSQL_* de la base de prueba).
// Las pruebas de unidades, del raspador y de esquema/SQLite no usan la base de datos y no se repiten aquí.

import { spawnSync } from "node:child_process";

function salir(motivo) {
  console.error(`No se corre: ${motivo}`);
  process.exit(2);
}

if (process.env.OL_ENTORNO === "prod") salir("OL_ENTORNO=prod.");
if (!process.env.OL_MYSQL_HOST || !process.env.OL_MYSQL_USER || !process.env.OL_MYSQL_DATABASE) {
  salir("faltan OL_MYSQL_HOST, OL_MYSQL_USER y OL_MYSQL_DATABASE (y OL_MYSQL_PASSWORD).");
}
if (!/prueba/i.test(process.env.OL_MYSQL_DATABASE)) salir("el nombre de la base no contiene «prueba»: estas pruebas vacían las tablas.");

// Sin argumentos corre todas; con nombres de archivo (npm run test:mariadb -- pruebas/gaceta.test.mjs) solo esas (útil para repetir las que fallaron).
const TODAS = ["pruebas/etl.test.mjs", "pruebas/api.test.mjs", "pruebas/tareas.test.mjs", "pruebas/reparaciones.test.mjs", "pruebas/medios.test.mjs", "pruebas/gaceta.test.mjs", "pruebas/alerta_interna.test.mjs", "pruebas/tarea_programada.test.mjs", "pruebas/robustez.test.mjs", "pruebas/etapa_reglas.test.mjs", "pruebas/agenda_fantasmas.test.mjs"];
const archivos = process.argv.slice(2).length ? process.argv.slice(2) : TODAS;
for (const a of archivos) if (!/^pruebas[\\/][\w.-]+\.test\.mjs$/.test(a)) salir(`argumento no válido: ${a}`);

const r = spawnSync(
  process.execPath,
  ["--test", "--no-warnings", "--test-concurrency=1", ...archivos],
  { stdio: "inherit", env: { ...process.env, OL_PRUEBAS_MOTOR: "mariadb" } },
);
process.exit(r.status ?? 1);
