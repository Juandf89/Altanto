import assert from "node:assert/strict";
import test from "node:test";

import { guardarNoticia, listarFuentes, rankingVigente } from "../datos/medios.mjs";
import { leerCatalogo, sincronizarCatalogo } from "../medios/catalogo.mjs";
import { leerFeed, normalizarEnlace } from "../medios/feed.mjs";
import { NOMBRES_DE_TEMAS, temaDeComision, temaDeTitular } from "../medios/temas.mjs";
import { recolectarMedios } from "../tareas/medios.mjs";
import { FetcherFalso, baseEnMemoria, iniciarApp } from "./ayudas.mjs";

const RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>Medio</title>
<item><title><![CDATA[Reforma tributaria: el Gobierno propone un nuevo impuesto]]></title><link>https://medio.test/a?utm_source=x&amp;id=7#top</link><pubDate>Tue, 20 Oct 2026 14:00:00 GMT</pubDate><description>Texto largo que no se guarda</description></item>
<item><title>Aprueban licencia de maternidad ampliada</title><link>https://medio.test/b</link><dc:date>2026-10-19T10:00:00Z</dc:date></item>
<item><title></title><link>https://medio.test/c</link></item>
<item><title>Sin enlace usable</title><link>javascript:alert(1)</link></item>
</channel></rss>`;

const ATOM = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>X</title>
<entry><title>Colombia firma tratado de libre comercio</title><link rel="alternate" href="https://atom.test/1"/><updated>2026-10-18T09:30:00Z</updated></entry></feed>`;

const CATALOGO = `
ranking:
  fecha_corte: "2026-10-20"
  fuente: "Fuente de prueba, metodología de prueba"
medios:
  - clave: medio-uno
    nombre: Medio Uno
    alcance: nacional
    url_base: https://medio.test
    feeds: ["https://medio.test/rss"]
    verificado: true
    ranking: { posicion: 1, metrica: "alcance semanal", valor: 52.5 }
  - clave: medio-dos
    nombre: Medio Dos
    alcance: internacional
    idioma: es
    url_base: https://atom.test
    feeds: ["https://atom.test/feed"]
    verificado: false
    ranking: { posicion: 1, metrica: "visitas" }
`;

test("el tema sale de la comisión cuyo asunto toca el titular, sin importar tildes ni mayúsculas", () => {
  assert.equal(temaDeTitular("REFORMA TRIBUTARIA: nuevo IMPUESTO a la renta"), "Comisión Tercera");
  assert.equal(temaDeTitular("Licencia de maternidad y pensiones: lo que cambia"), "Comisión Séptima");
  assert.equal(temaDeTitular("Tratado de libre comercio con Corea"), "Comisión Segunda");
  assert.equal(temaDeTitular("Proyecto prohíbe el maltrato animal en espectáculos"), "Comisión Quinta");
  assert.equal(temaDeTitular("Conectividad rural e internet para colegios"), "Comisión Sexta");
  assert.equal(temaDeTitular("Presupuesto general: recortes y control fiscal"), "Comisión Cuarta");
  assert.equal(temaDeTitular("Reforma constitucional y consulta previa a pueblos indígenas"), "Comisión Primera");
  assert.equal(temaDeTitular("El equipo ganó anoche el clásico"), null);
  assert.equal(temaDeTitular(""), null);
  assert.ok(NOMBRES_DE_TEMAS.every((n) => /^Comisión (Primera|Segunda|Tercera|Cuarta|Quinta|Sexta|Séptima)$/.test(n)));
});

test("las palabras se comparan completas: «iva» no está dentro de «reivindica»", () => {
  assert.equal(temaDeTitular("La alcaldesa reivindica la fiesta"), null);
  assert.equal(temaDeTitular("Sube el IVA a los licores"), "Comisión Tercera");
});

test("un medio internacional solo recibe tema si el titular menciona a Colombia", () => {
  assert.equal(temaDeTitular("Spain raises income tax for the rich", { exigir: "colombia" }), null);
  assert.equal(temaDeTitular("Nuevo impuesto en España", { exigir: "colombia" }), null);
  assert.equal(temaDeTitular("Colombia estudia un nuevo impuesto", { exigir: "colombia" }), "Comisión Tercera");
});

