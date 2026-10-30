// Corrida programada de lunes a viernes, sin festivos (RF-ING-03, RF-TRK-03, D13-19).
//
// Uso (Cron Jobs del hosting, hora de Bogotá; el propio script se salta los festivos):
//     node tareas/programada.mjs [--fuente senado|camara] [--baseline] [--max-paginas N] [--max-segundos N]
//                                [--forzar] [--permitir-no-verificado]
//
// La primera corrida de una fuente es su línea base: las sesiones que carga no cuentan como novedad (se detecta
// sola, o se fuerza con --baseline). Los proyectos de una primera carga nunca reportan cambios.
//
// LIMITACIÓN DEL HOSTING: una solicitud HTTP o un cron pueden tener tope de tiempo. `--max-segundos` corta la
// corrida al llegar al presupuesto y la marca `truncada` en sus parámetros; el resto lo recoge la siguiente corrida
// (los proyectos ya cargados se actualizan solo si cambiaron). Sin medir en el hosting: ver el diseño §5.

import { pathToFileURL } from "node:url";

import { leerConfig } from "../config.mjs";
import { abrirSegunEntorno, codigoDeError } from "../base_datos.mjs";
import { SesionInvalida, confirmarProyecto, proyectoPrevio, retirarSesionesAusentes, upsertProyecto, upsertSesion } from "../datos/etl.mjs";
import { objetoDesdePdf } from "../raspador/objeto_pdf.mjs";
import { actualizarEjecucion, corridasProgramadas, crearEjecucion } from "../datos/ejecuciones.mjs";
import { esDiaHabil, extrasDesde } from "../festivos.mjs";
import { FuenteNoDisponible } from "../raspador/fetcher.mjs";
import { construirFuentes } from "../raspador/fuentes.mjs";
import { generarYGuardar } from "../resumen.mjs";
import { hoyBogota } from "../tiempo.mjs";
import * as alerta from "./alerta_interna.mjs";

const MAX_ERRORES_REGISTRADOS = 50;

/** True si la fuente nunca tuvo una corrida programada completada. */
export async function esPrimeraCorrida(db, fuente) {
  const previas = await corridasProgramadas(db, 500);
  return !previas.some((e) => e.parametros.fuente === fuente && e.estado === "completada");
}

/**
 * Con el alcance «en trámite» los proyectos cerrados (archivado, retirado, sancionado) no se leen. Pero uno que YA estaba cargado
 * y que el portal acaba de cerrar necesita una última actualización: sin ella queda congelado con su último estado «en trámite»
 * para siempre. Devuelve true si está cargado con una etapa distinta a la que dice hoy el listado; una vez actualizado ya
 * coincide y vuelve a quedar fuera. Un error de la base aquí no tumba la corrida: se trata como «no salió de trámite».
 */
async function salioDeTramite(db, base) {
  try {
    const previo = await proyectoPrevio(db, base);
    return Boolean(previo) && (previo.etapa || null) !== (base.estadoCodigo || null);
  } catch {
    return false;
  }
}

async function cargarAgenda(db, fuente, errores, baseline, ahora) {
  try {
    const sesiones = await fuente.agenda();
    const vistas = new Map(); // corporación → ids de las sesiones que esta lectura trajo
    let sinProblemas = true;
    for (const sesion of sesiones) {
      try {
        const r = await db.transaccion((tx) => upsertSesion(tx, sesion, { baseline, ahora: ahora() }));
        if (!vistas.has(sesion.camara)) vistas.set(sesion.camara, []);
        vistas.get(sesion.camara).push(r.sesionId);
      } catch (e) {
        sinProblemas = false;
        if (e instanceof SesionInvalida) errores.push(`agenda: ${e.message}`);
        else throw e;
      }
    }
    // upsertSesion solo crea y actualiza: una sesión cancelada, aplazada o reprogramada seguiría en la agenda como «fantasma».
    // Con una lectura completa (no vacía y sin sesiones rechazadas) se retiran las futuras de esa corporación que ya no vienen.
    if (sinProblemas) {
      for (const [corporacion, ids] of vistas) await db.transaccion((tx) => retirarSesionesAusentes(tx, corporacion, ids, ahora()));
    }
  } catch (e) {
    if (e instanceof FuenteNoDisponible) errores.push(`agenda: ${e.message}`);
    else throw e;
  }
}

