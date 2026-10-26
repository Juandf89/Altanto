// Alerta interna al equipo si un scraper falla dos días seguidos (RF-ALT-06).
//
// El canal de destino no está definido en el SRS. Mientras tanto la alerta se escribe en el log con nivel de error
// y, si OL_ALERTA_WEBHOOK_URL está configurada, se envía como JSON {"text": ...} (formato compatible con webhooks
// entrantes de Slack y similares).

import { corridasProgramadas } from "../datos/ejecuciones.mjs";
import { esDiaHabil } from "../festivos.mjs";
import { diaBogota, sumarDias } from "../tiempo.mjs";

/** Días hábiles (lunes a viernes sin festivos, D13-19) transcurridos después de `ultimoExito`, hasta `hoy` inclusive. */
export function diasHabilesDesde(ultimoExito, hoy, extras = new Set()) {
  let n = 0;
  let d = ultimoExito;
  while (d < hoy) {
    d = sumarDias(d, 1);
    if (esDiaHabil(d, extras)) n += 1;
  }
  return n;
}

/** Devuelve el mensaje de alerta, o null si la fuente está sana. */
export async function evaluarFuente(db, fuente, hoy, extras = new Set()) {
  const todas = await corridasProgramadas(db, 60);
  const ejecuciones = todas.filter((e) => e.parametros.fuente === fuente).slice(0, 30);
  if (!ejecuciones.length) return null;

  const porDia = new Map();
  for (const e of ejecuciones) {
    const d = diaBogota(e.iniciadaAt);
    if (!porDia.has(d)) porDia.set(d, []);
    porDia.get(d).push(e.estado);
  }
  // Los fines de semana y festivos no cuentan como día (una corrida forzada en uno de ellos no completa «dos días seguidos»), y
  // «seguidos» son dos días hábiles consecutivos: si entre ambos hubo un día hábil sin corrida, lo cubre la cuenta de abajo.
  const dias = [...porDia.keys()].filter((d) => esDiaHabil(d, extras)).sort().reverse().slice(0, 2);
  if (dias.length === 2 && diasHabilesDesde(dias[1], dias[0], extras) === 1 && dias.every((d) => porDia.get(d).every((s) => s === "fallida"))) {
    return `El scraper '${fuente}' falló dos días de corrida seguidos (${dias[1]} y ${dias[0]}).`;
  }

  const exitosas = ejecuciones.filter((e) => e.estado === "completada").map((e) => diaBogota(e.iniciadaAt));
  if (!exitosas.length) return `El scraper '${fuente}' no tiene ninguna ejecución exitosa registrada.`;
  const atraso = diasHabilesDesde([...exitosas].sort().at(-1), hoy, extras);
  if (atraso >= 2) return `El scraper '${fuente}' lleva ${atraso} días hábiles sin una ejecución exitosa.`;
  return null;
}

export async function enviar(mensaje, { webhookUrl = null, fetchFn = globalThis.fetch, registro = console } = {}) {
  registro.error(`ALERTA INTERNA: ${mensaje}`);
  if (!webhookUrl) return;
  try {
    const r = await fetchFn(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: `[Operador Legislativo] ${mensaje}` }),
      signal: AbortSignal.timeout(10_000),
    });
    // fetch no lanza ante un 4xx/5xx: sin esto una URL vencida o mal escrita dejaría las alertas perdidas sin una sola línea en el log.
    if (r && r.ok === false) registro.error("No se pudo enviar la alerta interna al webhook: respondió", r.status);
  } catch (e) {
    registro.error("No se pudo enviar la alerta interna al webhook", e?.name);
  }
}
