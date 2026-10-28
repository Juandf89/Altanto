/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// En desarrollo, /v1 se reenvía al backend Node (`npm run demo` en servidor/, puerto 3002); VITE_BACKEND lo cambia.
// En producción la propia app de servidor/ sirve estos archivos (copiados a servidor/public) y /v1: mismo origen, sin CORS.
export default defineConfig({
  plugins: [react(), tailwindcss()],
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
