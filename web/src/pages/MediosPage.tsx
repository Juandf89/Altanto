import { useState } from "react";
import { ApiError, api } from "../api/client";
import type { FuenteNoticia, ItemRanking } from "../api/types";
import { Paginacion } from "../components/Paginacion";
import { Cargando, ErrorPanel, Titulo, Vacio } from "../components/piezas";
import { fechaHoraBogota, fechaCorta } from "../lib/format";
import { useApi } from "../lib/useApi";

const TAMANO = 25;
// Las siete comisiones constitucionales permanentes (Ley 3 de 1992, art. 2, modificado por la Ley 754 de 2002).
const TEMAS = [
  "Comisión Primera",
  "Comisión Segunda",
  "Comisión Tercera",
  "Comisión Cuarta",
  "Comisión Quinta",
  "Comisión Sexta",
  "Comisión Séptima",
];

function ListaRanking({ titulo, items }: { titulo: string; items: ItemRanking[] }) {
  return (
    <section aria-label={titulo}>
      <h3 className="mb-2 font-bold">{titulo}</h3>
      <ol className="space-y-1">
        {items.map((i) => (
          <li key={i.fuente.id} className="flex items-center gap-3">
            <span className="tabular w-5 font-bold text-tinta-suave">{i.posicion}.</span>
            <a className="inline-flex min-h-11 items-center" href={i.fuente.urlBase} target="_blank" rel="noopener noreferrer">
              {i.fuente.nombre}
              <span className="sr-only"> (se abre en otra pestaña)</span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function MediosPage() {
  const [tema, setTema] = useState("");
  const [offset, setOffset] = useState(0);

  const ranking = useApi(async (signal) => {
    try {
      return await api.masLeidos(signal);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null; // todavía no hay ranking cargado
      throw e;
    }
  }, "ranking");
  const medios = useApi((s) => api.medios(s), "medios");
  const noticias = useApi(
    (s) => api.noticias({ tema: tema || undefined, pagina: Math.floor(offset / TAMANO) + 1, tamanoPagina: TAMANO }, s),
    `${tema}|${offset}`,
  );
  const nombres = new Map<number, FuenteNoticia>((medios.datos ?? []).map((m) => [m.id, m]));

  return (
    <>
      <Titulo sub="Titulares de los medios más leídos, ordenados por la comisión del Congreso cuyo asunto tocan. Solo guardamos el titular y el enlace: la noticia completa está en el sitio del medio.">
        Medios
      </Titulo>

      {ranking.datos && (
        <section aria-labelledby="mas-leidos" className="mb-10 border-y border-regla py-5">
          <h2 id="mas-leidos" className="mb-3 text-xl font-bold">
            Medios que seguimos
          </h2>
          <div className="grid gap-8 sm:grid-cols-2">
            <ListaRanking titulo="Los 5 más leídos del país" items={ranking.datos.nacional} />
            <ListaRanking titulo="Los 5 más leídos del mundo" items={ranking.datos.internacional} />
          </div>
          {ranking.datos.fuenteRanking && (
            <p className="mt-4 max-w-[70ch] text-sm text-tinta-suave">
              Lista a {fechaCorta(ranking.datos.fechaCorte)}. {ranking.datos.fuenteRanking}
            </p>
          )}
        </section>
      )}

      <form className="mb-6 flex flex-wrap items-end gap-4" onSubmit={(e) => e.preventDefault()}>
        <div>
          <label htmlFor="tema" className="mb-1 block text-sm font-bold">
            Tema (comisión)
          </label>
          <select
            id="tema"
            className="campo"
            value={tema}
            onChange={(e) => {
              setTema(e.target.value);
              setOffset(0);
            }}
          >
            <option value="">Todos los titulares</option>
            {TEMAS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </form>

      {noticias.cargando && !noticias.datos && <Cargando texto="Cargando los titulares…" />}
      {noticias.error && <ErrorPanel error={noticias.error} onReintentar={noticias.recargar} />}
      {noticias.datos &&
        !noticias.error &&
        (noticias.datos.data.length === 0 ? (
          <Vacio titulo="Todavía no hay titulares para este tema.">
            <p>Los titulares se actualizan en cada corrida diaria de lunes a viernes.</p>
          </Vacio>
        ) : (
          <div className="aparece">
            <ul>
              {noticias.datos.data.map((n) => (
                <li key={n.id} className="border-t border-regla py-3 first:border-t-0">
                  <a className="font-medium text-tinta" href={n.url} target="_blank" rel="noopener noreferrer">
                    {n.titular}
                    <span className="sr-only"> (se abre en otra pestaña)</span>
                  </a>
                  <p className="mt-1 text-sm text-tinta-suave">
                    {nombres.get(n.fuenteId)?.nombre ?? "Medio"} · {fechaHoraBogota(n.fechaPublicacion)}
                    {n.tema && <> · {n.tema}</>}
                  </p>
                </li>
              ))}
            </ul>
            <Paginacion total={noticias.datos.meta.total} limit={TAMANO} offset={offset} onCambiar={setOffset} />
          </div>
        ))}
    </>
  );
}
