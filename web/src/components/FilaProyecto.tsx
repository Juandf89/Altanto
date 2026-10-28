import { Link } from "react-router-dom";
import type { ProyectoResumen } from "../api/types";
import { etiquetaEtapa, textoComision } from "../lib/estados";
import { fechaCorta, nombreTipo } from "../lib/format";
import { aOracion } from "../lib/texto";
import { BotonSeguir } from "./BotonSeguir";
import { NumeroProyecto } from "./piezas";

/**
 * Tarjeta de proyecto: el número y la cámara (con su nombre) arriba, el título como único enlace y tres datos.
 * El título del Senado llega en MAYÚSCULAS: se muestra en formato oración (solo en pantalla; el dato no cambia).
 */
export function FilaProyecto({ p }: { p: ProyectoResumen }) {
  const titulo = p.titulo ? aOracion(p.titulo) : "(sin título publicado)";
  return (
    <li className="tarjeta p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <NumeroProyecto p={p} />
        <span className="text-sm text-tinta-suave">{nombreTipo(p.tipo)}</span>
      </div>
      <h3 className="titulo-ley parte mt-2.5 max-w-[68ch] text-xl leading-snug">
        <Link to={`/proyectos/${p.id}`} className="text-tinta no-underline hover:text-marca hover:underline">
          {titulo}
        </Link>
      </h3>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
        <div className="flex flex-wrap gap-x-1.5">
          <dt className="text-tinta-suave">Etapa:</dt>
          <dd className="font-medium text-tinta">{etiquetaEtapa(p.etapa)}</dd>
        </div>
        <div className="flex flex-wrap gap-x-1.5">
          <dt className="text-tinta-suave">Comisión:</dt>
          <dd className="font-medium text-tinta">{textoComision(p.comision)}</dd>
        </div>
        <div className="flex flex-wrap gap-x-1.5">
          <dt className="text-tinta-suave">Radicado:</dt>
          <dd className="tabular font-medium text-tinta">{fechaCorta(p.fechaRadicacion)}</dd>
        </div>
      </dl>
      <div className="mt-4">
        <BotonSeguir p={p} compacto />
      </div>
    </li>
  );
}
