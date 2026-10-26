// Límite de solicitudes anónimas por IP (RF-AUT-02), ventana fija de 60 s.

import net from "node:net";

export const VENTANA_SEG = 60;

export function crearLimitador(cache, limites) {
  function alcance(metodo, ruta) {
    const r = ruta.toLowerCase(); // Express enruta sin distinguir mayúsculas: el límite tampoco puede hacerlo
    if (metodo === "POST" && r.replace(/\/+$/, "") === "/v1/proyectos/captura") return "captura";
    if (r.startsWith("/v1/proyectos/export") || r.includes("/documentos")) return "costoso";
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
 * IP del visitante. De X-Forwarded-For se descartan las `saltos` direcciones de la derecha (las que agregó una
 * infraestructura intermedia, no el visitante) y se toma la siguiente. Lo que el visitante escriba a la izquierda no
 * cuenta. Si la cadena es más corta, se toma la dirección más a la derecha válida y, sin cabecera, la del socket.
 * MEDIDO el 21-oct-2026 en producción (/interno/diagnostico-red): el servidor del hosting llega por 127.0.0.1 y AGREGA al final de
 * X-Forwarded-For la IP real del visitante; lo que el visitante haya escrito queda a la izquierda. No hay un salto de CDN en
 * medio, así que `saltos` debe ser 0 (con 1, un X-Forwarded-For falso evadía el límite).
 */
export function ipCliente(req, saltos = 0, cabeceraIp = null) {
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
