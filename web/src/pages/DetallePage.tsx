import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { Documento, Hito, Participante } from "../api/types";
import { BotonSeguir } from "../components/BotonSeguir";
import { Etapas } from "../components/Etapas";
import { LineaDeTiempo } from "../components/LineaDeTiempo";
import { Captura, Cargando, ErrorPanel, NumeroProyecto, useTituloDePagina } from "../components/piezas";
import { etiquetaDocumento, etiquetaHito, RESULTADO, textoComision } from "../lib/estados";
import { fechaCorta, nombreTipo } from "../lib/format";
import { aOracion, esPortadaDeImprenta, nombrePropio, tituloDocumento } from "../lib/texto";
import { useApi } from "../lib/useApi";

function Dato({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-tinta-suave">{titulo}</dt>
      <dd className="parte font-medium">{children}</dd>
    </div>
  );
}

/** Sección de la ficha: encabezado y tarjeta con el mismo ritmo en todas. */
function Seccion({ id, titulo, children }: { id: string; titulo: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="mb-3 text-2xl font-bold">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

const ROLES: Record<string, string> = {
  autor: "Autores",
  ponente: "Ponentes",
  coautor: "Coautores",
};
const tituloRol = (rol: string) => ROLES[rol] ?? rol.charAt(0).toLocaleUpperCase("es-CO") + rol.slice(1);

/** Participantes por rol, tal como los entrega el contrato (hoy la beta solo trae autores). */
function Participantes({ lista }: { lista: Participante[] }) {
  if (lista.length === 0) {
    return <p className="max-w-[60ch] text-tinta-suave">El portal no informa autores para este proyecto.</p>;
  }
  const porRol = new Map<string, string[]>();
  for (const x of lista) porRol.set(x.rol, [...(porRol.get(x.rol) ?? []), nombrePropio(x.nombre)]);
  return (
    <div className="grid gap-5">
      {[...porRol.entries()].map(([rol, nombres]) => (
        <div key={rol}>
          <h3 className="mb-2 text-sm font-bold text-tinta-suave">
            {tituloRol(rol)} <span className="tabular font-normal">({nombres.length})</span>
          </h3>
          <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
            {nombres.map((n, i) => (
              <li key={`${n}${i}`} className="parte border-l-2 border-regla pl-3">
                {n}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function IconoDocumento() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="24"
      height="24"
      className="mt-0.5 shrink-0 text-marca"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </svg>
  );
}

/** Un documento: título legible (no el nombre del archivo), de dónde viene y qué hace cada enlace, sin prometer de más. */
function FilaDocumento({ d }: { d: Documento }) {
  const portada = esPortadaDeImprenta(d.titulo, d.urlOrigen);
  const imprenta = /imprenta\.gov\.co/.test(d.urlOrigen);
  const titulo = portada
    ? "Imprenta Nacional: página de inicio"
    : d.titulo
      ? tituloDocumento(d.titulo)
      : etiquetaDocumento(d.tipo);
  const gaceta = d.gacetaNumero && !titulo.includes(d.gacetaNumero) ? `Gaceta ${d.gacetaNumero}` : null;
  const nota = portada
    ? "Este enlace lleva a la página general de la Imprenta, no a un documento concreto."
    : imprenta && d.gacetaNumero
      ? "El enlace abre la página general de la Imprenta; la Gaceta se busca allí."
      : null;
  const textoEnlace = portada
    ? "Abrir la página de la Imprenta"
    : imprenta && d.gacetaNumero
      ? `Ir a la Imprenta y buscar la Gaceta ${d.gacetaNumero}`
      : "Abrir en el portal";
  return (
    <li className="tarjeta flex gap-3 p-4">
      <IconoDocumento />
      <div className="min-w-0 flex-1">
        <p className="parte font-medium">{titulo}</p>
        {(gaceta || nota) && (
          <p className="parte mt-0.5 text-sm text-tinta-suave">{[gaceta, nota].filter(Boolean).join(". ")}</p>
        )}
        <p className="mt-1 flex flex-wrap gap-x-5 text-sm">
          {d.urlDescarga && (
            <a className="inline-flex min-h-11 items-center" href={api.urlDocumento(d.urlDescarga)} download>
              Descargar copia
            </a>
          )}
          <a
            className="parte inline-flex min-h-11 items-center"
            href={d.urlOrigen}
            target="_blank"
            rel="noopener noreferrer"
          >
            {textoEnlace}
            <span className="sr-only"> (se abre en otra pestaña)</span>
          </a>
        </p>
      </div>
    </li>
  );
}

function TablaVotaciones({ hitos }: { hitos: Hito[] }) {
  const n = (x: number | null) => (x === null ? "—" : x.toLocaleString("es-CO"));
  return (
    // Región desplazable: debe poder enfocarse con teclado (axe: scrollable-region-focusable).
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Votaciones del proyecto">
      <table className="tabular w-full min-w-[30rem] border-collapse text-left">
        <caption className="sr-only">Votaciones del proyecto</caption>
        <thead>
          <tr className="border-b-2 border-tinta text-sm">
            <th scope="col" className="py-2 pr-4 font-bold">
              Debate
            </th>
            <th scope="col" className="py-2 pr-4 font-bold">
              Fecha
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-bold">
              A favor
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-bold">
              En contra
            </th>
            <th scope="col" className="py-2 font-bold">
              Resultado
            </th>
          </tr>
        </thead>
        <tbody>
          {hitos.map((h) => (
            <tr key={h.id} className="border-b border-regla">
              <th scope="row" className="py-2 pr-4 font-medium">
                {h.instancia ?? etiquetaHito(h.tipo)}
              </th>
              <td className="py-2 pr-4">{fechaCorta(h.fecha)}</td>
              <td className="py-2 pr-4 text-right">{n(h.votacion?.votosFavor ?? null)}</td>
              <td className="py-2 pr-4 text-right">{n(h.votacion?.votosContra ?? null)}</td>
              <td className="py-2">{h.votacion ? (RESULTADO[h.votacion.resultado] ?? h.votacion.resultado) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DetallePage() {
  const { id = "" } = useParams();
  const valido = /^[0-9a-f-]{36}$/i.test(id);
  const det = useApi((s) => (valido ? api.detalle(id, s) : Promise.reject(new ApiError(404, ""))), `d${id}`);
  const hitos = useApi((s) => (valido ? api.hitos(id, s) : Promise.reject(new ApiError(404, ""))), `h${id}`);
  const docs = useApi((s) => (valido ? api.documentos(id, s) : Promise.reject(new ApiError(404, ""))), `o${id}`);

  useTituloDePagina(det.datos ? `Proyecto ${det.datos.numero}` : valido ? "Proyecto" : "Proyecto no encontrado");

  if (!valido)
    return (
      <>
        <h1 className="text-3xl font-bold tracking-tight">Proyecto no encontrado</h1>
        <ErrorPanel error={new ApiError(404, "Ese proyecto no existe.")} />
      </>
    );
  if (det.cargando && !det.datos) return <Cargando texto="Cargando el proyecto…" />;
  if (det.error)
    return (
      <>
        <h1 className="text-3xl font-bold tracking-tight">
          {det.error instanceof ApiError && det.error.status === 404
            ? "Proyecto no encontrado"
            : "No pudimos mostrar el proyecto"}
        </h1>
        <ErrorPanel error={det.error} onReintentar={det.recargar} />
      </>
    );
  const p = det.datos;
  if (!p) return null;
  const conVotacion = (hitos.datos ?? []).filter((h) => h.votacion);
  const sinFechaEnPeriodo = p.advertencias?.some((a) => a.codigo === "fecha_radicacion_fuera_del_periodo");

  return (
    <article className="aparece">
      <p className="mb-3">
        <Link to="/" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium">
          <span aria-hidden="true">←</span> Volver a la búsqueda
        </Link>
      </p>

      <header className="tarjeta p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <NumeroProyecto p={p} />
          <span className="text-sm text-tinta-suave">{nombreTipo(p.tipo)}</span>
        </div>
        <h1 className="titulo-ley parte mt-3 max-w-[40ch] text-3xl leading-tight sm:text-4xl">
          {p.titulo ? aOracion(p.titulo) : "(sin título publicado)"}
        </h1>
        <div className="mt-5 flex flex-wrap gap-3">
          <BotonSeguir p={p} estadoActual={p.estadoActual} />
          {p.urlFuente && (
            <a className="boton boton-suave" href={p.urlFuente} target="_blank" rel="noopener noreferrer">
              Ver en el portal oficial
              <span className="sr-only"> (se abre en otra pestaña)</span>
            </a>
          )}
        </div>

        <dl className="mt-6 grid gap-x-8 gap-y-4 border-t border-regla pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <Dato titulo="Estado en el portal">{p.estadoActual ? aOracion(p.estadoActual) : "Sin dato"}</Dato>
          <Dato titulo="Comisión">{textoComision(p.comision)}</Dato>
          <Dato titulo="Radicado">
            <span className="tabular">{fechaCorta(p.fechaRadicacion)}</span>
            {sinFechaEnPeriodo && (
              <span className="mt-1 block text-sm font-normal text-tinta-suave">
                Fecha tal como la informa el portal; no coincide con el periodo legislativo. Verifícala en la fuente.
              </span>
            )}
          </Dato>
          <Dato titulo="Legislatura">{p.periodoLegislativo}</Dato>
          {p.numeroCruzado && <Dato titulo="Número en la otra cámara">{p.numeroCruzado}</Dato>}
        </dl>
        <div className="mt-4">
          <Captura iso={p.ultimaCapturaAt} origen={p.origenUltimaCaptura} />
        </div>
      </header>

      <Seccion id="etapa" titulo="Etapa">
        <div className="tarjeta p-5 sm:p-6">
          <Etapas etapa={p.etapa} />
        </div>
      </Seccion>

      <Seccion id="linea" titulo="Línea de tiempo">
        <div className="tarjeta p-5 sm:p-6">
          {hitos.cargando && !hitos.datos ? (
            <Cargando texto="Cargando los hitos…" />
          ) : hitos.error ? (
            <ErrorPanel error={hitos.error} onReintentar={hitos.recargar} />
          ) : (
            <LineaDeTiempo hitos={hitos.datos ?? []} corporacion={p.corporacionOrigen} />
          )}
        </div>
      </Seccion>

      <Seccion id="votaciones" titulo="Votaciones">
        {conVotacion.length ? (
          <div className="tarjeta p-5 sm:p-6">
            <TablaVotaciones hitos={conVotacion} />
          </div>
        ) : (
          <div className="aviso max-w-3xl">
            <p>
              Este proyecto no tiene votaciones registradas aquí. Eso no significa que no se haya votado: nuestro lector
              del portal puede no extraerlas. Para confirmarlo, mira el portal oficial.
            </p>
          </div>
        )}
      </Seccion>

      <Seccion id="documentos" titulo="Documentos">
        {docs.cargando && !docs.datos ? (
          <Cargando texto="Cargando los documentos…" />
        ) : docs.error ? (
          <ErrorPanel error={docs.error} onReintentar={docs.recargar} />
        ) : docs.datos?.length ? (
          <ul className="grid max-w-3xl gap-3">
            {docs.datos.map((d) => (
              <FilaDocumento key={d.id} d={d} />
            ))}
          </ul>
        ) : (
          <p className="max-w-[60ch] text-tinta-suave">Todavía no hay documentos registrados para este proyecto.</p>
        )}
      </Seccion>

      <Seccion id="participantes" titulo="Participantes">
        <div className="tarjeta p-5 sm:p-6">
          <Participantes lista={p.participantes} />
        </div>
      </Seccion>
    </article>
  );
}
