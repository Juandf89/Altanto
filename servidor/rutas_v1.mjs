// API v1 de la Ola 1, según openapi.yaml 0.2.0. Toda anónima (RF-AUT-04).
//
// Las rutas /admin no existen (D13-17). Las rutas de las Olas 2 y 3 (impacto, brief, ficha) tampoco; las de medios
// (noticias, medios, medios/mas-leidos) se adelantaron a la Ola 1 por decisión del Product Lead (20-oct).
// Adiciones del Backend, fuera del contrato y por aprobar: GET /comisiones y GET /estado-datos.
// GET /documentos/{id}/archivo (adición del backend Python) NO existe en esta versión: en el hosting compartido el
// disco no persiste y los documentos no se guardan como archivo (D14-8); `urlDescarga` es siempre null.

import express from "express";

import * as consultas from "./datos/consultas.mjs";
import * as medios from "./datos/medios.mjs";
import { CapturaOcupada, FuenteDeshabilitada } from "./captura.mjs";
import { ErrorHttp } from "./problemas.mjs";
import { periodoDeFecha, periodoValido } from "./mapeo.mjs";
import { fechaValida, hoyBogota } from "./tiempo.mjs";
import { NOMBRES_DE_TEMAS } from "./medios/temas.mjs";

const CORPORACIONES = ["senado", "camara"];
const TIPOS_PROYECTO = ["proyecto_ley", "proyecto_acto_legislativo"];
const TIPOS_DOCUMENTO = ["texto_radicado", "ficha_tecnica_ley", "ficha_tecnica_acto_legislativo", "gaceta_congreso", "informe_legislativo_senado"];
const TIPOS_HITO = [
  "radicacion", "publicacion_gaceta", "reparto", "ponencia_primer_debate", "aprobacion_comision", "ponencia_segundo_debate",
  "aprobacion_plenaria", "conciliacion", "sancion", "archivo", "otro",
];

// --------------------------------------------------------------------------------------------- validación
/** Lector de parámetros de consulta: acumula los errores y los lanza juntos como 422 (máximo 5, como el backend Python). */
function lector(query) {
  const errores = [];
  const crudo = (nombre) => {
    const v = query[nombre];
    if (v === undefined || v === "") return undefined;
    if (Array.isArray(v)) {
      errores.push(`${nombre}: se esperaba un solo valor`);
      return undefined;
    }
    return String(v);
  };
  return {
    enumerado(nombre, valores) {
      const v = crudo(nombre);
      if (v === undefined) return undefined;
      if (!valores.includes(v)) errores.push(`${nombre}: debe ser uno de ${valores.join(", ")}`);
      return valores.includes(v) ? v : undefined;
    },
    entero(nombre, { min = -Infinity, max = Infinity, porDefecto = undefined } = {}) {
      const v = crudo(nombre);
      if (v === undefined) return porDefecto;
      const n = Number(v);
      if (!/^-?\d+$/.test(v) || n < min || n > max) {
        errores.push(`${nombre}: debe ser un entero${Number.isFinite(min) ? ` entre ${min}` : ""}${Number.isFinite(max) ? ` y ${max}` : ""}`);
        return porDefecto;
      }
      return n;
    },
    texto(nombre, { min = 0, max = Infinity } = {}) {
      const v = crudo(nombre);
      if (v === undefined) return undefined;
      if (v.length < min || v.length > max) {
        errores.push(`${nombre}: debe tener entre ${min} y ${max} caracteres`);
        return undefined;
      }
      return v;
    },
    fecha(nombre) {
      const v = crudo(nombre);
      if (v === undefined) return undefined;
      if (!fechaValida(v)) {
        errores.push(`${nombre}: debe ser una fecha AAAA-MM-DD`);
        return undefined;
      }
      return v;
    },
    cerrar() {
      if (errores.length) throw new ErrorHttp(422, errores.slice(0, 5).join("; "));
    },
  };
}

const asincrona = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const NO_PROYECTO = "No existe un proyecto con ese identificador. Para traerlo use POST /v1/proyectos/captura.";

// ------------------------------------------------------------------------------------------------ rutas
export const ATRIBUCION_EXPORTACION =
  "Datos publicos de la Camara de Representantes y del Senado de la Republica de Colombia, organizados por Operador Legislativo (congreso.datalexlab.com). Los datos de proyectos de ley de la Camara los publica la Camara con licencia CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).";

/** Periodos que la captura por número acepta: el actual y los 3 anteriores (RS-02 de la revisión de seguridad, decisión del Product Lead). */
export const PERIODOS_ANTERIORES_CAPTURA = 3;
/** Número de proyecto: letras, dígitos, espacio, punto, barra y guion, empezando por letra o dígito («193/26», «447/2026C», «157/26 Acum 152/26»). */
const PATRON_NUMERO = /^[\p{L}\p{N}][\p{L}\p{N} .\/-]{0,39}$/u;

