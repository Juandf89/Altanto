import type { Hito } from "../api/types";
import { etiquetaHito, RESULTADO } from "../lib/estados";
import { fechaCorta } from "../lib/format";
import { aOracion } from "../lib/texto";

/**
 * Línea de tiempo (RF-CON-04): hitos que publica el portal, con la votación del debate cuando la hay.
 * El contrato 0.2.0 no expone el historial de cambios detectados: hoy solo se ven en el resumen diario.
 */
export function LineaDeTiempo({ hitos, corporacion }: { hitos: Hito[]; corporacion: string }) {
  const ordenados = [...hitos].sort((a, b) => b.fecha.localeCompare(a.fecha));

  if (ordenados.length === 0) {
    return (
      <p className="max-w-[60ch] text-tinta-suave">
        Todavía no hay hitos registrados para este proyecto. Aparecen cuando el portal los publica.
      </p>
    );
  }

  const color = corporacion === "senado" ? "var(--color-senado)" : "var(--color-camara)";
  const n = (x: number | null) => (x === null ? "—" : x.toLocaleString("es-CO"));
  return (
    <ol className="relative ml-2 border-l-2 pl-6" style={{ borderColor: color }}>
      {ordenados.map((h) => (
        <li key={h.id} className="relative pb-6 last:pb-0">
          <span
            aria-hidden="true"
            className="absolute -left-[calc(1.5rem+7px)] top-1.5 h-3 w-3 rounded-full border-2"
            style={{ borderColor: color, background: color }}
          />
          <p className="tabular text-sm font-bold" style={{ color }}>
            {fechaCorta(h.fecha)}
            <span className="ml-2 font-normal text-tinta-suave">Hito publicado por el portal</span>
          </p>
          <p className="mt-0.5 max-w-[68ch]">
            <strong>{etiquetaHito(h.tipo)}.</strong>
            {h.instancia && <> {aOracion(h.instancia)}.</>}
            {h.descripcion && <> {aOracion(h.descripcion)}</>}
          </p>
          {h.votacion && (
            <p className="tabular mt-0.5 text-sm">
              Votación: <strong>{RESULTADO[h.votacion.resultado] ?? h.votacion.resultado}</strong>
              {(h.votacion.votosFavor !== null || h.votacion.votosContra !== null) && (
                <>
                  {" "}
                  — {n(h.votacion.votosFavor)} a favor, {n(h.votacion.votosContra)} en contra
                </>
              )}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
