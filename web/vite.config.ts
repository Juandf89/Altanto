/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { MARCA } from "./src/lib/marca.ts";

// El nombre, el lema y los metadatos de index.html salen de src/lib/marca.ts (un solo punto para renombrar).
const marcaEnHtml = {
  name: "marca-en-html",
  transformIndexHtml: (html: string) =>
    html
      .replaceAll("%MARCA_NOMBRE%", MARCA.nombre)
      .replaceAll("%MARCA_LEMA%", MARCA.lema)
      .replaceAll("%MARCA_DESCRIPCION%", MARCA.descripcion)
      .replaceAll("%MARCA_COLOR%", MARCA.colorNavegador)
      .replaceAll("%MARCA_URL%", MARCA.url)
      .replaceAll("%MARCA_IMAGEN_ANCHO%", String(MARCA.imagenSocial.ancho))
      .replaceAll("%MARCA_IMAGEN_ALTO%", String(MARCA.imagenSocial.alto))
      .replaceAll("%MARCA_IMAGEN_ALT%", MARCA.imagenSocial.descripcion)
      .replaceAll("%MARCA_IMAGEN%", MARCA.imagenSocial.ruta),
};

// En desarrollo, /v1 se reenvía al backend Node (`npm run demo` en servidor/, puerto 3002); VITE_BACKEND lo cambia.
// En producción la propia app de servidor/ sirve estos archivos (copiados a servidor/public) y /v1: mismo origen, sin CORS.
export default defineConfig({
  plugins: [react(), tailwindcss(), marcaEnHtml],
  server: {
    port: 5173,
    proxy: { "/v1": process.env.VITE_BACKEND ?? "http://127.0.0.1:3002" },
  },
  build: { sourcemap: false, target: "es2022" },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});
