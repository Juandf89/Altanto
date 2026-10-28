// Aplicación Express de la beta: anónima, con límite por IP y registro de eventos. Sirve la API (/v1) y la web
// compilada (public/) desde un solo origen: sin CORS.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import express from "express";

import { codigoDeError } from "./base_datos.mjs";
import { crearCache } from "./cache.mjs";
import { crearServicioCaptura } from "./captura.mjs";
import { aSql, deSql } from "./datos/util.mjs";
import { esDiaHabil, extrasDesde } from "./festivos.mjs";
import { ErrorHttp, enviarProblema, manejadorDeErrores } from "./problemas.mjs";
import { crearLimitador, ipCliente } from "./ratelimit.mjs";
import { crearRouterV1 } from "./rutas_v1.mjs";
import { hoyBogota, isoBogota } from "./tiempo.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const VERSION = "0.1.0";

const RUTAS_SIN_REGISTRO = ["/health", "/favicon.ico"];

/**
 * Cuánto puede llevar «en curso» una tarea antes de dejar de bloquear a las siguientes. Una corrida normal tarda ~1 minuto y
 * `max_segundos` se limita a 1 hora: 2 horas solo se alcanzan si la tarea se colgó (una promesa que nunca resuelve). Sin tope,
 * cada solicitud posterior recibiría 409 hasta reiniciar el proceso. Pasado el tope NO se cancela la tarea vieja (no se puede
 * cancelar una promesa colgada): solo se la abandona y se deja pasar una nueva.
 */
export const TOPE_TAREA_MS = 2 * 3600 * 1000;

// Sin scripts ni estilos de terceros: la web solo habla con su propio origen (igual que el Caddyfile del backend Python).
const CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

