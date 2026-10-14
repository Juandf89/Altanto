import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiError } from "../api/client";

export interface Resultado<T> {
  datos: T | null;
  error: ApiError | Error | null;
  cargando: boolean;
  recargar: () => void;
}

interface Estado<T> {
  clave: string;
  datos: T | null;
  error: ApiError | Error | null;
}

/**
 * Ejecuta `fn` cuando cambia `clave` y cancela la solicitud anterior. Mientras llega la nueva respuesta se
 * conservan los datos anteriores (`cargando` es verdadero), para que la pantalla no parpadee.
 */
export function useApi<T>(fn: (signal: AbortSignal) => Promise<T>, clave: string): Resultado<T> {
  const [version, setVersion] = useState(0);
  const claveCompleta = `${clave}#${version}`;
  const [estado, setEstado] = useState<Estado<T>>({ clave: "", datos: null, error: null });
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => {
    const ctl = new AbortController();
    fnRef.current(ctl.signal).then(
      (d) => {
        if (!ctl.signal.aborted) setEstado({ clave: claveCompleta, datos: d, error: null });
      },
      (e: unknown) => {
        if (ctl.signal.aborted) return;
        setEstado((anterior) => ({
          clave: claveCompleta,
          datos: anterior.datos,
          error: e instanceof Error ? e : new Error(String(e)),
        }));
      },
    );
    return () => ctl.abort();
  }, [claveCompleta]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  const alDia = estado.clave === claveCompleta;
  return { datos: estado.datos, error: alDia ? estado.error : null, cargando: !alDia, recargar };
}
