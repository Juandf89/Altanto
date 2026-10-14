// Todo se guarda en UTC; se presenta en la hora de Bogotá. Colombia no tiene horario de verano desde 1993:
// Bogotá es UTC-5 todo el año, así que no hace falta la base de zonas horarias (que en Windows no existe).

const DESFASE_MS = -5 * 3600 * 1000;
const DIA_MS = 86_400_000;

export const ahoraUtc = () => new Date();

/** «2026-10-14T10:00:00-05:00» para un instante. */
export function isoBogota(fecha) {
  if (fecha == null) return null;
  return new Date(fecha.getTime() + DESFASE_MS).toISOString().slice(0, 19) + "-05:00";
}

/** Día calendario de Bogotá, «AAAA-MM-DD». */
export function hoyBogota(ahora = new Date()) {
  return new Date(ahora.getTime() + DESFASE_MS).toISOString().slice(0, 10);
}

export function diaBogota(fecha) {
  return new Date(fecha.getTime() + DESFASE_MS).toISOString().slice(0, 10);
}

/** Inicio y fin (UTC) del día calendario de Bogotá. */
export function limitesDiaUtc(dia) {
  const inicio = new Date(Date.parse(`${dia}T00:00:00Z`) - DESFASE_MS);
  return [inicio, new Date(inicio.getTime() + DIA_MS)];
}

/** Hora «de reloj» de Bogotá escrita como «AAAA-MM-DDTHH:MM:SS» (sin zona) → instante UTC. */
export function bogotaAUtc(naive) {
  return new Date(Date.parse(`${naive.slice(0, 19)}Z`) - DESFASE_MS);
}

export function sumarDias(dia, n) {
  return new Date(Date.parse(`${dia}T00:00:00Z`) + n * DIA_MS).toISOString().slice(0, 10);
}

/** 0 = lunes … 6 = domingo (como Python). */
export function diaSemana(dia) {
  return (new Date(`${dia}T00:00:00Z`).getUTCDay() + 6) % 7;
}

export function fechaValida(texto) {
  if (typeof texto !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const d = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto;
}