function igualesEnTiempoConstante(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/**
 * @param {object} deps
 * @param {object} deps.config   salida de leerConfig()
 * @param {object} deps.db       conexión de conexion.mjs (ya con el esquema aplicado)
 * @param {object} [deps.cache]  caché en memoria
 * @param {object} deps.fuentes  fuentes del raspador ({senado, camara}); puede estar vacío
 * @param {object} [deps.ejecutor] ejecutor de capturas (pruebas)
 * @param {Function} [deps.ahora] reloj
 * @param {string} [deps.dirPublica] carpeta de la web compilada
 * @param {object} [deps.tareas] { programada: async () => …, anonimizar: async () => … } para /interno/tareas
 */
export function crearApp({ config, db, cache = crearCache(), fuentes = {}, ejecutor = null, ahora = () => new Date(), dirPublica = path.join(AQUI, "public"), tareas = {}, registro = console }) {
  const app = express();
  app.disable("x-powered-by");
  app.set("etag", false);

  const limitador = crearLimitador(cache, {
    general: config.limiteGeneralPorMin,
    costoso: config.limiteCostosoPorMin,
    captura: config.limiteCapturaPorMin,
  });
  const captura = crearServicioCaptura({ db, cache, fuentes, config, ejecutor, ahora, registro });
  app.locals.captura = captura;
  app.locals.cache = cache;

  // ------------------------------------------------------------------------- cabeceras de seguridad
  app.use((req, res, next) => {
    res.set({
      "Strict-Transport-Security": "max-age=31536000",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "DENY",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    });
    next();
  });

  // ------------------------------------------------------------------------------------------ salud
  // El resultado se reutiliza 5 s: /health es anónimo y no tiene límite, y cada consulta ocupa una conexión del pool.
  let salud = { t: 0, estado: null };
  app.get("/health", async (req, res) => {
    const ahoraMs = Date.now();
    if (!salud.estado || ahoraMs - salud.t >= 5000) {
      const estado = { status: "ok", db: true, cache: true };
      try {
        await db.una("SELECT 1 AS uno");
      } catch {
        estado.status = "degradado";
        estado.db = false;
      }
      salud = { t: ahoraMs, estado };
    }
    res.set("Cache-Control", "no-store").status(salud.estado.status === "ok" ? 200 : 503).json(salud.estado);
  });

  // ----------------------------------------------- límite por IP y registro de eventos de operación (RF-CMP-01)
  // El registro guarda acción, ruta SIN cadena de consulta, IP y resultado. No guarda parámetros de búsqueda ni cuerpos
  // (RF-CMP-11: datos de uso solo para operar). La IP se anonimiza a los 30 días (tareas/anonimizar.mjs, D13-15).
  async function registrarEvento(req, ip, resultado, codigo) {
    // Dentro de app.use("/v1") req.path es relativo: la ruta completa y SIN cadena de consulta sale de originalUrl.
    const ruta = req.originalUrl.split("?")[0];
    try {
      await db.ejecutar("INSERT INTO registro_evento (ocurrido_at, accion, objeto, ip, resultado) VALUES (?, ?, ?, ?, ?)", [
        aSql(ahora()),
        `${req.method} ${ruta}`.slice(0, 100),
        ruta.slice(0, 500),
        ip.slice(0, 45),
        `${resultado} ${codigo}`,
      ]);
    } catch {
      registro.error("[eventos] no se pudo registrar el evento de operación");
    }
  }

  app.use("/v1", (req, res, next) => {
    const ip = ipCliente(req, config.proxySaltos, config.ipCabecera);
    // La CDN de Hostinger cachea GET repetidos y el límite no los vería: todo /v1 sale sin caché (salvo el resumen diario).
    res.set("Cache-Control", "no-store");
    const decision = limitador.evaluar(ip, req.method, req.originalUrl.split("?")[0]);
    if (!decision.permitida) {
      // Un solo evento «limitado» por IP y ventana: si no, quien insiste llena la tabla de eventos con una fila por solicitud.
      try {
        if (cache.incrWindow(`rl429log:${ip}`, 60) === 1) registrarEvento(req, ip, "limitado", 429);
      } catch {
        /* sin caché no se registra */
      }
      return enviarProblema(res, 429, `Superaste el límite de solicitudes. Reintenta en ${decision.reintentarEn} segundos.`, req.originalUrl.split("?")[0], {
        "Retry-After": String(decision.reintentarEn),
      });
    }
    res.on("finish", () => {
      if (!RUTAS_SIN_REGISTRO.includes(req.originalUrl.split("?")[0])) registrarEvento(req, ip, res.statusCode < 400 ? "ok" : "error", res.statusCode);
    });
    return next();
  });

  // ----------------------------------------------------------------------------------------------- API
  app.use("/v1", crearRouterV1({ db, config, captura, ahora }));
  app.use("/v1", (req, res) => enviarProblema(res, 404, null, req.originalUrl.split("?")[0]));

  // --------------------------------------- tareas programadas disparadas por un Cron Job del hosting (decisión 5)
  // Desactivado salvo que exista OL_TOKEN_TAREAS. No es una ruta /admin ni se documenta en el contrato público.
  let tareaActual = null; // { nombre, desde (ms) } mientras haya una tarea corriendo
  function exigirToken(req) {
    if (!config.tokenTareas) throw new ErrorHttp(404);
    // El token viaja en «Authorization: Bearer …» o, para comandos de cron sin comillas ni espacios, en «X-Token-Tareas».
    const dado = (req.headers.authorization || "").replace(/^Bearer\s+/i, "") || String(req.headers["x-token-tareas"] || "").trim();
    if (!dado || !igualesEnTiempoConstante(dado, config.tokenTareas)) throw new ErrorHttp(403, "Token inválido.");
  }

  // Qué ve la app de la solicitud (dirección del socket y cabeceras, sin credenciales) y qué IP calcula de ahí. Sirve para fijar
  // OL_IP_CABECERA u OL_PROXY_SALTOS sin adivinar la cadena de proxies del hosting. Solo con el token; devuelve lo de quien pregunta.
  app.get("/interno/diagnostico-red", (req, res, next) => {
    try {
      exigirToken(req);
      const ocultas = new Set(["authorization", "cookie", "x-token-tareas"]);
      const cabeceras = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !ocultas.has(k)));
      res.set("Cache-Control", "no-store").json({
        socket: req.socket?.remoteAddress ?? null,
        cabeceras,
        proxySaltos: config.proxySaltos,
        ipCabecera: config.ipCabecera,
        ipCalculada: ipCliente(req, config.proxySaltos, config.ipCabecera),
      });
    } catch (e) {
      next(e);
    }
  });

  // Lo que la app sabe de sus tareas: qué día cree que es, si lo considera hábil, qué fuentes tiene habilitadas y qué dejaron
  // las últimas tareas en registro_evento. Es la respuesta a «el cron dio 202 y no pasó nada» sin entrar a la base ni al log
  // del hosting. Solo con el token; nada de credenciales, hosts ni IP.
  app.get("/interno/estado-tareas", async (req, res, next) => {
    try {
      exigirToken(req);
      const hoy = hoyBogota(ahora());
      let diaHabil = null;
      try {
        diaHabil = esDiaHabil(hoy, extrasDesde(config.diasSinCorridaExtra));
      } catch {
        /* OL_DIAS_SIN_CORRIDA_EXTRA mal escrita: se informa abajo y la tarea fallaría con esa misma causa */
      }
      const filas = await db.todas("SELECT ocurrido_at, accion, resultado FROM registro_evento WHERE accion LIKE 'TAREA %' ORDER BY id DESC LIMIT 15");
      res.set("Cache-Control", "no-store").json({
        ahora: isoBogota(ahora()),
        hoyBogota: hoy,
        diaHabil,
        diasSinCorridaConfigurados: config.diasSinCorridaExtra.length,
        diasSinCorridaInvalidos: diaHabil === null,
        fuentesHabilitadas: Object.keys(fuentes),
        tareasDisponibles: Object.keys(tareas),
        enCurso: tareaActual !== null && !tareaVencida(),
        entorno: config.entorno,
        ultimasTareas: filas.map((f) => ({ ocurridoAt: isoBogota(deSql(f.ocurrido_at)), tarea: f.accion.slice(6), resultado: f.resultado })),
      });
    } catch (e) {
      next(e);
    }
  });

  /** Constancia de una tarea en registro_evento; nunca tumba la tarea (si la base falla, queda solo la línea del log). */
  function registrarTarea(nombre, resultado) {
    db.ejecutar("INSERT INTO registro_evento (ocurrido_at, accion, objeto, ip, resultado) VALUES (?, ?, ?, NULL, ?)", [
      aSql(ahora()),
      `TAREA ${nombre}`.slice(0, 100),
      `/interno/tareas/${nombre}`.slice(0, 500),
      resultado.slice(0, 100),
    ]).catch((e) => registro.error("[tareas] no se pudo dejar constancia en la base:", codigoDeError(e)));
  }

  const tareaVencida = () => tareaActual !== null && ahora().getTime() - tareaActual.desde >= TOPE_TAREA_MS;

  /** Si la tarea en curso pasó el tope, la abandona (log + constancia) para que no bloquee a las siguientes. */
  function abandonarSiVencida() {
    if (!tareaVencida()) return;
    const { nombre, desde } = tareaActual;
    tareaActual = null;
    registro.error(`[tareas] ${nombre}: abandonada tras ${Math.round((ahora().getTime() - desde) / 60_000)} min sin terminar; se permite una tarea nueva.`);
    registrarTarea(nombre, "abandonada por tiempo");
  }

  app.post("/interno/tareas/:nombre", (req, res, next) => {
    try {
      exigirToken(req);
      const tarea = tareas[req.params.nombre];
      if (!tarea) throw new ErrorHttp(404);
      abandonarSiVencida();
      if (tareaActual) throw new ErrorHttp(409, "Ya hay una tarea en curso.");
      // Límites opcionales para pruebas cortas: ?fuente=senado|camara&max_paginas=N&max_segundos=N
      const entero = (v, tope) => (/^\d{1,4}$/.test(String(v ?? "")) ? Math.min(Number(v), tope) : null);
      const opciones = {
        fuente: ["senado", "camara"].includes(req.query.fuente) ? req.query.fuente : null,
        maxPaginas: entero(req.query.max_paginas, 500),
        maxSegundos: entero(req.query.max_segundos, 3600),
      };
      const nombre = req.params.nombre;
      const inicio = Date.now();
      const segundos = () => Math.round((Date.now() - inicio) / 1000);
      // Cada tarea tiene su propio objeto: si esta se abandona por tiempo y luego termina, su `finally` no debe liberar la bandera
      // de la tarea nueva que ocupó su lugar.
      const esta = { nombre, desde: ahora().getTime() };
      tareaActual = esta;
      // Cada tarea deja constancia de que arrancó y de cómo terminó: en el log y en registro_evento (acción «TAREA <nombre>»,
      // sin IP ni cuerpo). Un 202 solo dice que la solicitud se aceptó; sin esto una tarea que muere o sale sin hacer nada no
      // deja ninguna huella (26-oct-2026). De un error solo se imprime su código: el mensaje de mysql2 trae usuario y host.
      registro.log(`[tareas] ${nombre}: aceptada${opciones.fuente ? ` (fuente ${opciones.fuente})` : ""}.`);
      registrarTarea(nombre, "iniciada");
      Promise.resolve()
        .then(() => tarea(opciones))
        .then(
          (queHizo) => {
            registro.log(`[tareas] ${nombre}: terminó en ${segundos()} s.`);
            registrarTarea(nombre, typeof queHizo === "string" ? `terminada: ${queHizo}` : "terminada");
          },
          (e) => {
            registro.error(`[tareas] ${nombre}: falló tras ${segundos()} s:`, codigoDeError(e));
            registrarTarea(nombre, `falló: ${codigoDeError(e)}`);
          },
        )
        .finally(() => {
          if (tareaActual === esta) tareaActual = null;
        });
      res.status(202).json({ tarea: nombre, estado: "iniciada" });
    } catch (e) {
      next(e);
    }
  });

  // -------------------------------------------------------------------------------- documentación de la API
  // /openapi.yaml es la especificación de lo que existe hoy (la genera herramientas/publicar_openapi.mjs desde el contrato
  // completo) y /docs la muestra con Swagger UI. Viven en servidor/documentacion porque `public` se regenera con la web.
  const dirDocumentacion = path.join(AQUI, "documentacion");
  if (fs.existsSync(path.join(dirDocumentacion, "openapi.yaml"))) {
    const cabeceras = (res) => res.set({ "Content-Security-Policy": CSP, "Cache-Control": "public, max-age=300" });
    app.get("/openapi.yaml", (req, res) => {
      cabeceras(res);
      res.type("application/yaml").sendFile(path.join(dirDocumentacion, "openapi.yaml"));
    });
    app.use("/docs", express.static(dirDocumentacion, { index: "index.html", etag: true, setHeaders: cabeceras }));
  }

  // -------------------------------------------------------------------------------- web compilada (SPA)
  if (fs.existsSync(dirPublica)) {
    app.use(
      express.static(dirPublica, {
        index: false,
        etag: true,
        setHeaders(res, ruta) {
          res.set("Content-Security-Policy", CSP);
          res.set("Cache-Control", ruta.includes(`${path.sep}assets${path.sep}`) ? "public, max-age=31536000, immutable" : "no-cache");
        },
      }),
    );
    app.get(/^\/(?!v1\/|interno\/|health$).*/, (req, res, next) => {
      const indice = path.join(dirPublica, "index.html");
      if (!fs.existsSync(indice)) return next();
      res.set({ "Content-Security-Policy": CSP, "Cache-Control": "no-cache" });
      return res.sendFile(indice);
    });
  }

  app.use((req, res) => enviarProblema(res, 404, null, req.path));
  app.use(manejadorDeErrores(registro));
  return app;
}
