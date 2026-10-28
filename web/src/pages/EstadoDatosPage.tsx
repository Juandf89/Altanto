import { useState } from "react";
import { api, mensajeError } from "../api/client";
import { Cargando, ErrorPanel, Titulo } from "../components/piezas";
import { fechaCorta, fechaHoraBogota, nombreCamara } from "../lib/format";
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
      a.download = "proyectos-operador-legislativo.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setMensaje(mensajeError(e));
    }
  }
  return (
    <div className="mt-4">
      <p className="mb-3 max-w-[60ch] text-tinta-suave">
        Los datos abiertos se descargan sin cuenta, en JSON. La descarga trae un resumen de 9 campos por proyecto,
        con la atribución a los portales de origen.
      </p>
      <button type="button" className="boton boton-suave" onClick={() => void bajar()}>
        Descargar datos abiertos (JSON)
      </button>
      {mensaje && (
        <p role="status" className="mt-3 font-medium text-alerta">
          {mensaje}
        </p>
      )}
    </div>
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
                  <td className="py-3 pr-4">{f.estado ? (ESTADO[f.estado] ?? f.estado) : "—"}</td>
                  <td className="py-3 text-right">{f.proyectosEnBase.toLocaleString("es-CO")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <p className="mt-4 text-tinta-suave">
            Último resumen diario:{" "}
            {res.datos.ultimoResumenDiario ? fechaCorta(res.datos.ultimoResumenDiario) : "aún no hay"}. Las
            horas son de Bogotá.
          </p>
          <DatosAbiertos />
        </div>
      )}
    </>
  );
}
