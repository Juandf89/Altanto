// Comprobaciones contra la base REAL de prueba (la MariaDB 11.8 del hosting), con filas «zz-…» que se borran al terminar.
//
// Cubre lo que quedó «sin probar» del esquema (hand-off 14d, punto 3.2): rechazo de duplicados, de JSON inválido, de
// enumerados inválidos y de CHECK por la base; claves foráneas y cascadas; FULLTEXT; y que las columnas lleguen a la
// aplicación con la forma que espera (texto para JSON y para fechas).
//
// Uso (PowerShell, en esta carpeta; los valores son de la base de PRUEBA y los pone quien corre el script):
//   $env:OL_MYSQL_HOST = "…"; $env:OL_MYSQL_USER = "…"; $env:OL_MYSQL_PASSWORD = "…"; $env:OL_MYSQL_DATABASE = "…_ol_prueba"
//   npm run probar-mariadb
//
// Seguridad: se niega a correr con OL_ENTORNO=prod o si el nombre de la base no contiene «prueba». Nunca imprime el host,
// el usuario ni la clave: de los errores de la base solo imprime el código. Solo toca filas cuyo id o nombre empieza por «zz-».

import { abrirSegunEntorno, aplicarEsquema } from "./base_datos.mjs";
import { aSql, jsonDe, sha256 } from "./datos/util.mjs";

function salir(motivo) {
  console.error(`No se corre: ${motivo}`);
  process.exit(2);
}

if (process.env.OL_ENTORNO === "prod") salir("OL_ENTORNO=prod; estas comprobaciones nunca van contra producción.");
const nombreBase = process.env.OL_MYSQL_DATABASE || "";
if (!process.env.OL_MYSQL_HOST || !process.env.OL_MYSQL_USER || !nombreBase) {
  salir("faltan OL_MYSQL_HOST, OL_MYSQL_USER y OL_MYSQL_DATABASE (y, si la base tiene clave, OL_MYSQL_PASSWORD).");
}
if (!/prueba/i.test(nombreBase)) salir("el nombre de la base no contiene «prueba». Se usa solo la base de prueba, nunca la de datos reales.");

let db;
try {
  db = await abrirSegunEntorno();
} catch (e) {
  salir(`no se pudo abrir la base (código ${e?.code || e?.name}). Revisa las variables y que el acceso remoto esté permitido.`);
}
if (db.motor !== "mysql") salir("la conexión no es MySQL/MariaDB.");
try {
  await db.una("SELECT 1 AS uno");
} catch (e) {
  // Con «acceso denegado» el servidor dice desde qué IP vio la conexión: sirve para comparar con la regla de Remote MySQL.
  // Solo se extrae esa IP y si llegó clave (SÍ/NO); el mensaje completo trae el usuario y no se imprime.
  let pista = "";
  if (e?.code === "ER_ACCESS_DENIED_ERROR") {
    const m = /@'([^']*)'[^]*?using password: (YES|NO)/i.exec(String(e?.message || ""));
    if (m) pista = ` El servidor te vio desde ${m[1]} (clave enviada: ${m[2] === "YES" ? "sí" : "no"}).`;
  }
  salir(`no se pudo conectar (código ${e?.code || e?.name}).${pista} Revisa la clave, el usuario y que la regla de Remote MySQL de esta base incluya esa IP.`);
}

const TS = "2026-10-14 12:00:00.000000";
const RESUMEN_FECHA = "2099-01-01"; // lejana, para no chocar con resúmenes reales
const resultados = [];

async function prueba(nombre, fn) {
  try {
    const detalle = await fn();
    resultados.push([true, nombre, detalle ?? ""]);
  } catch (e) {
    // Solo el código y los mensajes propios de este archivo: el mensaje de mysql2 puede traer host y usuario.
    resultados.push([false, nombre, e?.propio ? e.message : `código ${e?.code || e?.name || "desconocido"}`]);
  }
}

function propio(texto) {
  return Object.assign(new Error(texto), { propio: true });
}