test("el tema de una comisión sale de su nombre completo en el Senado o la Cámara", () => {
  assert.equal(temaDeComision("Comisión Séptima Constitucional Permanente"), "Comisión Séptima");
  assert.equal(temaDeComision("Comisión Septima Constitucional Permanente"), "Comisión Séptima");
  assert.equal(temaDeComision("Comisión Primera Constitucional Permanente"), "Comisión Primera");
  assert.equal(temaDeComision("Económicas"), null);
  assert.equal(temaDeComision(null), null);
});

test("el lector de feeds toma solo titular, enlace y fecha, y limpia el enlace", () => {
  const r = leerFeed(RSS);
  assert.equal(r.total, 4);
  assert.equal(r.descartadas, 2);
  assert.deepEqual(r.entradas.map((e) => e.titular), ["Reforma tributaria: el Gobierno propone un nuevo impuesto", "Aprueban licencia de maternidad ampliada"]);
  assert.equal(r.entradas[0].url, "https://medio.test/a?id=7"); // sin utm_source ni fragmento
  assert.equal(r.entradas[0].fecha.toISOString(), "2026-10-20T14:00:00.000Z");
  assert.equal(r.entradas[1].fecha.toISOString(), "2026-10-19T10:00:00.000Z"); // dc:date
  assert.ok(!JSON.stringify(r).includes("Texto largo"), "no se guarda el resumen");
  const a = leerFeed(ATOM);
  assert.deepEqual([a.entradas[0].url, a.entradas[0].fecha.toISOString()], ["https://atom.test/1", "2026-10-18T09:30:00.000Z"]);
  assert.equal(normalizarEnlace("ftp://x.test/a"), null);
  assert.equal(leerFeed("<html>no es un feed</html>").total, 0);
});

test("el catálogo se valida y se rechazan claves repetidas, alcances raros y posiciones ocupadas", () => {
  const ok = leerCatalogo(CATALOGO);
  assert.equal(ok.medios.length, 2);
  assert.equal(ok.medios[1].exigirEnTitular, "colombia"); // por defecto para los internacionales
  assert.equal(ok.medios[0].exigirEnTitular, null);
  assert.throws(() => leerCatalogo(CATALOGO.replace("clave: medio-dos", "clave: medio-uno")), /clave repetida/);
  assert.throws(() => leerCatalogo(CATALOGO.replace("alcance: internacional", "alcance: mundial")), /alcance/);
  assert.throws(() => leerCatalogo(CATALOGO.replace("alcance: internacional", "alcance: nacional")), /ya está ocupada/);
  assert.throws(() => leerCatalogo(CATALOGO.replace("posicion: 1, metrica: \"alcance", "posicion: 7, metrica: \"alcance")), /entre 1 y 5/);
});

test("se sincroniza el catálogo, se recolectan los feeds sin duplicar y el ranking queda disponible", async () => {
  const db = await baseEnMemoria();
  const fetcher = new FetcherFalso({ "https://medio.test/rss": RSS, "https://atom.test/feed": ATOM });
  const catalogo = leerCatalogo(CATALOGO);
  const silencio = { error() {} };

  const r = await recolectarMedios(db, catalogo, fetcher, { entorno: "dev", registro: silencio });
  assert.equal(r.estado, "completada");
  assert.equal(r.nuevas, 3);
  const otra = await recolectarMedios(db, catalogo, fetcher, { entorno: "dev", registro: silencio });
  assert.equal(otra.nuevas, 0, "el mismo enlace no se guarda dos veces");

  const filas = await db.todas("SELECT titular, tema FROM noticia ORDER BY titular");
  assert.deepEqual(filas.map((f) => f.tema), ["Comisión Séptima", "Comisión Segunda", "Comisión Tercera"]);

  const ranking = await rankingVigente(db);
  assert.equal(ranking.fechaCorte, "2026-10-20");
  assert.equal(ranking.nacional[0].fuente.nombre, "Medio Uno");
  assert.equal(ranking.nacional[0].valor, 52.5);
  assert.equal(ranking.internacional[0].fuente.alcance, "internacional");
  assert.match(ranking.fuenteRanking, /metodología de prueba/);

  const bitacora = await db.una("SELECT objetivo, estado FROM ejecucion_scraping ORDER BY iniciada_at DESC LIMIT 1");
  assert.equal(bitacora.objetivo, "noticias");
  await db.cerrar();
});

