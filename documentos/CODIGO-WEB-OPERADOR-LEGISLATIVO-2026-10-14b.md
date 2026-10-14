# Código — Operador Legislativo Web (contrato 0.2.0)

Generado el 2026-10-14 (tarde). Contrato `openapi.yaml` 0.2.0, esquema v0.3 (MySQL 8.0), sin Docker (D13-21), `congreso.datalexlab.com` (D13-22). Verificado solo sobre SQLite; MySQL real y VPS sin probar.

## `.env.example`

```
# Opcional. Por defecto la app llama a /v1 en su mismo origen (Caddy en producción, proxy de Vite en desarrollo).
# VITE_API_BASE=/v1
# Destino del proxy de desarrollo:
# VITE_BACKEND=http://127.0.0.1:8000
```

## `.gitignore`

```
node_modules
dist
.env.local
*.log
```

## `CLAUDE.md`

```markdown
# CLAUDE.md — Operador Legislativo · Web

Idioma de trabajo: **español** (interfaz, mensajes, commits). Product Lead: Juan Pablo López Mejía (abogado). Documentos de
referencia (SRS v0.5, PLAN-DESARROLLO-BETA v0.2, `openapi.yaml` 0.2.0, DECISION-LOG, HANDOFF) viven en el Project de claude.ai "OPERAR LEGISLATIVO".

Stack: Vite + React 19 + TypeScript estricto + Tailwind 4 + React Router. Sin librerías de estado ni de datos: `src/lib/useApi.ts`
(carga/cancelación), `src/lib/seguimiento.ts` (localStorage con `useSyncExternalStore`).

## Reglas
1. API anónima: `fetch` con `credentials: "omit"`; nunca guardar identidad ni enviar la lista de seguimiento al servidor.
2. `localStorage` siempre en try/catch (puede faltar). La app debe funcionar sin él.
3. Todo dato del portal muestra su fecha de captura (P-07). Errores: explican qué pasó y qué hacer (sin texto técnico).
4. El color nunca es el único canal (la cámara siempre va con su nombre). Foco visible, `prefers-reduced-motion` respetado.
5. Textos legales y valores abiertos (OQ-13, H-31, P-01) **no se deciden aquí**; los borradores están marcados como tales.
6. Sin recursos de terceros (la CSP del servidor web solo admite el propio origen): fuentes por `@fontsource`, sin CDN.
7. Contrato 0.2.0: JSON en camelCase, ids uuid (string), listas como `{data, meta:{pagina,tamanoPagina,total}}`, errores RFC 7807.
   Captura por número: `POST /proyectos/captura` responde 200 (vigente) o 202 (se consulta `GET /proyectos/captura/{ejecucionId}` cada 2 s).
   La exportación es solo JSON y puede dar 403 hasta que el Product Lead registre las condiciones de reutilización de cada fuente.
8. Seguimiento en `localStorage` con clave `ol.seguimiento.v2` (ids uuid); la v1 (ids numéricos) no se migra.
9. Despliegue de la beta (D13-21/22): sin Docker; `npm run build` genera `dist/` que se copia a `web-dist` del backend
   (`deploy/desplegar_web.sh`) y lo sirve Caddy o nginx (por decidir) en `congreso.datalexlab.com`.

## Verificación antes de entregar
`npm run lint && npm run typecheck && npm test && npm run build`. Para revisar a ojo: servidor de demostración del backend
(`python -m scripts.demo_servidor`) + `npm run dev`; auditoría automática con axe-core sobre escritorio y celular.

## Mapa
`src/api/` cliente y tipos (espejo de `app/schemas.py`) · `src/pages/` una pantalla por archivo · `src/components/` piezas
compartidas (`piezas.tsx`, `LineaDeTiempo.tsx`, `FilaProyecto.tsx`…) · `src/test/` utilidades de prueba (API simulada).
```

## `README.md`

````markdown
# Operador Legislativo · Aplicación web (beta, Ola 1)

Interfaz web responsiva (escritorio 1920×1080 y celular 375 px) para consultar y seguir proyectos de ley y de acto
legislativo del Senado y la Cámara de Representantes. Consume la API anónima `/v1` del backend
(`operador-legislativo-backend`). Sin cuentas, sin LLM, sin servicios de terceros en el navegador (fuentes propias).

Cubre WP9a/WP13 del plan: RF-CON-01 a 05, RF-TRK-01, 02, 08, 09, RF-CMP-05, RNF-USA-01 a 03.

## Pantallas

| Ruta | Qué hace |
| --- | --- |
| `/` | Búsqueda con filtros (texto, cámara, tipo, número, comisión, estado, fechas, situación). Por defecto solo **en trámite** (OQ-26). Filtros en la URL: se pueden compartir. |
| `/proyectos/:id` | Detalle: estado, comisión, autores, fecha de captura (P-07), línea de tiempo (hitos del portal + cambios detectados), votaciones, documentos. |
| `/seguimiento` | Lista local (RF-TRK-09) con aviso de "cambió desde tu última revisión", descarga y carga de la lista (JSON). |
| `/agenda` | Sesiones de los próximos 30 días agrupadas por día (hora de Bogotá), con enlaces a los proyectos. |
| `/consultar` | Captura bajo demanda por número (RF-ING-10): maneja 404, 429 (con espera), 502 y 503. |
| `/estado-de-los-datos` | Última revisión por portal, proyectos por cámara y enlaces de datos abiertos (JSON/CSV/XML). |
| `/privacidad`, `/terminos` | **Borradores** marcados como tales; el texto definitivo es del Product Lead (RF-CMP-10). |

El aviso de privacidad está en el pie de todas las pantallas, con enlace a la política y sin casilla (RF-CMP-05).

## Comandos

```bash
npm ci
npm run dev          # http://localhost:5173, /v1 → http://127.0.0.1:8000 (VITE_BACKEND para cambiarlo)
npm test             # Vitest + Testing Library
npm run lint && npm run typecheck
npm run build        # genera dist/
```

Para verla sin datos reales, en el repositorio del backend: `python -m scripts.demo_servidor` (datos ficticios "[DEMO]").

## Despliegue

El servidor web de la beta (Caddy o nginx, por decidir; sin Docker, en el VPS de `congreso.datalexlab.com`) sirve `dist/` y reenvía `/v1`, `/docs`, `/openapi.json` y `/health` al backend, en el mismo origen (sin CORS).
Desde el repositorio del backend: `deploy/desplegar_web.sh /ruta/a/operador-legislativo-web`.
La política de seguridad de contenido (CSP) de `deploy/Caddyfile` y `deploy/nginx.conf` (ninguno ejecutado aún) solo permite recursos del propio origen.

## Decisiones de diseño (no son requisitos del SRS)

- Tipografía: Atkinson Hyperlegible Next (interfaz) y Literata (títulos de proyectos), ambas autoalojadas con `@fontsource`.
- Color: un color por cámara (Senado índigo, Cámara verde azulado) **siempre acompañado del nombre escrito**; ámbar para "en trámite".
- Sin tarjetas: resultados como filas separadas por reglas; la línea de tiempo distingue con texto los hitos del portal (nodo lleno)
  de los cambios detectados por la plataforma (nodo vacío).
- Las etiquetas de etapa, hito y documento (`src/lib/estados.ts`) son **provisionales** (P-01 abierta) y traducen los enumerados del esquema v0.3; no hay filtro por estado.
- No hay modo sin conexión (RNF-USA-03 por confirmar); la lista de seguimiento sí vive en el dispositivo.

## Pendiente

- Confirmar con datos reales (OL-102) qué campos publican los portales: hitos, votaciones, documentos, agenda. Las secciones
  vacías ya dicen qué falta, pero el texto puede afinarse.
- Revisión de contraste y lector de pantalla manual (NVDA/VoiceOver) sobre las pantallas finales; la auditoría automática (axe) no encontró violaciones.
- Navegadores soportados por definir (RNF-PLT-01); hoy se probó en Chromium.
- Textos legales definitivos y nombre/subdominio (OQ-13).
````

## `index.html`

```html
<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#14232e" />
    <meta name="description" content="Consulta y seguimiento de proyectos de ley y de acto legislativo del Senado y la Cámara de Representantes de Colombia." />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <title>Operador Legislativo</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

## `package.json`

```json
{
  "name": "operador-legislativo-web",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit",
    "lint": "eslint src",
    "test": "vitest run",
    "format": "prettier --write src"
  },
  "dependencies": {
    "@fontsource-variable/literata": "^5.3.0",
    "@fontsource/atkinson-hyperlegible-next": "^5.3.0",
    "react": "^19.3.0",
    "react-dom": "^19.3.0",
    "react-router-dom": "^7.18.4"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.3.3",
    "@testing-library/jest-dom": "^7.0.1",
    "@testing-library/react": "^16.3.3",
    "@testing-library/user-event": "^14.6.8",
    "@types/node": "^26.6.5",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.1.2",
    "eslint": "^9.39.5",
    "eslint-plugin-jsx-a11y": "^6.10.2",
    "eslint-plugin-react-hooks": "^7.1.1",
    "jsdom": "^29.1.1",
    "prettier": "^3.9.10",
    "tailwindcss": "^4.3.3",
    "typescript": "^6.0.3",
    "typescript-eslint": "^8.71.2",
    "vite": "^8.3.4",
    "vitest": "^5.0.4"
  }
}
```

## `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": ["node", "vite/client", "vitest/globals", "@testing-library/jest-dom"]
  },
  "include": ["src", "vite.config.ts"]
}
```

## `vite.config.ts`

```ts
/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// En desarrollo, /v1 se reenvía al backend (uvicorn app.main:app --port 8000).
// En producción Caddy sirve estos archivos y reenvía /v1 al backend: mismo origen, sin CORS.
export default defineConfig({
  plugins: [react(), tailwindcss()],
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
```

## `.github/workflows/ci.yml`

```yaml
name: CI
on:
  push:
    branches: [develop, main]
  pull_request:
jobs:
  web:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
      - run: npm run build
```

## `src/App.tsx`

```tsx
import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AgendaPage } from "./pages/AgendaPage";
import { BuscarPage } from "./pages/BuscarPage";
import { ConsultarPage } from "./pages/ConsultarPage";
import { DetallePage } from "./pages/DetallePage";
import { EstadoDatosPage } from "./pages/EstadoDatosPage";
import { PrivacidadPage, TerminosPage } from "./pages/LegalPages";
import { NoEncontradaPage } from "./pages/NoEncontradaPage";
import { SeguimientoPage } from "./pages/SeguimientoPage";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<BuscarPage />} />
        <Route path="proyectos/:id" element={<DetallePage />} />
        <Route path="seguimiento" element={<SeguimientoPage />} />
        <Route path="agenda" element={<AgendaPage />} />
        <Route path="consultar" element={<ConsultarPage />} />
        <Route path="estado-de-los-datos" element={<EstadoDatosPage />} />
        <Route path="privacidad" element={<PrivacidadPage />} />
        <Route path="terminos" element={<TerminosPage />} />
        <Route path="*" element={<NoEncontradaPage />} />
      </Route>
    </Routes>
  );
}
```

## `src/app.test.tsx`

```tsx
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ID1, ID2, proyecto, proyectoCompleto, simularApi, verApp } from "./test/utiles";

afterEach(() => vi.unstubAllGlobals());

const pagina = (data: unknown[], total = data.length) => ({
  data,
  meta: { pagina: 1, tamanoPagina: 20, total },
});
const comisiones = {
  json: [
    { id: 1, corporacion: "senado", nombre: "Comisión Primera", tipo: "constitucional_permanente" },
    { id: 2, corporacion: "camara", nombre: "Comisión Tercera", tipo: "constitucional_permanente" },
  ],
};

