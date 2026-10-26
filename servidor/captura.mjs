// Captura bajo demanda, anónima (RF-ING-10, D13-4, D13-12).
//
// El resultado se guarda en la base, en las mismas tablas que la tarea programada, con
// `ultima_captura_origen = 'demanda'`. Reglas:
//   * Si el proyecto ya está en la base con una captura dentro del umbral de vigencia (24 h por defecto), se
//     devuelve lo guardado y no se vuelve a extraer: una captura no reemplaza datos recientes de la tarea programada.
//   * Si no está o está vencido, se crea una ejecución (`ejecucion_scraping`, disparador 'demanda') y se extrae en
//     segundo plano (en el mismo proceso); el visitante consulta su estado.
//   * Un candado en memoria evita capturas simultáneas del mismo proyecto; un tope de trabajos concurrentes y de cola
//     protege a los portales (H-31). La captura no toca la línea base de la corrida programada (H-35).
//
// Se ejecuta DENTRO del proceso web: si el hosting lo reinicia a mitad de una captura, esta queda «interrumpida»
// (`recuperarHuerfanas` la marca al arrancar). Es una limitación del hosting compartido.

import { upsertProyecto } from "./datos/etl.mjs";
import { actualizarEjecucion, crearEjecucion, obtenerEjecucion } from "./datos/ejecuciones.mjs";
import { deSql, jsonDe } from "./datos/util.mjs";
import { TIPO_PROYECTO_DE_DB } from "./mapeo.mjs";
import { FuenteNoDisponible } from "./raspador/fetcher.mjs";

export const MENSAJE_NO_ENCONTRADO = "El portal no tiene un proyecto con ese número y periodo legislativo.";
export const MENSAJE_PORTAL = "El portal de origen no respondió. Intenta de nuevo más tarde.";
export const MENSAJE_GENERICO = "No fue posible capturar el proyecto. Intenta de nuevo más tarde.";
export const MENSAJE_INTERRUMPIDA = "La captura se interrumpió. Vuelve a solicitarla.";
const CANDADO_SEG = 300;

export class FuenteDeshabilitada extends Error {
  constructor(m) {
    super(m);
    this.name = "FuenteDeshabilitada";
  }
}
export class CapturaOcupada extends Error {
  constructor() {
    super("capturas en curso");
    this.name = "CapturaOcupada";
  }
}

/** Ejecuta trabajos con un tope de concurrencia. `esperar()` resuelve cuando no queda nada (pruebas, cierre). */
export function crearEjecutor(maxConcurrentes) {
  let activos = 0;
  const cola = [];
  const enCurso = new Set();
  function avanzar() {
    while (activos < maxConcurrentes && cola.length) {
      const fn = cola.shift();
      activos += 1;
      const p = Promise.resolve()
        .then(fn)
        .catch(() => {})
        .finally(() => {
          activos -= 1;
          enCurso.delete(p);
          avanzar();
        });
      enCurso.add(p);
    }
  }
  return {
    submit(fn) {
      cola.push(fn);
      avanzar();
    },
    async esperar() {
      while (enCurso.size || cola.length) await Promise.allSettled([...enCurso]);
    },
  };
}

const clave = (corporacion, tipo, numero, periodo) => `${corporacion}:${tipo}:${numero.toLowerCase().split(/\s+/).filter(Boolean).join(" ")}:${periodo}`;

