import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ApiError, mensajeError } from "../api/client";
import { fechaHoraBogota, nombreCamara, siglaTipo } from "../lib/format";
import type { OrigenCaptura } from "../api/types";

/** Etiqueta del número: la barra de color indica la cámara, pero el nombre va siempre escrito. */
export function NumeroProyecto({ p }: { p: { corporacionOrigen: string; numero: string; tipo: string } }) {
  const senado = p.corporacionOrigen === "senado";
  return (
    <span
      className={`tabular inline-flex items-stretch overflow-hidden rounded-[3px] border text-sm font-bold ${
        senado ? "border-senado bg-senado-fondo text-senado" : "border-camara bg-camara-fondo text-camara"
      }`}
    >
      <span className={`px-2 py-0.5 text-papel ${senado ? "bg-senado" : "bg-camara"}`}>
        {nombreCamara(p.corporacionOrigen)}
      </span>
      <span className="px-2 py-0.5">
        {siglaTipo(p.tipo)} {p.numero}
      </span>
    </span>
  );
}

/** P-07: toda pantalla con datos del portal dice cuándo se capturaron. */
export function Captura({
  iso,
  origen,
  etiqueta = "Datos del portal capturados",
}: {
  iso: string | null;
  origen?: OrigenCaptura | null;
  etiqueta?: string;
}) {
  return (
    <p className="text-sm text-tinta-suave">
      {iso ? (
        <>
          {etiqueta} el <time dateTime={iso}>{fechaHoraBogota(iso)}</time> (hora de Bogotá)
          {origen === "demanda" ? ", por una consulta puntual al portal" : ""}.
        </>
      ) : (
        "Todavía no hay fecha de captura para este dato."
      )}
    </p>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <p role="status" className="py-10 text-tinta-suave">
      {texto}
    </p>
  );
}

export function ErrorPanel({ error, onReintentar }: { error: unknown; onReintentar?: () => void }) {
  const e = error instanceof ApiError ? error : null;
  return (
    <div role="alert" className="my-6 border-l-4 border-alerta bg-alerta-fondo px-4 py-3">
      <p className="font-bold text-alerta">No pudimos completar la consulta</p>
      <p className="mt-1">{mensajeError(error)}</p>
      {onReintentar && e?.status !== 404 && (
        <button type="button" className="boton boton-suave mt-3" onClick={onReintentar}>
          Intentar de nuevo
        </button>
      )}
    </div>
  );
}

export function Vacio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="my-8 border-y border-regla py-8">
      <p className="text-lg font-bold">{titulo}</p>
      {children && <div className="mt-2 max-w-[60ch] text-tinta-suave">{children}</div>}
    </div>
  );
}

export function EnlaceProyecto({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Link to={`/proyectos/${id}`} className="text-tinta">
      {children}
    </Link>
  );
}

/** WCAG 2.4.2: cada pantalla de la SPA actualiza el título de la pestaña (lo leen los lectores de pantalla al navegar). */
export function useTituloDePagina(titulo: string | null | undefined) {
  useEffect(() => {
    document.title = titulo ? `${titulo} · Operador Legislativo` : "Operador Legislativo";
  }, [titulo]);
}

export function Titulo({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  useTituloDePagina(typeof children === "string" ? children : null);
  return (
    <div className="mb-6">
      <h1 className="text-3xl font-bold tracking-tight">{children}</h1>
      {sub && <p className="mt-2 max-w-[65ch] text-tinta-suave">{sub}</p>}
    </div>
  );
}