describe("estructura general", () => {
  it("muestra el aviso de privacidad con enlace y sin casilla (RF-CMP-05)", async () => {
    simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    verApp("/");
    const aviso = await screen.findByText(/No pedimos cuenta/);
    expect(aviso).toBeVisible();
    expect(screen.getByRole("link", { name: "Política de privacidad" })).toHaveAttribute(
      "href",
      "/privacidad",
    );
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
  it("tiene enlace para saltar al contenido y navegación principal", async () => {
    simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    verApp("/");
    expect(screen.getByRole("link", { name: "Saltar al contenido" })).toHaveAttribute("href", "#contenido");
    expect(screen.getByRole("navigation", { name: "Principal" })).toBeInTheDocument();
    await screen.findByText("Sin resultados");
  });
});

describe("búsqueda", () => {
  it("lista los proyectos con los parámetros del contrato", async () => {
    const { llamadas } = simularApi({
      "/proyectos": {
        json: pagina([
          proyecto(),
          proyecto({ id: ID2, corporacionOrigen: "camara", numero: "017/2026C", titulo: "Otra ley" }),
        ]),
      },
      "/comisiones": comisiones,
    });
    verApp("/");
    expect(await screen.findByText("Por medio de la cual se prueba algo")).toBeInTheDocument();
    expect(screen.getByText("Otra ley")).toBeInTheDocument();
    expect(screen.getByText("2 proyectos")).toBeInTheDocument();
    expect(llamadas.some((l) => l.includes("/proyectos?pagina=1&tamanoPagina=20"))).toBe(true);
  });
  it("buscar por texto y filtrar por comisión usa q y comisionId", async () => {
    const { llamadas } = simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    verApp("/");
    await screen.findByText("Sin resultados");
    await userEvent.type(screen.getByLabelText(/Palabras del título/), "salud mental");
    await userEvent.selectOptions(await screen.findByLabelText("Comisión"), "1");
    await userEvent.click(screen.getAllByRole("button", { name: "Buscar" })[0]!);
    await waitFor(() =>
      expect(llamadas.some((l) => l.includes("q=salud+mental") && l.includes("comisionId=1"))).toBe(true),
    );
  });
  it("sin resultados explica qué hacer", async () => {
    simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    verApp("/?q=zzz");
    expect(await screen.findByText(/No encontramos proyectos con esos criterios/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /consúltalo directamente/ })).toHaveAttribute(
      "href",
      "/consultar",
    );
  });
  it("ante un 429 dice cuánto esperar y permite reintentar", async () => {
    simularApi({
      "/proyectos": {
        status: 429,
        json: { type: "about:blank", title: "x", status: 429, detail: "x" },
        headers: { "Retry-After": "20" },
      },
      "/comisiones": comisiones,
    });
    verApp("/");
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("Espera 20 segundos");
    expect(within(alerta).getByRole("button", { name: "Intentar de nuevo" })).toBeInTheDocument();
  });
});

describe("seguimiento desde la lista", () => {
  it("seguir y dejar de seguir cambia el botón y el contador del menú", async () => {
    simularApi({
      "/estado": {
        json: { proyectoId: ID1, estadoActual: "Radicado", etapa: "radicado", ultimaCapturaAt: null },
      },
      "/proyectos": { json: pagina([proyecto()]) },
      "/comisiones": comisiones,
    });
    verApp("/");
    const boton = await screen.findByRole("button", { name: /Seguir/ });
    expect(boton).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(boton);
    expect(screen.getByRole("button", { name: /Siguiendo/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("link", { name: /Mi seguimiento/ })).toHaveTextContent("(1)");
    await userEvent.click(screen.getByRole("button", { name: /Siguiendo/ }));
    expect(screen.getByRole("link", { name: /Mi seguimiento/ })).not.toHaveTextContent("(1)");
  });
});

describe("detalle", () => {
  const hitos = [
    {
      id: "h1",
      tipo: "radicacion",
      fecha: "2026-09-24",
      corporacion: "senado",
      instancia: null,
      descripcion: "Radicado en Secretaría.",
      documentoId: null,
      votacion: null,
    },
    {
      id: "h2",
      tipo: "aprobacion_comision",
      fecha: "2026-10-05",
      corporacion: "senado",
      instancia: "Comisión Primera",
      descripcion: "Aprobado en primer debate.",
      documentoId: null,
      votacion: { resultado: "aprobado", votosFavor: 14, votosContra: 3 },
    },
  ];
  const documentos = [
    {
      id: "d1",
      tipo: "texto_radicado",
      titulo: "Texto radicado",
      gacetaNumero: null,
      gacetaFecha: null,
      urlOrigen: "https://example.org/t.pdf",
      urlDescarga: "/v1/documentos/d1/archivo",
      hashSha256: null,
      capturadoAt: "2026-10-14T07:00:00-05:00",
    },
  ];
  const rutas = () => ({
    [`/proyectos/${ID1}/hitos`]: { json: hitos },
    [`/proyectos/${ID1}/documentos`]: { json: documentos },
    [`/proyectos/${ID1}`]: { json: proyectoCompleto() },
  });
  it("muestra datos, fecha de captura, línea de tiempo con votación y documentos", async () => {
    simularApi(rutas());
    verApp(`/proyectos/${ID1}`);
    expect(await screen.findByRole("heading", { level: 1, name: /se prueba algo/ })).toBeInTheDocument();
    expect(screen.getByText(/Datos del portal capturados el/)).toBeInTheDocument();
    expect(await screen.findAllByText("Hito publicado por el portal")).toHaveLength(2);
    expect(screen.getByText(/Votación:/)).toHaveTextContent("14 a favor, 3 en contra");
    const tabla = screen.getByRole("table", { name: "Votaciones del proyecto" });
    expect(within(tabla).getByText("14")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Descargar copia" })).toHaveAttribute(
      "href",
      "/v1/documentos/d1/archivo",
    );
    expect(screen.getByRole("link", { name: /Ver en el portal oficial/ })).toHaveAttribute(
      "target",
      "_blank",
    );
    expect(screen.getByText("Ana Pérez")).toBeInTheDocument();
  });
  it("dice si la última captura fue una consulta puntual", async () => {
    simularApi({
      ...rutas(),
      [`/proyectos/${ID1}`]: { json: proyectoCompleto({ origenUltimaCaptura: "demanda" }) },
    });
    verApp(`/proyectos/${ID1}`);
    expect(await screen.findByText(/por una consulta puntual al portal/)).toBeInTheDocument();
  });
  it("proyecto inexistente: mensaje claro sin botón de reintento", async () => {
    const otro = "11111111-2222-3333-4444-555555555555";
    simularApi({
      [`/proyectos/${otro}`]: {
        status: 404,
        json: { status: 404, title: "x", detail: "No existe un proyecto." },
      },
    });
    verApp(`/proyectos/${otro}`);
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("No existe un proyecto.");
    expect(within(alerta).queryByRole("button")).toBeNull();
  });
  it("un identificador que no es uuid se trata como inexistente sin llamar al servidor", async () => {
    const { llamadas } = simularApi({});
    verApp("/proyectos/99");
    expect(await screen.findByRole("alert")).toHaveTextContent("Ese proyecto no existe.");
    expect(llamadas).toEqual([]);
  });
});

describe("mi seguimiento", () => {
  const guardar = (estadoVisto: string | null) =>
    localStorage.setItem(
      "ol.seguimiento.v2",
      JSON.stringify([
        {
          id: ID1,
          corporacionOrigen: "senado",
          tipo: "proyecto_ley",
          numero: "010/2026S",
          titulo: "Una ley",
          estadoVisto,
          seguidoEn: "2026-10-01T00:00:00Z",
        },
      ]),
    );
  const estado = {
    json: {
      proyectoId: ID1,
      estadoActual: "Aprobado en primer debate",
      etapa: "aprobado_primer_debate",
      ultimaCapturaAt: "2026-10-14T07:00:00-05:00",
      origenUltimaCaptura: "programada",
    },
  };
  it("avisa cuando el estado cambió desde la última revisión y permite marcarlo revisado", async () => {
    simularApi({ [`/proyectos/${ID1}/estado`]: estado });
    guardar("Radicado");
    verApp("/seguimiento");
    expect(await screen.findByText("Cambió desde tu última revisión")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Marcar como revisado" }));
    await waitFor(() => expect(screen.queryByText("Cambió desde tu última revisión")).toBeNull());
  });
  it("sin estado de referencia toma el primero y no avisa de un cambio falso", async () => {
    simularApi({ [`/proyectos/${ID1}/estado`]: estado });
    guardar(null);
    verApp("/seguimiento");
    expect(await screen.findByText("Aprobado en primer debate")).toBeInTheDocument();
    expect(screen.queryByText("Cambió desde tu última revisión")).toBeNull();
    await waitFor(() =>
      expect(localStorage.getItem("ol.seguimiento.v2")).toContain("Aprobado en primer debate"),
    );
  });
  it("lista vacía invita a buscar", () => {
    simularApi({});
    verApp("/seguimiento");
    expect(screen.getByText("Aún no sigues ningún proyecto.")).toBeInTheDocument();
  });
});

describe("consultar por número", () => {
  const llenar = async (numero: string) => {
    await userEvent.type(screen.getByLabelText("Número del proyecto"), numero);
    await userEvent.click(screen.getByRole("button", { name: "Consultar" }));
  };
  it("202: consulta el estado de la captura y muestra el proyecto guardado", async () => {
    const { llamadas } = simularApi({
      "/proyectos/captura/ej-1": {
        json: {
          ejecucionId: "ej-1",
          estado: "completada",
          proyectoId: ID1,
          iniciadaAt: null,
          finalizadaAt: null,
          mensaje: null,
        },
      },
      "/proyectos/captura": {
        status: 202,
        json: {
          ejecucionId: "ej-1",
          estado: "en_cola",
          proyectoId: null,
          iniciadaAt: null,
          finalizadaAt: null,
          mensaje: null,
        },
      },
      [`/proyectos/${ID1}`]: {
        json: proyectoCompleto({ titulo: "Ley consultada", origenUltimaCaptura: "demanda" }),
      },
    });
    verApp("/consultar");
    await llenar("010/2026S");
    expect(await screen.findByText("Ley consultada")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver la ficha completa/ })).toHaveAttribute(
      "href",
      `/proyectos/${ID1}`,
    );
    expect(screen.getByText(/Lo pedimos al portal ahora y lo guardamos/)).toBeInTheDocument();
    expect(llamadas[0]).toBe("POST /v1/proyectos/captura");
    expect(llamadas[1]).toBe("GET /v1/proyectos/captura/ej-1");
  });
  it("200: lo guardado sigue vigente y no se vuelve a pedir al portal", async () => {
    simularApi({
      "/proyectos/captura": { status: 200, json: proyecto() },
      [`/proyectos/${ID1}`]: { json: proyectoCompleto({ titulo: "Ya guardada" }) },
    });
    verApp("/consultar");
    await llenar("010/2026S");
    expect(await screen.findByText("Ya guardada")).toBeInTheDocument();
    expect(screen.getByText(/Ya lo teníamos guardado y es reciente/)).toBeInTheDocument();
  });
  it("la captura fallida muestra el mensaje público del servidor", async () => {
    simularApi({
      "/proyectos/captura/ej-2": {
        json: {
          ejecucionId: "ej-2",
          estado: "fallida",
          proyectoId: null,
          iniciadaAt: null,
          finalizadaAt: null,
          mensaje: "El portal no tiene un proyecto con ese número y periodo legislativo.",
        },
      },
      "/proyectos/captura": {
        status: 202,
        json: {
          ejecucionId: "ej-2",
          estado: "en_cola",
          proyectoId: null,
          iniciadaAt: null,
          finalizadaAt: null,
          mensaje: null,
        },
      },
    });
    verApp("/consultar");
    await llenar("999/2026S");
    expect(await screen.findByRole("alert")).toHaveTextContent("El portal no tiene un proyecto");
  });
  it("503 y 429 se explican con acciones posibles", async () => {
    for (const [status, texto, headers] of [
      [503, "Hay demasiadas capturas en curso. Intenta en unos segundos.", { "Retry-After": "10" }],
      [429, "Espera 15 segundos", { "Retry-After": "15" }],
    ] as const) {
      simularApi({
        "/proyectos/captura": { status, json: { status, title: "x", detail: texto }, headers },
      });
      const { unmount } = verApp("/consultar");
      await llenar("1/2026S");
      expect(await screen.findByRole("alert")).toHaveTextContent(texto);
      unmount();
    }
  });
});

describe("agenda y estado de datos", () => {
  it("agrupa las sesiones por día de Bogotá y enlaza los proyectos por su número", async () => {
    simularApi({
      "/agenda/sesiones": {
        json: [
          {
            id: "s1",
            tipo: "plenaria",
            corporacion: "senado",
            comision: null,
            fechaHora: "2026-10-15T09:00:00-05:00",
            ordenDelDiaUrl: null,
            proyectoIds: [ID1],
          },
        ],
      },
      [`/proyectos/${ID1}`]: { json: proyectoCompleto() },
    });
    verApp("/agenda");
    expect(
      await screen.findByRole("heading", { level: 2, name: /15 de octubre de 2026/ }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "010/2026S" })).toHaveAttribute(
      "href",
      `/proyectos/${ID1}`,
    );
    expect(screen.getByText(/Sesión plenaria/)).toBeInTheDocument();
  });
  it("estado de los datos muestra la última revisión de cada portal", async () => {
    simularApi({
      "/estado-datos": {
        json: {
          fuentes: [
            {
              fuente: "camara",
              ultimaEjecucionAt: "2026-10-14T07:00:00-05:00",
              estado: "completada",
              proyectosEnBase: 1234,
              ultimaCapturaAt: "2026-10-14T07:00:00-05:00",
            },
          ],
          ultimoResumenDiario: "2026-10-14",
        },
      },
    });
    verApp("/estado-de-los-datos");
    expect(await screen.findByText("Completada")).toBeInTheDocument();
    expect(screen.getByText(/1\.?234/)).toBeInTheDocument();
  });
  it("la descarga de datos abiertos explica un 403", async () => {
    simularApi({
      "/estado-datos": { json: { fuentes: [], ultimoResumenDiario: null } },
      "/proyectos/export": { status: 403, json: { status: 403, title: "x", detail: "x" } },
    });
    verApp("/estado-de-los-datos");
    await userEvent.click(await screen.findByRole("button", { name: /Descargar datos abiertos/ }));
    expect(await screen.findByRole("status")).toHaveTextContent("todavía no está habilitada");
  });
});
```

## `src/index.css`

```css
@import "@fontsource/atkinson-hyperlegible-next/400.css";
@import "@fontsource/atkinson-hyperlegible-next/500.css";
@import "@fontsource/atkinson-hyperlegible-next/700.css";
@import "@fontsource-variable/literata/wght.css";
@import "@fontsource-variable/literata/wght-italic.css";
@import "tailwindcss";

/* Paleta: papel frío, tinta azul-verdosa y un color por cámara (el color siempre va con texto: no es el único canal). */
@theme {
  --color-papel: #f2f4f3;
  --color-hoja: #fbfcfb;
  --color-tinta: #14232e;
  --color-tinta-suave: #475862;
  --color-regla: #c9d2cf;
  --color-regla-fuerte: #8a9a96;
  --color-senado: #3b3c8f;
  --color-senado-fondo: #e6e6f5;
  --color-camara: #0b6454;
  --color-camara-fondo: #dcf0ea;
  --color-tramite: #9a4a06;
  --color-tramite-fondo: #fbead7;
  --color-alerta: #a12b2b;
  --color-alerta-fondo: #f8e3e1;

  --font-sans: "Atkinson Hyperlegible Next", ui-sans-serif, system-ui, sans-serif;
  --font-serif: "Literata Variable", Georgia, serif;
}

@layer base {
  html {
    background: var(--color-papel);
    color: var(--color-tinta);
    font-family: var(--font-sans);
    font-size: 100%;
    -webkit-text-size-adjust: 100%;
  }
  body {
    margin: 0;
    min-height: 100dvh;
    line-height: 1.55;
    background: var(--color-papel);
  }
  h1,
  h2,
  h3 {
    line-height: 1.2;
    text-wrap: balance;
  }
  a {
    color: inherit;
    text-underline-offset: 0.2em;
    text-decoration-thickness: 1px;
  }
  :focus-visible {
    outline: 3px solid var(--color-tramite);
    outline-offset: 2px;
    border-radius: 2px;
  }
  ::selection {
    background: #bfd9d2;
  }
  .tabular {
    font-variant-numeric: tabular-nums;
  }
  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
}

@layer components {
  .titulo-ley {
    font-family: var(--font-serif);
    font-weight: 520;
    letter-spacing: -0.005em;
  }
  .prosa {
    font-family: var(--font-serif);
    line-height: 1.7;
    max-width: 66ch;
  }
  .prosa h2 {
    font-family: var(--font-sans);
    font-size: 1.15rem;
    font-weight: 700;
    margin: 2rem 0 0.5rem;
  }
  .prosa p,
  .prosa ul {
    margin: 0.75rem 0;
  }
  .prosa ul {
    padding-left: 1.25rem;
    list-style: disc;
  }
  .campo {
    width: 100%;
    background: var(--color-hoja);
    color: var(--color-tinta);
    border: 1.5px solid var(--color-regla-fuerte);
    border-radius: 3px;
    padding: 0.55rem 0.7rem;
    min-height: 2.75rem;
    font: inherit;
  }
  .campo:hover {
    border-color: var(--color-tinta);
  }
  .boton {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    padding: 0.5rem 1.1rem;
    border-radius: 3px;
    border: 1.5px solid var(--color-tinta);
    background: var(--color-tinta);
    color: var(--color-papel);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    text-decoration: none;
  }
  .boton:hover {
    background: #0b161e;
  }
  .boton[disabled],
  .boton[aria-disabled="true"] {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .boton-suave {
    background: transparent;
    color: var(--color-tinta);
  }
  .boton-suave:hover {
    background: #e2e8e6;
  }
}

/* Entrada única: la lista de resultados aparece una vez, cuando llegan los datos. */
@keyframes aparece {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
.aparece {
  animation: aparece 220ms ease-out both;
}
```

## `src/main.tsx`

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
```

## `src/api/client.ts`

```ts
import type {
  Comision,
  Documento,
  EstadoCaptura,
  EstadoDatos,
  EstadoProyecto,
  FiltrosBusqueda,
  Hito,
  Pagina,
  Proyecto,
  ProyectoResumen,
  RespuestaCaptura,
  Sesion,
  SolicitudCaptura,
} from "./types";

const BASE: string = (import.meta.env.VITE_API_BASE as string | undefined) ?? "/v1";

export class ApiError extends Error {
  status: number;
  retryAfter: number | null;
  constructor(status: number, message: string, retryAfter: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

/** Mensaje para la persona usuaria: qué pasó y qué hacer (nunca el texto técnico del servidor). */
export function mensajeError(e: unknown): string {
  if (e instanceof ApiError) {
    switch (e.status) {
      case 0:
        return "No hay conexión con el servicio. Revisa tu internet e inténtalo de nuevo.";
      case 403:
        return "Esta descarga todavía no está habilitada para esa fuente. Se habilita cuando se registran sus condiciones de uso.";
      case 404:
        return e.message || "No encontramos lo que buscabas.";
      case 422:
        return "Alguno de los filtros no es válido. Revísalos e inténtalo de nuevo.";
      case 429:
        return e.retryAfter
          ? `Hiciste muchas consultas seguidas. Espera ${e.retryAfter} segundos e inténtalo de nuevo.`
          : "Hiciste muchas consultas seguidas. Espera un momento e inténtalo de nuevo.";
      case 502:
        return "El portal del Congreso no respondió. Inténtalo más tarde.";
      case 503:
        return e.message || "El servicio está ocupado. Inténtalo en unos segundos.";
      default:
        return "Algo falló de nuestro lado. Inténtalo de nuevo en unos minutos.";
    }
  }
  return "Algo falló. Inténtalo de nuevo.";
}

function consulta(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === "" || v === null) continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

async function enviar(ruta: string, init?: RequestInit): Promise<Response> {
  let resp: Response;
  try {
    resp = await fetch(`${BASE}${ruta}`, {
      ...init,
      headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}) },
      credentials: "omit", // API anónima: nunca se envían cookies
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError(0, "sin conexión");
  }
  if (!resp.ok) {
    let detalle = "";
    try {
      // Errores en formato RFC 7807 (application/problem+json): el texto para la persona está en `detail`.
      const j = (await resp.json()) as { detail?: unknown };
      if (typeof j.detail === "string") detalle = j.detail;
    } catch {
      /* cuerpo no JSON */
    }
    const ra = Number(resp.headers.get("Retry-After"));
    throw new ApiError(resp.status, detalle, Number.isFinite(ra) && ra > 0 ? ra : null);
  }
  return resp;
}

async function pedir<T>(ruta: string, init?: RequestInit): Promise<T> {
  return (await (await enviar(ruta, init)).json()) as T;
}

export const api = {
  buscar: (f: FiltrosBusqueda, signal?: AbortSignal) =>
    pedir<Pagina<ProyectoResumen>>(`/proyectos${consulta({ ...f })}`, { signal }),
  detalle: (id: string, signal?: AbortSignal) => pedir<Proyecto>(`/proyectos/${id}`, { signal }),
  estado: (id: string, signal?: AbortSignal) => pedir<EstadoProyecto>(`/proyectos/${id}/estado`, { signal }),
  hitos: (id: string, signal?: AbortSignal) => pedir<Hito[]>(`/proyectos/${id}/hitos`, { signal }),
  documentos: (id: string, signal?: AbortSignal) =>
    pedir<Documento[]>(`/proyectos/${id}/documentos`, { signal }),
  agenda: (p: { desde?: string; hasta?: string; corporacion?: string }, signal?: AbortSignal) =>
    pedir<Sesion[]>(`/agenda/sesiones${consulta(p)}`, { signal }),
  comisiones: (signal?: AbortSignal) => pedir<Comision[]>(`/comisiones`, { signal }),
  estadoDatos: (signal?: AbortSignal) => pedir<EstadoDatos>(`/estado-datos`, { signal }),
  /** 200: el proyecto guardado sigue vigente. 202: se inició una captura; se consulta con `estadoCaptura`. */
  async capturar(entrada: SolicitudCaptura, signal?: AbortSignal): Promise<RespuestaCaptura> {
    const resp = await enviar(`/proyectos/captura`, {
      method: "POST",
      body: JSON.stringify(entrada),
      signal,
    });
    return resp.status === 200
      ? { vigente: true, proyecto: (await resp.json()) as ProyectoResumen }
      : { vigente: false, captura: (await resp.json()) as EstadoCaptura };
  },
  estadoCaptura: (ejecucionId: string, signal?: AbortSignal) =>
    pedir<EstadoCaptura>(`/proyectos/captura/${ejecucionId}`, { signal }),
  /** Exportación en formato abierto: solo JSON en la beta; 403 si la fuente aún no tiene condiciones registradas. */
  async exportar(ano?: number, corporacion?: string, signal?: AbortSignal): Promise<Blob> {
    const resp = await enviar(`/proyectos/export${consulta({ formato: "json", ano, corporacion })}`, {
      signal,
    });
    return resp.blob();
  },
  /** Enlace de descarga de la copia propia de un documento (se abre en otra pestaña). */
  urlDocumento: (descargaUrl: string) =>
    descargaUrl.startsWith("/") ? descargaUrl : `${BASE}/${descargaUrl}`,
};
```

## `src/api/types.ts`

```ts
// Contrato de la API /v1 (openapi.yaml 0.2.0; espejo de app/schemas.py del backend). Nombres en camelCase, ids uuid.
export type Corporacion = "senado" | "camara";
export type TipoProyecto = "proyecto_ley" | "proyecto_acto_legislativo";
export type OrigenCaptura = "programada" | "demanda";

export interface Pagina<T> {
  data: T[];
  meta: { pagina: number; tamanoPagina: number; total: number };
}

export interface ProyectoResumen {
  id: string;
  corporacionOrigen: Corporacion;
  tipo: TipoProyecto;
  numero: string;
  periodoLegislativo: string;
  titulo: string | null;
  fechaRadicacion: string | null;
  comision: string | null;
  etapa: string | null;
}

export interface Participante {
  nombre: string;
  tipo: string | null;
  bancada: string | null;
  rol: string;
}

export interface Proyecto extends ProyectoResumen {
  numeroCruzado: string | null;
  estadoActual: string | null;
  urlFuente: string | null;
  ultimaCapturaAt: string | null;
  origenUltimaCaptura: OrigenCaptura | null;
  participantes: Participante[];
}

export interface EstadoProyecto {
  proyectoId: string;
  estadoActual: string;
  etapa: string | null;
  ultimaCapturaAt: string | null;
  origenUltimaCaptura: OrigenCaptura | null;
}

export interface Documento {
  id: string;
  tipo: string;
  titulo: string | null;
  gacetaNumero: string | null;
  gacetaFecha: string | null;
  urlOrigen: string;
  urlDescarga: string | null;
  hashSha256: string | null;
  capturadoAt: string;
}

export interface Votacion {
  resultado: "aprobado" | "negado" | "otro";
  votosFavor: number | null;
  votosContra: number | null;
}

export interface Hito {
  id: string;
  tipo: string;
  fecha: string;
  corporacion: Corporacion | null;
  instancia: string | null;
  descripcion: string | null;
  documentoId: string | null;
  votacion: Votacion | null;
}

export interface Sesion {
  id: string;
  tipo: "comision" | "plenaria";
  corporacion: Corporacion;
  comision: string | null;
  fechaHora: string;
  ordenDelDiaUrl: string | null;
  proyectoIds: string[];
}

export interface SolicitudCaptura {
  corporacion: Corporacion;
  tipo: TipoProyecto;
  numero: string;
  periodoLegislativo: string;
}

export interface EstadoCaptura {
  ejecucionId: string;
  estado: "en_cola" | "en_curso" | "completada" | "fallida";
  proyectoId: string | null;
  iniciadaAt: string | null;
  finalizadaAt: string | null;
  mensaje: string | null;
}

/** Respuesta de POST /proyectos/captura: 200 con lo guardado y vigente, o 202 con el seguimiento de la captura. */
export type RespuestaCaptura =
  { vigente: true; proyecto: ProyectoResumen } | { vigente: false; captura: EstadoCaptura };

export interface FuenteEstado {
  fuente: Corporacion;
  ultimaEjecucionAt: string | null;
  estado: string | null;
  proyectosEnBase: number;
  ultimaCapturaAt: string | null;
}

export interface EstadoDatos {
  fuentes: FuenteEstado[];
  ultimoResumenDiario: string | null;
}

export interface Comision {
  id: number;
  corporacion: Corporacion;
  nombre: string;
  tipo: string;
}

export interface FiltrosBusqueda {
  q?: string;
  corporacion?: Corporacion;
  comisionId?: number;
  numero?: string;
  tipo?: TipoProyecto;
  radicadoDesde?: string;
  radicadoHasta?: string;
  pagina?: number;
  tamanoPagina?: number;
}
```

## `src/components/BotonSeguir.tsx`

```tsx
import { api } from "../api/client";
import type { ProyectoResumen } from "../api/types";
import { seguimiento, useSeguimiento } from "../lib/seguimiento";

type P = Pick<ProyectoResumen, "id" | "corporacionOrigen" | "tipo" | "numero" | "titulo">;

/**
 * `estadoActual` es el estado que se recuerda para avisar de cambios. Si la pantalla no lo tiene (la lista de
 * resultados solo trae la etapa), se consulta al seguir; si falla, la lista lo completa en la primera revisión.
 */
export function BotonSeguir({
  p,
  estadoActual,
  compacto = false,
}: {
  p: P;
  estadoActual?: string | null;
  compacto?: boolean;
}) {
  const lista = useSeguimiento();
  const siguiendo = lista.some((s) => s.id === p.id);

  async function alternar() {
    if (siguiendo) {
      seguimiento.quitar(p.id);
      return;
    }
    seguimiento.agregar(p, estadoActual ?? null);
    if (estadoActual === undefined) {
      try {
        seguimiento.marcarVisto(p.id, (await api.estado(p.id)).estadoActual);
      } catch {
        /* se completa en la primera revisión de «Mi seguimiento» */
      }
    }
  }

  return (
    <button
      type="button"
      aria-pressed={siguiendo}
      onClick={() => void alternar()}
      className={`boton ${siguiendo ? "" : "boton-suave"} ${compacto ? "!min-h-10 !px-3 text-sm" : ""}`}
    >
      {siguiendo ? "Siguiendo" : "Seguir"}
      <span className="sr-only">
        {" "}
        el proyecto {p.numero} del {p.corporacionOrigen === "senado" ? "Senado" : "la Cámara"}
      </span>
    </button>
  );
}
```

## `src/components/FilaProyecto.tsx`

```tsx
import { Link } from "react-router-dom";
import type { ProyectoResumen } from "../api/types";
import { etiquetaEtapa } from "../lib/estados";
import { fechaCorta, nombreTipo } from "../lib/format";
import { BotonSeguir } from "./BotonSeguir";
import { NumeroProyecto } from "./piezas";

/** Una fila de resultado: sin tarjetas; una regla separa cada proyecto y el título es el enlace. */
export function FilaProyecto({ p }: { p: ProyectoResumen }) {
  const titulo = p.titulo ?? "(sin título publicado)";
  return (
    <li className="border-t border-regla py-5 first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <NumeroProyecto p={p} />
        <span className="text-sm text-tinta-suave">{nombreTipo(p.tipo)}</span>
      </div>
      <h3 className="titulo-ley mt-2 max-w-[68ch] text-xl">
        <Link to={`/proyectos/${p.id}`} className="text-tinta hover:text-camara">
          {titulo}
        </Link>
      </h3>
      <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-tinta-suave">
        <div className="flex gap-1.5">
          <dt>Etapa:</dt>
          <dd className="font-medium text-tinta">{etiquetaEtapa(p.etapa)}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt>Comisión:</dt>
          <dd className="font-medium text-tinta">{p.comision ?? "Sin dato"}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt>Radicado:</dt>
          <dd className="tabular font-medium text-tinta">{fechaCorta(p.fechaRadicacion)}</dd>
        </div>
      </dl>
      <div className="mt-3">
        <BotonSeguir p={p} compacto />
      </div>
    </li>
  );
}
```

## `src/components/Layout.tsx`

```tsx
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect, useRef } from "react";
import { useSeguimiento } from "../lib/seguimiento";

function Marca() {
  return (
    <Link
      to="/"
      className="flex items-center gap-3 no-underline"
      aria-label="Operador Legislativo, ir al inicio"
    >
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="5" fill="var(--color-tinta)" />
        <rect x="7" y="7" width="4" height="18" fill="#9b9cea" />
        <rect x="14" y="7" width="4" height="18" fill="#f2f4f3" />
        <rect x="21" y="7" width="4" height="18" fill="#52c7ac" />
      </svg>
      <span className="text-lg font-bold leading-none tracking-tight">Operador Legislativo</span>
    </Link>
  );
}

const enlace = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center border-b-[3px] px-1 font-medium no-underline ${
    isActive
      ? "border-tinta font-bold"
      : "border-transparent text-tinta-suave hover:border-regla-fuerte hover:text-tinta"
  }`;

export function Layout() {
  const seguidos = useSeguimiento();
  const { pathname } = useLocation();
  const principal = useRef<HTMLElement>(null);
  const anterior = useRef(pathname);

  // Al cambiar de pantalla, el foco vuelve al contenido (lectores de pantalla y teclado).
  useEffect(() => {
    if (anterior.current === pathname) return; // carga inicial: el foco queda donde el navegador lo pone
    anterior.current = pathname;
    principal.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenido"
        className="absolute left-2 top-2 z-50 -translate-y-24 rounded bg-tinta px-4 py-2 font-bold text-papel focus:translate-y-0"
      >
        Saltar al contenido
      </a>
      <header className="border-b border-regla bg-hoja">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-1 px-4 pt-3 sm:px-6">
          <Marca />
          <nav aria-label="Principal" className="-mb-px flex flex-wrap gap-x-5">
            <NavLink to="/" end className={enlace}>
              Buscar
            </NavLink>
            <NavLink to="/seguimiento" className={enlace}>
              Mi seguimiento
              {seguidos.length > 0 && (
                <span className="tabular ml-1.5 text-tinta-suave">({seguidos.length})</span>
              )}
            </NavLink>
            <NavLink to="/agenda" className={enlace}>
              Agenda
            </NavLink>
            <NavLink to="/consultar" className={enlace}>
              Consultar por número
            </NavLink>
          </nav>
        </div>
      </header>

      <main
        id="contenido"
        ref={principal}
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:px-6"
      >
        <Outlet />
      </main>

      <footer className="border-t border-regla bg-hoja">
        <div className="mx-auto max-w-6xl space-y-3 px-4 py-6 text-sm text-tinta-suave sm:px-6">
          <p className="max-w-[70ch]" id="aviso-privacidad">
            No pedimos cuenta ni guardamos datos personales tuyos. Tu lista de seguimiento se guarda solo en
            este navegador. Para limitar el abuso, el servidor usa tu dirección IP durante las consultas.{" "}
            <Link to="/privacidad" className="font-medium text-tinta">
              Política de privacidad
            </Link>
          </p>
          <p className="max-w-[70ch]">
            Los datos vienen de los portales públicos del Senado y la Cámara de Representantes. La información
            oficial es la que publican esos portales.
          </p>
          <p>
            <Link to="/estado-de-los-datos" className="mr-5">
              Estado de los datos
            </Link>
            <Link to="/terminos" className="mr-5">
              Términos de uso
            </Link>
            <a href="/docs">Documentación de la API</a>
          </p>
        </div>
      </footer>
    </div>
  );
}
```

## `src/components/LineaDeTiempo.tsx`

```tsx
import type { Hito } from "../api/types";
import { etiquetaHito, RESULTADO } from "../lib/estados";
import { fechaCorta } from "../lib/format";

/**
 * Línea de tiempo (RF-CON-04): hitos que publica el portal, con la votación del debate cuando la hay.
 * El contrato 0.2.0 no expone el historial de cambios detectados: hoy solo se ven en el resumen diario.
 */
export function LineaDeTiempo({ hitos, corporacion }: { hitos: Hito[]; corporacion: string }) {
  const ordenados = [...hitos].sort((a, b) => b.fecha.localeCompare(a.fecha));

  if (ordenados.length === 0) {
    return (
      <p className="max-w-[60ch] text-tinta-suave">
        Todavía no hay hitos registrados para este proyecto. Aparecen cuando el portal los publica.
      </p>
    );
  }

  const color = corporacion === "senado" ? "var(--color-senado)" : "var(--color-camara)";
  const n = (x: number | null) => (x === null ? "—" : x.toLocaleString("es-CO"));
  return (
    <ol className="relative ml-2 border-l-2 pl-6" style={{ borderColor: color }}>
      {ordenados.map((h) => (
        <li key={h.id} className="relative pb-6 last:pb-0">
          <span
            aria-hidden="true"
            className="absolute -left-[calc(1.5rem+7px)] top-1.5 h-3 w-3 rounded-full border-2"
            style={{ borderColor: color, background: color }}
          />
          <p className="tabular text-sm font-bold" style={{ color }}>
            {fechaCorta(h.fecha)}
            <span className="ml-2 font-normal text-tinta-suave">Hito publicado por el portal</span>
          </p>
          <p className="mt-0.5 max-w-[68ch]">
            <strong>{etiquetaHito(h.tipo)}.</strong>
            {h.instancia && <> {h.instancia}.</>}
            {h.descripcion && <> {h.descripcion}</>}
          </p>
          {h.votacion && (
            <p className="tabular mt-0.5 text-sm">
              Votación: <strong>{RESULTADO[h.votacion.resultado] ?? h.votacion.resultado}</strong>
              {(h.votacion.votosFavor !== null || h.votacion.votosContra !== null) && (
                <>
                  {" "}
                  — {n(h.votacion.votosFavor)} a favor, {n(h.votacion.votosContra)} en contra
                </>
              )}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
```

## `src/components/Paginacion.tsx`

```tsx
export function Paginacion({
  total,
  limit,
  offset,
  onCambiar,
}: {
  total: number;
  limit: number;
  offset: number;
  onCambiar: (offset: number) => void;
}) {
  if (total <= limit) return null;
  const pagina = Math.floor(offset / limit) + 1;
  const paginas = Math.ceil(total / limit);
  return (
    <nav aria-label="Paginación de resultados" className="mt-6 flex flex-wrap items-center gap-4">
      <button
        type="button"
        className="boton boton-suave"
        disabled={offset === 0}
        onClick={() => onCambiar(Math.max(0, offset - limit))}
      >
        Anterior
      </button>
      <span className="tabular text-tinta-suave" aria-live="polite">
        Página {pagina} de {paginas}
      </span>
      <button
        type="button"
        className="boton boton-suave"
        disabled={offset + limit >= total}
        onClick={() => onCambiar(offset + limit)}
      >
        Siguiente
      </button>
    </nav>
  );
}
```

## `src/components/piezas.tsx`

```tsx
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ApiError, mensajeError } from "../api/client";
import { fechaHoraBogota, nombreCamara, siglaTipo } from "../lib/format";
import type { OrigenCaptura } from "../api/types";

/** Etiqueta del número: la barra de color indica la cámara, pero el nombre va siempre escrito. */
export function NumeroProyecto({ p }: { p: { corporacionOrigen: string; numero: string; tipo: string } }) {
  const senado = p.corporacionOrigen === "senado";
  return (
    <span
      className={`tabular inline-flex items-stretch overflow-hidden rounded-[3px] border text-sm font-bold ${
        senado ? "border-senado bg-senado-fondo text-senado" : "border-camara bg-camara-fondo text-camara"
      }`}
    >
      <span className={`px-2 py-0.5 text-papel ${senado ? "bg-senado" : "bg-camara"}`}>
        {nombreCamara(p.corporacionOrigen)}
      </span>
      <span className="px-2 py-0.5">
        {siglaTipo(p.tipo)} {p.numero}
      </span>
    </span>
  );
}

/** P-07: toda pantalla con datos del portal dice cuándo se capturaron. */
export function Captura({
  iso,
  origen,
  etiqueta = "Datos del portal capturados",
}: {
  iso: string | null;
  origen?: OrigenCaptura | null;
  etiqueta?: string;
}) {
  return (
    <p className="text-sm text-tinta-suave">
      {iso ? (
        <>
          {etiqueta} el <time dateTime={iso}>{fechaHoraBogota(iso)}</time> (hora de Bogotá)
          {origen === "demanda" ? ", por una consulta puntual al portal" : ""}.
        </>
      ) : (
        "Todavía no hay fecha de captura para este dato."
      )}
    </p>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <p role="status" className="py-10 text-tinta-suave">
      {texto}
    </p>
  );
}

export function ErrorPanel({ error, onReintentar }: { error: unknown; onReintentar?: () => void }) {
  const e = error instanceof ApiError ? error : null;
  return (
    <div role="alert" className="my-6 border-l-4 border-alerta bg-alerta-fondo px-4 py-3">
      <p className="font-bold text-alerta">No pudimos completar la consulta</p>
      <p className="mt-1">{mensajeError(error)}</p>
      {onReintentar && e?.status !== 404 && (
        <button type="button" className="boton boton-suave mt-3" onClick={onReintentar}>
          Intentar de nuevo
        </button>
      )}
    </div>
  );
}

export function Vacio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="my-8 border-y border-regla py-8">
      <p className="text-lg font-bold">{titulo}</p>
      {children && <div className="mt-2 max-w-[60ch] text-tinta-suave">{children}</div>}
    </div>
  );
}

export function EnlaceProyecto({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Link to={`/proyectos/${id}`} className="text-tinta">
      {children}
    </Link>
  );
}

export function Titulo({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-3xl font-bold tracking-tight">{children}</h1>
      {sub && <p className="mt-2 max-w-[65ch] text-tinta-suave">{sub}</p>}
    </div>
  );
}
```

## `src/lib/estados.ts`

```ts
/**
 * Etiquetas PROVISIONALES de la etapa (pregunta P-01 abierta). El backend guarda en `etapa` el código que deduce el
 * scraper (ver scrapers/config/*.yaml); cuando no se conoce, se muestra tal cual lo publica el portal.
 */
const ETAPAS: Record<string, string> = {
  radicado: "Radicado",
  primer_debate: "En primer debate",
  aprobado_primer_debate: "Aprobado en primer debate",
  segundo_debate: "En segundo debate",
  aprobado_plenaria: "Aprobado en plenaria",
  conciliacion: "En conciliación",
  sancionado: "Sancionado",
  archivado: "Archivado",
  retirado: "Retirado",
};

export function etiquetaEtapa(etapa: string | null | undefined): string {
  if (!etapa) return "Sin dato";
  return ETAPAS[etapa] ?? etapa;
}

const HITOS: Record<string, string> = {
  radicacion: "Radicación",
  publicacion_gaceta: "Publicación en la Gaceta",
  reparto: "Reparto a comisión",
  ponencia_primer_debate: "Ponencia para primer debate",
  aprobacion_comision: "Aprobación en comisión",
  ponencia_segundo_debate: "Ponencia para segundo debate",
  aprobacion_plenaria: "Aprobación en plenaria",
  conciliacion: "Conciliación",
  sancion: "Sanción",
  archivo: "Archivo",
  otro: "Otro hito",
};

export const etiquetaHito = (tipo: string): string => HITOS[tipo] ?? tipo;

const DOCUMENTOS: Record<string, string> = {
  texto_radicado: "Texto radicado",
  ficha_tecnica_ley: "Ficha técnica",
  ficha_tecnica_acto_legislativo: "Ficha técnica",
  gaceta_congreso: "Gaceta del Congreso",
  informe_legislativo_senado: "Informe legislativo",
};

export const etiquetaDocumento = (tipo: string): string => DOCUMENTOS[tipo] ?? tipo;

export const RESULTADO: Record<string, string> = {
  aprobado: "Aprobado",
  negado: "Negado",
  otro: "Otro resultado",
};
```

## `src/lib/format.ts`

```ts
const ZONA = "America/Bogota";

/** Fecha 'AAAA-MM-DD' sin que la zona horaria la corra un día. */
function fechaLocal(iso: string): Date {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1, d ?? 1, 12));
}

export function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return "Sin fecha";
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })
    .format(fechaLocal(iso))
    .replace(".", "");
}

export function fechaLarga(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(fechaLocal(iso));
}

export function horaBogota(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: ZONA,
  })
    .format(new Date(iso))
    .replace(/\s/g, " ");
}

export function fechaHoraBogota(iso: string | null | undefined): string {
  if (!iso) return "Sin dato";
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: ZONA,
  }).format(d);
  return `${f.replace(".", "")}, ${horaBogota(iso)}`;
}