/**
 * Proyectos ya cargados cuyo detalle se vuelve a pedir en una corrida solo para leer su objeto (columna agregada el 29-oct-2026).
 * Sin tope, la primera corrida tras el despliegue pediría las ~700 fichas (la de la Cámara pesa ~750 KB) y se truncaría por tiempo,
 * dejando sin revisar el final del listado. Con el tope se rellena poco a poco, y lo que cambia de estado se lee igual.
 */
export const RELLENO_OBJETO_POR_CORRIDA = 60;
const MB = 1024 * 1024;

/**
 * ¿Ya se intentó leer el objeto del texto radicado y no vale la pena repetir? 'pdf' (leído), 'no_legible' (escaneo o sin
 * articulado) o 'grande:N' (superaba N MB; se repite si se sube el tope). Cualquier otro valor, incluido el 'sin_texto' de la
 * primera versión (29-oct), que también marcaba así los archivos grandes, se vuelve a intentar.
 */
function objetoYaIntentado(fuenteObjeto, objetoPdf) {
  if (fuenteObjeto === "pdf" || fuenteObjeto === "no_legible") return true;
  const m = /^grande:(\d+)$/.exec(fuenteObjeto || "");
  return Boolean(m) && Number(m[1]) >= Math.round(objetoPdf.maxBytes / MB);
}

