# CLAUDE.md — Operador Legislativo · Backend (beta, Ola 1)

Guía para continuar el trabajo en Claude Code. Idioma de trabajo: **español**. El Product Lead es Juan Pablo López Mejía
(abogado; contratación, derecho administrativo, analítica de datos). Documentos de referencia (SRS v0.5, PLAN-DESARROLLO-BETA
v0.2, `esquema_datos.sql` v0.3, `openapi.yaml` 0.2.0, DECISION-LOG, HANDOFF) viven en el Project de claude.ai "OPERAR LEGISLATIVO", no en este repositorio.

## Qué es
API anónima de solo lectura (`/v1`) + ingesta por scraping + detección de cambios + resumen diario JSON para el seguimiento
de proyectos de ley (Cámara y Senado). Stack: FastAPI, SQLAlchemy 2, Alembic, **MySQL 8.0**, Redis (servicio del sistema), BeautifulSoup4.
**Sin LLM y sin Docker** (D13-21). Hosting de la beta: VPS Hostinger propio, systemd, `congreso.datalexlab.com` (D13-22).

## Comandos
```bash
pip install -r requirements-dev.txt
pytest                                  # SQLite en memoria (cobertura mínima 85 % en CI)
pytest --no-cov tests/e2e               # flujo completo contra portal falso por HTTP real
TEST_DATABASE_URL='mysql+pymysql://...' pytest   # añade tests/test_mysql.py (base DESECHABLE: hace drop_all). NUNCA corrida.
black --check . && flake8 app scrapers tasks tests migrations scripts
alembic upgrade head                    # en MySQL ejecuta db/esquema_datos.sql tal cual; en SQLite, create_all
uvicorn app.main:app --reload
```
Pruebas con navegador (`tests/e2e/test_captura_navegador.py`): requieren `pip install -r requirements-tools.txt` y un
Chromium (`playwright install chromium`, o `OL_CHROMIUM=/ruta/chrome`); si no hay, se omiten solas.

## Mapa del código
- `app/` — `api/v1.py` (rutas del contrato 0.2.0), `models.py` (Ola 1 del esquema v0.3), `schemas.py` (camelCase),
  `problemas.py` (RFC 7807), `etl.py` (carga + detección de cambios contra `linea_base_programada`), `mapeo.py`
  (heurísticas hacia los enumerados del esquema), `resumen.py` (resumen diario idempotente), `festivos.py`, `captura.py`
  (captura asíncrona; se guarda en las mismas tablas con origen `demanda`), `ratelimit.py`, `middleware.py`, `cache.py`, `config.py`.
- `scrapers/` — `fetcher.py`, `portal.py` (scraper dirigido por YAML), `config/{senado,camara}.yaml`
  (**placeholders con `verificado: false`**), `validators.py`.
- `tasks/` — `run_programada.py`, `descargar_documentos.py`, `anonimizar_eventos.py`, `alerta_interna.py` (timers de systemd).
- `db/esquema_datos.sql` — copia del esquema del Product Lead; `migrations/` — 0001 lo ejecuta, 0002 agrega 2 columnas a `sesion`.
- `deploy/` — systemd, MySQL, Caddy/nginx, guía `INSTALACION_VPS.md`. `scripts/ol102_capturar.py` — captura de HTML real.
- `tests/` — unitarias; `tests/e2e/` — portal falso + sitios falsos con JavaScript; `tests/fixtures/real/` — capturas reales.

## Reglas del proyecto (no negociables)
1. **No decidas por el Product Lead.** Siguen abiertas y son suyas: valores de límites por IP (H-31), roles, OQ-06/24/25/18, textos legales,
   umbral de vigencia de la captura, definición de «en trámite», condiciones de reutilización por fuente (D13-16).
   Implementa lo configurable; no elijas el valor final.
2. **No se activa una fuente sin evidencia.** Ningún YAML pasa a `verificado: true` sin HTML real revisado (OL-102).
   Con `APP_ENV=prod` las fuentes no verificadas quedan deshabilitadas.
3. **Scraping respetuoso**: robots.txt, User-Agent propio, pausa entre solicitudes, tope de solicitudes, y si un host
   responde 403/429 se deja de pedirle. **No se esquivan bloqueos** (ni proxies, ni cambio de User-Agent, ni mirrors).
   Desde el sandbox de Claude los portales no son alcanzables: las capturas las corre el Product Lead desde su red.
4. **Privacidad**: la API es anónima; el registro de eventos no guarda query string y su IP se anonimiza a los 30 días (D13-15).
   `X-Forwarded-For` solo se acepta de IPs exactas en `TRUSTED_PROXIES`.
5. Nunca guardes tokens/nonces/cookies en fixtures: `ol102_capturar` ya los enmascara; revisa antes de commitear.
6. Un solo worker de uvicorn a propósito (el tope de captura concurrente es por proceso).

## Aplicación web y demostración
- La web vive en el repositorio hermano `operador-legislativo-web` (Vite + React + TS). El servidor web (Caddy o nginx, por decidir) la
  sirve desde `web-dist` y reenvía `/v1`, `/docs`, `/openapi.json`, `/health` al backend: mismo origen, sin CORS.
  **Ni el Caddyfile ni el nginx.conf se han ejecutado.**
- `python -m scripts.demo_servidor` levanta la API sobre SQLite con datos **ficticios** ("[DEMO]") para ver la interfaz.

## Estado y pendiente (al 2026-10-14)
- Hecho (sobre SQLite; **MySQL real y VPS sin probar**): modelos y API del contrato 0.2.0, migraciones, ETL con línea base,
  resumen diario, captura asíncrona, festivos, anonimización de IP, descarga/lectura de PDF, alerta interna, systemd/CI.
- Desviaciones y heurísticas que el Product Lead debe revisar: ver README, sección «Desviaciones y límites conocidos».
- **OL-102 pendiente — es lo que sigue** (HTML real). Hallazgos parciales en `OL-102-EVIDENCIA-PARCIAL-2026-10-13.md` (Project):
  - Cámara es WordPress: la tabla de `/proyectos-de-ley/` se llena por POST a `/wp-admin/admin-ajax.php`
    (`action=get_proyectos_ley_page`, nonce, página, `per_page`, filtros); ~671 páginas / ~6 700 proyectos; la ficha usa
    slug, no número; la ficha no trae hitos ni votaciones.
  - Senado: los proyectos viven en `leyes.senado.gov.co` (app JS); endpoints sin identificar.
  - Los selectores de `senado.yaml` y `camara.yaml` no coinciden con ninguno de los dos sitios.
- Tras recibir las capturas: adaptar scrapers, reescribir YAML y pruebas contra fixtures reales, revisar `mapeo.py`, decidir cómo
  capturar «por número», revisar términos de uso, y solo entonces `verificado: true` + `verificado_en`.

## Captura de HTML real (OL-102)
```bash
pip install -r requirements-tools.txt && playwright install chromium     # una vez
python -m scripts.ol102_capturar todo --simular                           # ve qué pediría, sin tocar la red
python -m scripts.ol102_capturar estatico --contacto correo@dominio.co    # solo requests
python -m scripts.ol102_capturar todo --contacto correo@dominio.co        # + navegador (Cámara AJAX, Senado)
```
Salida en `tests/fixtures/real/AAAA-MM-DD/` (manifiesto con SHA-256, `REPORTE.md`, contratos AJAX) y un `.tar.gz` al lado.
Valores por defecto prudentes: 3 s entre solicitudes, tope 80, 3 páginas, 3 fichas. Si el reporte muestra todo en
`error` con 403, esa red no tiene acceso: no insistir.
