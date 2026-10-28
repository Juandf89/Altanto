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
5. Los textos legales (`LegalPages.tsx`) los aprueba el Product Lead (v1.0, 26-oct-2026; ver `documentos/TEXTOS-LEGALES-v1.0-NOTAS-DE-PUBLICACION.md`); valores abiertos (OQ-13, H-31, P-01) **no se deciden aquí**. Una prueba impide publicar marcas de borrador.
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

## Marca y diseño («Altanto», desplegado el 28-oct-2026 por decisión del Product Lead)
Nombre y lema: solo en `src/lib/marca.ts` (`vite.config.ts` los inyecta en `index.html`). Tokens de color, tipografía, radios y
sombras: solo en el bloque `@theme` de `src/index.css` (la prueba `lib/contraste.test.ts` vigila el contraste AA de los pares).
Presentación de texto del portal (MAYÚSCULAS, nombres de archivo): `src/lib/texto.ts`; nunca cambia el dato. «Agenda» en el menú:
constante `MOSTRAR_AGENDA` de `components/Layout.tsx` (visible por defecto; `VITE_MOSTRAR_AGENDA=0` al compilar la oculta). Detalle y
decisiones: `documentos/DISENO-ALTANTO-2026-10-28.md`. «Altanto» es un nombre sin validar legal ni comercialmente (SRS OQ-18): los
textos legales, la cabecera `X-Atribucion` y la documentación de la API siguen diciendo «Operador Legislativo» hasta que el abogado los revise.