// Número de error de la base por nombre. Se compara por NÚMERO porque mysql2 trae los nombres de MySQL: el 4025, que en
// MariaDB es «CHECK violado» (ER_CONSTRAINT_FAILED), mysql2 lo llama ER_INNODB_AUTOEXTEND_SIZE_OUT_OF_RANGE (nombre de MySQL).
const ERRNO = {
  ER_DUP_ENTRY: 1062,
  ER_NO_REFERENCED_ROW_2: 1452,
  ER_NO_REFERENCED_ROW: 1216,
  WARN_DATA_TRUNCATED: 1265,
  ER_TRUNCATED_WRONG_VALUE_FOR_FIELD: 1366,
  ER_CONSTRAINT_FAILED: 4025, // MariaDB
  ER_CHECK_CONSTRAINT_VIOLATED: 3819, // MySQL 8
};

/** Ejecuta `sql` y exige que la base lo rechace con uno de estos errores (por nombre; se compara el número). */
async function debeFallar(sql, params, codigos) {
  const numeros = codigos.map((c) => ERRNO[c]);
  try {
    await db.ejecutar(sql, params);
  } catch (e) {
    if (numeros.includes(e?.errno)) return `rechazado (error ${e.errno})`;
    throw propio(`esperaba el error ${numeros.join(" o ")} y fue ${e?.errno ?? e?.name}`);
  }
  throw propio(`esperaba el error ${numeros.join(" o ")} y la base lo aceptó`);
}

const insertar = (sql, params) => db.ejecutar(sql, params);

async function limpiar() {
  const L = "zz-%";
  await db.ejecutar("DELETE FROM cambio_proyecto WHERE proyecto_id LIKE ?", [L]);
  await db.ejecutar("DELETE FROM sesion_proyecto WHERE sesion_id LIKE ?", [L]);
  await db.ejecutar("DELETE FROM sesion WHERE id LIKE ?", [L]);
  await db.ejecutar("DELETE FROM ejecucion_scraping WHERE id LIKE ?", [L]);
  await db.ejecutar("DELETE FROM proyecto WHERE id LIKE ?", [L]); // las cascadas borran hitos, documentos y participaciones
  await db.ejecutar("DELETE FROM participante WHERE id LIKE ?", [L]);
  await db.ejecutar("DELETE FROM comision WHERE nombre LIKE ?", [L]);
  await db.ejecutar("DELETE FROM resumen_diario WHERE fecha = ?", [RESUMEN_FECHA]);
  await db.ejecutar("DELETE FROM registro_evento WHERE accion LIKE ?", [L]);
}

const proyecto = (id, numero, titulo = null) =>
  insertar(
    `INSERT INTO proyecto (id, corporacion_origen, tipo, numero, periodo_legislativo, titulo, creado_at, actualizado_at)
     VALUES (?, 'senado', 'proyecto_ley', ?, '2026-2027', ?, ?, ?)`,
    [id, numero, titulo, TS, TS],
  );

