// La conexión a la base, con la misma forma para SQLite y para MySQL.
//
// POR QUÉ EXISTE (D-8, 2026-09-24)
// --------------------------------
// El corpus vivía en `node:sqlite`, síncrono, en el disco de la app. En Hostinger
// ese disco no sobrevive a un despliegue (soporte, 2026-09-22), así que el corpus
// pasa a MySQL. MySQL desde Node es ASÍNCRONO: cada consulta es una promesa.
// Esta capa da a los dos motores las mismas cuatro operaciones asíncronas, para
// que almacen.mjs y cola.mjs se escriban una vez:
//
//   todas(sql, params)        -> filas
//   una(sql, params)          -> fila o null
//   ejecutar(sql, params)     -> { cambios, idInsertado }
//   transaccion(async tx => …) -> lo que devuelva la función; todo o nada
//
// SQLite se queda para las pruebas y el desarrollo local: las pruebas corren sin
// credenciales y en segundos. MySQL (F2) es para producción.
//
// LA TRAMPA QUE ESTO CIERRA
// -------------------------
// Con SQLite síncrono nada se intercalaba dentro de un proceso. Con promesas sí:
// mientras una transacción espera, otra parte del código puede usar la misma
// conexión. En SQLite esa escritura quedaría DENTRO de la transacción ajena (y se
// desharía con su rollback); en MySQL quedaría FUERA de la propia. Por eso:
//   - en SQLite, las operaciones que no son de la transacción esperan a que termine;
//   - y usar la conexión general DESDE DENTRO de una transacción, en vez de `tx`,
//     falla con un mensaje. Sin esto, en SQLite se colgaría para siempre (espera a
//     una transacción que espera por ella), y en MySQL escribiría sin atomicidad y
//     sin avisar.

import { DatabaseSync } from "node:sqlite";
import { AsyncLocalStorage } from "node:async_hooks";

// Qué conexión tiene una transacción abierta en el contexto asíncrono actual.
const transaccionActual = new AsyncLocalStorage();

export class UsoFueraDeTransaccion extends Error {
  constructor() {
    super("se usó la conexión general dentro de una transacción: dentro de `transaccion(tx => …)` hay que usar `tx`");
    this.name = "UsoFueraDeTransaccion";
    this.code = "USO_FUERA_DE_TRANSACCION";
  }
}

function comprobarFuera(conexion) {
  if (transaccionActual.getStore() === conexion) throw new UsoFueraDeTransaccion();
}

/**
 * Abre SQLite y devuelve una conexión. `esperaMs` es la espera de bloqueo entre
 * procesos (ver almacen.mjs, ESPERA_BLOQUEO_MS).
 */
