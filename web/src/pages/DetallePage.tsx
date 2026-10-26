import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { Hito } from "../api/types";
import { BotonSeguir } from "../components/BotonSeguir";
import { LineaDeTiempo } from "../components/LineaDeTiempo";
import { Captura, Cargando, ErrorPanel, NumeroProyecto, useTituloDePagina } from "../components/piezas";
import { etiquetaDocumento, etiquetaEtapa, etiquetaHito, RESULTADO, textoComision } from "../lib/estados";
import { fechaCorta, nombreTipo } from "../lib/format";
import { useApi } from "../lib/useApi";

function Dato({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-tinta-suave">{titulo}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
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
              <td className="py-2">
                {h.votacion ? (RESULTADO[h.votacion.resultado] ?? h.votacion.resultado) : "—"}
              </td>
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
  const docs = useApi(
    (s) => (valido ? api.documentos(id, s) : Promise.reject(new ApiError(404, ""))),
    `o${id}`,
  );

  useTituloDePagina(det.datos ? `Proyecto ${det.datos.numero}` : valido ? "Proyecto" : "Proyecto no encontrado");

  if (!valido) return <ErrorPanel error={new ApiError(404, "Ese proyecto no existe.")} />;
  if (det.cargando && !det.datos) return <Cargando texto="Cargando el proyecto…" />;
  if (det.error) return <ErrorPanel error={det.error} onReintentar={det.recargar} />;
  const p = det.datos;
  if (!p) return null;
  const autores = p.participantes.filter((x) => x.rol === "autor").map((x) => x.nombre);
  const conVotacion = (hitos.datos ?? []).filter((h) => h.votacion);

  return (
    <article className="aparece">
      <p className="mb-2">
        <Link to="/" className="inline-flex min-h-11 items-center text-sm font-medium">
          Volver a la búsqueda
        </Link>
      </p>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <NumeroProyecto p={p} />
        <span className="text-sm text-tinta-suave">{nombreTipo(p.tipo)}</span>
      </div>
      <h1 className="titulo-ley mt-3 max-w-[30ch] text-3xl sm:max-w-[40ch] sm:text-4xl">
        {p.titulo ?? "(sin título publicado)"}
      </h1>

      <div className="mt-5 flex flex-wrap gap-3">
        <BotonSeguir p={p} estadoActual={p.estadoActual} />
        {p.urlFuente && (
          <a className="boton boton-suave" href={p.urlFuente} target="_blank" rel="noopener noreferrer">
            Ver en el portal oficial<span className="sr-only"> (se abre en otra pestaña)</span>
          </a>
        )}
      </div>

      <dl className="mt-8 grid gap-x-8 gap-y-4 border-y border-regla py-5 sm:grid-cols-2 lg:grid-cols-4">
        <Dato titulo="Estado">{p.estadoActual ?? "Sin dato"}</Dato>
        <Dato titulo="Etapa">{etiquetaEtapa(p.etapa)}</Dato>
        <Dato titulo="Comisión">{textoComision(p.comision)}</Dato>
        <Dato titulo="Radicado">
          <span className="tabular">{fechaCorta(p.fechaRadicacion)}</span>
          {p.advertencias?.some((a) => a.codigo === "fecha_radicacion_fuera_del_periodo") && (
            <span className="mt-1 block text-sm font-normal text-tinta-suave">
              Fecha tal como la informa el portal; no coincide con el periodo legislativo. Verifícala en la fuente.
            </span>
          )}
        </Dato>
        <Dato titulo="Legislatura">{p.periodoLegislativo}</Dato>
        {p.numeroCruzado && <Dato titulo="Número en la otra cámara">{p.numeroCruzado}</Dato>}
        <div className="sm:col-span-2 lg:col-span-4">
          <dt className="text-sm text-tinta-suave">Autores</dt>
          <dd className="font-medium">{autores.length ? autores.join("; ") : "Sin dato"}</dd>
        </div>
      </dl>
      <div className="mt-3">
        <Captura iso={p.ultimaCapturaAt} origen={p.origenUltimaCaptura} />
      </div>

      <section aria-labelledby="linea" className="mt-10">
        <h2 id="linea" className="mb-4 text-2xl font-bold">
          Línea de tiempo
        </h2>
        {hitos.cargando && !hitos.datos ? (
          <Cargando texto="Cargando los hitos…" />
        ) : hitos.error ? (
          <ErrorPanel error={hitos.error} onReintentar={hitos.recargar} />
        ) : (
          <LineaDeTiempo hitos={hitos.datos ?? []} corporacion={p.corporacionOrigen} />
        )}
      </section>

      <section aria-labelledby="votaciones" className="mt-10">
        <h2 id="votaciones" className="mb-4 text-2xl font-bold">
          Votaciones
        </h2>
        {conVotacion.length ? (
          <TablaVotaciones hitos={conVotacion} />
        ) : (
          <p className="max-w-[60ch] text-tinta-suave">
            El portal no ha publicado votaciones para este proyecto.
          </p>
        )}
      </section>

      <section aria-labelledby="documentos" className="mt-10">
        <h2 id="documentos" className="mb-4 text-2xl font-bold">
          Documentos
        </h2>
        {docs.cargando && !docs.datos ? (
          <Cargando texto="Cargando los documentos…" />
        ) : docs.error ? (
          <ErrorPanel error={docs.error} onReintentar={docs.recargar} />
        ) : docs.datos?.length ? (
          <ul className="max-w-3xl">
            {docs.datos.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-x-6 border-t border-regla py-1 first:border-t-0"
              >
                <span className="font-medium">{d.titulo ?? etiquetaDocumento(d.tipo)}</span>
                <span className="flex gap-x-5 text-sm">
                  {d.urlDescarga && (
                    <a className="inline-flex min-h-11 items-center" href={api.urlDocumento(d.urlDescarga)} download>
                      Descargar copia
                    </a>
                  )}
                  <a
                    className="inline-flex min-h-11 items-center"
                    href={d.urlOrigen}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Abrir en el portal<span className="sr-only"> (se abre en otra pestaña)</span>
                  </a>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="max-w-[60ch] text-tinta-suave">
            Todavía no hay documentos registrados para este proyecto.
          </p>
        )}
      </section>
    </article>
  );
}