/** 'hace 5 minutos', 'hace 3 horas', 'hace 2 días' respecto de `ahora`. */
export function haceCuanto(iso: string, ahora: Date = new Date()): string {
  const seg = Math.max(0, Math.round((ahora.getTime() - new Date(iso).getTime()) / 1000));
  if (seg < 60) return "hace un momento";
  const min = Math.round(seg / 60);
  if (min < 60) return `hace ${min} ${min === 1 ? "minuto" : "minutos"}`;
  const h = Math.round(min / 60);
  if (h < 48) return `hace ${h} ${h === 1 ? "hora" : "horas"}`;
  const dias = Math.round(h / 24);
  return `hace ${dias} días`;
}

/** Clave 'AAAA-MM-DD' en hora de Bogotá, para agrupar la agenda por día. */
export function diaBogota(iso: string): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
  return partes;
}

export function hoyBogota(): string {
  return diaBogota(new Date().toISOString());
}

export function sumarDias(isoDia: string, dias: number): string {
  const d = fechaLocal(isoDia);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export const nombreCamara = (c: string): string =>
  c === "senado" ? "Senado" : c === "camara" ? "Cámara" : c;

export const nombreTipo = (t: string): string =>
  t === "proyecto_acto_legislativo" ? "Acto legislativo" : t === "proyecto_ley" ? "Proyecto de ley" : t;

export const siglaTipo = (t: string): string => (t === "proyecto_acto_legislativo" ? "AL" : "PL");

/** Legislatura vigente a partir de una fecha: empieza el 20 de julio. Devuelve 'AAAA-AAAA'. */
export function legislaturaDe(isoDia: string): string {
  const [a, m, d] = isoDia.slice(0, 10).split("-").map(Number);
  const inicio = (m ?? 1) > 7 || (m === 7 && (d ?? 1) >= 20) ? (a ?? 1970) : (a ?? 1970) - 1;
  return `${inicio}-${inicio + 1}`;
}
```

## `src/lib/lib.test.ts`

```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, mensajeError } from "../api/client";
import { diaBogota, fechaCorta, haceCuanto, legislaturaDe, sumarDias } from "./format";
import { reiniciarMemoria, seguimiento } from "./seguimiento";