export async function ejecutarFuente(db, fuente, { alcance, baseline, maxPaginas = null, maxMs = null, ahora = () => new Date(), registro = console, rellenoObjeto = RELLENO_OBJETO_POR_CORRIDA, objetoPdf = null }) {
  const inicio = Date.now();
  const ejecucionId = await crearEjecucion(db, {
    objetivo: "proyectos",
    disparador: "programado",
    estado: "en_curso",
    iniciadaAt: ahora(),
    parametros: { fuente: fuente.nombre, alcance, baseline },
  });
  const errores = [];
  const cambiosHtml = [];
  let exitos = 0;
  let vistos = 0;
  let nuevos = 0;
  let actualizados = 0;
  let estado = "completada";
  let truncada = false;
  let rellenados = 0;
  let pdfIntentos = 0;
  const pdfResultados = {};
  const pdfFallos = [];

  try {
    paginas: for await (const pagina of fuente.listar({ maxPaginas })) {
      for (const problema of pagina.problemas) {
        cambiosHtml.push(problema); // RF-ING-06: cambios en la estructura del HTML
        errores.push(`estructura HTML: ${problema}`);
      }
      for (const base of pagina.registros) {
        if (maxMs && Date.now() - inicio > maxMs) {
          truncada = true;
          break paginas;
        }
        if (alcance === "en_tramite" && !base.enTramite && !(await salioDeTramite(db, base))) continue;
        vistos += 1;
        try {
          const previo = fuente.puedeOmitirDetalle ? await proyectoPrevio(db, base) : null;
          // El objeto es un extra: solo se busca en la primera mitad del tiempo de la corrida, para que nunca le quite tiempo a
          // revisar el estado de todos los proyectos (la corrida diaria tiene 10 minutos por fuente).
          const hayTiempo = !maxMs || Date.now() - inicio < maxMs / 2;
          // Con la lectura del PDF encendida, «falta el objeto» es no haberlo intentado leer del texto radicado.
          const faltaObjeto = previo && (objetoPdf ? !objetoYaIntentado(previo.objeto_fuente, objetoPdf) : previo.objeto == null);
          const sinObjeto = hayTiempo && faltaObjeto && rellenados < (objetoPdf ? objetoPdf.porCorrida : rellenoObjeto);
          if (previo && fuente.puedeOmitirDetalle(base, previo) && !sinObjeto) {
            // Sin cambios de estado ni de comisión: no se pide el detalle (ahorra tiempo y carga a los portales).
            await confirmarProyecto(db, previo.id, ahora());
            exitos += 1;
            continue;
          }
          if (sinObjeto && fuente.puedeOmitirDetalle(base, previo)) rellenados += 1;
          const completo = await fuente.detalle(base);
          if (objetoPdf && hayTiempo && pdfIntentos < objetoPdf.porCorrida && !objetoYaIntentado(previo?.objeto_fuente, objetoPdf)) {
            pdfIntentos += 1;
            const o = await objetoDesdePdf(fuente.fetcher, completo.documentos, { maxBytes: objetoPdf.maxBytes });
            pdfResultados[o.estado] = (pdfResultados[o.estado] || 0) + 1;
            if (o.estado === "ok") Object.assign(completo, { objeto: o.objeto, objetoFuente: "pdf" });
            else if (o.estado === "no_legible") completo.objetoFuente = "no_legible";
            else if (o.estado === "grande") completo.objetoFuente = `grande:${Math.round(objetoPdf.maxBytes / MB)}`;
            else pdfFallos.push(`${base.numero}: ${o.motivo}`);
          }
          const r = await db.transaccion((tx) => upsertProyecto(tx, completo, { ejecucionId, origen: "programada", ahora: ahora() }));
          exitos += 1;
          if (r.nuevo) nuevos += 1;
          if (r.actualizado) actualizados += 1;
          errores.push(...r.advertencias.filter((a) => !a.includes("abstenciones")).map((a) => `${base.numero}: ${a}`));
        } catch (e) {
          if (e instanceof FuenteNoDisponible) errores.push(`${base.numero}: ${e.message}`);
          else {
            registro.error("[programada] error procesando", base.numero, codigoDeError(e));
            errores.push(`${base.numero}: ${e?.name}: ${e?.message}`);
          }
        }
      }
    }
    await cargarAgenda(db, fuente, errores, baseline, ahora);
    estado = exitos || !errores.length ? "completada" : "fallida";
  } catch (e) {
    if (e instanceof FuenteNoDisponible) errores.push(`listado: ${e.message}`);
    else {
      registro.error("[programada] falla inesperada en", fuente.nombre, codigoDeError(e));
      errores.push(`${e?.name}: ${e?.message}`);
    }
    estado = exitos ? "completada" : "fallida";
  } finally {
    await actualizarEjecucion(db, ejecucionId, {
      estado,
      registrosNuevos: nuevos,
      registrosActualizados: actualizados,
      finalizadaAt: ahora(),
      error: errores.slice(0, MAX_ERRORES_REGISTRADOS).join("\n").slice(0, 20000) || null,
      parametros: {
        fuente: fuente.nombre, alcance, baseline, vistos, exitos, errores: errores.length,
        cambios_html: cambiosHtml.slice(0, MAX_ERRORES_REGISTRADOS), truncada, objetos_rellenados: rellenados, objetos_pdf_intentos: pdfIntentos, objetos_pdf_resultados: pdfResultados, objetos_pdf_fallos: pdfFallos.slice(0, 20),
      },
    });
  }
  return { ejecucionId, estado, vistos, exitos, nuevos, actualizados, errores: errores.length, truncada, objetoPdf: objetoPdf ? { intentos: pdfIntentos, ...pdfResultados } : null };
}