export function abrirSqlite(ruta, { esperaMs = 0 } = {}) {
  const db = new DatabaseSync(ruta, { timeout: esperaMs });

  // Mientras hay una transacción abierta, `bloqueo` es la promesa de su final.
  // La espera va escrita EN CADA operación (`while (bloqueo) await bloqueo`) y no
  // en una función aparte: el `await` de una función auxiliar añadiría un salto
  // entre "no hay bloqueo" y "tomo el turno", y en ese salto dos transacciones
  // podrían abrirse a la vez. Así, la comprobación y la acción van en el mismo
  // tramo síncrono.
  let bloqueo = null;

  // Las operaciones en sí: síncronas por dentro, como siempre fue.
  const directo = {
    todas: (sql, params = []) => db.prepare(sql).all(...params),
    una: (sql, params = []) => db.prepare(sql).get(...params) ?? null,
    ejecutar: (sql, params = []) => {
      const r = db.prepare(sql).run(...params);
      // SQLite no tiene avisos: lo que no cabe, falla.
      return { cambios: Number(r.changes), idInsertado: Number(r.lastInsertRowid), avisos: 0 };
    },
  };

  const conexion = {
    motor: "sqlite",
    async todas(sql, params) { comprobarFuera(conexion); while (bloqueo) await bloqueo; return directo.todas(sql, params); },
    async una(sql, params) { comprobarFuera(conexion); while (bloqueo) await bloqueo; return directo.una(sql, params); },
    async ejecutar(sql, params) { comprobarFuera(conexion); while (bloqueo) await bloqueo; return directo.ejecutar(sql, params); },
    /** Varias sentencias sin parámetros (el esquema). */
    async script(sql) { comprobarFuera(conexion); while (bloqueo) await bloqueo; db.exec(sql); },

    async transaccion(fn) {
      comprobarFuera(conexion);
      while (bloqueo) await bloqueo;
      let soltar;
      bloqueo = new Promise((r) => { soltar = r; });
      // `tx` usa las operaciones directas: es la dueña del turno. Una transacción
      // pedida desde dentro se aplana en la misma: SQLite no anida BEGIN.
      const tx = {
        motor: "sqlite",
        todas: async (sql, params) => directo.todas(sql, params),
        una: async (sql, params) => directo.una(sql, params),
        ejecutar: async (sql, params) => directo.ejecutar(sql, params),
        transaccion: async (f) => f(tx),
      };
      try {
        db.exec("BEGIN");
        try {
          const resultado = await transaccionActual.run(conexion, () => fn(tx));
          db.exec("COMMIT");
          return resultado;
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
      } finally {
        bloqueo = null;
        soltar();
      }
    },

    async cerrar() { db.close(); },
  };
  return conexion;
}

/* ------------------------------------------------------------------
   MySQL (producción)
   ------------------------------------------------------------------
   Un pool de `mysql2`. Cada operación suelta toma una conexión del pool y la
   devuelve; una transacción toma UNA conexión para ella sola hasta el final.

   `query` y no `execute`: `execute` usa sentencias preparadas del servidor, y
   con ellas `LIMIT ?` falla en varias versiones. `query` escapa los parámetros
   del lado del cliente, que sigue siendo seguro contra inyección.

   Los errores de conexión NO se imprimen enteros en ningún lado de esta capa: el
   mensaje de mysql2 trae usuario y host. Quien los muestre, que muestre `e.code`.

   EL CHARSET ES PARTE DE LA SEGURIDAD (2026-12-09)
   `query` escapa los parámetros mientras son texto de JavaScript y DESPUÉS los
   pasa a bytes en el charset de la conexión. Con un charset que no sea UTF-8
   (latin1, sjis, cp932, ujis, big5, gb2312…) hay caracteres que el escape deja
   pasar y que al codificarse se vuelven `\` o `'` (p. ej. «¥» → 0x5C en sjis,
   «ħ» → 0x27 en latin1): un solo `?` queda inyectable. En UTF-8 no puede pasar:
   todo carácter no ASCII se codifica con bytes ≥ 0x80. Por eso:
     - el pool pide utf8mb4 al conectarse (CHARSET_CONEXION), y
     - cada conexión nueva ejecuta SET NAMES antes de que nadie la use, para que
       un servidor que ignore el charset pedido (skip-character-set-client-
       handshake, init_connect) no deje la sesión en otro. Si SET NAMES falla, la
       conexión se destruye: mejor una consulta fallida que una inyectable.
   La colación es la misma que mysql2 manda al conectarse con "utf8mb4"
   (UTF8MB4_GENERAL_CI, 45), para no cambiar cómo se comparan los literales.
   ------------------------------------------------------------------ */

export const CHARSET_CONEXION = "utf8mb4";
export const COLACION_CONEXION = "utf8mb4_general_ci";
export const SET_NAMES = `SET NAMES ${CHARSET_CONEXION} COLLATE ${COLACION_CONEXION}`;

/** Lo que corre en cada conexión nueva del pool, en orden, antes de entregarla. */
export function prepararConexionMysql(c) {
  c.query(SET_NAMES, (e) => { if (e) c.destroy(); });
  // Modo SQL estricto en TODA conexión del pool. El MariaDB del hosting de Operador Legislativo arranca SIN modo estricto
  // (medido el 15-oct-2026: IGNORE_SPACE, NO_AUTO_CREATE_USER, NO_ENGINE_SUBSTITUTION): ahí un enumerado inválido se guarda
  // como texto vacío y un texto largo se corta sin error, mientras que las pruebas con SQLite y el esquema suponen que la
  // base RECHAZA el dato malo. Con esto el comportamiento de la base en producción es el que las pruebas esperan.
  c.query("SET SESSION sql_mode = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'");
}

/**
 * @param {{host: string, port?: number, user: string, password?: string, database: string,
 *          conexiones?: number, fechasComoTexto?: boolean}} config
 *   `fechasComoTexto`: DATETIME llega como texto «AAAA-MM-DD HH:MM:SS.mmm», sin que mysql2 lo reinterprete en la
 *   zona local. La base de pagos guarda horas UTC y las compara como texto (sesion.mjs); el corpus no lo usa.
 */
export async function abrirMysql({ host, port = 3306, user, password, database, conexiones = 4, fechasComoTexto = false }) {
  const { default: mysql } = await import("mysql2/promise");
  const pool = mysql.createPool({
    host, port, user, password, database,
    connectionLimit: conexiones,
    waitForConnections: true,
    charset: CHARSET_CONEXION,
    // DECIMAL (lo que devuelve sum()) como número, no como texto.
    decimalNumbers: true,
    ...(fechasComoTexto ? { dateStrings: true } : {}),
  });

  pool.pool.on("connection", prepararConexionMysql);

  const operaciones = (cliente) => ({
    todas: async (sql, params = []) => (await cliente.query(sql, params))[0],
    una: async (sql, params = []) => (await cliente.query(sql, params))[0][0] ?? null,
    ejecutar: async (sql, params = []) => {
      const [r] = await cliente.query(sql, params);
      // `avisos`: MySQL convierte en aviso lo que INSERT IGNORE deja pasar (un
      // duplicado, pero también un dato truncado). Quien use IGNORE debe mirarlos.
      return { cambios: Number(r.affectedRows), idInsertado: Number(r.insertId), avisos: Number(r.warningStatus ?? 0) };
    },
  });
  const delPool = operaciones(pool);

  const conexion = {
    motor: "mysql",
    async todas(sql, params) { comprobarFuera(conexion); return delPool.todas(sql, params); },
    async una(sql, params) { comprobarFuera(conexion); return delPool.una(sql, params); },
    async ejecutar(sql, params) { comprobarFuera(conexion); return delPool.ejecutar(sql, params); },
    /** Varias sentencias separadas por `;`, una por una (sin `multipleStatements`). */
    async script(sql) {
      comprobarFuera(conexion);
      for (const sentencia of sql.split(";").map((s) => s.trim()).filter(Boolean)) await pool.query(sentencia);
    },
    async transaccion(fn) {
      comprobarFuera(conexion);
      const cliente = await pool.getConnection();
      const tx = { motor: "mysql", ...operaciones(cliente), transaccion: async (f) => f(tx) };
      try {
        await cliente.beginTransaction();
        try {
          const resultado = await transaccionActual.run(conexion, () => fn(tx));
          await cliente.commit();
          return resultado;
        } catch (e) {
          // Si el rollback también falla, el error que importa es el primero.
          await cliente.rollback().catch(() => {});
          throw e;
        }
      } finally {
        cliente.release();
      }
    },
    /**
     * Una conexión del pool para uso exclusivo, SIN transacción. Para lo que vive
     * en una conexión concreta, como un candado GET_LOCK (freno_compartido.mjs).
     * Quien la pide la devuelve con `liberar()` o, si no sabe en qué estado quedó
     * (p. ej. un candado que no pudo soltar), con `destruir()`: cerrarla suelta
     * todo lo que tenía tomado.
     */
    async conexionFija() {
      comprobarFuera(conexion);
      const cliente = await pool.getConnection();
      return { motor: "mysql", ...operaciones(cliente), liberar: () => cliente.release(), destruir: () => cliente.destroy() };
    },
    async cerrar() { await pool.end(); },
  };
  return conexion;
}
