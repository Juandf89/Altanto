// Calendario de días hábiles (D13-19): la tarea programada no corre en festivos nacionales.
// Los festivos se calculan por regla (Ley 51 de 1983, «ley Emiliani»): fijos, trasladados al lunes siguiente y
// dependientes de la Semana Santa. La regla es del redactor y NO está verificada contra el calendario oficial:
// confirmar cada año y, si difiere, agregar las fechas en OL_DIAS_SIN_CORRIDA_EXTRA.

import { diaSemana, fechaValida, sumarDias } from "./tiempo.mjs";

const FIJOS = [[1, 1], [5, 1], [7, 20], [8, 7], [12, 8], [12, 25]];
const AL_LUNES = [[1, 6], [3, 19], [6, 29], [8, 15], [10, 12], [11, 1], [11, 11]];
// Días desde el Domingo de Pascua; los tres últimos se trasladan al lunes siguiente.
const SEMANA_SANTA = [-3, -2];
const PASCUA_AL_LUNES = [39, 60, 68];

const dos = (n) => String(n).padStart(2, "0");
const iso = (a, m, d) => `${a}-${dos(m)}-${dos(d)}`;

/** Algoritmo gregoriano anónimo (Meeus/Jones/Butcher). */
export function domingoDePascua(ano) {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const ell = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * ell) / 451);
  const mes = Math.floor((h + ell - 7 * m + 114) / 31);
  const dia = ((h + ell - 7 * m + 114) % 31) + 1;
  return iso(ano, mes, dia);
}

/** El mismo día si es lunes; si no, el lunes siguiente. */
function siguienteLunes(dia) {
  return sumarDias(dia, (7 - diaSemana(dia)) % 7);
}

const memo = new Map();
export function festivosNacionales(ano) {
  if (memo.has(ano)) return memo.get(ano);
  const dias = new Set(FIJOS.map(([m, d]) => iso(ano, m, d)));
  for (const [m, d] of AL_LUNES) dias.add(siguienteLunes(iso(ano, m, d)));
  const pascua = domingoDePascua(ano);
  for (const n of SEMANA_SANTA) dias.add(sumarDias(pascua, n));
  for (const n of PASCUA_AL_LUNES) dias.add(siguienteLunes(sumarDias(pascua, n)));
  memo.set(ano, dias);
  return dias;
}

/** Fechas «AAAA-MM-DD» de la configuración; una mal escrita es un error (no se ignora en silencio). */
export function extrasDesde(lista) {
  const fechas = new Set();
  for (const t of lista) {
    if (!fechaValida(t)) throw new Error("OL_DIAS_SIN_CORRIDA_EXTRA: fecha inválida (se espera AAAA-MM-DD)");
    fechas.add(t);
  }
  return fechas;
}

/** Lunes a viernes que no sea festivo nacional ni una fecha extra de la configuración. */
export function esDiaHabil(dia, extras = new Set()) {
  return diaSemana(dia) < 5 && !festivosNacionales(Number(dia.slice(0, 4))).has(dia) && !extras.has(dia);
}