export async function ejecutarTodo(db, fuentes, config, { baseline = false, maxPaginas = null, maxMs = null, ahora = () => new Date(), notificar = null, fetchAlerta = globalThis.fetch, registro = console } = {}) {
  const extras = extrasDesde(config.diasSinCorridaExtra);
  const avisar = notificar || ((m) => alerta.enviar(m, { webhookUrl: config.alertaWebhookUrl, fetchFn: fetchAlerta, registro }));
  const resultados = [];
  for (const fuente of Object.values(fuentes)) {
    const primera = baseline || (await esPrimeraCorrida(db, fuente.nombre));
    const objetoPdf = config.objetoDesdePdf ? { porCorrida: config.objetoPdfPorCorrida, maxBytes: config.objetoPdfMaxMb * 1024 * 1024 } : null;
    resultados.push(await ejecutarFuente(db, fuente, { alcance: config.alcanceProyectos, baseline: primera, maxPaginas, maxMs, ahora, registro, objetoPdf }));
  }
  try {
    await generarYGuardar(db, hoyBogota(ahora()), ahora());
  } finally {
    // La alerta (RF-ALT-06) no depende de que el resumen diario se haya podido guardar, y un fallo al evaluarla o enviarla
    // nunca debe tumbar la corrida (dejaría sin recolectar los medios y sin el resultado en el log).
    for (const fuente of Object.values(fuentes)) {
      try {
        const mensaje = await alerta.evaluarFuente(db, fuente.nombre, hoyBogota(ahora()), extras);
        if (mensaje) await avisar(mensaje);
      } catch (e) {
        registro.error("[programada] no se pudo evaluar o enviar la alerta de", fuente.nombre, codigoDeError(e));
      }
    }
  }
  return resultados;
}

function leerArgumentos(argv) {
  const a = { fuente: null, baseline: false, maxPaginas: null, maxSegundos: null, forzar: false, permitirNoVerificado: false };
  for (let i = 0; i < argv.length; i += 1) {
    const x = argv[i];
    if (x === "--baseline") a.baseline = true;
    else if (x === "--forzar") a.forzar = true;
    else if (x === "--permitir-no-verificado") a.permitirNoVerificado = true;
    else if (x === "--fuente") a.fuente = argv[++i];
    else if (x === "--max-paginas") a.maxPaginas = Number(argv[++i]);
    else if (x === "--max-segundos") a.maxSegundos = Number(argv[++i]);
    else throw new Error(`argumento desconocido: ${x}`);
  }
  if (a.fuente && !["senado", "camara"].includes(a.fuente)) throw new Error("--fuente debe ser senado o camara");
  return a;
}

export async function principal(argv = process.argv.slice(2)) {
  const args = leerArgumentos(argv);
  const config = leerConfig();
  const hoy = hoyBogota();
  if (!args.forzar && !esDiaHabil(hoy, extrasDesde(config.diasSinCorridaExtra))) {
    console.log(`${hoy} es fin de semana o festivo: la tarea programada no corre (D13-19).`);
    return 0;
  }
  let fuentes = construirFuentes(config, { permitirNoVerificado: args.permitirNoVerificado });
  if (args.fuente) fuentes = Object.fromEntries(Object.entries(fuentes).filter(([k]) => k === args.fuente));
  if (!Object.keys(fuentes).length) {
    console.error("No hay fuentes habilitadas. ¿verificado=false en producción? Ver raspador/config/*.yaml");
    return 2;
  }
  const db = await abrirSegunEntorno();
  try {
    const resultados = await ejecutarTodo(db, fuentes, config, {
      baseline: args.baseline,
      maxPaginas: args.maxPaginas,
      maxMs: args.maxSegundos ? args.maxSegundos * 1000 : null,
    });
    for (const r of resultados) {
      console.log(`${r.estado} (vistos=${r.vistos} nuevos=${r.nuevos} actualizados=${r.actualizados} errores=${r.errores}${r.truncada ? " TRUNCADA" : ""})`);
    }
    return resultados.every((r) => r.estado === "completada") ? 0 : 1;
  } finally {
    await db.cerrar();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal().then(
    (codigo) => process.exit(codigo),
    (e) => {
      console.error("Falla en la corrida programada:", e?.code || e?.name, e?.message);
      process.exit(1);
    },
  );
}
