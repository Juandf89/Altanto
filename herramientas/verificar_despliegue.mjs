// Comprueba desde fuera que un despliegue de la beta está sano, sin credenciales: solo GET públicos y dos POST/GET sin token que
// deben dar 403. Sirve para validar una app nueva en su dominio temporal ANTES de pasarle congreso.datalexlab.com, y para
// repetirlo sobre el dominio real después, comparando contra la app anterior.
//
// Uso:
//     node herramientas/verificar_despliegue.mjs https://app-nueva.hostingersite.com
//     node herramientas/verificar_despliegue.mjs https://congreso.datalexlab.com --referencia https://app-vieja.hostingersite.com
//
// Código de salida: 0 = todo en orden; 1 = alguna comprobación falló. Nunca usa ni imprime tokens. Máximo ~15 solicitudes.

import { pathToFileURL } from "node:url";

/** @returns {Promise<{ok: boolean, resultados: {nombre: string, ok: boolean, detalle: string}[]}>} */
export async function verificarDespliegue({ base, referencia = null, fetchFn = globalThis.fetch, registro = console } = {}) {
  const resultados = [];
  const comprobar = (nombre, ok, detalle = "") => {
    resultados.push({ nombre, ok, detalle });
    registro.log(`${ok ? "OK   " : "FALLA"} ${nombre}${detalle ? ` — ${detalle}` : ""}`);
  };
  const pedir = async (url, opciones = {}) => {
    const r = await fetchFn(url, { ...opciones, signal: AbortSignal.timeout(30_000), redirect: "manual" });
    const texto = await r.text();
    let json = null;
    try {
      json = JSON.parse(texto);
    } catch {
      /* no es JSON */
    }
    return { status: r.status, json, texto, cabeceras: r.headers };
  };
  const intentar = async (nombre, fn) => {
    try {
      await fn();
    } catch (e) {
      comprobar(nombre, false, `no se pudo consultar (${e?.name})`);
    }
  };

  await intentar("salud", async () => {
    const r = await pedir(`${base}/health`);
    comprobar("salud: /health 200 con la base conectada", r.status === 200 && r.json?.status === "ok" && r.json?.db === true, `HTTP ${r.status}`);
  });

  let estado = null;
  await intentar("estado de los datos", async () => {
    const r = await pedir(`${base}/v1/estado-datos?v=${Date.now()}`);
    estado = r.json;
    const fuentes = r.json?.fuentes || [];
    const conDatos = fuentes.length === 2 && fuentes.every((f) => f.proyectosEnBase > 0 && f.ultimaEjecucionAt);
    comprobar("datos: ambas fuentes con proyectos y una ejecución registrada", r.status === 200 && conDatos, fuentes.map((f) => `${f.fuente}=${f.proyectosEnBase} (${f.estado})`).join(", "));
  });

  await intentar("listado", async () => {
    const r = await pedir(`${base}/v1/proyectos?tamanoPagina=1`);
    comprobar("API: /v1/proyectos devuelve datos", r.status === 200 && Number(r.json?.meta?.total) > 0, `HTTP ${r.status}, total ${r.json?.meta?.total}`);
  });

  await intentar("interno apagado sin token", async () => {
    const t = await pedir(`${base}/interno/tareas/programada`, { method: "POST" });
    comprobar("seguridad: POST /interno/tareas/programada sin token → 403", t.status === 403, `HTTP ${t.status}${t.status === 404 ? " (404 = OL_TOKEN_TAREAS no está definida o es corta)" : ""}`);
    const e = await pedir(`${base}/interno/estado-tareas`);
    comprobar("seguridad: GET /interno/estado-tareas sin token → 403", e.status === 403, `HTTP ${e.status}`);
  });

  await intentar("error 4xx", async () => {
    const r = await pedir(`${base}/v1/proyectos/%`);
    comprobar("robustez: URL mal codificada → 400 y no 500 (código de 63840c7 o posterior)", r.status === 400, `HTTP ${r.status}`);
  });

  await intentar("exportación", async () => {
    const r = await pedir(`${base}/v1/proyectos/export?tamanoPagina=1`);
    comprobar("exportación: 200 con X-Atribucion", r.status === 200 && Boolean(r.cabeceras.get("x-atribucion")), `HTTP ${r.status}`);
  });

  await intentar("web", async () => {
    const r = await pedir(`${base}/`);
    comprobar("web: la portada responde HTML", r.status === 200 && /<div id="root"|<html/i.test(r.texto), `HTTP ${r.status}`);
    const p = await pedir(`${base}/privacidad`);
    comprobar("web: /privacidad responde", p.status === 200, `HTTP ${p.status}`);
    comprobar("cabeceras de seguridad (HSTS, CSP, nosniff)", Boolean(r.cabeceras.get("strict-transport-security")) && Boolean(r.cabeceras.get("content-security-policy")) && r.cabeceras.get("x-content-type-options") === "nosniff");
  });

  if (referencia) {
    await intentar("comparación", async () => {
      const r = await pedir(`${referencia}/v1/estado-datos?v=${Date.now()}`);
      const cuenta = (e) => Object.fromEntries((e?.fuentes || []).map((f) => [f.fuente, f.proyectosEnBase]));
      const a = JSON.stringify(cuenta(estado));
      const b = JSON.stringify(cuenta(r.json));
      comprobar("comparación con la app anterior: mismos proyectos en base (misma base de datos)", a === b && a !== "{}", `nueva ${a} · anterior ${b}`);
      const ua = (estado?.fuentes || []).map((f) => f.ultimaEjecucionAt).join("|");
      const ub = (r.json?.fuentes || []).map((f) => f.ultimaEjecucionAt).join("|");
      comprobar("comparación con la app anterior: misma última ejecución", ua === ub && ua !== "", `${ua} · ${ub}`);
    });
  }

  const ok = resultados.every((r) => r.ok);
  registro.log(ok ? "\nTodo en orden." : `\n${resultados.filter((r) => !r.ok).length} comprobación(es) fallaron.`);
  return { ok, resultados };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const base = (args.find((a) => /^https?:\/\//.test(a)) || "").replace(/\/+$/, "");
  const i = args.indexOf("--referencia");
  const referencia = i >= 0 ? (args[i + 1] || "").replace(/\/+$/, "") : null;
  if (!base) {
    console.error("Uso: node herramientas/verificar_despliegue.mjs <https://dominio> [--referencia <https://dominio-anterior>]");
    process.exitCode = 2;
  } else {
    verificarDespliegue({ base, referencia }).then(
      (r) => {
        process.exitCode = r.ok ? 0 : 1;
      },
      (e) => {
        console.error("Falla del verificador:", e?.name, e?.message);
        process.exitCode = 1;
      },
    );
  }
}
