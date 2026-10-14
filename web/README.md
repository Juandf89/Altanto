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