test("en producción se omiten los medios sin verificar, y un feed caído no detiene a los demás", async () => {
  const db = await baseEnMemoria();
  const catalogo = leerCatalogo(CATALOGO);
  const silencio = { error() {} };
  const prod = await recolectarMedios(db, catalogo, new FetcherFalso({ "https://medio.test/rss": RSS, "https://atom.test/feed": ATOM }), { entorno: "prod", registro: silencio });
  assert.equal(prod.omitidos, 1);
  assert.equal(prod.nuevas, 2);

  const db2 = await baseEnMemoria();
  const caido = await recolectarMedios(db2, catalogo, new FetcherFalso({ "https://atom.test/feed": ATOM }), { entorno: "dev", registro: silencio });
  assert.equal(caido.estado, "completada"); // el feed de Atom sí se leyó
  assert.equal(caido.errores, 1);
  assert.equal(caido.nuevas, 1);
  const soloCaido = await recolectarMedios(await baseEnMemoria(), catalogo, new FetcherFalso({}), { entorno: "dev", registro: silencio });
  assert.equal(soloCaido.estado, "fallida");
  await db.cerrar();
  await db2.cerrar();
});

test("las URLs excluidas del catálogo (p. ej. /opinion/) no se guardan", async () => {
  const db = await baseEnMemoria();
  const catalogo = leerCatalogo(CATALOGO.replace('feeds: ["https://medio.test/rss"]', 'feeds: ["https://medio.test/rss"]\n    excluir_url: ["/b"]'));
  assert.deepEqual(catalogo.medios[0].excluirUrl, ["/b"]);
  const r = await recolectarMedios(db, catalogo, new FetcherFalso({ "https://medio.test/rss": RSS }), { entorno: "dev", registro: { error() {} } });
  assert.equal(r.nuevas, 1); // «/b» (licencia de maternidad) se excluyó
  assert.deepEqual((await db.todas("SELECT url FROM noticia")).map((n) => n.url), ["https://medio.test/a?id=7"]);
  assert.deepEqual(leerCatalogo(CATALOGO).medios[0].excluirUrl, []);
  await db.cerrar();
});

test("las noticias viejas se podan con la retención configurada", async () => {
  const db = await baseEnMemoria();
  const ids = await sincronizarCatalogo(db, leerCatalogo(CATALOGO));
  const hoy = new Date("2026-10-20T12:00:00Z");
  await guardarNoticia(db, { fuenteId: ids["medio-uno"], titular: "Vieja", url: "https://medio.test/vieja", fecha: new Date("2026-06-01T00:00:00Z"), tema: null }, hoy);
  await guardarNoticia(db, { fuenteId: ids["medio-uno"], titular: "Reciente", url: "https://medio.test/reciente", fecha: new Date("2026-10-19T00:00:00Z"), tema: null }, hoy);
  const { podarNoticias } = await import("../datos/medios.mjs");
  assert.equal(await podarNoticias(db, 90, hoy), 1);
  assert.deepEqual((await db.todas("SELECT titular FROM noticia")).map((n) => n.titular), ["Reciente"]);
  await db.cerrar();
});

