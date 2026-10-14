import assert from "node:assert/strict";
import test from "node:test";

import { FuenteNoDisponible } from "../raspador/fetcher.mjs";
import { Fuente } from "../raspador/portal.mjs";
import { construirFuentes } from "../raspador/fuentes.mjs";
import { configPrueba, BASE, agenda, detalle, fuenteSenado, itemListado, paginaListado, DIR_CONFIG } from "./ayudas.mjs";

const URL_LISTADO = `${BASE}/proyectos-de-ley?page=1`;

test("el listado se lee con los selectores del YAML y respeta el estado cerrado", () => {
  const { fuente } = fuenteSenado({});
  const html = paginaListado(
    itemListado("001/2026 Senado", "Teletrabajo rural", { autores: ["H.S. Ana Pérez", "H.R. Luis Gómez"] }),
    itemListado("002/2026 Senado", "Reforma de prueba", { estado: "Archivado" }),
    itemListado("003/2026 Senado", "Acto reformatorio", { tipo: "Acto legislativo" }),
  );
  const p = fuente.parsearListado(html, 1);
  assert.equal(p.itemsEncontrados, 3);
  assert.deepEqual(p.problemas, []);
  const [a, b, c] = p.registros;
  assert.equal(a.numero, "001/2026 Senado");
  assert.equal(a.titulo, "Teletrabajo rural");
  assert.deepEqual(a.autores, ["H.S. Ana Pérez", "H.R. Luis Gómez"]);
  assert.equal(a.estadoCodigo, "radicado");
  assert.equal(a.fechaRadicacion, "2026-10-14");
  assert.equal(a.urlDetalle, `${BASE}/proyectos-de-ley/001-2026`);
  assert.ok(a.enTramite);
  assert.equal(b.estadoCodigo, "archivado");
  assert.ok(!b.enTramite);
  assert.equal(c.tipoProyecto, "acto_legislativo");
});

test("si los selectores dejan de coincidir se avisa del cambio de HTML (RF-ING-06)", () => {
  const { fuente } = fuenteSenado({});
  const sin = fuente.parsearListado("<html><body><p>otra estructura</p></body></html>", 1);
  assert.equal(sin.itemsEncontrados, 0);
  assert.equal(sin.problemas.length, 1);
  const roto = fuente.parsearListado(paginaListado('<div class="proyecto-item"><span class="numero">1</span></div>'), 2);
  assert.equal(roto.registros.length, 0);
  assert.equal(roto.problemas.length, 1);
});

test("listar recorre las páginas hasta que el portal responde 404 o no hay ítems", async () => {
  const { fuente, fetcher } = fuenteSenado({
    [URL_LISTADO]: paginaListado(itemListado("1/2026", "Uno")),
    [`${BASE}/proyectos-de-ley?page=2`]: paginaListado(itemListado("2/2026", "Dos")),
    [`${BASE}/proyectos-de-ley?page=3`]: paginaListado(),
  });
  const numeros = [];
  for await (const pagina of fuente.listar()) numeros.push(...pagina.registros.map((r) => r.numero));
  assert.deepEqual(numeros, ["1/2026", "2/2026"]);
  assert.equal(fetcher.pedidas.length, 3);
  const limitada = fuenteSenado({ [URL_LISTADO]: paginaListado(itemListado("1/2026", "Uno")), [`${BASE}/proyectos-de-ley?page=2`]: paginaListado(itemListado("2/2026", "Dos")) });
  let n = 0;
  for await (const _ of limitada.fuente.listar({ maxPaginas: 1 })) n += 1;
  assert.equal(n, 1);
});

test("el detalle trae hitos, votaciones y documentos", async () => {
  const base = fuenteSenado({}).fuente.parsearListado(paginaListado(itemListado("001/2026", "Titular")), 1).registros[0];
  const html = detalle("Título completo", "Aprobado en primer debate", {
    hitos: [["Radicación", "14/10/2026", "Radicado"], ["Aprobado en comisión", "21 de octubre de 2026", "Aprobado en primer debate"]],
    votaciones: [["Comisión Séptima", "21/10/2026", "9", "2", "1", "Aprobado"]],
    documentos: [["/docs/texto.pdf", "Texto radicado", "Texto"]],
    autores: ["H.S. Ana Pérez"],
  });
  const { fuente } = fuenteSenado({ [base.urlDetalle]: html });
  const d = await fuente.detalle(base);
  assert.equal(d.titulo, "Título completo");
  assert.equal(d.estado, "Aprobado en primer debate");
  assert.equal(d.estadoCodigo, "aprobado_primer_debate");
  assert.equal(d.hitos.length, 2);
  assert.equal(d.hitos[1].fecha, "2026-10-21");
  assert.deepEqual([d.votaciones[0].aFavor, d.votaciones[0].enContra, d.votaciones[0].abstenciones], [9, 2, 1]);
  assert.equal(d.documentos[0].url, `${BASE}/docs/texto.pdf`);
  assert.equal(base.titulo, "Titular"); // el registro del listado no se modifica
});

test("la captura por número devuelve null si el portal no lo tiene o la página no tiene el contenido esperado", async () => {
  const url = `${BASE}/proyectos-de-ley/001%2F2026`;
  const bueno = fuenteSenado({ [url]: detalle("Título", "Radicado") }).fuente;
  assert.equal((await bueno.capturar("001/2026")).titulo, "Título");
  assert.equal(await fuenteSenado({}).fuente.capturar("001/2026"), null); // 404
  assert.equal(await fuenteSenado({ [url]: "<html><body>nada</body></html>" }).fuente.capturar("001/2026"), null);
  await assert.rejects(fuenteSenado({ [url]: new FuenteNoDisponible("caído") }).fuente.capturar("001/2026"), FuenteNoDisponible);
});

test("la agenda se lee y descarta las filas sin fecha", () => {
  const { fuente } = fuenteSenado({});
  const html = agenda(
    ["Sesión de comisión", "Comisión Séptima", "20/10/2026 9:00", "Salón Boyacá", "/orden/1", "001/2026; 002/2026"],
    ["Plenaria", "", "sin fecha", "", "/orden/2", ""],
  );
  const s = fuente.parsearAgenda(html);
  assert.equal(s.length, 1);
  assert.equal(s[0].fechaHora, "2026-10-20T09:00:00");
  assert.deepEqual(s[0].proyectosNumeros, ["001/2026", "002/2026"]);
  assert.equal(s[0].ordenDelDiaUrl, `${BASE}/orden/1`);
});

test("en producción las fuentes sin verificar quedan deshabilitadas", () => {
  const avisos = [];
  const prod = construirFuentes(configPrueba({ OL_ENTORNO: "prod" }), { dirConfig: DIR_CONFIG, aviso: (m) => avisos.push(m) });
  assert.deepEqual(Object.keys(prod), []);
  assert.equal(avisos.length, 2);
  const dev = construirFuentes(configPrueba(), { dirConfig: DIR_CONFIG });
  assert.deepEqual(Object.keys(dev).sort(), ["camara", "senado"]);
  assert.ok(dev.senado instanceof Fuente);
  const forzada = construirFuentes(configPrueba({ OL_ENTORNO: "prod" }), { dirConfig: DIR_CONFIG, permitirNoVerificado: true });
  assert.deepEqual(Object.keys(forzada).sort(), ["camara", "senado"]);
});
