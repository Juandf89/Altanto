// El charset de la conexión MySQL es parte de la defensa contra inyección (ver conexion.mjs, «EL CHARSET ES PARTE DE LA
// SEGURIDAD»). Estas pruebas no necesitan una base: comprueban que la conexión pide UTF-8, que cada conexión nueva
// ejecuta SET NAMES antes que nada (y se destruye si falla), y que con UTF-8 las cargas conocidas no rompen el escape.
// Que la sesión REAL quede en utf8mb4 lo comprueba `npm run probar-mariadb` contra la base de prueba.

import assert from "node:assert/strict";
import test from "node:test";
import mysql from "mysql2";

import { CHARSET_CONEXION, COLACION_CONEXION, SET_NAMES, prepararConexionMysql } from "../conexion.mjs";

// Cargas del aviso de seguridad: una por cada clase de ataque (sjis/cp932/ujis, latin1/ascii/binary, big5/gb2312).
const CARGAS = ["¥' OR 1=1 -- ", "ħ OR 1=1 -- ", "Ŝ' OR 1=1 -- ", "Ě' OR 1=1 -- "];

/** Dónde cierra el servidor un literal '…' que empieza en el byte 0, leyendo byte a byte con escapes `\`. */
function cierreDelLiteral(bytes) {
  for (let i = 1; i < bytes.length; i += 1) {
    if (bytes[i] === 0x5c) i += 1;
    else if (bytes[i] === 0x27) return i;
  }
  return -1;
}

test("la conexión pide utf8mb4 y la colación de SET NAMES es la misma que manda mysql2 al conectarse", () => {
  assert.equal(CHARSET_CONEXION, "utf8mb4", "cualquier charset que no sea UTF-8 vuelve inyectables los parámetros de query()");
  // mysql2 traduce charset: "utf8mb4" a UTF8MB4_GENERAL_CI (45). Si SET NAMES usara otra, cambiaría cómo se comparan
  // los literales sin que nadie lo pidiera.
  assert.equal(COLACION_CONEXION, "utf8mb4_general_ci");
  assert.equal(SET_NAMES, "SET NAMES utf8mb4 COLLATE utf8mb4_general_ci");
});

test("cada conexión nueva ejecuta SET NAMES primero; si falla, la conexión se destruye y no se usa", () => {
  const conexionFalsa = () => {
    const c = { consultas: [], destruida: false, query(sql, cb) { c.consultas.push({ sql, cb }); }, destroy() { c.destruida = true; } };
    return c;
  };

  const bien = conexionFalsa();
  prepararConexionMysql(bien);
  assert.equal(bien.consultas[0].sql, SET_NAMES, "SET NAMES va antes que cualquier otra sentencia");
  bien.consultas[0].cb(null);
  assert.equal(bien.destruida, false);

  const mal = conexionFalsa();
  prepararConexionMysql(mal);
  mal.consultas[0].cb(Object.assign(new Error("falla"), { code: "ER_UNKNOWN_CHARACTER_SET" }));
  assert.equal(mal.destruida, true, "una conexión que no quedó en utf8mb4 no debe entregarse");
});

test("con utf8mb4 las cargas del aviso no cierran el literal antes de tiempo; con latin1 sí (la prueba sabe fallar)", () => {
  for (const carga of CARGAS) {
    const literal = mysql.escape(carga);
    const utf8 = Buffer.from(literal, "utf8");
    assert.equal(cierreDelLiteral(utf8), utf8.length - 1, `en utf8mb4 el literal de ${JSON.stringify(carga)} cierra al final`);
  }
  // Control: lo mismo en latin1 (como lo codifica Node) deja una comilla suelta. Si esto dejara de fallar, el detector
  // de arriba no estaría mirando nada.
  const latin1 = Buffer.from(mysql.escape("ħ OR 1=1 -- "), "latin1");
  assert.notEqual(cierreDelLiteral(latin1), latin1.length - 1);
});