function periodoPermitido(periodo, ahora) {
  if (!periodoValido(periodo)) return false;
  const actual = Number(periodoDeFecha(hoyBogota(ahora())).slice(0, 4));
  const inicio = Number(periodo.slice(0, 4));
  return inicio <= actual && inicio >= actual - PERIODOS_ANTERIORES_CAPTURA;
}

export function crearRouterV1({ db, config, captura, ahora = () => new Date() }) {
  const router = express.Router();
  const descargaHabilitada = (corporacion) => config.fuentesCondicionesRegistradas.has(corporacion);

  async function proyectoOError(id) {
    const fila = await consultas.proyectoPorId(db, id);
    if (!fila) throw new ErrorHttp(404, NO_PROYECTO);
    return fila;
  }

  // ---- búsqueda
  router.get("/proyectos", asincrona(async (req, res) => {
    const l = lector(req.query);
    const filtros = {
      corporacion: l.enumerado("corporacion", CORPORACIONES),
      comisionId: l.entero("comisionId", { min: 1 }),
      numero: l.texto("numero", { max: 40 }),
      q: l.texto("q", { min: 2, max: 200 }),
      desde: l.fecha("radicadoDesde"),
      hasta: l.fecha("radicadoHasta"),
      tipo: l.enumerado("tipo", TIPOS_PROYECTO),
    };
    const pagina = l.entero("pagina", { min: 1, max: 100_000, porDefecto: 1 });
    const tamanoPagina = l.entero("tamanoPagina", { min: 1, max: 100, porDefecto: 25 });
    l.cerrar();
    res.json(await consultas.listarProyectos(db, filtros, pagina, tamanoPagina));
  }));

  router.get("/proyectos/export", asincrona(async (req, res) => {
    const l = lector(req.query);
    l.enumerado("formato", ["json"]); // en la beta solo JSON (palanca L5)
    const ano = l.entero("ano", { min: 1990, max: 2100 });
    const corporacion = l.enumerado("corporacion", CORPORACIONES);
    l.cerrar();
    const habilitadas = [...config.fuentesCondicionesRegistradas].sort();
    if (corporacion && !habilitadas.includes(corporacion)) {
      throw new ErrorHttp(403, "La exportación de esta fuente se habilita cuando sus condiciones de uso queden registradas (D13-16).");
    }
    if (!habilitadas.length) {
      throw new ErrorHttp(403, "La exportación se habilita por fuente cuando sus condiciones de uso queden registradas (D13-16).");
    }
    const datos = await consultas.exportarProyectos(db, { corporacion, ano, corporaciones: habilitadas }, config.exportMaxFilas);
    res.set("Content-Disposition", `attachment; filename="proyectos${ano ? `_${ano}` : ""}.json"`);
    // Atribución que viaja con los datos (solo ASCII: es una cabecera HTTP). Los proyectos de ley de la Cámara están publicados
    // por la propia Cámara en datos.gov.co con licencia CC BY-SA 4.0.
    res.set("X-Atribucion", ATRIBUCION_EXPORTACION);
    res.json(datos);
  }));

  // ---- captura bajo demanda
  router.post("/proyectos/captura", express.json({ limit: "10kb" }), asincrona(async (req, res) => {
    const b = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const errores = [];
    if (!CORPORACIONES.includes(b.corporacion)) errores.push(`corporacion: debe ser uno de ${CORPORACIONES.join(", ")}`);
    if (!TIPOS_PROYECTO.includes(b.tipo)) errores.push(`tipo: debe ser uno de ${TIPOS_PROYECTO.join(", ")}`);
    if (typeof b.numero !== "string" || !PATRON_NUMERO.test(b.numero)) errores.push("numero: debe tener entre 1 y 40 caracteres, con letras, dígitos, espacios, puntos, barras o guiones (por ejemplo 193/26)");
    if (typeof b.periodoLegislativo !== "string" || !periodoPermitido(b.periodoLegislativo, ahora)) errores.push(`periodoLegislativo: debe tener la forma AAAA-AAAA con años consecutivos y ser el periodo actual o uno de los ${PERIODOS_ANTERIORES_CAPTURA} anteriores`);
    if (errores.length) throw new ErrorHttp(422, errores.join("; "));

    let r;
    try {
      r = await captura.solicitar(b.corporacion, b.tipo, b.numero, b.periodoLegislativo);
    } catch (e) {
      if (e instanceof FuenteDeshabilitada) throw new ErrorHttp(503, "La captura bajo demanda no está habilitada para esa fuente.");
      if (e instanceof CapturaOcupada) throw new ErrorHttp(503, "Hay demasiadas capturas en curso. Intenta en unos segundos.", { "Retry-After": "10" });
      throw e;
    }
    if (r.vigente) {
      const fila = await consultas.proyectoPorId(db, r.proyectoId);
      return res.status(200).json(consultas.resumenDeFila(fila));
    }
    res.set("Location", `/v1/proyectos/captura/${r.ejecucionId}`);
    return res.status(202).json(await consultas.estadoCaptura(db, r.ejecucionId));
  }));

  router.get("/proyectos/captura/:ejecucionId", asincrona(async (req, res) => {
    const estado = await consultas.estadoCaptura(db, req.params.ejecucionId);
    if (!estado) throw new ErrorHttp(404, "No existe una captura con ese identificador.");
    res.json(estado);
  }));

  // ---- detalle
  router.get("/proyectos/:id", asincrona(async (req, res) => {
    res.json(await consultas.detalleProyecto(db, await proyectoOError(req.params.id)));
  }));

  router.get("/proyectos/:id/estado", asincrona(async (req, res) => {
    res.json(consultas.estadoDeFila(await proyectoOError(req.params.id)));
  }));

  router.get("/proyectos/:id/documentos", asincrona(async (req, res) => {
    const l = lector(req.query);
    const tipo = l.enumerado("tipo", TIPOS_DOCUMENTO);
    l.cerrar();
    const p = await proyectoOError(req.params.id);
    res.json(await consultas.documentosDeProyecto(db, p.id, tipo, descargaHabilitada(p.corporacion_origen)));
  }));

  router.get("/proyectos/:id/hitos", asincrona(async (req, res) => {
    const l = lector(req.query);
    const tipo = l.enumerado("tipo", TIPOS_HITO);
    l.cerrar();
    const p = await proyectoOError(req.params.id);
    res.json(await consultas.hitosDeProyecto(db, p.id, tipo));
  }));

  // ---- agenda, comisiones, resumen diario y estado de los datos
  router.get("/agenda/sesiones", asincrona(async (req, res) => {
    const l = lector(req.query);
    const f = {
      corporacion: l.enumerado("corporacion", CORPORACIONES),
      comisionId: l.entero("comisionId", { min: 1 }),
      tipo: l.enumerado("tipo", ["comision", "plenaria"]),
      desde: l.fecha("desde"),
      hasta: l.fecha("hasta"),
      proyectoId: l.texto("proyectoId", { max: 36 }),
    };
    l.cerrar();
    if (f.desde && f.hasta && f.hasta < f.desde) throw new ErrorHttp(422, "'hasta' no puede ser anterior a 'desde'");
    res.json(await consultas.agendaSesiones(db, f));
  }));

  router.get("/comisiones", asincrona(async (req, res) => {
    const l = lector(req.query);
    const corporacion = l.enumerado("corporacion", CORPORACIONES);
    l.cerrar();
    res.json(await consultas.listarComisiones(db, corporacion));
  }));

  router.get("/resumen-diario", asincrona(async (req, res) => {
    const l = lector(req.query);
    const fecha = l.fecha("fecha");
    l.cerrar();
    const doc = await consultas.resumenDiario(db, fecha);
    if (!doc) throw new ErrorHttp(404, "No hay resumen para esa fecha (fin de semana, festivo o día sin corrida).");
    res.set("Cache-Control", "public, max-age=300");
    res.json(doc);
  }));

  router.get("/estado-datos", asincrona(async (req, res) => {
    res.json(await consultas.estadoDatos(db));
  }));

  // ---- medios (solo fuente, fecha, titular y enlace; el tema es la comisión cuyo asunto toca el titular)
  router.get("/noticias", asincrona(async (req, res) => {
    const l = lector(req.query);
    const f = {
      fuenteId: l.entero("fuenteId", { min: 1 }),
      tipoFuente: l.enumerado("tipoFuente", ["institucional", "medio"]),
      desde: l.fecha("desde"),
      hasta: l.fecha("hasta"),
      tema: l.enumerado("tema", NOMBRES_DE_TEMAS),
    };
    const proyectoId = l.texto("proyectoId", { max: 36 });
    const pagina = l.entero("pagina", { min: 1, max: 100_000, porDefecto: 1 });
    const tamanoPagina = l.entero("tamanoPagina", { min: 1, max: 100, porDefecto: 25 });
    l.cerrar();
    if (f.desde && f.hasta && f.hasta < f.desde) throw new ErrorHttp(422, "'hasta' no puede ser anterior a 'desde'");
    if (proyectoId) {
      // Relación por tema: noticias del tema de la comisión del proyecto (no por mención del proyecto).
      const p = await medios.temaDelProyecto(db, proyectoId);
      if (!p.existe) throw new ErrorHttp(404, NO_PROYECTO);
      if (f.tema && p.tema && f.tema !== p.tema) f.tema = "__ninguno__";
      else f.tema = p.tema ?? "__ninguno__";
    }
    res.json(await medios.listarNoticias(db, f, pagina, tamanoPagina));
  }));

  router.get("/medios", asincrona(async (req, res) => {
    const l = lector(req.query);
    const tipo = l.enumerado("tipo", ["institucional", "medio"]);
    l.cerrar();
    res.json(await medios.listarFuentes(db, tipo));
  }));

  router.get("/medios/mas-leidos", asincrona(async (req, res) => {
    const ranking = await medios.rankingVigente(db);
    if (!ranking) throw new ErrorHttp(404, "Todavía no hay un ranking de medios cargado.");
    res.set("Cache-Control", "public, max-age=300");
    res.json(ranking);
  }));

  return router;
}
