// Construcción de las fuentes (Senado, Cámara) a partir de los YAML de raspador/config.

import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

import { Fetcher } from "./fetcher.mjs";
import { FuenteCamara, FuenteSenado } from "./lectores.mjs";
import { Fuente, cargarConfig } from "./portal.mjs";

const LECTORES = { camara_wp_ajax: FuenteCamara, senado_api: FuenteSenado };

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const DIR_CONFIG = path.join(AQUI, "config");
export const NOMBRES = ["senado", "camara"];

export function fetcherDesde(config) {
  return new Fetcher({
    userAgent: config.scraperUserAgent,
    delaySeg: config.scraperDelaySeg,
    timeoutSeg: config.scraperTimeoutSeg,
    reintentos: config.scraperReintentos,
    respetarRobots: config.scraperRespetarRobots,
  });
}

/**
 * Fuentes habilitadas. En producción se omiten las que tienen `verificado: false` (selectores sin la evidencia de
 * OL-102) salvo que se pida lo contrario.
 */
export function construirFuentes(config, { permitirNoVerificado = false, fetcher = null, dirConfig = DIR_CONFIG, aviso = console.warn, ahora = () => new Date() } = {}) {
  const fuentes = {};
  const comun = fetcher || fetcherDesde(config);
  for (const nombre of NOMBRES) {
    const ruta = path.join(dirConfig, `${nombre}.yaml`);
    if (!fs.existsSync(ruta)) {
      aviso(`No existe ${ruta}: la fuente ${nombre} queda deshabilitada.`);
      continue;
    }
    const cfg = cargarConfig(ruta);
    const Clase = LECTORES[cfg.lector] || Fuente;
    const fuente = new Clase(cfg, comun, { ahora });
    if (!fuente.verificado && config.entorno === "prod" && !permitirNoVerificado) {
      aviso(`La fuente ${nombre} tiene verificado=false (selectores sin evidencia de OL-102): deshabilitada en producción.`);
      continue;
    }
    fuentes[nombre] = fuente;
  }
  return fuentes;
}
