// Copia la web compilada a servidor/public/, que es lo que sirve la app Node en el hosting.
//
// POR QUÉ ES UN SCRIPT: Hostinger despliega SOLO la carpeta raíz de la app (`servidor`), así que la web, que vive en
// `web/`, tiene que estar compilada DENTRO de `servidor/public/` y commiteada. Después de cambiar algo en `web/`:
//
//   node herramientas/copiar_web.mjs              # compila (npm run build en web/) y copia web/dist
//   node herramientas/copiar_web.mjs --dist RUTA  # copia una carpeta dist ya compilada (sin compilar)
//
// Luego: git add servidor/public && git commit, y `git push origin main:deploy` para publicar.
// Requiere las dependencias de web/ instaladas (`npm install` dentro de web/) cuando se compila.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WEB = path.join(RAIZ, "web");
const DESTINO = path.join(RAIZ, "servidor", "public");

const i = process.argv.indexOf("--dist");
let dist;
if (i >= 0) {
  dist = path.resolve(process.argv[i + 1] || "");
} else {
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const r = spawnSync(npm, ["run", "build"], { cwd: WEB, stdio: "inherit", shell: process.platform === "win32" });
  if (r.status !== 0) {
    console.error("La compilación de la web falló: no se copió nada.");
    process.exit(1);
  }
  dist = path.join(WEB, "dist");
}

if (!fs.existsSync(path.join(dist, "index.html"))) {
  console.error(`No hay un index.html en ${dist}: no se copió nada.`);
  process.exit(1);
}

fs.rmSync(DESTINO, { recursive: true, force: true });
fs.cpSync(dist, DESTINO, { recursive: true });
const archivos = fs.readdirSync(DESTINO, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;
console.log(`Listo: ${archivos} archivos en servidor/public. Falta commitear y, para publicar, git push origin main:deploy.`);
