import { useState } from "react";
import { ApiError, api } from "../api/client";
import type { FuenteNoticia, ItemRanking } from "../api/types";
import { Paginacion } from "../components/Paginacion";
import { Cargando, ErrorPanel, Titulo, Vacio } from "../components/piezas";
import { fechaHoraBogota, fechaCorta } from "../lib/format";
import { useApi } from "../lib/useApi";

const TAMANO = 25;
// Las siete comisiones constitucionales permanentes (Ley 3 de 1992, art. 2, modificado por la Ley 754 de 2002).
// Cada una con el nombre por materia, resumido de las materias del art. 2 (mismas que `servidor/medios/temas.mjs`); redacción
// del equipo, pendiente de revisión del Product Lead.
const MATERIA_DE_COMISION: Record<string, string> = {
  "Comisión Primera": "Asuntos constitucionales y derechos",
  "Comisión Segunda": "Relaciones internacionales y defensa",
  "Comisión Tercera": "Hacienda y crédito público",
  "Comisión Cuarta": "Presupuesto y control fiscal",
  "Comisión Quinta": "Agricultura, ambiente, minas y energía",
  "Comisión Sexta": "Comunicaciones, transporte y educación",
  "Comisión Séptima": "Trabajo, seguridad social y salud",
};
const TEMAS = Object.keys(MATERIA_DE_COMISION);

/** «Comisión Tercera» → «Comisión Tercera · Hacienda y crédito público» (el servidor manda solo «Comisión Tercera»). */
function nombreCompletoDeComision(tema: string): string {
  const materia = MATERIA_DE_COMISION[tema];
  return materia ? `${tema} · ${materia}` : tema;
}

function ListaRanking({ titulo, items }: { titulo: string; items: ItemRanking[] }) {
  return (
    <section aria-label={titulo}>
      <h3 className="mb-2 font-bold">{titulo}</h3>
      <ol className="space-y-1">
        {items.map((i) => (
          <li key={i.fuente.id} className="flex items-start gap-3">
            <span className="tabular w-5 shrink-0 pt-2.5 font-bold text-tinta-suave">{i.posicion}.</span>
            <div className="min-w-0">
              <a
                className="parte inline-flex min-h-11 items-center"
                href={i.fuente.urlBase}
                target="_blank"
                rel="noopener noreferrer"
              >
                {i.fuente.nombre}
                <span className="sr-only"> (se abre en otra pestaña)</span>
              </a>
              <p className="-mt-2 mb-1 text-sm text-tinta-suave">
                {i.fuente.activa ? "Leemos sus titulares" : "Solo referencia: todavía no leemos sus titulares"}
              </p>
            </div>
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
  const activos = (medios.datos ?? []).filter((m) => m.activa).map((m) => m.nombre);

  return (
    <>
      <Titulo sub="Titulares recientes de los medios cuyos canales leemos. Solo guardamos el titular y el enlace: la noticia completa está en el sitio del medio.">
        Medios
      </Titulo>

      <div className="aviso mb-8 max-w-3xl">
        <p>
          El tema de un titular es la comisión del Congreso cuyo asunto toca, y lo asigna una regla de palabras clave,
          así que puede equivocarse. Un titular sin tema no se asoció a ninguna comisión y puede no tratar del Congreso.
        </p>
      </div>

      {ranking.datos && (
        <section aria-labelledby="mas-leidos" className="tarjeta mb-10 p-5">
          <h2 id="mas-leidos" className="mb-1 text-xl font-bold">
            Medios de referencia
          </h2>
          {medios.datos && (
            <p className="mb-4 max-w-[70ch] text-tinta-suave">
              {activos.length > 0
                ? `Hoy leemos los titulares de ${new Intl.ListFormat("es", { style: "long", type: "conjunction" }).format(activos)}. Los demás aparecen solo como referencia.`
                : "Todavía no leemos los titulares de ninguno de estos medios."}
            </p>
          )}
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
            <option value="">Todos los titulares (con y sin tema)</option>
            {TEMAS.map((t) => (
              <option key={t} value={t}>
                {nombreCompletoDeComision(t)}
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
            <ul className="grid gap-3">
              {noticias.datos.data.map((n) => (
                <li key={n.id} className="tarjeta p-4">
                  <a className="parte font-medium text-tinta" href={n.url} target="_blank" rel="noopener noreferrer">
                    {n.titular}
                    <span className="sr-only"> (se abre en otra pestaña)</span>
                  </a>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-tinta-suave">
                    <span>
                      {nombres.get(n.fuenteId)?.nombre ?? "Medio"} · {fechaHoraBogota(n.fechaPublicacion)}
                    </span>
                    {n.tema && <span className="insignia insignia-marca">{nombreCompletoDeComision(n.tema)}</span>}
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
