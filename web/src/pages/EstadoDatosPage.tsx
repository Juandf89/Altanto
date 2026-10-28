import { useState } from "react";
import { api, mensajeError } from "../api/client";
import { Link } from "react-router-dom";
import { Cargando, ErrorPanel, Titulo } from "../components/piezas";
import { fechaCorta, fechaHoraBogota, nombreCamara } from "../lib/format";
import { MARCA } from "../lib/marca";
import { useApi } from "../lib/useApi";

const ESTADO: Record<string, string> = {
  completada: "Completada",
  fallida: "Falló",
  en_curso: "En curso",
  en_cola: "En cola",
};

/** Exportación en formato abierto (JSON). Se pide con fetch para poder explicar un 403 en vez de mostrar el error crudo. */
function DatosAbiertos() {
  const [mensaje, setMensaje] = useState<string | null>(null);
  async function bajar() {
    setMensaje(null);
    try {
      const url = URL.createObjectURL(await api.exportar());
      const a = document.createElement("a");
      a.href = url;
      a.download = MARCA.archivos.exportacion;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setMensaje(mensajeError(e));
    }
  }
  return (
    <section aria-labelledby="abiertos" className="tarjeta mt-8 p-5">
      <h2 id="abiertos" className="mb-2 text-xl font-bold">
        Datos abiertos
      </h2>
      <p className="mb-3 max-w-[62ch] text-tinta-suave">
        Puedes descargar sin cuenta un listado resumido de los proyectos, en JSON: los mismos datos que ves en cada fila
        de la búsqueda, sin el estado detallado, los autores ni los hitos. Las condiciones de reutilización y la
        atribución a la fuente están en los <Link to="/terminos">términos de uso</Link>.
      </p>
      <button type="button" className="boton boton-suave" onClick={() => void bajar()}>
        Descargar datos abiertos (JSON)
      </button>
      {mensaje && (
        <p role="status" className="mt-3 font-medium text-alerta">
          {mensaje}
        </p>
      )}
    </section>
  );
}

export function EstadoDatosPage() {
  const res = useApi((s) => api.estadoDatos(s), "estado-datos");
  return (
    <>
      <Titulo sub="Cuándo revisamos por última vez cada portal y cuántos proyectos tenemos de cada cámara. Si una revisión falla, los datos anteriores se conservan.">
        Estado de los datos
      </Titulo>
      {res.cargando && !res.datos && <Cargando />}
      {res.error && <ErrorPanel error={res.error} onReintentar={res.recargar} />}
      {res.datos && (
        <div className="aparece max-w-3xl">
          <div className="tarjeta p-4 sm:p-5">
            {/* Región desplazable en pantallas muy angostas: debe poder enfocarse con teclado (axe: scrollable-region-focusable). */}
            {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Última revisión de cada portal">
              <table className="tabular w-full min-w-[22rem] border-collapse text-left">
                <caption className="sr-only">Última revisión de cada portal</caption>
                <thead>
                  <tr className="border-b-2 border-tinta text-sm">
                    <th scope="col" className="py-2 pr-4 font-bold">
                      Portal
                    </th>
                    <th scope="col" className="py-2 pr-4 font-bold">
                      Última revisión
                    </th>
                    <th scope="col" className="py-2 pr-4 font-bold">
                      Resultado
                    </th>
                    <th scope="col" className="py-2 text-right font-bold">
                      Proyectos
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {res.datos.fuentes.map((f) => (
                    <tr key={f.fuente} className="border-b border-regla">
                      <th scope="row" className="py-3 pr-4 font-medium">
                        {nombreCamara(f.fuente)}
                      </th>
                      <td className="py-3 pr-4">
                        {f.ultimaEjecucionAt ? fechaHoraBogota(f.ultimaEjecucionAt) : "Aún sin revisar"}
                      </td>
                      <td className="py-3 pr-4">
                        {f.estado ? (
                          <span
                            className={`insignia ${f.estado === "completada" ? "insignia-marca" : f.estado === "fallida" ? "insignia-alerta" : ""}`}
                          >
                            {ESTADO[f.estado] ?? f.estado}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 text-right">{f.proyectosEnBase.toLocaleString("es-CO")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-tinta-suave">
              Último resumen diario:{" "}
              {res.datos.ultimoResumenDiario ? fechaCorta(res.datos.ultimoResumenDiario) : "aún no hay"}. Las horas son
              de Bogotá.
            </p>
          </div>
          <DatosAbiertos />
        </div>
      )}
    </>
  );
}