const ID = "0b6f1d2e-5a3c-4c6e-9d8a-1f2e3d4c5b6a";
const p = {
  id: ID,
  corporacionOrigen: "senado" as const,
  tipo: "proyecto_ley" as const,
  numero: "1/2026S",
  titulo: "T",
};

describe("formato", () => {
  it("no corre la fecha un día por la zona horaria", () => {
    expect(fechaCorta("2026-09-24")).toBe("24 de sept de 2026");
    expect(fechaCorta(null)).toBe("Sin fecha");
  });
  it("agrupa por día de Bogotá, no de UTC", () => {
    expect(diaBogota("2026-10-15T03:30:00Z")).toBe("2026-10-14"); // 10:30 p. m. del 14 en Bogotá
    expect(sumarDias("2026-10-30", 3)).toBe("2026-11-02");
  });
  it("deduce la legislatura: empieza el 20 de julio", () => {
    expect(legislaturaDe("2026-10-14")).toBe("2026-2027");
    expect(legislaturaDe("2027-03-01")).toBe("2026-2027");
    expect(legislaturaDe("2026-07-19")).toBe("2025-2026");
    expect(legislaturaDe("2026-07-20")).toBe("2026-2027");
  });
  it("dice hace cuánto", () => {
    const ahora = new Date("2026-10-14T12:00:00Z");
    expect(haceCuanto("2026-10-14T11:59:30Z", ahora)).toBe("hace un momento");
    expect(haceCuanto("2026-10-14T11:00:00Z", ahora)).toBe("hace 1 hora");
    expect(haceCuanto("2026-10-10T12:00:00Z", ahora)).toBe("hace 4 días");
  });
});

