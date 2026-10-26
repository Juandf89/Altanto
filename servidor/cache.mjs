// Caché en memoria del proceso (reemplaza a Redis, que el hosting compartido no tiene).
// Sirve al límite de solicitudes por IP y al cierre que evita capturas simultáneas del mismo proyecto.
// Un solo proceso (lsnode): se reinicia con cada despliegue. No guarda nada que deba durar.

export function crearCache({ ahora = Date.now, maxClaves = 100_000 } = {}) {
  const datos = new Map(); // clave → { vence, valor }
  let ultimoBarrido = ahora();

  function barrer(t) {
    for (const [k, e] of datos) if (e.vence <= t) datos.delete(k);
    ultimoBarrido = t;
  }
  function vivo(clave, t) {
    const e = datos.get(clave);
    if (!e) return null;
    if (e.vence <= t) {
      datos.delete(clave);
      return null;
    }
    return e;
  }
  function guardar(clave, valor, ttlSeg, t) {
    // Sin esto, cada IP inventada dejaría una entrada para siempre (mismo problema que server_grafos/proteccion_http).
    if (datos.size >= maxClaves && t - ultimoBarrido >= 1000) barrer(t);
    if (datos.size >= maxClaves && !datos.has(clave)) datos.delete(datos.keys().next().value);
    datos.set(clave, { vence: t + ttlSeg * 1000, valor });
  }

  return {
    /** Toma la clave si nadie la tiene; devuelve true si la tomó. */
    claim(clave, ttlSeg) {
      const t = ahora();
      if (vivo(clave, t)) return false;
      guardar(clave, "1", ttlSeg, t);
      return true;
    },
    /** Contador que vence a los `ttlSeg` de su primer uso. */
    incrWindow(clave, ttlSeg) {
      const t = ahora();
      const e = vivo(clave, t);
      if (!e) {
        guardar(clave, 1, ttlSeg, t);
        return 1;
      }
      e.valor += 1;
      return e.valor;
    },
    ttl(clave) {
      const t = ahora();
      const e = vivo(clave, t);
      return e ? Math.max(0, Math.ceil((e.vence - t) / 1000)) : -2;
    },
    getJson(clave) {
      const e = vivo(clave, ahora());
      return e ? e.valor : null;
    },
    setJson(clave, valor, ttlSeg) {
      guardar(clave, valor, ttlSeg, ahora());
    },
    delete(clave) {
      datos.delete(clave);
    },
    tamano: () => datos.size,
    ping: () => true,
  };
}