export function crearServicioCaptura({ db, cache, fuentes, config, ejecutor = null, ahora = () => new Date(), registro = console }) {
  const ejec = ejecutor || crearEjecutor(config.capturaMaxConcurrentes);
  let pendientes = 0;

  function liberar(k) {
    pendientes = Math.max(0, pendientes - 1);
    cache.delete(`captura-candado:${k}`);
    cache.delete(`captura-ejecucion:${k}`);
  }

  async function ejecucionEnCurso(k) {
    const id = cache.getJson(`captura-ejecucion:${k}`);
    if (!id) return null;
    const e = await obtenerEjecucion(db, id);
    return e && (e.estado === "en_cola" || e.estado === "en_curso") ? e.id : null;
  }

  async function ejecutar(ejecucionId, k, corporacion, tipo, numero, periodo) {
    let mensaje = null;
    try {
      await actualizarEjecucion(db, ejecucionId, { estado: "en_curso", iniciadaAt: ahora() });
      const final = { estado: "completada", error: null };
      try {
        const registroPortal = await fuentes[corporacion].capturar(numero, TIPO_PROYECTO_DE_DB[tipo], periodo);
        if (registroPortal === null) {
          final.estado = "fallida";
          mensaje = MENSAJE_NO_ENCONTRADO;
          cache.setJson(`captura-negativa:${k}`, ejecucionId, 600); // 10 min sin volver a preguntarle al portal
        } else {
          const res = await db.transaccion((tx) =>
            upsertProyecto(tx, registroPortal, { ejecucionId, origen: "demanda", periodoDefecto: periodo, ahora: ahora() }),
          );
          final.proyectoId = res.proyectoId;
          final.registrosNuevos = res.nuevo ? 1 : 0;
          final.registrosActualizados = res.actualizado ? 1 : 0;
        }
      } catch (exc) {
        final.estado = "fallida";
        if (exc instanceof FuenteNoDisponible) {
          mensaje = MENSAJE_PORTAL;
          final.error = String(exc.message).slice(0, 1000);
        } else {
          registro.error("[captura] falla en la captura", ejecucionId, exc?.name);
          mensaje = MENSAJE_GENERICO;
          final.error = `${exc?.name}: ${exc?.message}`.slice(0, 1000);
        }
      }
      const actual = await obtenerEjecucion(db, ejecucionId);
      await actualizarEjecucion(db, ejecucionId, {
        ...final,
        finalizadaAt: ahora(),
        ...(mensaje ? { parametros: { ...(actual?.parametros || {}), mensaje } } : {}),
      });
    } catch (exc) {
      registro.error("[captura] no se pudo registrar el resultado", ejecucionId, exc?.name);
    } finally {
      liberar(k);
    }
  }

  return {
    /** Una captura que quedó en cola o en curso al reiniciar el proceso no volverá a correr. */
    async recuperarHuerfanas() {
      const filas = await db.todas("SELECT id, parametros FROM ejecucion_scraping WHERE disparador = 'demanda' AND estado IN ('en_cola', 'en_curso')");
      for (const f of filas) {
        await actualizarEjecucion(db, f.id, {
          estado: "fallida",
          finalizadaAt: ahora(),
          error: "interrumpida por reinicio del servicio",
          parametros: { ...(jsonDe(f.parametros) || {}), mensaje: MENSAJE_INTERRUMPIDA },
        });
      }
      return filas.length;
    },

    /** Devuelve { vigente: true, proyectoId } o { vigente: false, ejecucionId }. */
    async solicitar(corporacion, tipo, numeroCrudo, periodo) {
      const fuente = fuentes[corporacion];
      if (!fuente || !fuente.cfg.captura) throw new FuenteDeshabilitada(corporacion);
      const numero = numeroCrudo.split(/\s+/).filter(Boolean).join(" ");
      const k = clave(corporacion, tipo, numero, periodo);

      const proyecto = await db.una(
        "SELECT id, ultima_captura_at FROM proyecto WHERE corporacion_origen = ? AND tipo = ? AND numero = ? AND periodo_legislativo = ?",
        [corporacion, tipo, numero, periodo],
      );
      if (proyecto && proyecto.ultima_captura_at) {
        const limite = new Date(ahora().getTime() - config.capturaVigenciaHoras * 3600 * 1000);
        if (deSql(proyecto.ultima_captura_at) >= limite) return { vigente: true, proyectoId: proyecto.id };
      }

      const negativa = cache.getJson(`captura-negativa:${k}`);
      if (negativa) return { vigente: false, ejecucionId: negativa };
      const enCurso = await ejecucionEnCurso(k);
      if (enCurso) return { vigente: false, ejecucionId: enCurso };
      if (!cache.claim(`captura-candado:${k}`, CANDADO_SEG)) {
        // Otra solicitud tomó el candado un instante antes y aún no registra su ejecución.
        const otra = await ejecucionEnCurso(k);
        if (otra) return { vigente: false, ejecucionId: otra };
        throw new CapturaOcupada();
      }
      if (cache.incrWindow("captura:global", 60) > config.capturaMaxPorMinuto) {
        cache.delete(`captura-candado:${k}`);
        throw new CapturaOcupada();
      }
      if (pendientes >= config.capturaMaxEnCola) {
        cache.delete(`captura-candado:${k}`);
        throw new CapturaOcupada();
      }
      pendientes += 1;
      let ejecucionId;
      try {
        ejecucionId = await crearEjecucion(db, {
          objetivo: "captura_proyecto",
          disparador: "demanda",
          estado: "en_cola",
          proyectoId: proyecto ? proyecto.id : null,
          parametros: { corporacion, tipo, numero, periodoLegislativo: periodo },
        });
        cache.setJson(`captura-ejecucion:${k}`, ejecucionId, CANDADO_SEG);
      } catch (e) {
        liberar(k);
        throw e;
      }
      ejec.submit(() => ejecutar(ejecucionId, k, corporacion, tipo, numero, periodo));
      return { vigente: false, ejecucionId };
    },

    esperar: () => (ejec.esperar ? ejec.esperar() : Promise.resolve()),
  };
}