const hito = (id, proyectoId, tipo, fecha, instancia = null, extra = {}) =>
  insertar(
    `INSERT INTO hito (id, proyecto_id, tipo, fecha, instancia, instancia_clave, votacion_resultado, votos_favor, votos_contra)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, proyectoId, tipo, fecha, instancia, instancia ?? "", extra.resultado ?? null, extra.favor ?? null, extra.contra ?? null],
  );

const documento = (id, proyectoId, url, texto = null) =>
  insertar(
    `INSERT INTO documento (id, proyecto_id, tipo, url_origen, url_hash, texto_extraido, capturado_at) VALUES (?, ?, 'texto_radicado', ?, ?, ?, ?)`,
    [id, proyectoId, url, sha256(url), texto, TS],
  );

const cuantos = async (sql, params = []) => Number((await db.una(sql, params)).n);

try {
  await limpiar().catch(() => {}); // restos de una corrida anterior; si las tablas no existen todavía, el esquema las crea

  await prueba("esquema aplicado (se puede repetir) y 16 tablas", async () => {
    await aplicarEsquema(db);
    await aplicarEsquema(db);
    const n = await cuantos("SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'");
    if (n < 16) throw propio(`hay ${n} tablas y se esperaban al menos 16`);
    return `${n} tablas`;
  });
  await limpiar();

  await prueba("versión, modo SQL estricto en la sesión de la app y colación", async () => {
    const f = await db.una(
      "SELECT VERSION() AS v, @@SESSION.sql_mode AS sesion, @@GLOBAL.sql_mode AS servidor, @@collation_database AS col, @@innodb_ft_min_token_size AS ft",
    );
    const estricto = (m) => /STRICT_(TRANS|ALL)_TABLES/.test(m);
    // Lo que importa es la sesión de la aplicación (conexion.mjs la pone estricta); el valor del servidor solo se informa.
    if (!estricto(f.sesion)) throw propio(`la sesión de la app NO es estricta (${f.sesion}): un enumerado inválido se aceptaría como vacío`);
    return `${f.v} · colación ${f.col} · token mínimo FULLTEXT ${f.ft} · servidor ${estricto(f.servidor) ? "estricto" : "SIN modo estricto (la app lo activa por sesión)"}`;
  });

  await prueba("charset de la sesión de la app en utf8mb4 (lo que hace seguro el escape de `query`)", async () => {
    const f = await db.una(
      "SELECT @@character_set_client AS cliente, @@character_set_connection AS conexion, @@collation_connection AS col, @@GLOBAL.character_set_client AS servidor",
    );
    // conexion.mjs pone SET NAMES en cada conexión; el valor global del servidor solo se informa.
    if (f.cliente !== "utf8mb4" || f.conexion !== "utf8mb4") {
      throw propio(`la sesión NO está en utf8mb4 (cliente ${f.cliente}, conexión ${f.conexion}): los parámetros de query() podrían ser inyectables`);
    }
    return `sesión ${f.cliente} / ${f.col} · servidor por defecto ${f.servidor}`;
  });

  // ------------------------------------------------------------- claves únicas y enumerados
  await prueba("comisión repetida (clave única)", async () => {
    await insertar("INSERT INTO comision (corporacion, nombre, tipo) VALUES ('senado', 'zz-Comisión Primera', 'legal')");
    return debeFallar("INSERT INTO comision (corporacion, nombre, tipo) VALUES ('senado', 'zz-Comisión Primera', 'legal')", [], ["ER_DUP_ENTRY"]);
  });
  await prueba("enumerado inválido (corporación «mundo»)", () =>
    debeFallar("INSERT INTO comision (corporacion, nombre, tipo) VALUES ('mundo', 'zz-X', 'legal')", [], ["WARN_DATA_TRUNCATED", "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD"]));
  await prueba("proyecto repetido por clave natural", async () => {
    await proyecto("zz-p1", "zz-1/2026S", "Reforma de la contratación pública y de las leyes de transparencia");
    return debeFallar(
      "INSERT INTO proyecto (id, corporacion_origen, tipo, numero, periodo_legislativo, creado_at, actualizado_at) VALUES ('zz-p1b', 'senado', 'proyecto_ley', 'zz-1/2026S', '2026-2027', ?, ?)",
      [TS, TS],
      ["ER_DUP_ENTRY"],
    );
  });
  await prueba("clave foránea: comisión inexistente", () =>
    debeFallar(
      "INSERT INTO proyecto (id, corporacion_origen, tipo, numero, periodo_legislativo, comision_id, creado_at, actualizado_at) VALUES ('zz-pfk', 'senado', 'proyecto_ley', 'zz-2/2026S', '2026-2027', 60000, ?, ?)",
      [TS, TS],
      ["ER_NO_REFERENCED_ROW_2", "ER_NO_REFERENCED_ROW"],
    ));

  // ------------------------------------------------------------- JSON (en MariaDB es LONGTEXT con JSON_VALID)
  await prueba("JSON inválido rechazado por la base (proyecto.linea_base_programada)", () =>
    debeFallar("UPDATE proyecto SET linea_base_programada = ? WHERE id = 'zz-p1'", ["{esto no es json"], ["ER_CONSTRAINT_FAILED", "ER_CHECK_CONSTRAINT_VIOLATED"]));
  await prueba("JSON válido aceptado y leído sin pérdida (la app lo lee con jsonDe: texto u objeto)", async () => {
    await insertar("UPDATE proyecto SET linea_base_programada = ? WHERE id = 'zz-p1'", [JSON.stringify({ hitos: ["a"], sesiones: [] })]);
    const f = await db.una("SELECT linea_base_programada AS j FROM proyecto WHERE id = 'zz-p1'");
    const v = jsonDe(f.j);
    if (v?.hitos?.[0] !== "a") throw propio(`el JSON no se leyó bien (${typeof f.j})`);
    // MariaDB declara la columna como JSON y mysql2 la entrega ya convertida en objeto; SQLite la entrega como texto.
    return `llegó como ${typeof f.j}`;
  });
  await prueba("resumen diario: contenido inválido rechazado y válido aceptado", async () => {
    const a = await debeFallar("INSERT INTO resumen_diario (fecha, schema_version, sin_novedad, contenido, generado_at) VALUES (?, '1', 0, '{no', ?)", [RESUMEN_FECHA, TS], ["ER_CONSTRAINT_FAILED", "ER_CHECK_CONSTRAINT_VIOLATED"]);
    await insertar("INSERT INTO resumen_diario (fecha, schema_version, sin_novedad, contenido, generado_at) VALUES (?, '1', 0, ?, ?)", [RESUMEN_FECHA, JSON.stringify({ cambios: [], sesionesNuevas: [] }), TS]);
    return a;
  });

  // ------------------------------------------------------------- hitos, votación y sesiones
  await prueba("hito repetido (misma instancia vacía) y con otra instancia", async () => {
    await hito("zz-h1", "zz-p1", "radicacion", "2026-08-01");
    const a = await debeFallar("INSERT INTO hito (id, proyecto_id, tipo, fecha, instancia_clave) VALUES ('zz-h1b', 'zz-p1', 'radicacion', '2026-08-01', '')", [], ["ER_DUP_ENTRY"]);
    await hito("zz-h2", "zz-p1", "radicacion", "2026-08-01", "Comisión Primera");
    return a;
  });
  await prueba("votación completa aceptada; conteo sin resultado rechazado (CHECK)", async () => {
    await hito("zz-h3", "zz-p1", "aprobacion_comision", "2026-09-10", "Comisión Primera", { resultado: "aprobado", favor: 10, contra: 3 });
    return debeFallar("INSERT INTO hito (id, proyecto_id, tipo, fecha, instancia_clave, votos_favor) VALUES ('zz-h4', 'zz-p1', 'aprobacion_plenaria', '2026-09-20', '', 5)", [], ["ER_CONSTRAINT_FAILED", "ER_CHECK_CONSTRAINT_VIOLATED"]);
  });
  await prueba("sesión de comisión sin comisión rechazada (CHECK)", () =>
    debeFallar("INSERT INTO sesion (id, tipo, corporacion, comision_id, fecha_hora, comision_clave) VALUES ('zz-s1', 'comision', 'camara', NULL, ?, 0)", [TS], ["ER_CONSTRAINT_FAILED", "ER_CHECK_CONSTRAINT_VIOLATED"]));
  await prueba("sesión plenaria repetida (clave natural con comisión nula)", async () => {
    await insertar("INSERT INTO sesion (id, tipo, corporacion, comision_id, fecha_hora, comision_clave) VALUES ('zz-s2', 'plenaria', 'senado', NULL, ?, 0)", [TS]);
    return debeFallar("INSERT INTO sesion (id, tipo, corporacion, comision_id, fecha_hora, comision_clave) VALUES ('zz-s3', 'plenaria', 'senado', NULL, ?, 0)", [TS], ["ER_DUP_ENTRY"]);
  });

  // ------------------------------------------------------------- documentos
  await prueba("documento repetido para el mismo proyecto; el mismo en otro proyecto se acepta", async () => {
    await proyecto("zz-p2", "zz-3/2026C", "Acto legislativo sobre la jurisdicción agraria");
    await documento("zz-d1", "zz-p1", "https://www.senado.gov.co/zz-a.pdf", "El proyecto modifica el régimen de contratación estatal y fortalece la transparencia.");
    const a = await debeFallar(
      "INSERT INTO documento (id, proyecto_id, tipo, url_origen, url_hash, capturado_at) VALUES ('zz-d1b', 'zz-p1', 'texto_radicado', 'https://www.senado.gov.co/zz-a.pdf', ?, ?)",
      [sha256("https://www.senado.gov.co/zz-a.pdf"), TS],
      ["ER_DUP_ENTRY"],
    );
    await documento("zz-d2", "zz-p2", "https://www.senado.gov.co/zz-a.pdf");
    return a;
  });

  // ------------------------------------------------------------- lectura: forma de los datos
  await prueba("las fechas llegan como texto «AAAA-MM-DD HH:MM:SS.ffffff»", async () => {
    const f = await db.una("SELECT creado_at AS t, fecha_radicacion AS d FROM proyecto WHERE id = 'zz-p1'");
    if (typeof f.t !== "string" || !/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d{6}$/.test(f.t)) throw propio(`creado_at llegó como ${typeof f.t}: ${String(f.t).slice(0, 30)}`);
    return f.t;
  });

  // ------------------------------------------------------------- búsqueda de texto completo (H-44)
  const ft = (sql) => cuantos(sql);
  await prueba("FULLTEXT: «contratacion» sin tilde encuentra «contratación»", async () => {
    const n = await ft("SELECT COUNT(*) AS n FROM proyecto WHERE id LIKE 'zz-%' AND MATCH(titulo) AGAINST('+contratacion' IN BOOLEAN MODE)");
    if (n !== 1) throw propio(`encontró ${n} y se esperaba 1`);
    return "1";
  });
  await prueba("FULLTEXT: «CONTRATACIÓN» en mayúsculas", async () => {
    const n = await ft("SELECT COUNT(*) AS n FROM proyecto WHERE id LIKE 'zz-%' AND MATCH(titulo) AGAINST('+CONTRATACIÓN' IN BOOLEAN MODE)");
    if (n !== 1) throw propio(`encontró ${n} y se esperaba 1`);
    return "1";
  });
  await prueba("FULLTEXT: «ley*» con prefijo encuentra «leyes» (la forma de buscar raíces sin derivación)", async () => {
    const n = await ft("SELECT COUNT(*) AS n FROM proyecto WHERE id LIKE 'zz-%' AND MATCH(titulo) AGAINST('+ley*' IN BOOLEAN MODE)");
    if (n !== 1) throw propio(`encontró ${n} y se esperaba 1`);
    return "1";
  });
  await prueba("FULLTEXT en el texto del documento", async () => {
    const n = await ft("SELECT COUNT(*) AS n FROM documento WHERE id LIKE 'zz-%' AND MATCH(titulo, texto_extraido) AGAINST('+transparencia' IN BOOLEAN MODE)");
    if (n !== 1) throw propio(`encontró ${n} y se esperaba 1`);
    return "1";
  });

  // ------------------------------------------------------------- ejecuciones, cambios, anonimización y cascadas
  await prueba("ejecución por demanda: borrar el proyecto deja nulo su proyecto_id (SET NULL)", async () => {
    await insertar("INSERT INTO ejecucion_scraping (id, objetivo, disparador, proyecto_id, estado) VALUES ('zz-e1', 'captura_proyecto', 'demanda', 'zz-p2', 'completada')");
    await insertar("DELETE FROM proyecto WHERE id = 'zz-p2'");
    const f = await db.una("SELECT proyecto_id AS p FROM ejecucion_scraping WHERE id = 'zz-e1'");
    if (f.p !== null) throw propio("el proyecto_id no quedó nulo");
    return "nulo";
  });
  await prueba("cambio ligado a un resumen inexistente rechazado", async () => {
    await insertar("INSERT INTO ejecucion_scraping (id, objetivo, disparador, estado) VALUES ('zz-e2', 'proyectos', 'programado', 'completada')");
    return debeFallar("INSERT INTO cambio_proyecto (id, proyecto_id, ejecucion_id, detectado_at, tipo_cambio, fecha, incluido_en_resumen) VALUES ('zz-c1', 'zz-p1', 'zz-e2', ?, 'cambio_estado', '2026-11-03', '2098-12-31')", [TS], ["ER_NO_REFERENCED_ROW_2", "ER_NO_REFERENCED_ROW"]);
  });
  await prueba("anonimización: la IP de más de 30 días queda nula y la reciente se conserva (D13-15)", async () => {
    const vieja = aSql(new Date(Date.now() - 31 * 864e5));
    const nueva = aSql(new Date());
    await insertar("INSERT INTO registro_evento (ocurrido_at, accion, objeto, ip, resultado) VALUES (?, 'zz-evento', '/v1/proyectos', '190.1.2.3', 'ok'), (?, 'zz-evento', '/v1/proyectos', '2800:484::1', 'ok')", [vieja, nueva]);
    const corte = aSql(new Date(Date.now() - 30 * 864e5));
    await insertar("UPDATE registro_evento SET ip = NULL WHERE accion LIKE 'zz-%' AND ip IS NOT NULL AND ocurrido_at < ?", [corte]);
    const f = await db.una("SELECT SUM(ip IS NULL) AS sin, SUM(ip IS NOT NULL) AS con FROM registro_evento WHERE accion = 'zz-evento'");
    if (Number(f.sin) !== 1 || Number(f.con) !== 1) throw propio(`sin IP: ${f.sin}, con IP: ${f.con}`);
    return "1 anonimizada, 1 conservada";
  });
  await prueba("borrar un proyecto borra sus hitos y documentos (CASCADE)", async () => {
    await insertar("DELETE FROM proyecto WHERE id = 'zz-p1'");
    const n = (await cuantos("SELECT COUNT(*) AS n FROM hito WHERE proyecto_id = 'zz-p1'")) + (await cuantos("SELECT COUNT(*) AS n FROM documento WHERE proyecto_id = 'zz-p1'"));
    if (n !== 0) throw propio(`quedaron ${n} filas`);
    return "0 filas";
  });
} finally {
  try {
    await limpiar();
    const restos = await cuantos(
      "SELECT (SELECT COUNT(*) FROM proyecto WHERE id LIKE 'zz-%') + (SELECT COUNT(*) FROM comision WHERE nombre LIKE 'zz-%') + (SELECT COUNT(*) FROM registro_evento WHERE accion LIKE 'zz-%') AS n",
    );
    resultados.push([restos === 0, "limpieza: no quedan filas «zz-…»", restos === 0 ? "0 filas" : `${restos} filas`]);
  } catch (e) {
    resultados.push([false, "limpieza de las filas «zz-…»", `código ${e?.code || e?.name}: borra a mano las filas que empiezan por zz-`]);
  }
  await db.cerrar();
}

console.log("\nResultados contra la base de prueba:");
for (const [ok, nombre, detalle] of resultados) console.log(`  ${ok ? "✓" : "✗"} ${nombre}${detalle ? `  —  ${detalle}` : ""}`);
const malas = resultados.filter((r) => !r[0]).length;
console.log(`\n${resultados.length - malas}/${resultados.length} comprobaciones como se esperaba${malas ? ` · ${malas} FALLARON` : ""}`);
process.exitCode = malas ? 1 : 0;
