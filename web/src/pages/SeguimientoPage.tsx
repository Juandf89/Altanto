import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { EstadoProyecto } from "../api/types";
import { Cargando, Captura, ErrorPanel, NumeroProyecto, Titulo, Vacio } from "../components/piezas";
import { MARCA } from "../lib/marca";
import { seguimiento, useSeguimiento, type Seguido } from "../lib/seguimiento";
import { aOracion } from "../lib/texto";
import { useApi } from "../lib/useApi";

function Fila({
  s,
  estado,
  cargando,
  error,
}: {
  s: Seguido;
  estado: EstadoProyecto | null;
  cargando: boolean;
  error: boolean;
}) {
  // Sin estado de referencia (se seguía sin poder consultarlo) no hay base para avisar de un cambio.
  const cambio = estado !== null && s.estadoVisto !== null && estado.estadoActual !== s.estadoVisto;
  return (
    <li className={`tarjeta p-4 sm:p-5 ${cambio ? "border-l-4 border-l-alerta" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <NumeroProyecto p={s} />
        {cambio && <span className="insignia insignia-alerta">Cambió desde tu última revisión</span>}
      </div>
      <h2 className="titulo-ley parte mt-2.5 max-w-[68ch] text-xl leading-snug">
        <Link to={`/proyectos/${s.id}`} className="text-tinta no-underline hover:text-marca hover:underline">
          {aOracion(s.titulo)}
        </Link>
      </h2>
      {estado && (
        <div className="mt-2.5 max-w-[68ch] text-sm">
          <p className="font-bold">Objeto del proyecto</p>
          {estado.objeto ? (
            <p className="parte mt-0.5 leading-relaxed">{aOracion(estado.objeto)}</p>
          ) : (
            <p className="mt-0.5 text-tinta-suave">
              No disponible: aún no hemos leído el texto radicado, o es un documento escaneado del que no se puede extraer el texto.
            </p>
          )}
        </div>
      )}
      <p className="mt-2 text-sm text-tinta-suave">
        {cargando && "Revisando el estado actual…"}
        {error && "No pudimos revisar el estado actual de este proyecto."}
        {estado && (
          <>
            Estado actual: <strong className="text-tinta">{aOracion(estado.estadoActual)}</strong>
            {cambio && (
              <>
                {" "}
                (antes: <strong className="text-tinta">{aOracion(s.estadoVisto ?? "")}</strong>)
              </>
            )}
          </>
        )}
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        {cambio && estado && (
          <button
            type="button"
            className="boton !px-3 text-sm"
            onClick={() => seguimiento.marcarVisto(s.id, estado.estadoActual)}
          >
            Marcar como revisado <span className="sr-only">el proyecto {s.numero}</span>
          </button>
        )}
        <button type="button" className="boton boton-suave !px-3 text-sm" onClick={() => seguimiento.quitar(s.id)}>
          Dejar de seguir <span className="sr-only">el proyecto {s.numero}</span>
        </button>
      </div>
    </li>
  );
}

function DescargarLista() {
  function bajar() {
    const blob = new Blob([seguimiento.exportar()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = MARCA.archivos.seguimiento;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <button type="button" className="boton boton-suave" onClick={bajar}>
      Descargar mi lista
    </button>
  );
}

export function SeguimientoPage() {
  const lista = useSeguimiento();
  const clave = lista.map((s) => s.id).join(",");
  // Un solo efecto consulta el estado de todos; si uno falla, los demás se muestran igual.
  const estados = useApi(async (signal) => {
    const out: Record<string, EstadoProyecto | "error"> = {};
    await Promise.all(
      lista.map(async (s) => {
        try {
          out[s.id] = await api.estado(s.id, signal);
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") throw e;
          out[s.id] = "error";
        }
      }),
    );
    return out;
  }, clave);

  // Los proyectos que se siguieron sin poder consultar su estado toman su primer estado como referencia.
  useEffect(() => {
    if (!estados.datos) return;
    for (const s of lista) {
      const e = estados.datos[s.id];
      if (s.estadoVisto === null && e && e !== "error") seguimiento.marcarVisto(s.id, e.estadoActual);
    }
  }, [estados.datos, lista]);

  const entrada = useRef<HTMLInputElement>(null);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  async function importar(file: File | undefined) {
    if (!file) return;
    try {
      const n = seguimiento.importar(await file.text());
      setMensaje({
        ok: true,
        texto: n
          ? `Se agregaron ${n} ${n === 1 ? "proyecto" : "proyectos"} a tu lista.`
          : "Todos los proyectos de ese archivo ya estaban en tu lista.",
      });
    } catch (e) {
      setMensaje({ ok: false, texto: (e as Error).message });
    }
    if (entrada.current) entrada.current.value = "";
  }

  return (
    <>
      <Titulo sub="Tu lista vive solo en este navegador: no tiene cuenta y no se envía a ningún servidor. Si cambias de equipo o borras los datos del navegador, la pierdes; descárgala para llevarla contigo.">
        Mi seguimiento
      </Titulo>

      {lista.length === 0 ? (
        <Vacio titulo="Aún no sigues ningún proyecto.">
          <p>
            Usa el botón “Seguir” en un proyecto y aparecerá aquí con su estado actual.{" "}
            <Link to="/" className="font-medium text-tinta">
              Buscar proyectos
            </Link>
          </p>
        </Vacio>
      ) : (
        <>
          {estados.cargando && !estados.datos && <Cargando texto="Revisando el estado actual de tus proyectos…" />}
          {estados.error && <ErrorPanel error={estados.error} onReintentar={estados.recargar} />}
          <ul className="grid gap-4">
            {lista.map((s) => {
              const e = estados.datos?.[s.id];
              return (
                <Fila
                  key={s.id}
                  s={s}
                  estado={e && e !== "error" ? e : null}
                  cargando={estados.cargando && !e}
                  error={e === "error"}
                />
              );
            })}
          </ul>
          {estados.datos && (
            <div className="mt-2">
              <Captura
                iso={
                  Object.values(estados.datos)
                    .flatMap((e) => (e === "error" || !e.ultimaCapturaAt ? [] : [e.ultimaCapturaAt]))
                    .sort()[0] || null
                }
                etiqueta="El dato más antiguo de esta lista se capturó"
              />
            </div>
          )}
        </>
      )}

      <section aria-labelledby="copia" className="tarjeta mt-10 p-5">
        <h2 id="copia" className="mb-2 text-xl font-bold">
          Copia de seguridad
        </h2>
        <p className="mb-4 max-w-[60ch] text-tinta-suave">
          Descarga tu lista como archivo y súbela en otro navegador o equipo para continuar donde ibas.
        </p>
        <div className="flex flex-wrap gap-3">
          <DescargarLista />
          <label className="boton boton-suave cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-tramite">
            Cargar una lista
            <input
              ref={entrada}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => void importar(e.target.files?.[0])}
            />
          </label>
        </div>
        {mensaje && (
          <p role="status" className={`mt-3 font-medium ${mensaje.ok ? "text-camara" : "text-alerta"}`}>
            {mensaje.texto}
          </p>
        )}
      </section>
    </>
  );
}
