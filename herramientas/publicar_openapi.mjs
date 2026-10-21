// Genera la especificación que publica la app (servidor/documentacion/openapi.yaml) a partir del contrato completo
// (documentos/openapi.yaml). El contrato incluye rutas de las Olas 2 y 3 que todavía no existen (x-ola 2 y 3): la versión
// publicada solo trae las operaciones construidas (x-ola 1) y los esquemas que esas operaciones usan.
//
// Hostinger despliega SOLO la carpeta `servidor`, por eso la copia vive ahí y se commitea. Después de cambiar el contrato:
//
//   node herramientas/publicar_openapi.mjs             # escribe la copia publicada
//   node herramientas/publicar_openapi.mjs --comprobar  # sale con 1 si la copia publicada no está al día (lo usa una prueba)
//
// Luego: git add servidor/documentacion && git commit, y `git push origin main:deploy` para publicar.

import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGEN = path.join(RAIZ, "documentos", "openapi.yaml");
const DESTINO = path.join(RAIZ, "servidor", "documentacion", "openapi.yaml");
const { parse, stringify } = createRequire(path.join(RAIZ, "servidor", "package.json"))("yaml");

const METODOS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];

const DESCRIPCION = `API pública y anónima de la beta de Operador Legislativo: proyectos de ley y de acto legislativo del Congreso de Colombia (Senado y Cámara de Representantes), su línea de tiempo, el resumen diario de cambios y los titulares de medios clasificados por comisión.

- **Sin cuentas ni autenticación.** Cada dirección IP puede hacer 60 solicitudes por minuto; la captura bajo demanda y otras consultas costosas tienen límites menores. Al superarlos la API responde 429 con \`Retry-After\`.
- **Errores** en \`application/problem+json\` (RFC 7807).
- **Fechas** en ISO 8601; las marcas de tiempo llevan la hora de Colombia (-05:00).
- **Origen de los datos.** Vienen de los portales públicos del Senado y la Cámara; la información oficial es la que publican esos portales. Cada proyecto indica cuándo se capturó y si fue por la corrida programada o bajo demanda.
- **Advertencias.** Cuando un dato de la fuente parece inconsistente (por ejemplo, una fecha de radicación fuera de su periodo legislativo), el proyecto trae \`advertencias\` y el dato se conserva como llega.
- **Descargas.** La exportación y la descarga de documentos de cada fuente se habilitan cuando quedan registradas sus condiciones de uso; mientras tanto responden 403.
- **Medios.** De cada noticia solo se guardan fuente, fecha, titular y enlace. El tema es la comisión constitucional permanente cuyo asunto toca el titular, según una regla de palabras clave.`;

function referencias(nodo, salida = new Set()) {
  if (Array.isArray(nodo)) nodo.forEach((x) => referencias(x, salida));
  else if (nodo && typeof nodo === "object") {
    for (const [k, v] of Object.entries(nodo)) {
      if (k === "$ref" && typeof v === "string") salida.add(v);
      else referencias(v, salida);
    }
  }
  return salida;
}

const completo = parse(fs.readFileSync(ORIGEN, "utf8"));

// 1) Solo las operaciones construidas.
const paths = {};
for (const [ruta, item] of Object.entries(completo.paths)) {
  const nuevo = {};
  for (const [clave, valor] of Object.entries(item)) {
    if (!METODOS.includes(clave)) nuevo[clave] = valor; // parámetros comunes de la ruta
    else if (valor["x-ola"] === 1) {
      const { "x-ola": _ola, "x-requisitos": _req, ...resto } = valor;
      nuevo[clave] = resto;
    }
  }
  if (METODOS.some((m) => nuevo[m])) paths[ruta] = nuevo;
}

// 2) Solo los componentes alcanzables desde esas operaciones (cierre transitivo de los $ref).
const componentes = completo.components || {};
const usados = new Set();
const pendientes = [...referencias(paths)];
while (pendientes.length) {
  const ref = pendientes.pop();
  if (usados.has(ref)) continue;
  usados.add(ref);
  const m = /^#\/components\/([^/]+)\/(.+)$/.exec(ref);
  const destino = m && componentes[m[1]]?.[m[2]];
  if (!destino) throw new Error(`Referencia sin destino: ${ref}`);
  pendientes.push(...referencias(destino));
}
const filtrados = {};
for (const ref of [...usados].sort()) {
  const [, seccion, nombre] = /^#\/components\/([^/]+)\/(.+)$/.exec(ref);
  (filtrados[seccion] ||= {})[nombre] = componentes[seccion][nombre];
}

// 3) Etiquetas usadas.
const etiquetasUsadas = new Set(Object.values(paths).flatMap((i) => METODOS.flatMap((m) => i[m]?.tags || [])));

const publicado = {
  openapi: completo.openapi,
  info: {
    title: "Operador Legislativo — API pública (beta)",
    version: completo.info.version,
    summary: "Proyectos del Congreso de Colombia, resumen diario y medios",
    description: DESCRIPCION,
  },
  servers: completo.servers,
  tags: (completo.tags || []).filter((t) => etiquetasUsadas.has(t.name)),
  paths,
  components: filtrados,
};

const cabecera = "# GENERADO por herramientas/publicar_openapi.mjs desde documentos/openapi.yaml. No editar a mano.\n";
const texto = cabecera + stringify(publicado, { lineWidth: 0 });

if (process.argv.includes("--comprobar")) {
  const actual = fs.existsSync(DESTINO) ? fs.readFileSync(DESTINO, "utf8") : null;
  if (actual !== texto) {
    console.error("servidor/documentacion/openapi.yaml no está al día: ejecuta node herramientas/publicar_openapi.mjs");
    process.exit(1);
  }
  console.log("La especificación publicada está al día.");
  process.exit(0);
}

fs.mkdirSync(path.dirname(DESTINO), { recursive: true });
fs.writeFileSync(DESTINO, texto);

const operaciones = Object.values(paths).reduce((n, i) => n + METODOS.filter((m) => i[m]).length, 0);
console.log(`Listo: ${operaciones} operaciones en ${Object.keys(paths).length} rutas y ${Object.values(filtrados).reduce((n, s) => n + Object.keys(s).length, 0)} componentes en servidor/documentacion/openapi.yaml.`);
