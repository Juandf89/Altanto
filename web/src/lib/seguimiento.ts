import { useSyncExternalStore } from "react";
import type { ProyectoResumen } from "../api/types";

/**
 * Seguimiento local (RF-TRK-09): la lista vive solo en este navegador. No hay cuenta ni se envía nada al servidor.
 * El almacenamiento puede faltar o fallar (ventana privada, bloqueo): la app sigue funcionando con memoria.
 */
// v2: los ids pasaron de número a uuid con el contrato 0.2.0 (las listas de v1 no son compatibles).
const CLAVE = "ol.seguimiento.v2";

export interface Seguido {
  id: string;
  corporacionOrigen: string;
  tipo: string;
  numero: string;
  titulo: string;
  /** Estado que tenía el proyecto la última vez que la persona lo revisó. */
  estadoVisto: string | null;
  seguidoEn: string;
}

let memoria: Seguido[] | null = null;
const oyentes = new Set<() => void>();

function leer(): Seguido[] {
  if (memoria) return memoria;
  try {
    const crudo = localStorage.getItem(CLAVE);
    const datos: unknown = crudo ? JSON.parse(crudo) : [];
    memoria = Array.isArray(datos) ? datos.filter(esSeguido) : [];
  } catch {
    memoria = [];
  }
  return memoria;
}

function esSeguido(x: unknown): x is Seguido {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.id === "string" &&
    typeof o.numero === "string" &&
    typeof o.titulo === "string" &&
    typeof o.corporacionOrigen === "string"
  );
}

function escribir(lista: Seguido[]): void {
  memoria = lista;
  try {
    localStorage.setItem(CLAVE, JSON.stringify(lista));
  } catch {
    /* sin almacenamiento: queda en memoria durante la sesión */
  }
  oyentes.forEach((f) => f());
}

export function reiniciarMemoria(): void {
  memoria = null;
  oyentes.forEach((f) => f());
}

export const seguimiento = {
  lista: leer,
  esta: (id: string) => leer().some((s) => s.id === id),
  agregar(
    p: Pick<ProyectoResumen, "id" | "corporacionOrigen" | "tipo" | "numero" | "titulo">,
    estado: string | null,
  ): void {
    if (this.esta(p.id)) return;
    escribir([
      {
        id: p.id,
        corporacionOrigen: p.corporacionOrigen,
        tipo: p.tipo,
        numero: p.numero,
        titulo: p.titulo ?? "(sin título)",
        estadoVisto: estado,
        seguidoEn: new Date().toISOString(),
      },
      ...leer(),
    ]);
  },
  quitar: (id: string) => escribir(leer().filter((s) => s.id !== id)),
  marcarVisto: (id: string, estado: string | null) =>
    escribir(leer().map((s) => (s.id === id ? { ...s, estadoVisto: estado } : s))),
  exportar: () => JSON.stringify({ version: 2, seguidos: leer() }, null, 2),
  /** Fusiona una lista exportada antes. Devuelve cuántos proyectos nuevos entraron. */
  importar(texto: string): number {
    let datos: unknown;
    try {
      datos = JSON.parse(texto);
    } catch {
      throw new Error("El archivo no es un JSON válido.");
    }
    const lista = (datos as { seguidos?: unknown })?.seguidos;
    if (!Array.isArray(lista))
      throw new Error("El archivo no parece una lista de seguimiento exportada desde aquí.");
    const nuevos = lista.filter(esSeguido).filter((s) => !this.esta(s.id));
    if (nuevos.length) escribir([...nuevos, ...leer()]);
    return nuevos.length;
  },
};

function suscribir(f: () => void): () => void {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

export function useSeguimiento(): Seguido[] {
  return useSyncExternalStore(suscribir, leer, leer);
}
