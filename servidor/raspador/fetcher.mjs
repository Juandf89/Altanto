// Descarga HTTP respetuosa: User-Agent propio, robots.txt, pausa entre solicitudes y reintentos con espera
// exponencial ante 429/502/503/504 (RF-ING-05, RF-ING-09). NO se esquivan bloqueos: ni proxies, ni cambio de
// User-Agent, ni espejos. Si un host responde 403, se deja de pedirle.

import robotsParser from "robots-parser";

export class FuenteNoDisponible extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = "FuenteNoDisponible";
  }
}
export class NoEncontrado extends FuenteNoDisponible {
  constructor(mensaje) {
    super(mensaje);
    this.name = "NoEncontrado";
  }
}

const ESTADOS_REINTENTABLES = new Set([429, 502, 503, 504]);
const dormirReal = (ms) => new Promise((r) => setTimeout(r, ms));

/** Decodifica según el charset del encabezado o de un <meta>; sin ninguno, UTF-8. */
export function decodificar(buffer, contentType = "") {
  let charset = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
  if (!charset) {
    const cabeza = new TextDecoder("latin1").decode(buffer.subarray(0, 2048));
    charset = /<meta[^>]+charset=["']?([\w-]+)/i.exec(cabeza)?.[1];
  }
  try {
    return new TextDecoder(charset || "utf-8").decode(buffer);
  } catch {
    return new TextDecoder("utf-8").decode(buffer);
  }
}

export class Fetcher {
  constructor({
    userAgent,
    delaySeg = 2,
    timeoutSeg = 20,
    reintentos = 3,
    respetarRobots = true,
    fetchFn = globalThis.fetch,
    dormir = dormirReal,
    reloj = Date.now,
  }) {
    this.userAgent = userAgent;
    this.delayMs = delaySeg * 1000;
    this.timeoutMs = timeoutSeg * 1000;
    this.reintentos = reintentos;
    this.respetarRobots = respetarRobots;
    this._fetch = fetchFn;
    this._dormir = dormir;
    this._reloj = reloj;
    this._ultimo = 0;
    this._robots = new Map();
  }

  async _solicitar(url) {
    return this._fetch(url, {
      headers: { "User-Agent": this.userAgent, Accept: "text/html,application/xhtml+xml,*/*;q=0.8" },
      signal: AbortSignal.timeout(this.timeoutMs),
      redirect: "follow",
    });
  }

  async _robotsDe(url) {
    const base = new URL(url).origin;
    if (this._robots.has(base)) return this._robots.get(base);
    let resp;
    try {
      resp = await this._solicitar(`${base}/robots.txt`);
    } catch (e) {
      throw new FuenteNoDisponible(`No se pudo leer robots.txt de ${base}: ${e.name}`);
    }
    let rp;
    if (resp.status === 401 || resp.status === 403) rp = robotsParser(`${base}/robots.txt`, "User-agent: *\nDisallow: /");
    else if (resp.status >= 500) throw new FuenteNoDisponible(`robots.txt de ${base} respondió ${resp.status}`);
    else if (resp.status >= 400) rp = robotsParser(`${base}/robots.txt`, "");
    else rp = robotsParser(`${base}/robots.txt`, await resp.text());
    this._robots.set(base, rp);
    return rp;
  }

  async permitido(url) {
    if (!this.respetarRobots) return true;
    const rp = await this._robotsDe(url);
    return rp.isAllowed(url, this.userAgent) !== false;
  }

  async _esperar() {
    const falta = this.delayMs - (this._reloj() - this._ultimo);
    if (falta > 0) await this._dormir(falta);
    this._ultimo = this._reloj();
  }

  /** Texto de la página (o Buffer con `binario`). */
  async get(url, { binario = false, maxBytes = null } = {}) {
    if (!(await this.permitido(url))) throw new FuenteNoDisponible(`robots.txt no permite descargar ${url}`);
    let ultimoError = null;
    for (let intento = 0; intento <= this.reintentos; intento += 1) {
      await this._esperar();
      let resp = null;
      try {
        resp = await this._solicitar(url);
      } catch (e) {
        ultimoError = e;
      }
      if (resp) {
        if (resp.status === 404) throw new NoEncontrado(`404 en ${url}`);
        if (ESTADOS_REINTENTABLES.has(resp.status)) ultimoError = new FuenteNoDisponible(`HTTP ${resp.status} en ${url}`);
        else if (resp.status >= 400) throw new FuenteNoDisponible(`HTTP ${resp.status} en ${url}`);
        else {
          const buf = Buffer.from(await resp.arrayBuffer());
          if (maxBytes && buf.length > maxBytes) throw new FuenteNoDisponible(`El archivo supera ${maxBytes} bytes`);
          return binario ? buf : decodificar(buf, resp.headers.get("content-type") || "");
        }
      }
      if (intento < this.reintentos) await this._dormir(this.delayMs * 2 ** intento);
    }
    throw new FuenteNoDisponible(`Sin respuesta útil de ${url}: ${ultimoError?.name || ultimoError?.message || "error"}`);
  }
}