describe("mensajes de error", () => {
  it("429 con Retry-After dice cuántos segundos esperar", () => {
    expect(mensajeError(new ApiError(429, "", 12))).toContain("12 segundos");
    expect(mensajeError(new ApiError(429, ""))).toContain("Espera un momento");
  });
  it("no muestra texto técnico del servidor en errores 500", () => {
    expect(mensajeError(new ApiError(500, "Traceback ..."))).not.toContain("Traceback");
  });
  it("distingue sin conexión, portal caído y ocupado", () => {
    expect(mensajeError(new ApiError(0, ""))).toContain("conexión");
    expect(mensajeError(new ApiError(502, ""))).toContain("portal");
    expect(mensajeError(new ApiError(503, "Hay demasiadas capturas en curso."))).toContain(
      "demasiadas capturas",
    );
  });
});

describe("cliente", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("no envía cookies y arma la consulta sin parámetros vacíos", async () => {
    const f = vi.fn(
      async () => new Response(JSON.stringify({ data: [], meta: { pagina: 1, tamanoPagina: 20, total: 0 } })),
    );
    vi.stubGlobal("fetch", f);
    await api.buscar({
      q: "salud",
      corporacion: "senado",
      numero: "",
      comisionId: 3,
      pagina: 1,
      tamanoPagina: 20,
    });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/v1/proyectos?q=salud&corporacion=senado&comisionId=3&pagina=1&tamanoPagina=20");
    expect(init.credentials).toBe("omit");
  });
  it("convierte un 429 en ApiError con retryAfter", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ detail: "x" }), { status: 429, headers: { "Retry-After": "30" } }),
      ),
    );
    await expect(api.estadoDatos()).rejects.toMatchObject({ status: 429, retryAfter: 30 });
  });
  it("lee el detalle de un problema RFC 7807 y distingue 200 de 202 en la captura", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ type: "about:blank", title: "t", status: 404, detail: "No existe." }),
            {
              status: 404,
              headers: { "Content-Type": "application/problem+json" },
            },
          ),
      ),
    );
    await expect(api.detalle(ID)).rejects.toMatchObject({ status: 404, message: "No existe." });
    const solicitud = {
      corporacion: "senado" as const,
      tipo: "proyecto_ley" as const,
      numero: "1/2026",
      periodoLegislativo: "2026-2027",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ id: ID }), { status: 200 })),
    );
    expect(await api.capturar(solicitud)).toMatchObject({ vigente: true });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ ejecucionId: "e" }), { status: 202 })),
    );
    expect(await api.capturar(solicitud)).toMatchObject({ vigente: false });
  });
  it("una red caída es status 0", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("fallo"))),
    );
    await expect(api.estadoDatos()).rejects.toMatchObject({ status: 0 });
  });
});

