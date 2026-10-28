// T-13 / RS-02 de la revisión de seguridad: la captura por número solo acepta el periodo actual y los 3 anteriores y un número con
// forma de número. Lo que pasa la validación viaja a un portal de terceros como término de búsqueda, así que no puede ser cualquier cosa.
import assert from "node:assert/strict";
import test from "node:test";

import { iniciarApp } from "./ayudas.mjs";

const cuerpo = (extra) => ({ corporacion: "senado", tipo: "proyecto_ley", numero: "193/26", periodoLegislativo: "2026-2027", ...extra });

test("captura: periodo fuera de rango y número con caracteres raros dan 422", async () => {
  // Sin fuentes habilitadas la validación ocurre antes: lo que pasa da 503 («no habilitada») y lo que no pasa da 422.
  const h = await iniciarApp({ ahora: () => new Date("2026-10-29T15:00:00Z") });
  try {
    const pedir = (extra) => h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: cuerpo(extra) });
    for (const mal of [
      { periodoLegislativo: "1990-1991" },
      { periodoLegislativo: "2999-3000" },
      { periodoLegislativo: "0000-0001" },
      { periodoLegislativo: "2022-2023" }, // el actual y 3 anteriores: 2023-2024 es el más viejo
      { numero: "<script>" },
      { numero: "193/26\n" },
      { numero: "'; DROP TABLE proyecto;--" },
      { numero: " 193/26" },
      { numero: "" },
      { numero: "9".repeat(41) },
    ]) {
      const r = await pedir(mal);
      assert.equal(r.status, 422, JSON.stringify(mal));
    }
    for (const bien of [
      {},
      { numero: "157/26 Acum 152/26" },
      { numero: "447/2026C", corporacion: "camara", periodoLegislativo: "2023-2024" },
      { numero: "073/26" },
      { periodoLegislativo: "2025-2026" },
    ]) {
      const r = await pedir(bien);
      assert.notEqual(r.status, 422, JSON.stringify(bien));
    }
  } finally {
    await h.cerrar();
  }
});

test("captura: al cambiar el año el rango se corre con el reloj (julio abre el periodo nuevo)", async () => {
  const h = await iniciarApp({ ahora: () => new Date("2027-07-25T15:00:00Z") });
  try {
    const pedir = (periodoLegislativo) => h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: cuerpo({ periodoLegislativo }) });
    assert.notEqual((await pedir("2027-2028")).status, 422);
    assert.notEqual((await pedir("2024-2025")).status, 422);
    assert.equal((await pedir("2023-2024")).status, 422);
  } finally {
    await h.cerrar();
  }
});
