const ZONA = "America/Bogota";

/** Fecha 'AAAA-MM-DD' sin que la zona horaria la corra un día. */
function fechaLocal(iso: string): Date {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1, d ?? 1, 12));
}

export function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return "Sin fecha";
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })
    .format(fechaLocal(iso))
    .replace(".", "");
}

export function fechaLarga(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(fechaLocal(iso));
}

export function horaBogota(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: ZONA,
  })
    .format(new Date(iso))
    .replace(/\s/g, " ");
}

export function fechaHoraBogota(iso: string | null | undefined): string {
  if (!iso) return "Sin dato";
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: ZONA,
  }).format(d);
  return `${f.replace(".", "")}, ${horaBogota(iso)}`;
}

/** 'hace 5 minutos', 'hace 3 horas', 'hace 2 días' respecto de `ahora`. */
export function haceCuanto(iso: string, ahora: Date = new Date()): string {
  const seg = Math.max(0, Math.round((ahora.getTime() - new Date(iso).getTime()) / 1000));
  if (seg < 60) return "hace un momento";
  const min = Math.round(seg / 60);
  if (min < 60) return `hace ${min} ${min === 1 ? "minuto" : "minutos"}`;
  const h = Math.round(min / 60);
  if (h < 48) return `hace ${h} ${h === 1 ? "hora" : "horas"}`;
  const dias = Math.round(h / 24);
  return `hace ${dias} días`;
}

/** Clave 'AAAA-MM-DD' en hora de Bogotá, para agrupar la agenda por día. */
export function diaBogota(iso: string): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
  return partes;
}

export function hoyBogota(): string {
  return diaBogota(new Date().toISOString());
}

export function sumarDias(isoDia: string, dias: number): string {
  const d = fechaLocal(isoDia);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export const nombreCamara = (c: string): string =>
  c === "senado" ? "Senado" : c === "camara" ? "Cámara" : c;

export const nombreTipo = (t: string): string =>
  t === "proyecto_acto_legislativo" ? "Acto legislativo" : t === "proyecto_ley" ? "Proyecto de ley" : t;

export const siglaTipo = (t: string): string => (t === "proyecto_acto_legislativo" ? "AL" : "PL");

/** Legislatura vigente a partir de una fecha: empieza el 20 de julio. Devuelve 'AAAA-AAAA'. */
export function legislaturaDe(isoDia: string): string {
  const [a, m, d] = isoDia.slice(0, 10).split("-").map(Number);
  const inicio = (m ?? 1) > 7 || (m === 7 && (d ?? 1) >= 20) ? (a ?? 1970) : (a ?? 1970) - 1;
  return `${inicio}-${inicio + 1}`;
}