describe("seguimiento local", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    reiniciarMemoria();
  });
  it("agrega, no duplica y quita", () => {
    reiniciarMemoria();
    seguimiento.agregar(p, "Radicado");
    seguimiento.agregar(p, "Radicado");
    expect(seguimiento.lista()).toHaveLength(1);
    expect(seguimiento.esta(ID)).toBe(true);
    seguimiento.quitar(ID);
    expect(seguimiento.lista()).toHaveLength(0);
  });
  it("sobrevive a recargar la página (lee de localStorage)", () => {
    reiniciarMemoria();
    seguimiento.agregar(p, "Radicado");
    reiniciarMemoria();
    expect(seguimiento.lista()[0]?.numero).toBe("1/2026S");
  });
  it("ignora datos corruptos del almacenamiento", () => {
    localStorage.setItem("ol.seguimiento.v2", '[{"id":"x"},{"basura":1}]');
    reiniciarMemoria();
    expect(seguimiento.lista()).toEqual([]);
  });
  it("funciona en memoria si el almacenamiento falla", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    reiniciarMemoria();
    expect(() => seguimiento.agregar(p, "Radicado")).not.toThrow();
    expect(seguimiento.esta(ID)).toBe(true);
  });
  it("recuerda el estado visto y lo actualiza", () => {
    reiniciarMemoria();
    seguimiento.agregar(p, "Radicado");
    expect(seguimiento.lista()[0]?.estadoVisto).toBe("Radicado");
    seguimiento.marcarVisto(ID, "Aprobado");
    expect(seguimiento.lista()[0]?.estadoVisto).toBe("Aprobado");
  });
  it("exporta e importa sin duplicar", () => {
    reiniciarMemoria();
    seguimiento.agregar(p, "Radicado");
    const texto = seguimiento.exportar();
    seguimiento.quitar(ID);
    expect(seguimiento.importar(texto)).toBe(1);
    expect(seguimiento.importar(texto)).toBe(0);
    expect(() => seguimiento.importar("no es json")).toThrow(/JSON/);
    expect(() => seguimiento.importar('{"otra":1}')).toThrow(/lista de seguimiento/);
  });
});
```

## `src/lib/seguimiento.ts`

```ts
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
```

## `src/lib/useApi.ts`

```ts
import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiError } from "../api/client";

export interface Resultado<T> {
  datos: T | null;
  error: ApiError | Error | null;
  cargando: boolean;
  recargar: () => void;
}

interface Estado<T> {
  clave: string;
  datos: T | null;
  error: ApiError | Error | null;
}

/**
 * Ejecuta `fn` cuando cambia `clave` y cancela la solicitud anterior. Mientras llega la nueva respuesta se
 * conservan los datos anteriores (`cargando` es verdadero), para que la pantalla no parpadee.
 */
export function useApi<T>(fn: (signal: AbortSignal) => Promise<T>, clave: string): Resultado<T> {
  const [version, setVersion] = useState(0);
  const claveCompleta = `${clave}#${version}`;
  const [estado, setEstado] = useState<Estado<T>>({ clave: "", datos: null, error: null });
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => {
    const ctl = new AbortController();
    fnRef.current(ctl.signal).then(
      (d) => {
        if (!ctl.signal.aborted) setEstado({ clave: claveCompleta, datos: d, error: null });
      },
      (e: unknown) => {
        if (ctl.signal.aborted) return;
        setEstado((anterior) => ({
          clave: claveCompleta,
          datos: anterior.datos,
          error: e instanceof Error ? e : new Error(String(e)),
        }));
      },
    );
    return () => ctl.abort();
  }, [claveCompleta]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  const alDia = estado.clave === claveCompleta;
  return { datos: estado.datos, error: alDia ? estado.error : null, cargando: !alDia, recargar };
}
```

## `src/pages/AgendaPage.tsx`

```tsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Sesion } from "../api/types";
import { Cargando, ErrorPanel, Titulo, Vacio } from "../components/piezas";
import { diaBogota, fechaLarga, hoyBogota, horaBogota, nombreCamara, sumarDias } from "../lib/format";
import { useApi } from "../lib/useApi";

function agrupar(sesiones: Sesion[]): [string, Sesion[]][] {
  const mapa = new Map<string, Sesion[]>();
  for (const s of sesiones) {
    const d = diaBogota(s.fechaHora);
    mapa.set(d, [...(mapa.get(d) ?? []), s]);
  }
  return [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b));
}

