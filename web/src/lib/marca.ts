/**
 * Marca: único lugar donde viven el nombre y el lema que se ven en la interfaz.
 * «Altanto» es un nombre PROPUESTO por el Product Lead y todavía no está validado legal ni comercialmente (SRS OQ-18).
 * Para volver al nombre anterior basta cambiar `nombre` (y `archivos`, si se quiere): títulos de pestaña, cabecera, pie,
 * metadatos de index.html (los inyecta vite.config.ts desde este archivo) y nombres de archivo salen de aquí.
 * No importa nada de Vite ni del DOM: lo lee también vite.config.ts.
 */
export const MARCA = {
  nombre: "Altanto",
  lema: "Seguimiento legislativo de Colombia",
  descripcion:
    "Consulta y seguimiento de proyectos de ley y de acto legislativo del Senado y la Cámara de Representantes de Colombia.",
  /** Color de la barra del navegador en celulares (debe coincidir con --color-marca de index.css). */
  colorNavegador: "#123B5E",
  archivos: {
    seguimiento: "mi-seguimiento-altanto.json",
    exportacion: "proyectos-altanto.json",
  },
} as const;

/** Título de la pestaña (WCAG 2.4.2): «Pantalla · Marca». Sin pantalla, solo la marca. */
export function tituloDePagina(pantalla?: string | null): string {
  return pantalla ? `${pantalla} · ${MARCA.nombre}` : MARCA.nombre;
}
