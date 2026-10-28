import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Corporacion, Proyecto, TipoProyecto } from "../api/types";
import { Cargando, ErrorPanel, NumeroProyecto, Titulo } from "../components/piezas";
import { etiquetaEtapa, textoComision } from "../lib/estados";
import { fechaCorta, haceCuanto, hoyBogota, legislaturaDe } from "../lib/format";
import { aOracion, nombrePropio } from "../lib/texto";

const ESPERA_MS = 2000;
const INTENTOS = 30; // ~1 minuto: pasado ese tiempo la persona puede volver a consultar

type Fase =
  | { fase: "reposo" }
  | { fase: "capturando" }
  | { fase: "lista"; proyecto: Proyecto; vigente: boolean }
  | { fase: "fallida"; mensaje: string }
  | { fase: "error"; error: unknown };

const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function ConsultarPage() {
  const [corporacion, setCorporacion] = useState<Corporacion>("senado");
  const [tipo, setTipo] = useState<TipoProyecto>("proyecto_ley");
  const [numero, setNumero] = useState("");
  const [periodo, setPeriodo] = useState(() => legislaturaDe(hoyBogota()));
  const [estado, setEstado] = useState<Fase>({ fase: "reposo" });
  const cancelar = useRef<AbortController | null>(null);
  useEffect(() => () => cancelar.current?.abort(), []);

  async function consultar(e: FormEvent) {
    e.preventDefault();
    if (!numero.trim() || estado.fase === "capturando") return;
    cancelar.current?.abort();
    const ctl = new AbortController();
    cancelar.current = ctl;
    setEstado({ fase: "capturando" });
    try {
      const r = await api.capturar(
        { corporacion, tipo, numero: numero.trim(), periodoLegislativo: periodo.trim() },
        ctl.signal,
      );
      if (r.vigente) {
        setEstado({ fase: "lista", proyecto: await api.detalle(r.proyecto.id, ctl.signal), vigente: true });
        return;
      }
      // 202: la captura corre en segundo plano; se consulta su estado hasta que termine.
      for (let i = 0; i < INTENTOS; i++) {
        const c = await api.estadoCaptura(r.captura.ejecucionId, ctl.signal);
        if (c.estado === "completada" && c.proyectoId) {
          setEstado({ fase: "lista", proyecto: await api.detalle(c.proyectoId, ctl.signal), vigente: false });
          return;
        }
        if (c.estado === "fallida") {
          setEstado({ fase: "fallida", mensaje: c.mensaje ?? "No fue posible traer el proyecto." });
          return;
        }
        await pausa(ESPERA_MS);
        if (ctl.signal.aborted) return;
      }
      setEstado({
        fase: "fallida",
        mensaje: "La consulta tarda más de lo normal. Intenta de nuevo en unos minutos.",
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setEstado({ fase: "error", error: err });
    }
  }

  const enCurso = estado.fase === "capturando";
  const periodoValido = /^\d{4}-\d{4}$/.test(periodo.trim());
  return (
    <>
      <Titulo sub="Si un proyecto no aparece en la búsqueda, escribe su número y lo pedimos al portal en ese momento. Queda guardado en la base para que puedas verlo completo y seguirlo.">
        Consultar por número
      </Titulo>

      <form onSubmit={consultar} className="tarjeta grid max-w-xl gap-5 p-5 sm:p-6">
        <fieldset>
          <legend className="mb-1 font-bold">Cámara</legend>
          <div className="flex gap-6">
            {(["senado", "camara"] as const).map((c) => (
              <label key={c} className="flex min-h-11 items-center gap-2">
                <input
                  type="radio"
                  name="camara"
                  value={c}
                  checked={corporacion === c}
                  onChange={() => setCorporacion(c)}
                  className="h-5 w-5 accent-tinta"
                />
                {c === "senado" ? "Senado" : "Cámara de Representantes"}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="tipo" className="mb-1 block font-bold">
            Tipo
          </label>
          <select id="tipo" className="campo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoProyecto)}>
            <option value="proyecto_ley">Proyecto de ley</option>
            <option value="proyecto_acto_legislativo">Acto legislativo</option>
          </select>
        </div>
        <div>
          <label htmlFor="numero" className="mb-1 block font-bold">
            Número del proyecto
          </label>
          <input
            id="numero"
            className="campo"
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            placeholder="Ej.: 123/2026"
            maxLength={40}
            required
            autoComplete="off"
            aria-describedby="ayuda-numero"
          />
          <p id="ayuda-numero" className="mt-1 text-sm text-tinta-suave">
            Escríbelo como aparece en el portal, con el año.
          </p>
        </div>
        <div>
          <label htmlFor="periodo" className="mb-1 block font-bold">
            Legislatura
          </label>
          <input
            id="periodo"
            className="campo"
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value)}
            placeholder="2026-2027"
            maxLength={9}
            required
            pattern="\d{4}-\d{4}"
            autoComplete="off"
            aria-describedby="ayuda-periodo"
            aria-invalid={!periodoValido}
          />
          <p id="ayuda-periodo" className="mt-1 text-sm text-tinta-suave">
            Años de la legislatura, con guion. La que empezó el 20 de julio es la {legislaturaDe(hoyBogota())}.
          </p>
        </div>
        <div>
          <button type="submit" className="boton" disabled={enCurso} aria-disabled={enCurso}>
            {enCurso ? "Consultando el portal…" : "Consultar"}
          </button>
        </div>
      </form>

      <div aria-live="polite" className="mt-8">
        {enCurso && <Cargando texto="Pidiendo el proyecto al portal. Puede tardar unos segundos…" />}
        {estado.fase === "error" && <ErrorPanel error={estado.error} />}
        {estado.fase === "fallida" && (
          <div role="alert" className="my-6 rounded-r-lg border-l-4 border-alerta bg-alerta-fondo px-4 py-3">
            <p className="font-bold text-alerta">No pudimos traer el proyecto</p>
            <p className="mt-1">{estado.mensaje}</p>
          </div>
        )}
        {estado.fase === "lista" && <Resultado p={estado.proyecto} vigente={estado.vigente} />}
      </div>
    </>
  );
}

function Resultado({ p, vigente }: { p: Proyecto; vigente: boolean }) {
  const autores = p.participantes.filter((x) => x.rol === "autor").map((x) => x.nombre);
  return (
    <section aria-labelledby="resultado" className="aparece tarjeta max-w-3xl border-t-4 border-t-marca p-5 sm:p-6">
      <h2 id="resultado" className="sr-only">
        Resultado de la consulta
      </h2>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <NumeroProyecto p={p} />
      </div>
      <p className="titulo-ley parte mt-3 text-2xl">{p.titulo ? aOracion(p.titulo) : "(sin título publicado)"}</p>
      <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-tinta-suave">Estado</dt>
          <dd className="font-medium">{p.estadoActual ? aOracion(p.estadoActual) : etiquetaEtapa(p.etapa)}</dd>
        </div>
        <div>
          <dt className="text-sm text-tinta-suave">Comisión</dt>
          <dd className="font-medium">{textoComision(p.comision)}</dd>
        </div>
        <div>
          <dt className="text-sm text-tinta-suave">Radicado</dt>
          <dd className="tabular font-medium">{fechaCorta(p.fechaRadicacion)}</dd>
        </div>
        <div>
          <dt className="text-sm text-tinta-suave">Autores</dt>
          <dd className="parte font-medium">{autores.length ? autores.map(nombrePropio).join("; ") : "Sin dato"}</dd>
        </div>
      </dl>
      <p className="mt-4 text-sm text-tinta-suave">
        {vigente
          ? "Ya lo teníamos guardado y es reciente, así que no volvimos a pedirlo al portal. "
          : "Lo pedimos al portal ahora y lo guardamos. "}
        {p.ultimaCapturaAt && <>Datos capturados {haceCuanto(p.ultimaCapturaAt)}.</>}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link className="boton" to={`/proyectos/${p.id}`}>
          Ver la ficha completa y seguirlo
        </Link>
        {p.urlFuente && (
          <a className="boton boton-suave" href={p.urlFuente} target="_blank" rel="noopener noreferrer">
            Ver en el portal oficial<span className="sr-only"> (se abre en otra pestaña)</span>
          </a>
        )}
      </div>
    </section>
  );
}
