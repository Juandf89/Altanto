import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Sesion } from "../api/types";
import { Cargando, ErrorPanel, Titulo, Vacio } from "../components/piezas";
import { diaBogota, fechaLarga, hoyBogota, horaBogota, nombreCamara, sumarDias } from "../lib/format";
import { useApi } from "../lib/useApi";

function agrupar(sesiones: Sesion[]): [string, Sesion[]][] {
  const mapa = new Map<string, Sesion[]>();
  for (const s of sesiones) {
    const d = diaBogota(s.fechaHora);
    mapa.set(d, [...(mapa.get(d) ?? []), s]);
  }
  return [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b));
}

export function AgendaPage() {
  const hoy = hoyBogota();
  const [desde, setDesde] = useState(hoy);
  const [camara, setCamara] = useState("");
  const hasta = sumarDias(desde, 30);
  const res = useApi(
    (s) => api.agenda({ desde, hasta, corporacion: camara || undefined }, s),
    `${desde}|${camara}`,
  );

  // El contrato solo entrega los ids de los proyectos del orden del día: se consulta el número de cada uno.
  const ids = [...new Set((res.datos ?? []).flatMap((s) => s.proyectoIds))].slice(0, 40);
  const numerosRes = useApi(async (signal) => {
    const out: Record<string, string> = {};
    await Promise.all(
      ids.map(async (id) => {
        try {
          out[id] = (await api.detalle(id, signal)).numero;
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") throw e;
        }
      }),
    );
    return out;
  }, ids.join(","));
  const numeros = numerosRes.datos ?? {};

  return (
    <>
      <Titulo sub="Sesiones de comisiones y plenaria de la Cámara de Representantes en los 30 días siguientes a la fecha elegida, con el orden del día cuando se publica. La Cámara las publica con pocos días de antelación y las sesiones aplazadas o canceladas no se muestran. La agenda del Senado todavía no tiene fuente.">
        Agenda de sesiones
      </Titulo>

      <p className="mb-6 max-w-[60ch] text-tinta-suave">
        La agenda del Senado la publica el propio Senado en{" "}
        <a
          href="https://www.senado.gov.co/index.php/component/sppagebuilder/?view=page&id=155"
          target="_blank"
          rel="noopener noreferrer"
        >
          su página de agenda legislativa
        </a>
        .
      </p>

      <form className="mb-8 flex flex-wrap items-end gap-4" onSubmit={(e) => e.preventDefault()}>
        <div>
          <label htmlFor="desde" className="mb-1 block text-sm font-bold">
            Desde
          </label>
          <input
            id="desde"
            type="date"
            className="campo"
            value={desde}
            onChange={(e) => e.target.value && setDesde(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="cam" className="mb-1 block text-sm font-bold">
            Cámara
          </label>
          <select id="cam" className="campo" value={camara} onChange={(e) => setCamara(e.target.value)}>
            <option value="">Senado y Cámara</option>
            <option value="senado">Senado</option>
            <option value="camara">Cámara de Representantes</option>
          </select>
        </div>
      </form>

      {res.cargando && !res.datos && <Cargando texto="Cargando la agenda…" />}
      {res.error && <ErrorPanel error={res.error} onReintentar={res.recargar} />}
      {res.datos &&
        !res.error &&
        (res.datos.length === 0 ? (
          <Vacio titulo="No hay sesiones para mostrar en este período.">
            <p>
              Que no aparezcan no significa que no las haya: solo leemos la agenda de la Cámara de Representantes, que se
              publica con pocos días de antelación, y la del Senado todavía no tiene fuente. Para saberlo, consulta la
              agenda en el portal oficial del Senado o de la Cámara.
            </p>
          </Vacio>
        ) : (
          <div className="aparece">
            {agrupar(res.datos).map(([dia, sesiones]) => (
              <section key={dia} aria-labelledby={`d-${dia}`} className="mb-8">
                <h2
                  id={`d-${dia}`}
                  className="mb-2 border-b-2 border-tinta pb-1 text-lg font-bold capitalize"
                >
                  {fechaLarga(dia)}
                </h2>
                <ul>
                  {sesiones.map((s) => (
                    <li
                      key={s.id}
                      className="grid gap-x-6 gap-y-1 border-t border-regla py-3 first:border-t-0 sm:grid-cols-[7rem_1fr]"
                    >
                      <p className="tabular font-bold">{horaBogota(s.fechaHora)}</p>
                      <div>
                        <p>
                          <span
                            className={`font-bold ${s.corporacion === "senado" ? "text-senado" : "text-camara"}`}
                          >
                            {nombreCamara(s.corporacion)}:
                          </span>{" "}
                          {s.tipo === "plenaria" ? "Sesión plenaria" : "Sesión de comisión"}
                          {s.comision && <>, {s.comision}</>}
                        </p>
                        {s.proyectoIds.length > 0 && (
                          <p className="mt-1 text-sm">
                            <span className="text-tinta-suave">Proyectos: </span>
                            {s.proyectoIds.map((id, i) => (
                              <span key={id}>
                                {i > 0 && ", "}
                                <Link to={`/proyectos/${id}`}>{numeros[id] ?? "Ver proyecto"}</Link>
                              </span>
                            ))}
                          </p>
                        )}
                        {s.ordenDelDiaUrl && (
                          <a
                            className="text-sm"
                            href={s.ordenDelDiaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Orden del día<span className="sr-only"> (se abre en otra pestaña)</span>
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ))}
    </>
  );
}