// ------------------------------------------------------------------------------------------------ API
test("la API lista fuentes, noticias con filtros y el ranking vigente", async () => {
  const h = await iniciarApp();
  try {
    const sinRanking = await h.pedir("/v1/medios/mas-leidos");
    assert.equal(sinRanking.status, 404);

    const fetcher = new FetcherFalso({ "https://medio.test/rss": RSS, "https://atom.test/feed": ATOM });
    await recolectarMedios(h.db, leerCatalogo(CATALOGO), fetcher, { entorno: "dev", registro: { error() {} } });

    const medios = (await h.pedir("/v1/medios")).json;
    // El orden entre alcances depende del motor (MariaDB ordena un ENUM por posición, SQLite por texto): se compara por nombre.
    const porNombre = (a, b) => a[0].localeCompare(b[0]);
    assert.deepEqual(medios.map((m) => [m.nombre, m.alcance]).sort(porNombre), [["Medio Dos", "internacional"], ["Medio Uno", "nacional"]]);
    assert.equal((await h.pedir("/v1/medios?tipo=institucional")).json.length, 0);
    // «activa» = se recolectan sus titulares (verificado y con feed); Medio Dos está sin verificar
    assert.deepEqual(medios.map((m) => [m.nombre, m.activa]).sort(porNombre), [["Medio Dos", false], ["Medio Uno", true]]);

    const todas = (await h.pedir("/v1/noticias")).json;
    assert.equal(todas.meta.total, 3);
    assert.equal(todas.data[0].titular, "Reforma tributaria: el Gobierno propone un nuevo impuesto"); // la más reciente primero
    assert.equal(todas.data[0].tema, "Comisión Tercera");
    assert.ok(!("resumen" in todas.data[0]));

    const tema = (await h.pedir(`/v1/noticias?tema=${encodeURIComponent("Comisión Séptima")}`)).json;
    assert.deepEqual(tema.data.map((n) => n.titular), ["Aprueban licencia de maternidad ampliada"]);
    assert.equal((await h.pedir("/v1/noticias?tema=Comision%20Octava")).status, 422);
    assert.equal((await h.pedir("/v1/noticias?desde=2026-10-20")).json.meta.total, 1);
    assert.equal((await h.pedir("/v1/noticias?hasta=2026-10-18")).json.meta.total, 1);
    assert.equal((await h.pedir(`/v1/noticias?fuenteId=${medios.find((m) => m.nombre === "Medio Dos").id}`)).json.meta.total, 1);
    assert.equal((await h.pedir("/v1/noticias?desde=2026-10-20&hasta=2026-10-01")).status, 422);

    const r = (await h.pedir("/v1/medios/mas-leidos")).json;
    assert.equal(r.fechaCorte, "2026-10-20");
    assert.equal(r.nacional[0].posicion, 1);
    assert.equal(r.internacional.length, 1);
  } finally {
    await h.cerrar();
  }
});

test("las noticias de un proyecto son las del tema de su comisión", async () => {
  const h = await iniciarApp();
  try {
    await recolectarMedios(h.db, leerCatalogo(CATALOGO), new FetcherFalso({ "https://medio.test/rss": RSS, "https://atom.test/feed": ATOM }), { entorno: "dev", registro: { error() {} } });
    await h.db.ejecutar("INSERT INTO comision (corporacion, nombre, tipo) VALUES ('senado', 'Comisión Séptima Constitucional Permanente', 'constitucional_permanente')");
    const c = await h.db.una("SELECT id FROM comision");
    const ts = "2026-10-14 12:00:00.000000";
    await h.db.ejecutar(
      `INSERT INTO proyecto (id, corporacion_origen, tipo, numero, periodo_legislativo, comision_id, creado_at, actualizado_at)
       VALUES ('p1', 'senado', 'proyecto_ley', '1/26', '2026-2027', ?, ?, ?)`,
      [c.id, ts, ts],
    );
    await h.db.ejecutar(
      `INSERT INTO proyecto (id, corporacion_origen, tipo, numero, periodo_legislativo, creado_at, actualizado_at)
       VALUES ('p2', 'senado', 'proyecto_ley', '2/26', '2026-2027', ?, ?)`,
      [ts, ts],
    );
    const con = (await h.pedir("/v1/noticias?proyectoId=p1")).json;
    assert.deepEqual(con.data.map((n) => n.tema), ["Comisión Séptima"]);
    assert.equal((await h.pedir("/v1/noticias?proyectoId=p2")).json.meta.total, 0); // sin comisión: sin noticias
    assert.equal((await h.pedir("/v1/noticias?proyectoId=no-existe")).status, 404);
  } finally {
    await h.cerrar();
  }
});

test("listarFuentes devuelve vacío en una base sin catálogo", async () => {
  const db = await baseEnMemoria();
  assert.deepEqual(await listarFuentes(db), []);
  await db.cerrar();
});

test("el catálogo real es válido: 5 medios nacionales y 5 internacionales con su posición", async () => {
  const { cargarCatalogo } = await import("../medios/catalogo.mjs");
  const c = cargarCatalogo();
  assert.equal(c.medios.length, 10);
  for (const alcance of ["nacional", "internacional"]) {
    const pos = c.medios.filter((m) => m.alcance === alcance).map((m) => m.ranking?.posicion).sort();
    assert.deepEqual(pos, [1, 2, 3, 4, 5], alcance);
  }
  assert.ok(c.ranking.fuente.length > 40, "el ranking lleva su fuente y metodología");
  assert.ok(c.medios.filter((m) => m.verificado).every((m) => m.feeds.length > 0), "un medio verificado tiene feed");
});
