import { api } from "../api/client";
import type { ProyectoResumen } from "../api/types";
import { seguimiento, useSeguimiento } from "../lib/seguimiento";

type P = Pick<ProyectoResumen, "id" | "corporacionOrigen" | "tipo" | "numero" | "titulo">;

/**
 * `estadoActual` es el estado que se recuerda para avisar de cambios. Si la pantalla no lo tiene (la lista de
 * resultados solo trae la etapa), se consulta al seguir; si falla, la lista lo completa en la primera revisión.
 */
export function BotonSeguir({
  p,
  estadoActual,
  compacto = false,
}: {
  p: P;
  estadoActual?: string | null;
  compacto?: boolean;
}) {
  const lista = useSeguimiento();
  const siguiendo = lista.some((s) => s.id === p.id);

  async function alternar() {
    if (siguiendo) {
      seguimiento.quitar(p.id);
      return;
    }
    seguimiento.agregar(p, estadoActual ?? null);
    if (estadoActual === undefined) {
      try {
        seguimiento.marcarVisto(p.id, (await api.estado(p.id)).estadoActual);
      } catch {
        /* se completa en la primera revisión de «Mi seguimiento» */
      }
    }
  }

  return (
    <button
      type="button"
      aria-pressed={siguiendo}
      aria-label={`${siguiendo ? "Siguiendo" : "Seguir"} el proyecto ${p.numero} ${p.corporacionOrigen === "senado" ? "del Senado" : "de la Cámara"}`}
      onClick={() => void alternar()}
      className={`boton ${siguiendo ? "" : "boton-suave"} ${compacto ? "!px-3 text-sm" : ""}`}
    >
      {siguiendo ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      )}
      {siguiendo ? "Siguiendo" : "Seguir"}
    </button>
  );
}
