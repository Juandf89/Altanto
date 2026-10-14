import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import type { FiltrosBusqueda } from "../api/types";
import { FilaProyecto } from "../components/FilaProyecto";
import { Paginacion } from "../components/Paginacion";
import { Cargando, ErrorPanel, Titulo, Vacio } from "../components/piezas";
import { useApi } from "../lib/useApi";

const POR_PAGINA = 20;
const CLAVES = ["q", "corporacion", "comision", "numero", "tipo", "desde", "hasta", "pagina"] as const;

function filtrosDesde(sp: URLSearchParams): { filtros: FiltrosBusqueda; pagina: number } {
  const corporacion = sp.get("corporacion");
  const tipo = sp.get("tipo");
  const comision = Number(sp.get("comision"));
  const q = (sp.get("q") ?? "").trim();
  return {
    filtros: {
      q: q.length >= 2 ? q : undefined, // el servidor exige al menos 2 caracteres
      corporacion: corporacion === "senado" || corporacion === "camara" ? corporacion : undefined,
      comisionId: Number.isInteger(comision) && comision > 0 ? comision : undefined,
      numero: sp.get("numero") ?? undefined,
      tipo: tipo === "proyecto_ley" || tipo === "proyecto_acto_legislativo" ? tipo : undefined,
      radicadoDesde: sp.get("desde") ?? undefined,
      radicadoHasta: sp.get("hasta") ?? undefined,
    },
    pagina: Math.max(1, Number(sp.get("pagina")) || 1),
  };
}

