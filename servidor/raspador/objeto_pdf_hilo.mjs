// Lectura del objeto de un PDF en un hilo aparte (worker_threads), con memoria limitada y tiempo máximo.
//
// pdf.js trabaja en el hilo donde corre: en el proceso web frenaría las respuestas de la API mientras analiza un PDF, y un archivo
// raro podría agotar la memoria de la app entera. En un hilo propio, con `resourceLimits`, lo peor que pasa es que ese hilo muere
// y el proyecto se reintenta otro día.

import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

import { objetoDeUrl } from "./objeto_pdf.mjs";

const MEMORIA_MB = 192;

/**
 * Objeto del PDF en `url`, leído en un hilo aparte. Mismas opciones y respuesta que `objetoDeUrl`; si el hilo se queda sin
 * memoria, falla o pasa de `limiteMs`, responde { estado: "error", motivo }.
 */
export function objetoEnHilo(url, opciones = {}, { limiteMs = 120_000, memoriaMb = MEMORIA_MB } = {}) {
  return new Promise((resolver) => {
    const { fetchFn: _f, ...serializables } = opciones; // una función no cruza al hilo
    const hilo = new Worker(new URL(import.meta.url), {
      workerData: { url, opciones: serializables },
      resourceLimits: { maxOldGenerationSizeMb: memoriaMb, maxYoungGenerationSizeMb: 32 },
    });
    let listo = false;
    const terminar = (r) => {
      if (listo) return;
      listo = true;
      clearTimeout(reloj);
      resolver(r);
      hilo.terminate().catch(() => {});
    };
    const reloj = setTimeout(() => terminar({ estado: "error", motivo: `pasó de ${Math.round(limiteMs / 1000)} s` }), limiteMs);
    hilo.once("message", terminar);
    hilo.once("error", (e) => terminar({ estado: "error", motivo: e?.code === "ERR_WORKER_OUT_OF_MEMORY" ? "sin memoria" : e?.name || "hilo" }));
    hilo.once("exit", (codigo) => terminar({ estado: "error", motivo: `el hilo terminó (${codigo})` }));
  });
}

if (!isMainThread && workerData?.url) {
  parentPort.postMessage(await objetoDeUrl(workerData.url, workerData.opciones));
}
