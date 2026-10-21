// Límite de solicitudes anónimas por IP (RF-AUT-02), ventana fija de 60 s.

import net from "node:net";

export const VENTANA_SEG = 60;

export function crearLimitador(cache, limites) {
  function alcance(metodo, ruta) {
    if (metodo === "POST" && ruta.replace(/\/+$/, "") === "/v1/proyectos/captura") return "captura";
    if (ruta.startsWith("/v1/proyectos/export") || ruta.includes("/documentos")) return "costoso";
    return "general";
  }
  return {
    alcance,
    evaluar(ip, metodo, ruta) {
      const a = alcance(metodo, ruta);
      const limite = limites[a];
      const clave = `rl:${a}:${ip}`;
      let n;
      try {
        n = cache.incrWindow(clave, VENTANA_SEG);
      } catch {
        // Si falla la caché se prefiere la disponibilidad.
        return { permitida: true, limite, restantes: limite, reintentarEn: 0 };
      }
      if (n > limite) return { permitida: false, limite, restantes: 0, reintentarEn: Math.max(1, cache.ttl(clave)) };
      return { permitida: true, limite, restantes: limite - n, reintentarEn: 0 };
    },
  };
}

/**
 * IP del visitante. Delante de la app hay una CDN de Hostinger: de X-Forwarded-For se descartan las
 * `saltos` direcciones de la derecha (las que agregó la infraestructura, no el visitante) y se toma la
 * siguiente. Lo que el visitante escriba a la izquierda no cuenta. Si la cadena es más corta, se toma la
 * dirección más a la derecha válida y, sin cabecera, la del socket. `saltos` SIN MEDIR (ver el diseño §5).
 * MEDIDO el 21-oct-2026 en producción: con saltos=1 un X-Forwarded-For falso evadía el límite y, sin él, todos los
 * visitantes compartían un mismo cupo (la dirección que agrega el hosting es de su infraestructura, no del visitante).
 * Se usa /interno/diagnostico-red (con el token) para ver qué cabeceras llegan y fijar OL_IP_CABECERA u OL_PROXY_SALTOS.
 */
export function ipCliente(req, saltos = 1, cabeceraIp = null) {
  const directa = req.socket?.remoteAddress || "0.0.0.0";
  // Si el hosting entrega la IP real en una cabecera propia que su borde sobrescribe (OL_IP_CABECERA), esa manda.
  if (cabeceraIp) {
    const v = String(req.headers[String(cabeceraIp).toLowerCase()] || "").split(",")[0].trim();
    if (net.isIP(v)) return v;
  }
  const xff = (req.headers["x-forwarded-for"] || "").toString();
  const candidatos = xff.split(",").map((p) => p.trim()).filter(Boolean);
  if (!candidatos.length) return directa;
  const idx = Math.max(0, candidatos.length - 1 - saltos);
  for (let i = idx; i >= 0; i -= 1) if (net.isIP(candidatos[i])) return candidatos[i];
  for (let i = candidatos.length - 1; i > idx; i -= 1) if (net.isIP(candidatos[i])) return candidatos[i];
  return directa;
}
