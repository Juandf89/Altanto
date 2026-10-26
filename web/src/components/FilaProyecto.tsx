import { Link } from "react-router-dom";
import type { ProyectoResumen } from "../api/types";
import { etiquetaEtapa, textoComision } from "../lib/estados";
import { fechaCorta, nombreTipo } from "../lib/format";
import { BotonSeguir } from "./BotonSeguir";
import { NumeroProyecto } from "./piezas";

/** Una fila de resultado: sin tarjetas; una regla separa cada proyecto y el título es el enlace. */
export function FilaProyecto({ p }: { p: ProyectoResumen }) {
  const titulo = p.titulo ?? "(sin título publicado)";
  return (
    <li className="border-t border-regla py-5 first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <NumeroProyecto p={p} />
        <span className="text-sm text-tinta-suave">{nombreTipo(p.tipo)}</span>
      </div>
      <h3 className="titulo-ley mt-2 max-w-[68ch] text-xl">
        <Link to={`/proyectos/${p.id}`} className="text-tinta hover:text-camara">
          {titulo}
        </Link>
      </h3>
      <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-tinta-suave">
        <div className="flex gap-1.5">
          <dt>Etapa:</dt>
          <dd className="font-medium text-tinta">{etiquetaEtapa(p.etapa)}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt>Comisión:</dt>
          <dd className="font-medium text-tinta">{textoComision(p.comision)}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt>Radicado:</dt>
          <dd className="tabular font-medium text-tinta">{fechaCorta(p.fechaRadicacion)}</dd>
        </div>
      </dl>
      <div className="mt-3">
        <BotonSeguir p={p} compacto />
      </div>
    </li>
  );
}