export function AgendaPage() {
  const hoy = hoyBogota();
  const [desde, setDesde] = useState(hoy);
  const [camara, setCamara] = useState("");
  const hasta = sumarDias(desde, 30);
  const res = useApi(
    (s) => api.agenda({ desde, hasta, corporacion: camara || undefined }, s),
    `${desde}|${camara}`,
  );

  // El contrato solo entrega los ids de los proyectos del orden del día: se consulta el número de cada uno.
  const ids = [...new Set((res.datos ?? []).flatMap((s) => s.proyectoIds))].slice(0, 40);
  const numerosRes = useApi(async (signal) => {
    const out: Record<string, string> = {};
    await Promise.all(
      ids.map(async (id) => {
        try {
          out[id] = (await api.detalle(id, signal)).numero;
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") throw e;
        }
      }),
    );
    return out;
  }, ids.join(","));
  const numeros = numerosRes.datos ?? {};

  return (
    <>
      <Titulo sub="Sesiones de comisiones y plenarias de los próximos 30 días a partir de la fecha elegida, con los proyectos del orden del día cuando el portal los publica.">
        Agenda de sesiones
      </Titulo>

      <form className="mb-8 flex flex-wrap items-end gap-4" onSubmit={(e) => e.preventDefault()}>
        <div>
          <label htmlFor="desde" className="mb-1 block text-sm font-bold">
            Desde
          </label>
          <input
            id="desde"
            type="date"
            className="campo"
            value={desde}
            onChange={(e) => e.target.value && setDesde(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="cam" className="mb-1 block text-sm font-bold">
            Cámara
          </label>
          <select id="cam" className="campo" value={camara} onChange={(e) => setCamara(e.target.value)}>
            <option value="">Senado y Cámara</option>
            <option value="senado">Senado</option>
            <option value="camara">Cámara de Representantes</option>
          </select>
        </div>
      </form>

      {res.cargando && !res.datos && <Cargando texto="Cargando la agenda…" />}
      {res.error && <ErrorPanel error={res.error} onReintentar={res.recargar} />}
      {res.datos &&
        !res.error &&
        (res.datos.length === 0 ? (
          <Vacio titulo="No hay sesiones registradas en este período.">
            <p>Prueba con otra fecha. La agenda solo muestra lo que el portal publica con anticipación.</p>
          </Vacio>
        ) : (
          <div className="aparece">
            {agrupar(res.datos).map(([dia, sesiones]) => (
              <section key={dia} aria-labelledby={`d-${dia}`} className="mb-8">
                <h2
                  id={`d-${dia}`}
                  className="mb-2 border-b-2 border-tinta pb-1 text-lg font-bold capitalize"
                >
                  {fechaLarga(dia)}
                </h2>
                <ul>
                  {sesiones.map((s) => (
                    <li
                      key={s.id}
                      className="grid gap-x-6 gap-y-1 border-t border-regla py-3 first:border-t-0 sm:grid-cols-[7rem_1fr]"
                    >
                      <p className="tabular font-bold">{horaBogota(s.fechaHora)}</p>
                      <div>
                        <p>
                          <span
                            className={`font-bold ${s.corporacion === "senado" ? "text-senado" : "text-camara"}`}
                          >
                            {nombreCamara(s.corporacion)}:
                          </span>{" "}
                          {s.tipo === "plenaria" ? "Sesión plenaria" : "Sesión de comisión"}
                          {s.comision && <>, {s.comision}</>}
                        </p>
                        {s.proyectoIds.length > 0 && (
                          <p className="mt-1 text-sm">
                            <span className="text-tinta-suave">Proyectos: </span>
                            {s.proyectoIds.map((id, i) => (
                              <span key={id}>
                                {i > 0 && ", "}
                                <Link to={`/proyectos/${id}`}>{numeros[id] ?? "Ver proyecto"}</Link>
                              </span>
                            ))}
                          </p>
                        )}
                        {s.ordenDelDiaUrl && (
                          <a
                            className="text-sm"
                            href={s.ordenDelDiaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Orden del día<span className="sr-only"> (se abre en otra pestaña)</span>
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ))}
    </>
  );
}
```

## `src/pages/BuscarPage.tsx`

```tsx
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
```

## `src/pages/ConsultarPage.tsx`

```tsx
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Corporacion, Proyecto, TipoProyecto } from "../api/types";
import { Cargando, ErrorPanel, NumeroProyecto, Titulo } from "../components/piezas";
import { etiquetaEtapa } from "../lib/estados";
import { fechaCorta, haceCuanto, hoyBogota, legislaturaDe } from "../lib/format";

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

      <form onSubmit={consultar} className="grid max-w-xl gap-5">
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
          <select
            id="tipo"
            className="campo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as TipoProyecto)}
          >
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
            Años de la legislatura, con guion. La que empezó el 20 de julio es la {legislaturaDe(hoyBogota())}
            .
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
          <div role="alert" className="my-6 border-l-4 border-alerta bg-alerta-fondo px-4 py-3">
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
    <section aria-labelledby="resultado" className="aparece max-w-3xl border-t-2 border-tinta pt-5">
      <h2 id="resultado" className="sr-only">
        Resultado de la consulta
      </h2>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <NumeroProyecto p={p} />
      </div>
      <p className="titulo-ley mt-3 text-2xl">{p.titulo ?? "(sin título publicado)"}</p>
      <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-tinta-suave">Estado</dt>
          <dd className="font-medium">{p.estadoActual ?? etiquetaEtapa(p.etapa)}</dd>
        </div>
        <div>
          <dt className="text-sm text-tinta-suave">Comisión</dt>
          <dd className="font-medium">{p.comision ?? "Sin dato"}</dd>
        </div>
        <div>
          <dt className="text-sm text-tinta-suave">Radicado</dt>
          <dd className="tabular font-medium">{fechaCorta(p.fechaRadicacion)}</dd>
        </div>
        <div>
          <dt className="text-sm text-tinta-suave">Autores</dt>
          <dd className="font-medium">{autores.length ? autores.join("; ") : "Sin dato"}</dd>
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
```

## `src/pages/DetallePage.tsx`

```tsx
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { Hito } from "../api/types";
import { BotonSeguir } from "../components/BotonSeguir";
import { LineaDeTiempo } from "../components/LineaDeTiempo";
import { Captura, Cargando, ErrorPanel, NumeroProyecto } from "../components/piezas";
import { etiquetaDocumento, etiquetaEtapa, etiquetaHito, RESULTADO } from "../lib/estados";
import { fechaCorta, nombreTipo } from "../lib/format";
import { useApi } from "../lib/useApi";

function Dato({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-tinta-suave">{titulo}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

function TablaVotaciones({ hitos }: { hitos: Hito[] }) {
  const n = (x: number | null) => (x === null ? "—" : x.toLocaleString("es-CO"));
  return (
    <div className="overflow-x-auto">
      <table className="tabular w-full min-w-[30rem] border-collapse text-left">
        <caption className="sr-only">Votaciones del proyecto</caption>
        <thead>
          <tr className="border-b-2 border-tinta text-sm">
            <th scope="col" className="py-2 pr-4 font-bold">
              Debate
            </th>
            <th scope="col" className="py-2 pr-4 font-bold">
              Fecha
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-bold">
              A favor
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-bold">
              En contra
            </th>
            <th scope="col" className="py-2 font-bold">
              Resultado
            </th>
          </tr>
        </thead>
        <tbody>
          {hitos.map((h) => (
            <tr key={h.id} className="border-b border-regla">
              <th scope="row" className="py-2 pr-4 font-medium">
                {h.instancia ?? etiquetaHito(h.tipo)}
              </th>
              <td className="py-2 pr-4">{fechaCorta(h.fecha)}</td>
              <td className="py-2 pr-4 text-right">{n(h.votacion?.votosFavor ?? null)}</td>
              <td className="py-2 pr-4 text-right">{n(h.votacion?.votosContra ?? null)}</td>
              <td className="py-2">
                {h.votacion ? (RESULTADO[h.votacion.resultado] ?? h.votacion.resultado) : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DetallePage() {
  const { id = "" } = useParams();
  const valido = /^[0-9a-f-]{36}$/i.test(id);
  const det = useApi((s) => (valido ? api.detalle(id, s) : Promise.reject(new ApiError(404, ""))), `d${id}`);
  const hitos = useApi((s) => (valido ? api.hitos(id, s) : Promise.reject(new ApiError(404, ""))), `h${id}`);
  const docs = useApi(
    (s) => (valido ? api.documentos(id, s) : Promise.reject(new ApiError(404, ""))),
    `o${id}`,
  );

  if (!valido) return <ErrorPanel error={new ApiError(404, "Ese proyecto no existe.")} />;
  if (det.cargando && !det.datos) return <Cargando texto="Cargando el proyecto…" />;
  if (det.error) return <ErrorPanel error={det.error} onReintentar={det.recargar} />;
  const p = det.datos;
  if (!p) return null;
  const autores = p.participantes.filter((x) => x.rol === "autor").map((x) => x.nombre);
  const conVotacion = (hitos.datos ?? []).filter((h) => h.votacion);

  return (
    <article className="aparece">
      <p className="mb-4">
        <Link to="/" className="text-sm font-medium">
          Volver a la búsqueda
        </Link>
      </p>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <NumeroProyecto p={p} />
        <span className="text-sm text-tinta-suave">{nombreTipo(p.tipo)}</span>
      </div>
      <h1 className="titulo-ley mt-3 max-w-[30ch] text-3xl sm:max-w-[40ch] sm:text-4xl">
        {p.titulo ?? "(sin título publicado)"}
      </h1>

      <div className="mt-5 flex flex-wrap gap-3">
        <BotonSeguir p={p} estadoActual={p.estadoActual} />
        {p.urlFuente && (
          <a className="boton boton-suave" href={p.urlFuente} target="_blank" rel="noopener noreferrer">
            Ver en el portal oficial<span className="sr-only"> (se abre en otra pestaña)</span>
          </a>
        )}
      </div>

      <dl className="mt-8 grid gap-x-8 gap-y-4 border-y border-regla py-5 sm:grid-cols-2 lg:grid-cols-4">
        <Dato titulo="Estado">{p.estadoActual ?? "Sin dato"}</Dato>
        <Dato titulo="Etapa">{etiquetaEtapa(p.etapa)}</Dato>
        <Dato titulo="Comisión">{p.comision ?? "Sin dato"}</Dato>
        <Dato titulo="Radicado">
          <span className="tabular">{fechaCorta(p.fechaRadicacion)}</span>
        </Dato>
        <Dato titulo="Legislatura">{p.periodoLegislativo}</Dato>
        {p.numeroCruzado && <Dato titulo="Número en la otra cámara">{p.numeroCruzado}</Dato>}
        <div className="sm:col-span-2 lg:col-span-4">
          <dt className="text-sm text-tinta-suave">Autores</dt>
          <dd className="font-medium">{autores.length ? autores.join("; ") : "Sin dato"}</dd>
        </div>
      </dl>
      <div className="mt-3">
        <Captura iso={p.ultimaCapturaAt} origen={p.origenUltimaCaptura} />
      </div>

      <section aria-labelledby="linea" className="mt-10">
        <h2 id="linea" className="mb-4 text-2xl font-bold">
          Línea de tiempo
        </h2>
        {hitos.cargando && !hitos.datos ? (
          <Cargando texto="Cargando los hitos…" />
        ) : hitos.error ? (
          <ErrorPanel error={hitos.error} onReintentar={hitos.recargar} />
        ) : (
          <LineaDeTiempo hitos={hitos.datos ?? []} corporacion={p.corporacionOrigen} />
        )}
      </section>

      <section aria-labelledby="votaciones" className="mt-10">
        <h2 id="votaciones" className="mb-4 text-2xl font-bold">
          Votaciones
        </h2>
        {conVotacion.length ? (
          <TablaVotaciones hitos={conVotacion} />
        ) : (
          <p className="max-w-[60ch] text-tinta-suave">
            El portal no ha publicado votaciones para este proyecto.
          </p>
        )}
      </section>

      <section aria-labelledby="documentos" className="mt-10">
        <h2 id="documentos" className="mb-4 text-2xl font-bold">
          Documentos
        </h2>
        {docs.cargando && !docs.datos ? (
          <Cargando texto="Cargando los documentos…" />
        ) : docs.error ? (
          <ErrorPanel error={docs.error} onReintentar={docs.recargar} />
        ) : docs.datos?.length ? (
          <ul className="max-w-3xl">
            {docs.datos.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-regla py-3 first:border-t-0"
              >
                <span className="font-medium">{d.titulo ?? etiquetaDocumento(d.tipo)}</span>
                <span className="flex gap-4 text-sm">
                  {d.urlDescarga && (
                    <a href={api.urlDocumento(d.urlDescarga)} download>
                      Descargar copia
                    </a>
                  )}
                  <a href={d.urlOrigen} target="_blank" rel="noopener noreferrer">
                    Abrir en el portal<span className="sr-only"> (se abre en otra pestaña)</span>
                  </a>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="max-w-[60ch] text-tinta-suave">
            Todavía no hay documentos registrados para este proyecto.
          </p>
        )}
      </section>
    </article>
  );
}
```

## `src/pages/EstadoDatosPage.tsx`

```tsx
import { useState } from "react";
import { api, mensajeError } from "../api/client";
import { Cargando, ErrorPanel, Titulo } from "../components/piezas";
import { fechaCorta, fechaHoraBogota, nombreCamara } from "../lib/format";
import { useApi } from "../lib/useApi";

const ESTADO: Record<string, string> = {
  completada: "Completada",
  fallida: "Falló",
  en_curso: "En curso",
  en_cola: "En cola",
};

/** Exportación en formato abierto (JSON). Se pide con fetch para poder explicar un 403 en vez de mostrar el error crudo. */
function DatosAbiertos() {
  const [mensaje, setMensaje] = useState<string | null>(null);
  async function bajar() {
    setMensaje(null);
    try {
      const url = URL.createObjectURL(await api.exportar());
      const a = document.createElement("a");
      a.href = url;
      a.download = "proyectos-operador-legislativo.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setMensaje(mensajeError(e));
    }
  }
  return (
    <div className="mt-4">
      <p className="mb-3 max-w-[60ch] text-tinta-suave">
        Los datos abiertos se descargan sin cuenta, en JSON. Cada fuente se habilita cuando están registradas
        sus condiciones de reutilización.
      </p>
      <button type="button" className="boton boton-suave" onClick={() => void bajar()}>
        Descargar datos abiertos (JSON)
      </button>
      {mensaje && (
        <p role="status" className="mt-3 font-medium text-alerta">
          {mensaje}
        </p>
      )}
    </div>
  );
}

export function EstadoDatosPage() {
  const res = useApi((s) => api.estadoDatos(s), "estado-datos");
  return (
    <>
      <Titulo sub="Cuándo revisamos por última vez cada portal y cuántos proyectos tenemos de cada cámara. Si una revisión falla, los datos anteriores se conservan.">
        Estado de los datos
      </Titulo>
      {res.cargando && !res.datos && <Cargando />}
      {res.error && <ErrorPanel error={res.error} onReintentar={res.recargar} />}
      {res.datos && (
        <div className="aparece max-w-3xl">
          <table className="tabular w-full border-collapse text-left">
            <caption className="sr-only">Última revisión de cada portal</caption>
            <thead>
              <tr className="border-b-2 border-tinta text-sm">
                <th scope="col" className="py-2 pr-4 font-bold">
                  Portal
                </th>
                <th scope="col" className="py-2 pr-4 font-bold">
                  Última revisión
                </th>
                <th scope="col" className="py-2 pr-4 font-bold">
                  Resultado
                </th>
                <th scope="col" className="py-2 text-right font-bold">
                  Proyectos
                </th>
              </tr>
            </thead>
            <tbody>
              {res.datos.fuentes.map((f) => (
                <tr key={f.fuente} className="border-b border-regla">
                  <th scope="row" className="py-3 pr-4 font-medium">
                    {nombreCamara(f.fuente)}
                  </th>
                  <td className="py-3 pr-4">
                    {f.ultimaEjecucionAt ? fechaHoraBogota(f.ultimaEjecucionAt) : "Aún sin revisar"}
                  </td>
                  <td className="py-3 pr-4">{f.estado ? (ESTADO[f.estado] ?? f.estado) : "—"}</td>
                  <td className="py-3 text-right">{f.proyectosEnBase.toLocaleString("es-CO")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-tinta-suave">
            Último resumen diario:{" "}
            {res.datos.ultimoResumenDiario ? fechaCorta(res.datos.ultimoResumenDiario) : "aún no hay"}. Las
            horas son de Bogotá.
          </p>
          <DatosAbiertos />
        </div>
      )}
    </>
  );
}
```

## `src/pages/LegalPages.tsx`

```tsx
import { Titulo } from "../components/piezas";

function Borrador() {
  return (
    <p role="note" className="mb-6 max-w-[66ch] border-l-4 border-tramite bg-tramite-fondo px-4 py-3">
      <strong>Borrador pendiente de revisión jurídica.</strong> Este texto describe lo que hace hoy la
      aplicación; el texto definitivo lo redacta y publica el Product Lead (RF-CMP-10) antes de abrir la beta.
    </p>
  );
}

export function PrivacidadPage() {
  return (
    <>
      <Titulo>Política de privacidad</Titulo>
      <Borrador />
      <div className="prosa">
        <h2>Qué datos tratamos</h2>
        <p>
          Operador Legislativo no tiene cuentas ni formularios de registro. Para consultar no entregas nombre,
          correo ni teléfono.
        </p>
        <h2>Tu dirección IP</h2>
        <p>
          El servidor usa tu dirección IP para limitar el número de consultas por minuto y evitar abusos. El
          registro de eventos no guarda quién eres ni lo que escribes en las búsquedas, y se borra a los 30
          días.
        </p>
        <h2>Tu lista de seguimiento</h2>
        <p>
          La lista de proyectos que sigues se guarda únicamente en este navegador (almacenamiento local). No
          la recibimos. Puedes borrarla desde “Mi seguimiento” o limpiando los datos del sitio en tu
          navegador.
        </p>
        <h2>Los datos de los proyectos</h2>
        <p>
          La información legislativa proviene de portales públicos del Senado y la Cámara de Representantes y
          se muestra sin perfilar a las personas que figuran como autores o ponentes.
        </p>
        <h2>Responsable y contacto</h2>
        <p>Por definir por el Product Lead.</p>
      </div>
    </>
  );
}

export function TerminosPage() {
  return (
    <>
      <Titulo>Términos de uso</Titulo>
      <Borrador />
      <div className="prosa">
        <h2>Servicio gratuito en beta</h2>
        <p>La beta es gratuita y puede cambiar o interrumpirse sin aviso previo.</p>
        <h2>La fuente oficial</h2>
        <p>
          Mostramos datos tomados de los portales del Congreso. Pueden tener retrasos o errores de captura:
          antes de actuar sobre un trámite, confirma en el portal oficial. Cada pantalla indica cuándo se
          capturó el dato.
        </p>
        <h2>Uso razonable</h2>
        <p>
          La API es abierta y anónima, con un límite de consultas por minuto por dirección IP. Si lo superas
          recibirás un aviso para esperar unos segundos.
        </p>
        <h2>Responsabilidad y ley aplicable</h2>
        <p>Por definir por el Product Lead.</p>
      </div>
    </>
  );
}
```

## `src/pages/NoEncontradaPage.tsx`

```tsx
import { Link } from "react-router-dom";
import { Titulo } from "../components/piezas";

export function NoEncontradaPage() {
  return (
    <>
      <Titulo>Esta página no existe</Titulo>
      <p>
        Revisa la dirección o vuelve a la{" "}
        <Link to="/" className="font-medium">
          búsqueda de proyectos
        </Link>
        .
      </p>
    </>
  );
}
```

## `src/pages/SeguimientoPage.tsx`

```tsx
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { EstadoProyecto } from "../api/types";
import { Cargando, Captura, ErrorPanel, NumeroProyecto, Titulo, Vacio } from "../components/piezas";
import { seguimiento, useSeguimiento, type Seguido } from "../lib/seguimiento";
import { useApi } from "../lib/useApi";

function Fila({
  s,
  estado,
  cargando,
  error,
}: {
  s: Seguido;
  estado: EstadoProyecto | null;
  cargando: boolean;
  error: boolean;
}) {
  // Sin estado de referencia (se seguía sin poder consultarlo) no hay base para avisar de un cambio.
  const cambio = estado !== null && s.estadoVisto !== null && estado.estadoActual !== s.estadoVisto;
  return (
    <li className="border-t border-regla py-5 first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <NumeroProyecto p={s} />
        {cambio && (
          <span className="rounded-[3px] bg-alerta-fondo px-2 py-0.5 text-sm font-bold text-alerta">
            Cambió desde tu última revisión
          </span>
        )}
      </div>
      <h3 className="titulo-ley mt-2 max-w-[68ch] text-xl">
        <Link to={`/proyectos/${s.id}`} className="text-tinta hover:text-camara">
          {s.titulo}
        </Link>
      </h3>
      <p className="mt-2 text-sm text-tinta-suave">
        {cargando && "Revisando el estado actual…"}
        {error && "No pudimos revisar el estado actual de este proyecto."}
        {estado && (
          <>
            Estado actual: <strong className="text-tinta">{estado.estadoActual}</strong>
            {cambio && (
              <>
                {" "}
                (antes: <strong className="text-tinta">{s.estadoVisto}</strong>)
              </>
            )}
          </>
        )}
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        {cambio && estado && (
          <button
            type="button"
            className="boton !min-h-10 !px-3 text-sm"
            onClick={() => seguimiento.marcarVisto(s.id, estado.estadoActual)}
          >
            Marcar como revisado
          </button>
        )}
        <button
          type="button"
          className="boton boton-suave !min-h-10 !px-3 text-sm"
          onClick={() => seguimiento.quitar(s.id)}
        >
          Dejar de seguir<span className="sr-only"> el proyecto {s.numero}</span>
        </button>
      </div>
    </li>
  );
}

function DescargarLista() {
  function bajar() {
    const blob = new Blob([seguimiento.exportar()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mi-seguimiento-operador-legislativo.json";
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <button type="button" className="boton boton-suave" onClick={bajar}>
      Descargar mi lista
    </button>
  );
}

export function SeguimientoPage() {
  const lista = useSeguimiento();
  const clave = lista.map((s) => s.id).join(",");
  // Un solo efecto consulta el estado de todos; si uno falla, los demás se muestran igual.
  const estados = useApi(async (signal) => {
    const out: Record<string, EstadoProyecto | "error"> = {};
    await Promise.all(
      lista.map(async (s) => {
        try {
          out[s.id] = await api.estado(s.id, signal);
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") throw e;
          out[s.id] = "error";
        }
      }),
    );
    return out;
  }, clave);

  // Los proyectos que se siguieron sin poder consultar su estado toman su primer estado como referencia.
  useEffect(() => {
    if (!estados.datos) return;
    for (const s of lista) {
      const e = estados.datos[s.id];
      if (s.estadoVisto === null && e && e !== "error") seguimiento.marcarVisto(s.id, e.estadoActual);
    }
  }, [estados.datos, lista]);

  const entrada = useRef<HTMLInputElement>(null);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  async function importar(file: File | undefined) {
    if (!file) return;
    try {
      const n = seguimiento.importar(await file.text());
      setMensaje({
        ok: true,
        texto: n
          ? `Se agregaron ${n} ${n === 1 ? "proyecto" : "proyectos"} a tu lista.`
          : "Todos los proyectos de ese archivo ya estaban en tu lista.",
      });
    } catch (e) {
      setMensaje({ ok: false, texto: (e as Error).message });
    }
    if (entrada.current) entrada.current.value = "";
  }

  return (
    <>
      <Titulo sub="Tu lista vive solo en este navegador: no tiene cuenta y no se envía a ningún servidor. Si cambias de equipo o borras los datos del navegador, la pierdes; descárgala para llevarla contigo.">
        Mi seguimiento
      </Titulo>

      {lista.length === 0 ? (
        <Vacio titulo="Aún no sigues ningún proyecto.">
          <p>
            Usa el botón “Seguir” en un proyecto y aparecerá aquí con su estado actual.{" "}
            <Link to="/" className="font-medium text-tinta">
              Buscar proyectos
            </Link>
          </p>
        </Vacio>
      ) : (
        <>
          {estados.cargando && !estados.datos && (
            <Cargando texto="Revisando el estado actual de tus proyectos…" />
          )}
          {estados.error && <ErrorPanel error={estados.error} onReintentar={estados.recargar} />}
          <ul>
            {lista.map((s) => {
              const e = estados.datos?.[s.id];
              return (
                <Fila
                  key={s.id}
                  s={s}
                  estado={e && e !== "error" ? e : null}
                  cargando={estados.cargando && !e}
                  error={e === "error"}
                />
              );
            })}
          </ul>
          {estados.datos && (
            <div className="mt-2">
              <Captura
                iso={
                  Object.values(estados.datos)
                    .flatMap((e) => (e === "error" || !e.ultimaCapturaAt ? [] : [e.ultimaCapturaAt]))
                    .sort()[0] || null
                }
                etiqueta="El dato más antiguo de esta lista se capturó"
              />
            </div>
          )}
        </>
      )}

      <section aria-labelledby="copia" className="mt-12 border-t border-regla pt-6">
        <h2 id="copia" className="mb-2 text-xl font-bold">
          Copia de seguridad
        </h2>
        <p className="mb-4 max-w-[60ch] text-tinta-suave">
          Descarga tu lista como archivo y súbela en otro navegador o equipo para continuar donde ibas.
        </p>
        <div className="flex flex-wrap gap-3">
          <DescargarLista />
          <label className="boton boton-suave cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-tramite">
            Cargar una lista
            <input
              ref={entrada}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => void importar(e.target.files?.[0])}
            />
          </label>
        </div>
        {mensaje && (
          <p role="status" className={`mt-3 font-medium ${mensaje.ok ? "text-camara" : "text-alerta"}`}>
            {mensaje.texto}
          </p>
        )}
      </section>
    </>
  );
}
```

## `src/test/setup.ts`

```ts
import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

afterEach(() => {
  cleanup();
  try {
    localStorage.clear();
  } catch {
    /* sin almacenamiento */
  }
});

// jsdom no implementa scrollTo.
window.scrollTo = (() => undefined) as typeof window.scrollTo;
```

## `src/test/utiles.tsx`

```tsx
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
```
