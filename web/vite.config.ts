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
      .replaceAll("%MARCA_COLOR%", MARCA.colorNavegador),
};

// En desarrollo, /v1 se reenvía al backend (uvicorn app.main:app --port 8000).
// En producción Caddy sirve estos archivos y reenvía /v1 al backend: mismo origen, sin CORS.
export default defineConfig({
  plugins: [react(), tailwindcss(), marcaEnHtml],
  server: {
    port: 5173,
    proxy: { "/v1": process.env.VITE_BACKEND ?? "http://127.0.0.1:8000" },
  },
  build: { sourcemap: false, target: "es2022" },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});