export function BuscarPage() {
  const [sp, setSp] = useSearchParams();
  const { filtros: f, pagina } = filtrosDesde(sp);
  const filtros = f;

  const clave = sp.toString();
  const res = useApi((s) => api.buscar({ ...filtros, pagina, tamanoPagina: POR_PAGINA }, s), clave);
  const comisiones = useApi((s) => api.comisiones(s), "comisiones");

  function aplicar(cambios: Record<string, string | undefined>) {
    const nuevo = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(cambios)) {
      if (v === undefined || v === "") nuevo.delete(k);
      else nuevo.set(k, v);
    }
    if (!("pagina" in cambios)) nuevo.delete("pagina");
    setSp(nuevo);
  }

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const cambios: Record<string, string | undefined> = {};
    for (const k of CLAVES) {
      if (k === "pagina") continue;
      const v = datos.get(k);
      if (typeof v === "string") cambios[k] = v.trim();
    }
    aplicar(cambios);
  }

  const hayFiltros = CLAVES.some((k) => k !== "pagina" && k !== "q" && sp.get(k));
  const [abierto, setAbierto] = useState(hayFiltros);
  const nComisiones = (comisiones.datos ?? []).filter(
    (c) => !f.corporacion || c.corporacion === f.corporacion,
  );

  return (
    <>
      <Titulo sub="Proyectos de ley y de acto legislativo del Senado y la Cámara de Representantes.">
        Buscar proyectos
      </Titulo>

      <form
        onSubmit={enviar}
        role="search"
        aria-label="Buscar proyectos"
        className="grid gap-8 lg:grid-cols-[17rem_1fr]"
      >
        <div className="lg:col-span-2">
          <label htmlFor="q" className="mb-1 block font-bold">
            Palabras del título o del texto
          </label>
          <div className="flex flex-wrap gap-3">
            <input
              id="q"
              name="q"
              type="search"
              className="campo max-w-2xl flex-1"
              defaultValue={f.q ?? ""}
              key={`q${f.q}`}
              placeholder="Por ejemplo: reforma tributaria, salud mental"
              minLength={2}
              autoComplete="off"
            />
            <button type="submit" className="boton">
              Buscar
            </button>
          </div>
        </div>

        <div>
          <button
            type="button"
            className="boton boton-suave mb-3 w-full lg:hidden"
            aria-expanded={abierto}
            aria-controls="panel-filtros"
            onClick={() => setAbierto((a) => !a)}
          >
            {abierto ? "Ocultar filtros" : hayFiltros ? "Mostrar filtros (hay activos)" : "Mostrar filtros"}
          </button>
          <h2 className="mb-3 hidden font-bold lg:block">Filtros</h2>
          <div id="panel-filtros" className={`${abierto ? "grid" : "hidden"} gap-4 lg:grid`}>
            <div>
              <label htmlFor="corporacion" className="mb-1 block text-sm font-bold">
                Cámara
              </label>
              <select
                id="corporacion"
                name="corporacion"
                className="campo"
                defaultValue={f.corporacion ?? ""}
                key={`c${f.corporacion}`}
              >
                <option value="">Senado y Cámara</option>
                <option value="senado">Senado</option>
                <option value="camara">Cámara de Representantes</option>
              </select>
            </div>
            <div>
              <label htmlFor="tipo" className="mb-1 block text-sm font-bold">
                Tipo
              </label>
              <select id="tipo" name="tipo" className="campo" defaultValue={f.tipo ?? ""} key={`t${f.tipo}`}>
                <option value="">Proyectos de ley y actos legislativos</option>
                <option value="proyecto_ley">Proyecto de ley</option>
                <option value="proyecto_acto_legislativo">Acto legislativo</option>
              </select>
            </div>
            <div>
              <label htmlFor="numero" className="mb-1 block text-sm font-bold">
                Número
              </label>
              <input
                id="numero"
                name="numero"
                className="campo"
                defaultValue={f.numero ?? ""}
                key={`n${f.numero}`}
                placeholder="Ej.: 123/2026"
                autoComplete="off"
              />
            </div>
            <div>
              <label htmlFor="comision" className="mb-1 block text-sm font-bold">
                Comisión
              </label>
              <select
                id="comision"
                name="comision"
                className="campo"
                defaultValue={f.comisionId ? String(f.comisionId) : ""}
                key={`m${f.comisionId}${nComisiones.length}`}
              >
                <option value="">Cualquier comisión</option>
                {nComisiones.map((c) => (
                  <option key={c.id} value={c.id}>
                    {f.corporacion
                      ? c.nombre
                      : `${c.corporacion === "senado" ? "Senado" : "Cámara"}: ${c.nombre}`}
                  </option>
                ))}
              </select>
            </div>
            <fieldset className="grid grid-cols-2 gap-3">
              <legend className="mb-1 text-sm font-bold">Fecha de radicación</legend>
              <div>
                <label htmlFor="desde" className="mb-1 block text-sm text-tinta-suave">
                  Desde
                </label>
                <input
                  id="desde"
                  name="desde"
                  type="date"
                  className="campo"
                  defaultValue={f.radicadoDesde ?? ""}
                  key={`d${f.radicadoDesde}`}
                />
              </div>
              <div>
                <label htmlFor="hasta" className="mb-1 block text-sm text-tinta-suave">
                  Hasta
                </label>
                <input
                  id="hasta"
                  name="hasta"
                  type="date"
                  className="campo"
                  defaultValue={f.radicadoHasta ?? ""}
                  key={`h${f.radicadoHasta}`}
                />
              </div>
            </fieldset>
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="boton">
                Aplicar filtros
              </button>
              {(hayFiltros || sp.get("q")) && (
                <Link to="/" className="boton boton-suave">
                  Quitar filtros
                </Link>
              )}
            </div>
          </div>
        </div>

        <section aria-labelledby="resultados" className="min-w-0">
          <h2 id="resultados" className="sr-only">
            Resultados
          </h2>
          {res.cargando && !res.datos && <Cargando texto="Buscando proyectos…" />}
          {res.error && <ErrorPanel error={res.error} onReintentar={res.recargar} />}
          {res.datos && !res.error && (
            <div className="aparece" key={clave}>
              <p className="tabular mb-2 font-bold" role="status" aria-live="polite">
                {res.datos.meta.total === 0
                  ? "Sin resultados"
                  : `${res.datos.meta.total.toLocaleString("es-CO")} ${res.datos.meta.total === 1 ? "proyecto" : "proyectos"}`}
              </p>
              {res.datos.data.length === 0 ? (
                <Vacio titulo="No encontramos proyectos con esos criterios.">
                  <p>
                    Quita algún filtro o busca con menos palabras. La base solo trae proyectos en trámite de
                    la legislatura actual. Si conoces su número,{" "}
                    <Link to="/consultar" className="font-medium text-tinta">
                      consúltalo directamente en el portal
                    </Link>
                    .
                  </p>
                </Vacio>
              ) : (
                <ul>
                  {res.datos.data.map((p) => (
                    <FilaProyecto key={p.id} p={p} />
                  ))}
                </ul>
              )}
              <Paginacion
                total={res.datos.meta.total}
                limit={POR_PAGINA}
                offset={(pagina - 1) * POR_PAGINA}
                onCambiar={(o) => aplicar({ pagina: String(o / POR_PAGINA + 1) })}
              />
            </div>
          )}
        </section>
      </form>
    </>
  );
}
