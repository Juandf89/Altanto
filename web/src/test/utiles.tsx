import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { App } from "../App";
import { reiniciarMemoria } from "../lib/seguimiento";

type Respuesta = { status?: number; json?: unknown; headers?: Record<string, string> };

/** Simula la API: `rutas` asocia un fragmento de URL con su respuesta. */
export function simularApi(rutas: Record<string, Respuesta | (() => Respuesta)>) {
  const llamadas: string[] = [];
  const f = vi.fn(async (url: string, init?: RequestInit) => {
    llamadas.push(`${init?.method ?? "GET"} ${url}`);
    const clave = Object.keys(rutas)
      .sort((a, b) => b.length - a.length)
      .find((k) => url.includes(k));
    if (!clave) return new Response(JSON.stringify({ detail: "no simulada" }), { status: 500 });
    const r = rutas[clave]!;
    const { status = 200, json = {}, headers = {} } = typeof r === "function" ? r() : r;
    return new Response(JSON.stringify(json), {
      status,
      headers: { "Content-Type": "application/json", ...headers },
    });
  });
  vi.stubGlobal("fetch", f);
  return { llamadas, f };
}

export function verApp(ruta = "/") {
  reiniciarMemoria();
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  );
}

export const ID1 = "0b6f1d2e-5a3c-4c6e-9d8a-1f2e3d4c5b6a";
export const ID2 = "7c1e9a40-2b5d-4f3a-8e6c-9d0b1a2c3d4e";

export const proyecto = (o: Record<string, unknown> = {}) => ({
  id: ID1,
  corporacionOrigen: "senado",
  tipo: "proyecto_ley",
  numero: "010/2026S",
  periodoLegislativo: "2026-2027",
  titulo: "Por medio de la cual se prueba algo",
  fechaRadicacion: "2026-09-24",
  comision: "Comisión Primera",
  etapa: "radicado",
  ...o,
});

export const proyectoCompleto = (o: Record<string, unknown> = {}) => ({
  ...proyecto(),
  numeroCruzado: null,
  estadoActual: "Radicado",
  urlFuente: "https://example.org/p/1",
  ultimaCapturaAt: "2026-10-14T07:00:00-05:00",
  origenUltimaCaptura: "programada",
  participantes: [{ nombre: "Ana Pérez", tipo: "congresista", bancada: null, rol: "autor" }],
  ...o,
});
