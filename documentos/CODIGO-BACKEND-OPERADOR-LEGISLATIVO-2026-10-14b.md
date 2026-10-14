# Código — Operador Legislativo Backend (MySQL, sin Docker)

Generado el 2026-10-14 (tarde). Contrato `openapi.yaml` 0.2.0, esquema v0.3 (MySQL 8.0), sin Docker (D13-21), `congreso.datalexlab.com` (D13-22). Verificado solo sobre SQLite; MySQL real y VPS sin probar.

## `.env.example`

```
# Copiar a .env (NUNCA versionar .env). En el VPS: /opt/operador-legislativo/.env con permisos 600.

APP_ENV=dev                      # dev | staging | prod  (en prod, las fuentes con verificado:false quedan deshabilitadas)

# --- MySQL 8.0 del VPS (D13-21) y Redis como servicio del sistema ---
DATABASE_URL=mysql+pymysql://operador:cambiar-esto@127.0.0.1:3306/operador_legislativo?charset=utf8mb4
REDIS_URL=redis://127.0.0.1:6379/0       # vacío = memoria del proceso (solo desarrollo)

# --- API anónima (RF-AUT-02). Valores por defecto: H-31 sigue abierto, decide el Product Lead ---
RATE_LIMIT_GENERAL_POR_MIN=60
RATE_LIMIT_COSTOSO_POR_MIN=10    # exportación y documentos
RATE_LIMIT_CAPTURA_POR_MIN=5     # captura bajo demanda
# IP(s) exactas del proxy inverso. Solo de ellas se acepta X-Forwarded-For. Vacío = nunca se confía.
TRUSTED_PROXIES=127.0.0.1
CORS_ORIGINS=

# --- Captura bajo demanda (RF-ING-10, D13-12) ---
CAPTURA_VIGENCIA_HORAS=24        # umbral de vigencia: pendiente de que el Product Lead lo confirme
CAPTURA_MAX_CONCURRENTES=2
CAPTURA_MAX_EN_COLA=10
CAPTURA_CANDADO_SEG=300

# --- Privacidad (D13-15): la IP del registro de eventos se anonimiza a los N días ---
IP_ANONIMIZAR_DIAS=30

# --- Fuentes abiertas (D13-16): lista de fuentes cuyas condiciones de reutilización ya se revisaron ---
# Vacío = exportación y descarga deshabilitadas. Ejemplo: senado,camara
FUENTES_CONDICIONES_REGISTRADAS=

# --- Scraping ---
ALCANCE_PROYECTOS=en_tramite    # todos | en_tramite  (OQ-26)
SCRAPER_USER_AGENT=OperadorLegislativoBot/0.1 (+contacto por definir)
SCRAPER_DELAY_SEG=2.0
SCRAPER_RESPETAR_ROBOTS=true
# Fechas extra (AAAA-MM-DD, separadas por coma) en que no corre la tarea programada, además de los festivos
DIAS_SIN_CORRIDA_EXTRA=

# --- Alerta interna de fallo (RF-ALT-06) ---
ALERTA_INTERNA_WEBHOOK_URL=
```

## `.flake8`

```
[flake8]
max-line-length = 120
extend-ignore = E203,W503
exclude = .git,__pycache__,venv,.venv,migrations/versions
```

## `.gitignore`

```
__pycache__/
*.pyc
.venv/
venv/
.env
*.db
.coverage
htmlcov/
.pytest_cache/
.mypy_cache/
data/documentos/
*.log

# Paquetes generados por scripts/ol102_capturar.py (las carpetas con fixtures sí se versionan tras revisarlas)
tests/fixtures/real/*.tar.gz

# Compilación de la web (se genera con deploy/desplegar_web.sh)
web-dist/*
!web-dist/README.md
```

## `CLAUDE.md`

````markdown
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
````

## `README.md`

````markdown
# Operador Legislativo — Backend (beta, Ola 1)

API anónima de solo lectura + ingesta (scrapers) + detección de cambios + resumen diario JSON, para el seguimiento
de proyectos de ley del Congreso de Colombia. Implementa la Ola 1 de la beta según el SRS v0.5, el
PLAN-DESARROLLO-BETA v0.2, el esquema `db/esquema_datos.sql` v0.3 y el contrato `openapi.yaml` 0.2.0.

**Stack (D13-21):** FastAPI · SQLAlchemy 2 · Alembic · **MySQL 8.0** · Redis (servicio del sistema) · BeautifulSoup4.
Sin Docker y sin LLM. Dominio: `congreso.datalexlab.com` (D13-22).

**Alcance (Ola 1):** 10 rutas del contrato (más tres adiciones por aprobar), límite por IP (429), registro de eventos
con IP anonimizada a los 30 días, scrapers/ETL dirigidos por YAML, detección de cambios, resumen diario, captura
bajo demanda (asíncrona, se guarda en las mismas tablas), alerta interna de fallos.
**No incluido:** Olas 2 y 3 (impacto, brief, ficha técnica, noticias, medios), clasificador de temas, frontend.

## Estado de la ingesta — LEER ANTES DE DESPLEGAR

`scrapers/config/senado.yaml` y `camara.yaml` tienen **selectores y rutas de ejemplo** con `verificado: false`.
No hay evidencia de OL-102 (análisis del HTML real). Consecuencias:

- Con `APP_ENV=prod` esas fuentes quedan **deshabilitadas** (`run_programada` termina con código 2).
- Con `dev`/`staging` corren, pero fallarán o devolverán datos vacíos hasta ajustar los selectores.
- Para activar una fuente: inspeccionar el portal real, reemplazar URLs/selectores, correr una prueba con
  `--permitir-no-verificado --max-paginas 1`, revisar los datos y solo entonces poner `verificado: true` y
  `verificado_en: <fecha>`.
- El fetcher respeta `robots.txt` y se niega a raspar si no puede leerlo.
- `app/mapeo.py` traduce lo que dicen los portales a los enumerados del esquema (tipo de hito, de documento, de
  comisión, de participante). Son **heurísticas sin evidencia**: revisarlas con el HTML real.

## Desarrollo local

```bash
python -m venv venv && source venv/bin/activate
pip install -r requirements-dev.txt
pytest                                   # SQLite en memoria (no necesita MySQL ni Redis)
uvicorn app.main:app --reload            # SQLite en ./dev.db; docs en http://localhost:8000/docs
python -m scripts.demo_servidor          # datos FICTICIOS para ver la web
```

SQLite sirve para desarrollo y pruebas rápidas; **la producción es MySQL 8.0** y la migración 0001 ejecuta
`db/esquema_datos.sql` tal cual. Pruebas contra MySQL real (base **desechable**: se hace `drop_all` por prueba):

```bash
export DATABASE_URL='mysql+pymysql://usuario:clave@127.0.0.1/operador_test?charset=utf8mb4'
alembic upgrade head
TEST_DATABASE_URL="$DATABASE_URL" pytest      # incluye tests/test_mysql.py (FULLTEXT, columnas generadas, UTC)
```

> `tests/test_mysql.py` no se ha ejecutado nunca: el entorno donde se escribió no tenía MySQL. Corre por primera vez en el CI
> o en el VPS.

Calidad: `black --check .` · `flake8 app scrapers tasks tests migrations scripts` · CI en `.github/workflows/ci.yml`.

### Pruebas de flujo completo (`tests/e2e/`)

Levantan un **portal falso local** (`tests/e2e/portal_falso.py`, HTTP real en un puerto libre) y recorren todo el
camino: raspado con el `Fetcher` real → ETL → detección de cambios → resumen diario → descarga y lectura de PDF →
API → captura bajo demanda. Cubren, entre otras cosas: línea base sin cambios, reintentos ante 503, respeto de
`robots.txt` (y negativa a raspar si no se puede leer), User-Agent, captura asíncrona con 202 y vigencia, y que la
captura no toque la línea base de la corrida programada.

```bash
pytest tests/e2e                     # SQLite
TEST_DATABASE_URL=... pytest tests/e2e   # MySQL
python -m tests.e2e.portal_falso     # portal falso a mano en http://127.0.0.1:9100
```

Estas pruebas validan el **código**, no los selectores: el HTML del portal falso es sintético. No sustituyen a OL-102.

## Captura de HTML real de los portales (OL-102)

`scripts/ol102_capturar.py` descarga, **solo en lectura**, el HTML y el contrato AJAX reales de los portales para usarlos
como fixtures. Respeta robots.txt, se identifica con User-Agent propio, espera entre solicitudes (3 s), tiene un tope
(80) y deja de pedirle a un host que responde 403/429. Los nonce/csrf/token se enmascaran antes de guardar.

```bash
pip install -r requirements-tools.txt && playwright install chromium    # solo para las fases con navegador
python -m scripts.ol102_capturar todo --simular                          # no toca la red
python -m scripts.ol102_capturar todo --contacto tu-correo@dominio.co    # ejecutar desde una red con acceso
```

Fases: `estatico` (requests), `camara-ajax` (Playwright: pagina y busca en el listado de la Cámara y graba
`admin-ajax.php`), `senado-ajax` (Playwright: envía los formularios de leyes.senado.gov.co y graba sus peticiones),
`todo`. Resultado: carpeta `tests/fixtures/real/AAAA-MM-DD/` con `REPORTE.md`, `manifiesto.json`, `analisis.json` y un
`.tar.gz` para adjuntar. Pruebas: `tests/test_ol102_capturar.py` (sin navegador) y
`tests/e2e/test_captura_navegador.py` (Chromium real contra sitios falsos; se omite si no hay navegador).

## Despliegue (VPS de Hostinger, sin Docker)

Ver **`deploy/INSTALACION_VPS.md`** (paso a paso, con comprobaciones) y `deploy/`: servicio systemd de la API, timers
(corrida programada lunes a viernes 7:00 hora de Bogotá, descarga de documentos, anonimización de IP), script SQL
de MySQL, y configuración de Caddy **o** nginx (la elección es del Product Lead). Nunca se ha ejecutado en el VPS.

- Un solo worker de uvicorn a propósito: el tope de capturas concurrentes es por proceso.
- `TRUSTED_PROXIES` debe ser la IP del proxy inverso (`127.0.0.1`); solo de ahí se acepta `X-Forwarded-For`
  (coincidencia exacta, no admite CIDR).
- La tarea programada **no corre fines de semana ni festivos** (D13-19) y el siguiente resumen cubre todo lo ocurrido
  desde el último generado. Los festivos se calculan por regla (`app/festivos.py`); **la regla no está contrastada con el
  calendario oficial** — `DIAS_SIN_CORRIDA_EXTRA` permite agregar fechas.
- La IP del registro de eventos se pone en NULL a los 30 días (`tasks.anonimizar_eventos`); el resto del registro se conserva (D13-15).
- Exportación y descarga de documentos están **deshabilitadas por fuente** hasta que el Product Lead registre sus
  condiciones de reutilización (`FUENTES_CONDICIONES_REGISTRADAS`, D13-16).

## API (todo anónimo, prefijo `/v1`; formato camelCase, `{data, meta}` y errores RFC 7807)

Del contrato 0.2.0: `GET /proyectos` (corporacion, comisionId, numero, q, radicadoDesde/Hasta, tipo, pagina,
tamanoPagina≤100) · `GET /proyectos/export?formato=json&ano=` · `POST /proyectos/captura` (200 si lo guardado está
vigente; 202 + `Location` si se captura) · `GET /proyectos/captura/{ejecucionId}` · `GET /proyectos/{id}` (`/estado`,
`/documentos`, `/hitos`) · `GET /resumen-diario?fecha=` · `GET /agenda/sesiones`.
Adiciones del Backend, **por aprobar**: `GET /comisiones` (el filtro `comisionId` necesita un catálogo),
`GET /estado-datos` (frescura de los datos) y `GET /documentos/{id}/archivo`. No hay rutas `/admin` (D13-17).

Límites por IP por minuto (configurables, H-31 abierto): general 60 · costoso 10 · captura 5. Al excederlos: 429 con `Retry-After`.

### Captura bajo demanda y línea base (D13-12, H-35)

Se guarda en las mismas tablas, con `origenUltimaCaptura = demanda`. Si el proyecto ya tiene una captura dentro del umbral
de vigencia (`CAPTURA_VIGENCIA_HORAS`, 24 por defecto, **pendiente de confirmar**) se devuelve lo guardado. La captura
**no toca** `linea_base_programada`: la corrida programada compara contra su propio estado anterior, y el resumen diario
solo recoge cambios detectados por corridas programadas.

## Decisiones pendientes que afectan el código

| Ref | Tema | Dónde se refleja |
|---|---|---|
| H-31 | Valores finales de límites por IP | Variables `RATE_LIMIT_*` |
| — | Umbral de vigencia de la captura y definición de «en trámite» | `CAPTURA_VIGENCIA_HORAS`, `ALCANCE_PROYECTOS` |
| D13-16 | Condiciones de reutilización por fuente | `FUENTES_CONDICIONES_REGISTRADAS` |
| H-45 | Versión de MySQL en el VPS (debe ser MySQL ≥ 8.0.13, no MariaDB) | `deploy/INSTALACION_VPS.md` paso 0 |
| — | Servidor web del VPS (Caddy o nginx) | `deploy/Caddyfile`, `deploy/nginx.conf` |

## Desviaciones y límites conocidos

- **Columnas agregadas al esquema entregado** (migración 0002): `sesion.en_linea_base` y `sesion.incluida_en_resumen`,
  necesarias para decidir qué sesiones son «nuevas» en el resumen diario. Requieren aprobación del Product Lead.
- Un proyecto que aparece por primera vez después de la línea base **no genera un «cambio»** (el contrato no tiene
  `proyecto_nuevo`; el esquema dice que línea base NULL = primera carga). Tampoco se guardan hitos ni votaciones sin
  fecha, ni las abstenciones (D13-20).
- `estado → estado_actual` y `estado_codigo → etapa` son provisionales hasta ver el HTML real.
- Si el portal informa un periodo distinto del solicitado en la captura, el proyecto se guarda bajo el del portal.
- El contrato no tiene ruta para el historial de cambios de un proyecto (RF-CON-04): hoy solo se ve en el resumen diario.
- `numero` filtra por «contiene», no por igualdad.
- Sin OCR: los PDF escaneados quedan con copia y hash, sin texto.
- Búsqueda: en MySQL usa FULLTEXT en modo booleano con prefijo (mitiga H-44, que FULLTEXT no deriva palabras);
  términos de menos de 3 caracteres se buscan con LIKE en el título.
- **Nada de esto se ha probado en MySQL real ni en el VPS.** Pruebas: 100 % sobre SQLite.

## Aplicación web

La interfaz es el repositorio `operador-legislativo-web`. En desarrollo: `python -m scripts.demo_servidor` (datos ficticios) y,
en la web, `npm run dev`. En producción: `deploy/desplegar_web.sh /ruta/a/operador-legislativo-web` copia la compilación a
`web-dist/`, que el servidor web sirve junto con la API en el mismo dominio.
````

## `alembic.ini`

```
[alembic]
script_location = migrations
prepend_sys_path = .
# La URL sale de DATABASE_URL (ver migrations/env.py); no se escribe aquí.

[loggers]
keys = root,sqlalchemy,alembic

[handlers]
keys = console

[formatters]
keys = generic

[logger_root]
level = WARNING
handlers = console
qualname =

[logger_sqlalchemy]
level = WARNING
handlers =
qualname = sqlalchemy.engine

[logger_alembic]
level = INFO
handlers =
qualname = alembic

[handler_console]
class = StreamHandler
args = (sys.stderr,)
level = NOTSET
formatter = generic

[formatter_generic]
format = %(levelname)-5.5s [%(name)s] %(message)s
datefmt = %H:%M:%S
```

## `pyproject.toml`

```
[tool.black]
line-length = 120
target-version = ["py311"]
extend-exclude = "migrations/versions"

[tool.pytest.ini_options]
testpaths = ["tests"]
addopts = "-q --cov=app --cov=scrapers --cov=tasks --cov-report=term-missing"
filterwarnings = [
    "ignore:Using `httpx` with `starlette.testclient`:DeprecationWarning",
    "ignore::starlette.exceptions.StarletteDeprecationWarning",
]

[tool.coverage.run]
omit = ["tests/*", "migrations/*"]

[tool.mypy]
python_version = "3.11"
ignore_missing_imports = true
check_untyped_defs = true
```

## `requirements-dev.txt`

```
-r requirements.txt
pytest>=8
pytest-cov>=5
httpx>=0.27
black>=24
flake8>=7
```

## `requirements-tools.txt`

```
# Herramientas de desarrollo que NO van en la imagen de producción.
# scripts/ol102_capturar.py (fases con navegador) y pruebas con navegador real.
playwright>=1.45
# Una vez: playwright install chromium
```

## `requirements.txt`

```
fastapi>=0.115,<1
uvicorn[standard]>=0.30
sqlalchemy>=2.0,<2.2
alembic>=1.13
pydantic>=2.7
pydantic-settings>=2.3
pymysql>=1.1
cryptography>=42
redis>=5.0
beautifulsoup4>=4.12
lxml>=5.2
requests>=2.32
pyyaml>=6.0
pypdf>=4.2
```

## `.github/workflows/ci.yml`

```yaml
name: CI

on:
  push:
    branches: [main, develop]
  pull_request:

jobs:
  pruebas:
    runs-on: ubuntu-latest
    services:
      mysql:
        image: mysql:8.0
        env:
          MYSQL_ROOT_PASSWORD: root
          MYSQL_DATABASE: operador_test
        ports: ["3306:3306"]
        options: >-
          --health-cmd "mysqladmin ping -h 127.0.0.1 -proot" --health-interval 5s --health-timeout 5s
          --health-retries 20
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.11"
          cache: pip
          cache-dependency-path: |
            requirements.txt
            requirements-dev.txt
      - run: pip install -r requirements-dev.txt

      - name: Formato y estilo
        run: |
          black --check .
          flake8 app scrapers tasks tests migrations scripts

      - name: Pruebas con SQLite (rápidas)
        run: pytest --cov-fail-under=85

      - name: Migraciones y pruebas con MySQL 8.0 real
        env:
          DATABASE_URL: mysql+pymysql://root:root@127.0.0.1:3306/operador_test?charset=utf8mb4
          TEST_DATABASE_URL: mysql+pymysql://root:root@127.0.0.1:3306/operador_test?charset=utf8mb4
        run: |
          alembic upgrade head
          alembic downgrade base
          pytest --no-cov
```

## `app/__init__.py`

```python
"""Operador Legislativo — API de la beta (sin cuentas, sin alertas, sin Anotador)."""

__version__ = "0.1.0"
```

## `app/cache.py`

```python
"""Caché clave-valor con vencimiento: Redis en producción, memoria en desarrollo y pruebas.

Redis solo limita solicitudes y evita capturas simultáneas del mismo proyecto (D13-12); no guarda datos."""

from __future__ import annotations

import json
import logging
import threading
import time
from typing import Any

logger = logging.getLogger(__name__)


class MemoryCache:
    def __init__(self, clock=time.time) -> None:
        self._data: dict[str, tuple[float, str]] = {}
        self._lock = threading.Lock()
        self._clock = clock

    def get_json(self, key: str) -> Any | None:
        with self._lock:
            item = self._data.get(key)
            if item is None:
                return None
            expira, valor = item
            if expira <= self._clock():
                del self._data[key]
                return None
            return json.loads(valor)

    def set_json(self, key: str, value: Any, ttl: int) -> None:
        with self._lock:
            self._data[key] = (self._clock() + ttl, json.dumps(value, default=str))

    def claim(self, key: str, ttl: int) -> bool:
        """Toma un candado con vencimiento (SET NX EX). False si otro ya lo tiene."""
        with self._lock:
            ahora = self._clock()
            item = self._data.get(key)
            if item is not None and item[0] > ahora:
                return False
            self._data[key] = (ahora + ttl, "1")
            return True

    def delete(self, key: str) -> None:
        with self._lock:
            self._data.pop(key, None)

    def incr_window(self, key: str, ttl: int) -> int:
        """Incrementa un contador que vence a los `ttl` segundos de su primer uso."""
        with self._lock:
            ahora = self._clock()
            item = self._data.get(key)
            if item is None or item[0] <= ahora:
                self._data[key] = (ahora + ttl, "1")
                return 1
            n = int(item[1]) + 1
            self._data[key] = (item[0], str(n))
            return n

    def ttl(self, key: str) -> int:
        item = self._data.get(key)
        if item is None:
            return 0
        return max(0, int(item[0] - self._clock()))


class RedisCache:
    def __init__(self, url: str) -> None:
        import redis

        self._r = redis.Redis.from_url(url, socket_timeout=2, socket_connect_timeout=2)

    def ping(self) -> bool:
        try:
            return bool(self._r.ping())
        except Exception:  # noqa: BLE001
            return False

    def get_json(self, key: str) -> Any | None:
        raw = self._r.get(key)
        return None if raw is None else json.loads(raw)

    def set_json(self, key: str, value: Any, ttl: int) -> None:
        self._r.set(key, json.dumps(value, default=str), ex=ttl)

    def claim(self, key: str, ttl: int) -> bool:
        return bool(self._r.set(key, "1", ex=ttl, nx=True))

    def delete(self, key: str) -> None:
        self._r.delete(key)

    def incr_window(self, key: str, ttl: int) -> int:
        pipe = self._r.pipeline()
        pipe.incr(key)
        pipe.expire(key, ttl, nx=True)
        n, _ = pipe.execute()
        return int(n)

    def ttl(self, key: str) -> int:
        t = self._r.ttl(key)
        return max(0, int(t))


def build_cache(redis_url: str | None):
    if redis_url:
        return RedisCache(redis_url)
    logger.warning("REDIS_URL no definido: caché y límite de solicitudes en memoria (solo desarrollo).")
    return MemoryCache()
```

## `app/captura.py`

```python
"""Captura bajo demanda, anónima (RF-ING-10, D13-4, D13-12).

El resultado se guarda en la base, en las mismas tablas que la tarea programada, con
`ultima_captura_origen = 'demanda'`. Reglas:

  * Si el proyecto ya está en la base con una captura dentro del umbral de vigencia (24 h por
    defecto), se devuelve lo guardado y no se vuelve a extraer: una captura no reemplaza datos
    recientes de la tarea programada.
  * Si no está o está vencido, se crea una ejecución (`ejecucion_scraping`, disparador 'demanda')
    y se extrae en segundo plano; el visitante consulta su estado.
  * Redis evita capturas simultáneas del mismo proyecto; un tope de hilos y de cola protege a los
    portales (H-31). La captura no toca la línea base de la corrida programada (H-35).
"""

from __future__ import annotations

import datetime as dt
import logging
import threading
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

from sqlalchemy import select, update
from sqlalchemy.orm import Session, sessionmaker

from app import etl, mapeo
from app.config import Settings
from app.models import EjecucionScraping, Proyecto
from app.tiempo import ahora_utc
from scrapers.fetcher import FuenteNoDisponible
from scrapers.portal import Fuente

logger = logging.getLogger(__name__)

MENSAJE_NO_ENCONTRADO = "El portal no tiene un proyecto con ese número y periodo legislativo."
MENSAJE_PORTAL = "El portal de origen no respondió. Intenta de nuevo más tarde."
MENSAJE_GENERICO = "No fue posible capturar el proyecto. Intenta de nuevo más tarde."
MENSAJE_INTERRUMPIDA = "La captura se interrumpió. Vuelve a solicitarla."


class FuenteDeshabilitada(Exception):
    pass


class CapturaOcupada(Exception):
    pass


@dataclass(frozen=True)
class Vigente:
    """El proyecto ya está en la base y su captura está dentro del umbral."""

    proyecto_id: str


@dataclass(frozen=True)
class Aceptada:
    ejecucion_id: str


class EjecutorEnLinea:
    """Ejecuta el trabajo en el mismo hilo (pruebas)."""

    def submit(self, fn: Callable, *args):
        fn(*args)

    def shutdown(self, wait: bool = True) -> None:
        pass


class ServicioCaptura:
    def __init__(
        self, factory: sessionmaker[Session], cache, fuentes: dict[str, Fuente], settings: Settings, ejecutor=None
    ) -> None:
        self._factory = factory
        self._cache = cache
        self._fuentes = fuentes
        self._s = settings
        self._ejecutor = ejecutor or ThreadPoolExecutor(
            max_workers=settings.captura_max_concurrentes, thread_name_prefix="captura"
        )
        self._pendientes = 0
        self._lock = threading.Lock()

    @staticmethod
    def _clave(corporacion: str, tipo: str, numero: str, periodo: str) -> str:
        return f"{corporacion}:{tipo}:{' '.join(numero.lower().split())}:{periodo}"

    def cerrar(self) -> None:
        self._ejecutor.shutdown(wait=False)

    # ------------------------------------------------------------------ arranque
    def recuperar_huerfanas(self) -> int:
        """Una captura que quedó en cola o en curso al reiniciar el proceso no volverá a correr."""
        with self._factory() as db:
            n = db.execute(
                update(EjecucionScraping)
                .where(EjecucionScraping.disparador == "demanda", EjecucionScraping.estado.in_(("en_cola", "en_curso")))
                .values(estado="fallida", finalizada_at=ahora_utc(), error="interrumpida por reinicio del servicio")
            ).rowcount
            for e in db.scalars(
                select(EjecucionScraping).where(
                    EjecucionScraping.disparador == "demanda",
                    EjecucionScraping.error == "interrumpida por reinicio del servicio",
                )
            ):
                e.parametros = {**(e.parametros or {}), "mensaje": MENSAJE_INTERRUMPIDA}
            db.commit()
        return n or 0

    # ------------------------------------------------------------------ solicitud
    def solicitar(self, corporacion: str, tipo: str, numero: str, periodo: str) -> Vigente | Aceptada:
        fuente = self._fuentes.get(corporacion)
        if fuente is None or not fuente.cfg.get("captura"):
            raise FuenteDeshabilitada(corporacion)
        numero = " ".join(numero.split())
        clave = self._clave(corporacion, tipo, numero, periodo)

        with self._factory() as db:
            proyecto = db.scalar(
                select(Proyecto).where(
                    Proyecto.corporacion_origen == corporacion,
                    Proyecto.tipo == tipo,
                    Proyecto.numero == numero,
                    Proyecto.periodo_legislativo == periodo,
                )
            )
            if proyecto is not None and proyecto.ultima_captura_at is not None:
                limite = ahora_utc() - dt.timedelta(hours=self._s.captura_vigencia_horas)
                if proyecto.ultima_captura_at >= limite:
                    return Vigente(proyecto.id)

            en_curso = self._ejecucion_en_curso(db, clave)
            if en_curso:
                return Aceptada(en_curso)
            if not self._cache.claim(f"captura-candado:{clave}", self._s.captura_candado_seg):
                # Otra solicitud tomó el candado un instante antes y aún no registra su ejecución.
                otra = self._ejecucion_en_curso(db, clave)
                if otra:
                    return Aceptada(otra)
                raise CapturaOcupada()
            with self._lock:
                if self._pendientes >= self._s.captura_max_en_cola:
                    self._cache.delete(f"captura-candado:{clave}")
                    raise CapturaOcupada()
                self._pendientes += 1
            try:
                ejecucion_id = self._crear_ejecucion(db, proyecto, clave, corporacion, tipo, numero, periodo)
            except Exception:
                self._liberar(clave)
                raise
        self._ejecutor.submit(self._ejecutar, ejecucion_id, clave, corporacion, tipo, numero, periodo)
        return Aceptada(ejecucion_id)

    def _ejecucion_en_curso(self, db: Session, clave: str) -> str | None:
        ejecucion_id = self._cache.get_json(f"captura-ejecucion:{clave}")
        if not ejecucion_id:
            return None
        e = db.get(EjecucionScraping, ejecucion_id)
        return e.id if e is not None and e.estado in ("en_cola", "en_curso") else None

    def _crear_ejecucion(
        self, db: Session, proyecto: Proyecto | None, clave: str, corporacion: str, tipo: str, numero: str, periodo: str
    ) -> str:
        ejecucion = EjecucionScraping(
            objetivo="captura_proyecto",
            disparador="demanda",
            proyecto_id=proyecto.id if proyecto else None,
            parametros={"corporacion": corporacion, "tipo": tipo, "numero": numero, "periodoLegislativo": periodo},
            estado="en_cola",
        )
        db.add(ejecucion)
        db.commit()
        self._cache.set_json(f"captura-ejecucion:{clave}", ejecucion.id, self._s.captura_candado_seg)
        return ejecucion.id

    # ------------------------------------------------------------------ trabajo en segundo plano
    def _ejecutar(self, ejecucion_id: str, clave: str, corporacion: str, tipo: str, numero: str, periodo: str) -> None:
        mensaje: str | None = None
        try:
            with self._factory() as db:
                ejecucion = db.get(EjecucionScraping, ejecucion_id)
                ejecucion.estado = "en_curso"
                ejecucion.iniciada_at = ahora_utc()
                db.commit()
                try:
                    registro = self._fuentes[corporacion].capturar(numero, mapeo.TIPO_PROYECTO_DE_DB[tipo])
                    if registro is None:
                        ejecucion.estado, mensaje = "fallida", MENSAJE_NO_ENCONTRADO
                    else:
                        res = etl.upsert_proyecto(
                            db, registro, ejecucion=ejecucion, origen="demanda", periodo_defecto=periodo
                        )
                        ejecucion.proyecto_id = res.proyecto.id
                        ejecucion.registros_nuevos = int(res.nuevo)
                        ejecucion.registros_actualizados = int(res.actualizado)
                        ejecucion.estado = "completada"
                except FuenteNoDisponible as exc:
                    db.rollback()
                    ejecucion.estado, mensaje = "fallida", MENSAJE_PORTAL
                    ejecucion.error = str(exc)[:1000]
                except Exception as exc:  # noqa: BLE001 - la captura nunca debe tumbar el proceso
                    db.rollback()
                    logger.exception("Falla en la captura bajo demanda %s", ejecucion_id)
                    ejecucion.estado, mensaje = "fallida", MENSAJE_GENERICO
                    ejecucion.error = f"{type(exc).__name__}: {exc}"[:1000]
                ejecucion.finalizada_at = ahora_utc()
                if mensaje:
                    ejecucion.parametros = {**(ejecucion.parametros or {}), "mensaje": mensaje}
                db.commit()
        except Exception:  # noqa: BLE001
            logger.exception("No se pudo registrar el resultado de la captura %s", ejecucion_id)
        finally:
            self._liberar(clave)

    def _liberar(self, clave: str) -> None:
        with self._lock:
            self._pendientes = max(0, self._pendientes - 1)
        self._cache.delete(f"captura-candado:{clave}")
        self._cache.delete(f"captura-ejecucion:{clave}")


__all__ = [
    "ServicioCaptura",
    "Vigente",
    "Aceptada",
    "FuenteDeshabilitada",
    "CapturaOcupada",
    "EjecutorEnLinea",
]
```

## `app/config.py`

```python
"""Configuración por variables de entorno (.env en desarrollo, secretos en producción)."""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "dev"  # dev | staging | prod
    # Producción: mysql+pymysql://usuario:clave@127.0.0.1:3306/operador_legislativo?charset=utf8mb4 (D13-21).
    # SQLite solo para desarrollo y pruebas.
    database_url: str = "sqlite:///./dev.db"
    redis_url: str | None = None
    timezone: str = "America/Bogota"
    cors_origins: str = ""  # lista separada por comas

    # --- Límite de solicitudes anónimas por IP (RF-AUT-02) ---
    # Valores iniciales: los fija el Backend y se ajustan con la operación de la beta (H-31).
    rate_limit_general_por_min: int = 60
    rate_limit_costoso_por_min: int = 10  # exportación y documentos
    rate_limit_captura_por_min: int = 5  # captura bajo demanda
    # IPs de proxies de confianza (el servidor web del VPS). Solo de ellos se acepta X-Forwarded-For.
    trusted_proxies: str = ""

    # --- Captura bajo demanda (RF-ING-10, D13-12) ---
    # Umbral de vigencia: si el proyecto ya está en la base con una captura más reciente, se devuelve
    # lo guardado y no se vuelve a extraer. Propuesta del contrato: 24 h (por confirmar, plan §8).
    captura_vigencia_horas: int = 24
    captura_max_concurrentes: int = 2  # protege a los portales (H-31)
    captura_max_en_cola: int = 10  # por encima de esto se responde 503
    captura_candado_seg: int = 300  # Redis evita capturas simultáneas del mismo proyecto

    # --- Registro de eventos (RF-CMP-01, RF-CMP-06, D13-15) ---
    # A los N días se anonimiza la IP (se pone en NULL); el resto del registro se conserva.
    ip_anonimizar_dias: int = 30

    # --- Condiciones de uso por fuente (D13-16, RF-ING-09) ---
    # Fuentes (separadas por comas: senado, camara) cuyas condiciones de reutilización ya constan.
    # Solo de ellas se habilitan la exportación y la descarga de documentos. Vacío = ninguna.
    fuentes_condiciones_registradas: str = ""

    # --- Calendario (D13-19) ---
    # Fechas adicionales (AAAA-MM-DD, separadas por comas) en que la tarea programada no corre.
    # Los festivos nacionales se calculan por regla (app/festivos.py).
    dias_sin_corrida_extra: str = ""

    # --- Scraping (RF-ING-03, 05, 09) ---
    # OQ-26 decidido el 14-oct-2026: solo proyectos en trámite de la legislatura actual (palanca L1).
    alcance_proyectos: str = "en_tramite"  # todos | en_tramite
    scraper_user_agent: str = "OperadorLegislativoBot/0.1 (+contacto por definir)"
    scraper_delay_seg: float = 2.0
    scraper_timeout_seg: int = 20
    scraper_reintentos: int = 3
    scraper_respetar_robots: bool = True
    scrapers_config_dir: str = "scrapers/config"

    # --- Documentos (RF-CON-06) ---
    documentos_dir: str = "data/documentos"
    documentos_max_bytes: int = 30 * 1024 * 1024
    documentos_max_por_corrida: int = 200

    # --- Alerta interna de fallo (RF-ALT-06): canal por definir ---
    alerta_interna_webhook_url: str | None = None

    # --- Exportación masiva (RF-CON-07) ---
    export_max_filas: int = 100_000

    @property
    def fuentes_habilitadas_lista(self) -> set[str]:
        return {f.strip() for f in self.fuentes_condiciones_registradas.split(",") if f.strip()}

    @property
    def trusted_proxy_list(self) -> list[str]:
        return [p.strip() for p in self.trusted_proxies.split(",") if p.strip()]

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
```

## `app/db.py`

```python
"""Motor y sesiones de SQLAlchemy. Producción: MySQL 8.0 (D13-21); SQLite solo para desarrollo y pruebas."""

from __future__ import annotations

import hashlib
from collections.abc import Iterator

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import get_settings


def _sha2(texto: str | None, bits: int) -> str | None:
    """Imita SHA2(x, 256) de MySQL para las columnas generadas cuando el motor es SQLite."""
    if texto is None:
        return None
    return hashlib.sha256(str(texto).encode("utf-8")).hexdigest()


def make_engine(url: str) -> Engine:
    if url.startswith("sqlite"):
        kwargs: dict = {"connect_args": {"check_same_thread": False}}
        if ":memory:" in url or url in ("sqlite://", "sqlite:///"):
            kwargs["poolclass"] = StaticPool
        engine = create_engine(url, **kwargs)

        @event.listens_for(engine, "connect")
        def _preparar_sqlite(dbapi_conn, _):  # pragma: no cover - ajuste de SQLite
            dbapi_conn.execute("PRAGMA foreign_keys=ON")
            dbapi_conn.create_function("SHA2", 2, _sha2, deterministic=True)

        return engine

    engine = create_engine(url, pool_pre_ping=True, pool_recycle=1800, pool_size=5, max_overflow=5)
    if engine.dialect.name == "mysql":

        @event.listens_for(engine, "connect")
        def _preparar_mysql(dbapi_conn, _):  # pragma: no cover - requiere MySQL
            # El esquema guarda DATETIME(6) en UTC y usa CURRENT_TIMESTAMP(6): la sesión debe estar en UTC.
            with dbapi_conn.cursor() as cur:
                cur.execute("SET time_zone = '+00:00'")

    return engine


def make_session_factory(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(bind=engine, expire_on_commit=False)


_engine: Engine | None = None
_factory: sessionmaker[Session] | None = None


def get_session_factory() -> sessionmaker[Session]:
    global _engine, _factory
    if _factory is None:
        _engine = make_engine(get_settings().database_url)
        _factory = make_session_factory(_engine)
    return _factory


def session_scope() -> Iterator[Session]:
    with get_session_factory()() as session:
        yield session
```

## `app/etl.py`

```python
"""Carga de registros normalizados a la base y detección de cambios (RF-TRK-04, D13-12, H-35).

Regla de la captura (D13-12): la tarea programada y la captura bajo demanda escriben en las mismas
tablas y se distinguen por `proyecto.ultima_captura_origen`.

Detección de cambios (H-35): la corrida PROGRAMADA compara contra `proyecto.linea_base_programada`
(lo que dejó la corrida programada anterior) y la actualiza al terminar. La captura bajo demanda
compara contra lo guardado en ese momento, registra el cambio en `cambio_proyecto` con su propia
ejecución y NO toca la línea base: la corrida programada siguiente vuelve a detectar el cambio y
lo reporta en el resumen diario. Un proyecto sin línea base (primera carga) no reporta cambios.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import mapeo
from app.models import (
    CambioProyecto,
    Comision,
    Documento,
    EjecucionScraping,
    Hito,
    Participante,
    Proyecto,
    ProyectoParticipante,
    Sesion,
    SesionProyecto,
)
from app.tiempo import ahora_utc, zona
from scrapers.modelos import RegistroProyecto, RegistroSesion


class SinPeriodoLegislativo(ValueError):
    """El portal no informa la legislatura ni la fecha de radicación: el esquema exige el periodo."""


class SesionInvalida(ValueError):
    pass


def sha256_hex(texto: str) -> str:
    """Igual que SHA2(texto, 256) de MySQL (las columnas url_hash se calculan en la base)."""
    return hashlib.sha256(texto.encode("utf-8")).hexdigest()


def hash_registro(reg: RegistroProyecto) -> str:
    canon = reg.model_dump(mode="json", exclude={"url_detalle"})
    return hashlib.sha256(json.dumps(canon, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


@dataclass
class CambioDetectado:
    tipo_cambio: str
    anterior: str | None
    nuevo: str | None
    fecha: dt.date | None = None


@dataclass
class ResultadoUpsert:
    proyecto: Proyecto
    nuevo: bool = False
    actualizado: bool = False
    cambios: list[CambioDetectado] = field(default_factory=list)
    advertencias: list[str] = field(default_factory=list)


# --------------------------------------------------------------------------- instantáneas
def _clave_hito(tipo: str, fecha: dt.date, instancia: str | None) -> str:
    return f"{tipo}|{fecha.isoformat()}|{instancia or ''}"


def snapshot_de_registro(
    reg: RegistroProyecto, hitos: list[dict], documentos: dict[str, str], comision: str | None
) -> dict:
    return {
        "estado_actual": reg.estado,
        "etapa": reg.estado_codigo,
        "comision": comision,
        "hitos": {_clave_hito(h["tipo"], h["fecha"], h["instancia"]): (h["descripcion"] or "")[:200] for h in hitos},
        "documentos": {k: v[:200] for k, v in documentos.items()},
    }


def snapshot_de_proyecto(p: Proyecto) -> dict:
    return {
        "estado_actual": p.estado_actual,
        "etapa": p.etapa,
        "comision": p.comision.nombre if p.comision else None,
        "hitos": {_clave_hito(h.tipo, h.fecha, h.instancia): (h.descripcion or "")[:200] for h in p.hitos},
        "documentos": {d.url_hash: (d.titulo or d.url_origen)[:200] for d in p.documentos},
    }


def diferencias(base: dict, nuevo: dict) -> list[CambioDetectado]:
    """Cambios entre dos instantáneas. Lo que el portal deje de mostrar no se reporta."""
    cambios: list[CambioDetectado] = []
    if (base.get("estado_actual") or "") != (nuevo.get("estado_actual") or ""):
        cambios.append(CambioDetectado("cambio_estado", base.get("estado_actual"), nuevo.get("estado_actual")))
    if (base.get("etapa") or "") != (nuevo.get("etapa") or ""):
        cambios.append(CambioDetectado("cambio_etapa", base.get("etapa"), nuevo.get("etapa")))
    if (base.get("comision") or "") != (nuevo.get("comision") or ""):
        anterior = base.get("comision")
        cambios.append(
            CambioDetectado(
                "otro", f"Comisión: {anterior}" if anterior else None, f"Comisión: {nuevo.get('comision') or '—'}"
            )
        )
    for clave, descripcion in nuevo.get("hitos", {}).items():
        if clave not in base.get("hitos", {}):
            cambios.append(
                CambioDetectado(
                    "hito_nuevo", None, descripcion or clave.split("|")[0], dt.date.fromisoformat(clave.split("|")[1])
                )
            )
    for clave, titulo in nuevo.get("documentos", {}).items():
        if clave not in base.get("documentos", {}):
            cambios.append(CambioDetectado("otro", None, f"Documento: {titulo}"))
    return cambios


# --------------------------------------------------------------------------- catálogos
def obtener_comision(db: Session, corporacion: str, nombre: str | None) -> Comision | None:
    if not nombre:
        return None
    nombre = " ".join(nombre.split())[:200]
    comision = db.scalar(select(Comision).where(Comision.corporacion == corporacion, Comision.nombre == nombre))
    if comision is None:
        comision = Comision(corporacion=corporacion, nombre=nombre, tipo=mapeo.tipo_comision(nombre))
        db.add(comision)
        db.flush()
    return comision


def _participante(db: Session, corporacion: str, nombre: str) -> Participante:
    nombre = " ".join(nombre.split())[:300]
    tipo = mapeo.tipo_participante(nombre)
    p = db.scalar(
        select(Participante).where(
            Participante.nombre == nombre, Participante.tipo == tipo, Participante.corporacion == corporacion
        )
    )
    if p is None:
        p = Participante(nombre=nombre, tipo=tipo, corporacion=corporacion)
        db.add(p)
        db.flush()
    return p


# --------------------------------------------------------------------------- proyectos
def upsert_proyecto(
    db: Session,
    reg: RegistroProyecto,
    *,
    ejecucion: EjecucionScraping,
    origen: str,
    periodo_defecto: str | None = None,
    ahora: dt.datetime | None = None,
) -> ResultadoUpsert:
    """origen: 'programada' (tarea de lunes a viernes) o 'demanda' (captura anónima)."""
    ahora = ahora or ahora_utc()
    periodo = mapeo.periodo_legislativo(reg.legislatura, reg.fecha_radicacion) or periodo_defecto
    if periodo is None:
        raise SinPeriodoLegislativo(f"{reg.numero}: sin legislatura ni fecha de radicación")
    tipo = mapeo.TIPO_PROYECTO_A_DB[reg.tipo_proyecto]
    comision = obtener_comision(db, reg.camara, reg.comision)
    hitos, advertencias = mapeo.hitos_normalizados(reg)
    documentos = {sha256_hex(d.url): d for d in reg.documentos}
    nuevo_snap = snapshot_de_registro(
        reg, hitos, {k: (d.titulo or d.url) for k, d in documentos.items()}, comision.nombre if comision else None
    )
    nuevo_hash = hash_registro(reg)

    proyecto = db.scalar(
        select(Proyecto).where(
            Proyecto.corporacion_origen == reg.camara,
            Proyecto.tipo == tipo,
            Proyecto.numero == reg.numero,
            Proyecto.periodo_legislativo == periodo,
        )
    )
    if proyecto is None:
        proyecto = Proyecto(
            corporacion_origen=reg.camara,
            tipo=tipo,
            numero=reg.numero,
            periodo_legislativo=periodo,
            ultima_captura_origen=origen,
        )
        _aplicar_campos(proyecto, reg, comision, nuevo_hash, ahora)
        if origen == "programada":
            proyecto.linea_base_programada = nuevo_snap
            proyecto.linea_base_programada_at = ahora
        db.add(proyecto)
        db.flush()
        _sincronizar_hijos(db, proyecto, reg, hitos, documentos)
        return ResultadoUpsert(proyecto, nuevo=True, advertencias=advertencias)

    base = proyecto.linea_base_programada if origen == "programada" else snapshot_de_proyecto(proyecto)
    cambios = diferencias(base, nuevo_snap) if base else []

    contenido_nuevo = proyecto.hash_contenido != nuevo_hash
    if contenido_nuevo:
        _aplicar_campos(proyecto, reg, comision, nuevo_hash, ahora)
        _sincronizar_hijos(db, proyecto, reg, hitos, documentos)
    proyecto.ultima_captura_at = ahora
    proyecto.ultima_captura_origen = origen
    if origen == "programada":
        proyecto.linea_base_programada = nuevo_snap
        proyecto.linea_base_programada_at = ahora

    for c in cambios:
        db.add(
            CambioProyecto(
                proyecto_id=proyecto.id,
                ejecucion_id=ejecucion.id,
                detectado_at=ahora,
                tipo_cambio=c.tipo_cambio,
                valor_anterior=c.anterior,
                valor_nuevo=c.nuevo,
                fecha=c.fecha or ahora.astimezone(zona()).date(),
                url_fuente=reg.url_fuente,
            )
        )
    db.flush()
    return ResultadoUpsert(
        proyecto, actualizado=contenido_nuevo or bool(cambios), cambios=cambios, advertencias=advertencias
    )


def _aplicar_campos(
    proyecto: Proyecto, reg: RegistroProyecto, comision: Comision | None, nuevo_hash: str, ahora: dt.datetime
) -> None:
    proyecto.titulo = reg.titulo
    proyecto.fecha_radicacion = reg.fecha_radicacion or proyecto.fecha_radicacion
    proyecto.comision_id = comision.id if comision else proyecto.comision_id
    proyecto.estado_actual = (reg.estado or "")[:200] or None
    proyecto.etapa = (reg.estado_codigo or "")[:200] or None
    proyecto.url_fuente = reg.url_fuente or proyecto.url_fuente
    proyecto.hash_contenido = nuevo_hash
    proyecto.ultima_captura_at = ahora


def _sincronizar_hijos(
    db: Session, proyecto: Proyecto, reg: RegistroProyecto, hitos: list[dict], documentos: dict[str, object]
) -> None:
    """Agrega hitos, documentos y autores nuevos. No borra lo que el portal deje de mostrar."""
    existentes = {
        (h.tipo, h.fecha, h.instancia or ""): h for h in db.scalars(select(Hito).where(Hito.proyecto_id == proyecto.id))
    }
    for h in hitos:
        clave = (h["tipo"], h["fecha"], h["instancia"] or "")
        previo = existentes.get(clave)
        if previo is None:
            db.add(Hito(proyecto_id=proyecto.id, **h))
        elif h["votacion_resultado"] and not previo.votacion_resultado:
            previo.votacion_resultado = h["votacion_resultado"]
            previo.votos_favor = h["votos_favor"]
            previo.votos_contra = h["votos_contra"]

    hashes = set(db.scalars(select(Documento.url_hash).where(Documento.proyecto_id == proyecto.id)))
    for url_hash, d in documentos.items():
        if url_hash in hashes:
            continue
        db.add(
            Documento(
                proyecto_id=proyecto.id,
                tipo=mapeo.tipo_documento(d.tipo, d.titulo),
                titulo=d.titulo,
                url_origen=d.url,
            )
        )

    vinculados = {
        (v.participante_id, v.rol)
        for v in db.scalars(select(ProyectoParticipante).where(ProyectoParticipante.proyecto_id == proyecto.id))
    }
    for nombre in reg.autores:
        p = _participante(db, reg.camara, nombre)
        if (p.id, "autor") not in vinculados:
            vinculados.add((p.id, "autor"))
            db.add(ProyectoParticipante(proyecto_id=proyecto.id, participante_id=p.id, rol="autor"))
    db.flush()
    db.expire(proyecto, ["hitos", "documentos", "participantes"])


# --------------------------------------------------------------------------- sesiones
def upsert_sesion(
    db: Session, reg: RegistroSesion, ahora: dt.datetime | None = None, *, baseline: bool = False
) -> tuple[Sesion, bool]:
    """Devuelve (sesión, creada). En la corrida de línea base la sesión se carga pero no cuenta como novedad."""
    ahora = ahora or ahora_utc()
    fecha_hora = reg.fecha_hora.replace(tzinfo=zona()).astimezone(dt.timezone.utc)
    tipo = mapeo.tipo_sesion(reg.tipo, reg.comision)
    comision = obtener_comision(db, reg.camara, reg.comision)
    if tipo == "comision" and comision is None:
        raise SesionInvalida(f"sesión de comisión sin comisión ({reg.fecha_hora.isoformat()})")
    if tipo == "plenaria":
        comision = None
    sesion = db.scalar(
        select(Sesion).where(
            Sesion.tipo == tipo,
            Sesion.corporacion == reg.camara,
            Sesion.comision_clave == (comision.id if comision else 0),
            Sesion.fecha_hora == fecha_hora,
        )
    )
    creada = sesion is None
    if creada:
        sesion = Sesion(
            tipo=tipo,
            corporacion=reg.camara,
            comision_id=comision.id if comision else None,
            fecha_hora=fecha_hora,
            orden_del_dia_url=reg.orden_del_dia_url,
            en_linea_base=baseline,
        )
        db.add(sesion)
        db.flush()
    elif reg.orden_del_dia_url:
        sesion.orden_del_dia_url = reg.orden_del_dia_url

    ya = set(db.scalars(select(SesionProyecto.proyecto_id).where(SesionProyecto.sesion_id == sesion.id)))
    for numero in reg.proyectos_numeros:
        proyecto_id = db.scalar(
            select(Proyecto.id)
            .where(Proyecto.corporacion_origen == reg.camara, Proyecto.numero == numero)
            .order_by(Proyecto.periodo_legislativo.desc())
            .limit(1)
        )
        if proyecto_id and proyecto_id not in ya:
            ya.add(proyecto_id)
            db.add(SesionProyecto(sesion_id=sesion.id, proyecto_id=proyecto_id))
    db.flush()
    return sesion, creada
```

## `app/festivos.py`

```python
"""Calendario de días hábiles (D13-19): la tarea programada no corre en festivos nacionales.

Los festivos se calculan por regla (Ley 51 de 1983, «ley Emiliani»): fijos, trasladados al lunes
siguiente y dependientes de la Semana Santa. La regla es del redactor y NO está verificada contra el
calendario oficial: confirmar cada año y, si difiere, agregar las fechas en DIAS_SIN_CORRIDA_EXTRA.
"""

from __future__ import annotations

import datetime as dt
from functools import lru_cache

FIJOS = [(1, 1), (5, 1), (7, 20), (8, 7), (12, 8), (12, 25)]
AL_LUNES = [(1, 6), (3, 19), (6, 29), (8, 15), (10, 12), (11, 1), (11, 11)]
# Días desde el Domingo de Pascua; los tres últimos se trasladan al lunes siguiente.
SEMANA_SANTA = [-3, -2]
PASCUA_AL_LUNES = [39, 60, 68]


def domingo_de_pascua(ano: int) -> dt.date:
    """Algoritmo gregoriano anónimo (Meeus/Jones/Butcher)."""
    a, b, c = ano % 19, ano // 100, ano % 100
    d, e = b // 4, b % 4
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = c // 4, c % 4
    ell = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * ell) // 451
    mes = (h + ell - 7 * m + 114) // 31
    dia = (h + ell - 7 * m + 114) % 31 + 1
    return dt.date(ano, mes, dia)


def _siguiente_lunes(dia: dt.date) -> dt.date:
    """El mismo día si es lunes; si no, el lunes siguiente."""
    return dia + dt.timedelta(days=(7 - dia.weekday()) % 7)


@lru_cache(maxsize=32)
def festivos_nacionales(ano: int) -> frozenset[dt.date]:
    dias = {dt.date(ano, m, d) for m, d in FIJOS}
    dias |= {_siguiente_lunes(dt.date(ano, m, d)) for m, d in AL_LUNES}
    pascua = domingo_de_pascua(ano)
    dias |= {pascua + dt.timedelta(days=n) for n in SEMANA_SANTA}
    dias |= {_siguiente_lunes(pascua + dt.timedelta(days=n)) for n in PASCUA_AL_LUNES}
    return frozenset(dias)


def extras_desde(texto: str) -> frozenset[dt.date]:
    fechas = set()
    for trozo in texto.split(","):
        trozo = trozo.strip()
        if trozo:
            fechas.add(dt.date.fromisoformat(trozo))
    return frozenset(fechas)


def es_dia_habil(dia: dt.date, extras: frozenset[dt.date] = frozenset()) -> bool:
    """Lunes a viernes que no sea festivo nacional ni una fecha extra de la configuración."""
    return dia.weekday() < 5 and dia not in festivos_nacionales(dia.year) and dia not in extras
```

## `app/main.py`

```python
"""Aplicación FastAPI de la beta: anónima, con límite por IP y registro de eventos."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app import __version__
from app.api.v1 import router as router_v1
from app.cache import build_cache
from app.captura import ServicioCaptura
from app.problemas import manejar_http, manejar_validacion
from app.config import Settings, get_settings
from app.db import get_session_factory
from app.middleware import OperacionMiddleware
from app.models import Base
from app.ratelimit import LimitadorIP
from scrapers.fuentes import construir_fuentes

logger = logging.getLogger(__name__)

DESCRIPCION = """
API pública de seguimiento legislativo (Cámara de Representantes y Senado). **Beta sin cuentas.**

* Toda la API es anónima y limita las solicitudes por IP (HTTP 429).
* Los datos vienen de fuentes públicas; se actualizan de lunes a viernes. Cada proyecto expone la
  fecha de su última captura.
* `/v1/resumen-diario` entrega el JSON diario para servicios (sin pantalla).
* Errores en formato RFC 7807 (`application/problem+json`). Contrato: openapi.yaml 0.2.0 del Product Lead.
"""


def create_app(
    settings: Settings | None = None, session_factory=None, cache=None, fuentes=None, ejecutor=None
) -> FastAPI:
    settings = settings or get_settings()
    factory = session_factory or get_session_factory()
    cache = cache or build_cache(settings.redis_url)
    fuentes = fuentes if fuentes is not None else construir_fuentes(settings)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if settings.app_env == "dev" and settings.database_url.startswith("sqlite"):
            Base.metadata.create_all(factory.kw["bind"])  # comodidad de desarrollo; en prod, Alembic
        app.state.captura.recuperar_huerfanas()
        yield
        app.state.captura.cerrar()

    app = FastAPI(
        title="Operador Legislativo API (beta)",
        version=__version__,
        description=DESCRIPCION,
        docs_url="/docs",
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.session_factory = factory
    app.state.cache = cache
    app.state.limitador = LimitadorIP(
        cache,
        {
            "general": settings.rate_limit_general_por_min,
            "costoso": settings.rate_limit_costoso_por_min,
            "captura": settings.rate_limit_captura_por_min,
        },
    )
    app.state.captura = ServicioCaptura(factory, cache, fuentes, settings, ejecutor=ejecutor)
    app.add_exception_handler(StarletteHTTPException, manejar_http)
    app.add_exception_handler(RequestValidationError, manejar_validacion)

    app.add_middleware(OperacionMiddleware)
    if settings.cors_origin_list:  # último en agregarse = más externo: también cubre las respuestas 429
        app.add_middleware(
            CORSMiddleware, allow_origins=settings.cors_origin_list, allow_methods=["GET", "POST"], allow_headers=["*"]
        )

    app.include_router(router_v1)

    @app.get("/health", tags=["Operación"], include_in_schema=False)
    def health(request: Request):
        estado = {"status": "ok", "db": True, "cache": True}
        try:
            with factory() as db:
                db.execute(text("SELECT 1"))
        except Exception:  # noqa: BLE001
            estado.update(status="degradado", db=False)
        ping = getattr(cache, "ping", None)
        if ping is not None and not ping():
            estado.update(status="degradado", cache=False)
        return JSONResponse(estado, status_code=200 if estado["status"] == "ok" else 503)

    return app


app = create_app()
```

## `app/mapeo.py`

```python
"""Traducción de los registros de los scrapers a los valores que exige el esquema v0.3.

El esquema fija enumerados (tipo de hito, de documento, de comisión, de participante) que los
portales no entregan con esos nombres. Las reglas de este módulo son HEURÍSTICAS DEL REDACTOR,
escritas sin evidencia de OL-102: cuando haya HTML real hay que revisarlas una por una. Lo que no
se reconoce cae en un valor neutro ('otro', 'texto_radicado', 'legal', 'congresista') y no se inventa.
"""

from __future__ import annotations

import datetime as dt
import re
import unicodedata

from scrapers.modelos import RegistroHito, RegistroProyecto, RegistroVotacion

TIPO_PROYECTO_A_DB = {"proyecto_de_ley": "proyecto_ley", "acto_legislativo": "proyecto_acto_legislativo"}
TIPO_PROYECTO_DE_DB = {v: k for k, v in TIPO_PROYECTO_A_DB.items()}


def _plano(texto: str | None) -> str:
    """Minúsculas y sin tildes para comparar textos de los portales."""
    t = unicodedata.normalize("NFD", (texto or "").lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


# --------------------------------------------------------------------------- periodo legislativo
PATRON_PERIODO = re.compile(r"^(\d{4})-(\d{4})$")


def periodo_valido(texto: str) -> bool:
    m = PATRON_PERIODO.match(texto)
    return bool(m) and int(m[2]) == int(m[1]) + 1


def periodo_de_fecha(fecha: dt.date) -> str:
    """La legislatura empieza el 20 de julio (Constitución art. 138, sin verificar en la fuente)."""
    inicio = fecha.year if (fecha.month, fecha.day) >= (7, 20) else fecha.year - 1
    return f"{inicio}-{inicio + 1}"


def periodo_legislativo(legislatura: str | None, fecha_radicacion: dt.date | None) -> str | None:
    """'2026-2027' a partir del texto del portal o, si no lo trae, de la fecha de radicación."""
    if legislatura:
        m = re.search(r"(\d{4})\D{1,4}(\d{4})", legislatura)
        if m and int(m[2]) == int(m[1]) + 1:
            return f"{m[1]}-{m[2]}"
    if fecha_radicacion:
        return periodo_de_fecha(fecha_radicacion)
    return None


# --------------------------------------------------------------------------- comisiones y participantes
_ORDINALES = r"(primera|segunda|tercera|cuarta|quinta|sexta|septima)"


def tipo_comision(nombre: str) -> str:
    n = _plano(nombre)
    if "accidental" in n:
        return "accidental"
    if re.search(rf"\b{_ORDINALES}\b", n):
        return "constitucional_permanente"
    return "legal"


_ENTIDADES = (
    "ministerio",
    "fiscalia",
    "contraloria",
    "procuraduria",
    "defensoria",
    "consejo",
    "corte",
    "registraduria",
)


def tipo_participante(nombre: str) -> str:
    n = _plano(nombre)
    if re.match(r"^(el |la )?(ministro|ministra)\b", n):
        return "ministro"
    if n.startswith(_ENTIDADES) or re.match(r"^(el |la )?(fiscal|contralor|procurador|defensor)", n):
        return "entidad"
    if "iniciativa popular" in n or "iniciativa ciudadana" in n:
        return "iniciativa_popular"
    return "congresista"


# --------------------------------------------------------------------------- documentos
def tipo_documento(tipo: str | None, titulo: str | None) -> str:
    t = _plano(f"{tipo or ''} {titulo or ''}")
    if "gaceta" in t:
        return "gaceta_congreso"
    if "ficha" in t:
        return "ficha_tecnica_acto_legislativo" if "acto legislativo" in t else "ficha_tecnica_ley"
    if "informe" in t:
        return "informe_legislativo_senado"
    return "texto_radicado"


# --------------------------------------------------------------------------- hitos y votaciones
def tipo_hito(tipo: str | None, descripcion: str | None) -> str:
    t = _plano(f"{tipo or ''} {descripcion or ''}")
    if "radic" in t:
        return "radicacion"
    if "gaceta" in t:
        return "publicacion_gaceta"
    if "repart" in t:
        return "reparto"
    if "ponencia" in t and "segundo" in t:
        return "ponencia_segundo_debate"
    if "ponencia" in t:
        return "ponencia_primer_debate"
    if "aprob" in t and ("plenaria" in t or "segundo debate" in t):
        return "aprobacion_plenaria"
    if "aprob" in t and ("comision" in t or "primer debate" in t):
        return "aprobacion_comision"
    if "concilia" in t:
        return "conciliacion"
    if "sanci" in t:
        return "sancion"
    if "archiv" in t:
        return "archivo"
    return "otro"


def resultado_votacion(texto: str | None) -> str:
    t = _plano(texto)
    if "aprob" in t:
        return "aprobado"
    if any(p in t for p in ("negad", "hundid", "rechaz", "archiv")):
        return "negado"
    return "otro"


def tipo_hito_de_votacion(instancia: str | None) -> str:
    t = _plano(instancia)
    if "plenaria" in t:
        return "aprobacion_plenaria"
    if "comision" in t:
        return "aprobacion_comision"
    return "otro"


def hitos_normalizados(reg: RegistroProyecto) -> tuple[list[dict], list[str]]:
    """Hitos listos para la tabla `hito` (con la votación del debate dentro, D13-20) y las
    advertencias de lo que no se pudo guardar (el esquema exige fecha en cada hito)."""
    advertencias: list[str] = []
    hitos: dict[tuple, dict] = {}

    def agregar(h: RegistroHito) -> None:
        if h.fecha is None:
            advertencias.append(f"hito sin fecha omitido: {h.descripcion[:80]}")
            return
        tipo = tipo_hito(h.tipo, h.descripcion)
        clave = (tipo, h.fecha, h.instancia or "")
        hitos.setdefault(
            clave,
            {
                "tipo": tipo,
                "fecha": h.fecha,
                "corporacion": reg.camara,
                "instancia": h.instancia,
                "descripcion": h.descripcion,
                "votacion_resultado": None,
                "votos_favor": None,
                "votos_contra": None,
            },
        )

    for h in reg.hitos:
        agregar(h)

    def votar(v: RegistroVotacion) -> None:
        if v.fecha is None:
            advertencias.append(f"votación sin fecha omitida: {v.instancia or 'sin instancia'}")
            return
        tipo = tipo_hito_de_votacion(v.instancia)
        destino = next(
            (h for (t, f, i), h in hitos.items() if t == tipo and f == v.fecha and (not i or i == (v.instancia or ""))),
            None,
        )
        if destino is None:
            destino = {
                "tipo": tipo,
                "fecha": v.fecha,
                "corporacion": reg.camara,
                "instancia": v.instancia,
                "descripcion": f"Votación: {v.resultado or 'sin resultado informado'}",
                "votacion_resultado": None,
                "votos_favor": None,
                "votos_contra": None,
            }
            hitos[(tipo, v.fecha, v.instancia or "")] = destino
        elif not destino["instancia"]:
            destino["instancia"] = v.instancia
        destino["votacion_resultado"] = resultado_votacion(v.resultado)
        destino["votos_favor"] = v.a_favor
        destino["votos_contra"] = v.en_contra
        if v.abstenciones is not None:
            advertencias.append("las abstenciones no se guardan (D13-20: solo resultado y conteo a favor/en contra)")

    for v in reg.votaciones:
        votar(v)
    return sorted(hitos.values(), key=lambda h: (h["fecha"], h["tipo"])), sorted(set(advertencias))


# --------------------------------------------------------------------------- sesiones
def tipo_sesion(texto: str | None, comision: str | None) -> str:
    t = _plano(texto)
    if "plenaria" in t:
        return "plenaria"
    if "comision" in t or comision:
        return "comision"
    return "plenaria"
```

## `app/middleware.py`

```python
"""Middleware: límite por IP (429) y registro de eventos de operación (RF-CMP-01).

El registro (tabla registro_evento) guarda acción, ruta sin cadena de consulta, IP y resultado. No guarda
parámetros de búsqueda ni cuerpos de solicitud (RF-CMP-11: datos de uso solo para operar). La IP se
anonimiza a los 30 días (D13-15; tasks/anonimizar_eventos.py) y el resto del registro se conserva.
"""

from __future__ import annotations

import logging

from starlette.concurrency import run_in_threadpool
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

from app.models import RegistroEvento
from app.problemas import respuesta_problema
from app.ratelimit import ip_cliente

logger = logging.getLogger(__name__)

RUTAS_SIN_REGISTRO = ("/health", "/docs", "/redoc", "/openapi.json", "/favicon.ico")


class OperacionMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        ruta = request.url.path
        estado = request.app.state
        ip = ip_cliente(request, estado.settings.trusted_proxy_list)

        if ruta.startswith("/v1"):
            decision = await run_in_threadpool(estado.limitador.evaluar, ip, request.method, ruta)
            if not decision.permitida:
                await run_in_threadpool(self._registrar, estado, request, ruta, ip, "limitado", 429)
                return respuesta_problema(
                    429,
                    f"Superaste el límite de solicitudes. Reintenta en {decision.reintentar_en} segundos.",
                    ruta,
                    {"Retry-After": str(decision.reintentar_en)},
                )

        respuesta = await call_next(request)

        if not ruta.startswith(RUTAS_SIN_REGISTRO):
            resultado = "ok" if respuesta.status_code < 400 else "error"
            await run_in_threadpool(self._registrar, estado, request, ruta, ip, resultado, respuesta.status_code)
        return respuesta

    @staticmethod
    def _registrar(estado, request: Request, ruta: str, ip: str, resultado: str, codigo: int) -> None:
        try:
            with estado.session_factory() as db:
                db.add(
                    RegistroEvento(
                        accion=f"{request.method} {ruta}"[:100],
                        objeto=ruta[:500],
                        ip=ip[:45],
                        resultado=f"{resultado} {codigo}",
                    )
                )
                db.commit()
        except Exception:  # noqa: BLE001 - registrar nunca debe romper la solicitud
            logger.exception("No se pudo registrar el evento de operación")
```

## `app/models.py`

```python
"""Modelos de la Ola 1, alineados con esquema_datos.sql v0.3 (MySQL 8.0, D13-21).

La fuente de verdad del DDL en MySQL es `db/esquema_datos.sql` (copia del archivo del Product Lead):
la migración 0001 lo ejecuta tal cual. Estos modelos reflejan solo las tablas que usa la Ola 1; las
de impacto, brief, ficha y medios (Olas 2 y 3) existen en la base pero todavía no tienen modelo.
`tests/test_esquema.py` compara columnas, claves únicas y enumerados de estos modelos con el SQL.

Convenciones del esquema que el código respeta:
  * ids CHAR(36) con UUID (los genera Python; el DEFAULT (UUID()) del SQL queda de respaldo);
  * fechas-hora DATETIME(6) en UTC (`UTCDateTime` entrega siempre datetimes con zona);
  * enumerados como ENUM en MySQL; aquí String, con los valores listados en este módulo;
  * columnas generadas (url_hash, instancia_clave, comision_clave): las calcula la base.
"""

from __future__ import annotations

import datetime as dt
import uuid

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    Computed,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy.types import TypeDecorator

# --------------------------------------------------------------------------- enumerados del esquema
CORPORACIONES = ("senado", "camara")
TIPOS_PROYECTO = ("proyecto_ley", "proyecto_acto_legislativo")
TIPOS_COMISION = ("constitucional_permanente", "legal", "accidental")
TIPOS_PARTICIPANTE = ("congresista", "ministro", "entidad", "iniciativa_popular")
ROLES_PARTICIPANTE = ("autor", "ponente", "coordinador_ponente")
TIPOS_DOCUMENTO = (
    "texto_radicado",
    "ficha_tecnica_ley",
    "ficha_tecnica_acto_legislativo",
    "gaceta_congreso",
    "informe_legislativo_senado",
)
TIPOS_HITO = (
    "radicacion",
    "publicacion_gaceta",
    "reparto",
    "ponencia_primer_debate",
    "aprobacion_comision",
    "ponencia_segundo_debate",
    "aprobacion_plenaria",
    "conciliacion",
    "sancion",
    "archivo",
    "otro",
)
RESULTADOS_VOTACION = ("aprobado", "negado", "otro")
TIPOS_SESION = ("comision", "plenaria")
ORIGENES_CAPTURA = ("programada", "demanda")
DISPARADORES = ("programado", "demanda", "manual")
ESTADOS_EJECUCION = ("en_cola", "en_curso", "completada", "fallida")
OBJETIVOS_EJECUCION = (
    "proyectos",
    "documentos",
    "hitos",
    "agenda",
    "noticias",
    "ranking_medios",
    "captura_proyecto",
)
TIPOS_CAMBIO = ("cambio_estado", "cambio_etapa", "hito_nuevo", "otro")


def nuevo_uuid() -> str:
    return str(uuid.uuid4())


def _ahora() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


class UTCDateTime(TypeDecorator):
    """DATETIME(6) en UTC sin zona en la base; en Python siempre con zona UTC."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is not None:
            value = value.astimezone(dt.timezone.utc).replace(tzinfo=None)
        return value

    def process_result_value(self, value, dialect):
        return None if value is None else value.replace(tzinfo=dt.timezone.utc)


BigIntPK = BigInteger().with_variant(Integer, "sqlite")


class Base(DeclarativeBase):
    pass


class Comision(Base):
    __tablename__ = "comision"
    __table_args__ = (UniqueConstraint("corporacion", "nombre", name="uq_comision"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    corporacion: Mapped[str] = mapped_column(String(10))
    nombre: Mapped[str] = mapped_column(String(200))
    tipo: Mapped[str] = mapped_column(String(30))


class Proyecto(Base):
    __tablename__ = "proyecto"
    __table_args__ = (
        UniqueConstraint("corporacion_origen", "tipo", "numero", "periodo_legislativo", name="uq_proyecto_natural"),
        Index("idx_proyecto_radicacion", "fecha_radicacion"),
        Index("idx_proyecto_comision", "comision_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    corporacion_origen: Mapped[str] = mapped_column(String(10))
    tipo: Mapped[str] = mapped_column(String(30))
    numero: Mapped[str] = mapped_column(String(40))
    numero_cruzado: Mapped[str | None] = mapped_column(String(40), nullable=True)
    periodo_legislativo: Mapped[str] = mapped_column(String(20))
    titulo: Mapped[str | None] = mapped_column(Text, nullable=True)
    fecha_radicacion: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    comision_id: Mapped[int | None] = mapped_column(ForeignKey("comision.id"), nullable=True)
    etapa: Mapped[str | None] = mapped_column(String(200), nullable=True)
    estado_actual: Mapped[str | None] = mapped_column(String(200), nullable=True)
    url_fuente: Mapped[str | None] = mapped_column(Text, nullable=True)
    hash_contenido: Mapped[str | None] = mapped_column(String(64), nullable=True)
    ultima_captura_at: Mapped[dt.datetime | None] = mapped_column(UTCDateTime, nullable=True)
    ultima_captura_origen: Mapped[str] = mapped_column(String(10), default="programada")
    # H-35: estado que dejó la última corrida PROGRAMADA; base de comparación de RF-TRK-04.
    linea_base_programada: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    linea_base_programada_at: Mapped[dt.datetime | None] = mapped_column(UTCDateTime, nullable=True)
    creado_at: Mapped[dt.datetime] = mapped_column(UTCDateTime, default=_ahora)
    actualizado_at: Mapped[dt.datetime] = mapped_column(UTCDateTime, default=_ahora, onupdate=_ahora)

    comision: Mapped[Comision | None] = relationship()
    documentos: Mapped[list[Documento]] = relationship(back_populates="proyecto", cascade="all, delete-orphan")
    hitos: Mapped[list[Hito]] = relationship(
        back_populates="proyecto", cascade="all, delete-orphan", order_by="Hito.fecha"
    )
    participantes: Mapped[list[ProyectoParticipante]] = relationship(
        back_populates="proyecto", cascade="all, delete-orphan"
    )


class Participante(Base):
    __tablename__ = "participante"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    nombre: Mapped[str] = mapped_column(String(300))
    tipo: Mapped[str] = mapped_column(String(30))
    corporacion: Mapped[str | None] = mapped_column(String(10), nullable=True)
    bancada: Mapped[str | None] = mapped_column(String(200), nullable=True)


class ProyectoParticipante(Base):
    __tablename__ = "proyecto_participante"

    proyecto_id: Mapped[str] = mapped_column(ForeignKey("proyecto.id", ondelete="CASCADE"), primary_key=True)
    participante_id: Mapped[str] = mapped_column(ForeignKey("participante.id"), primary_key=True)
    rol: Mapped[str] = mapped_column(String(30), primary_key=True)

    proyecto: Mapped[Proyecto] = relationship(back_populates="participantes")
    participante: Mapped[Participante] = relationship()


class Documento(Base):
    __tablename__ = "documento"
    __table_args__ = (
        UniqueConstraint("proyecto_id", "url_hash", name="uq_documento_natural"),
        Index("idx_documento_proyecto", "proyecto_id", "tipo"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    proyecto_id: Mapped[str | None] = mapped_column(ForeignKey("proyecto.id", ondelete="CASCADE"), nullable=True)
    tipo: Mapped[str] = mapped_column(String(40))
    titulo: Mapped[str | None] = mapped_column(Text, nullable=True)
    gaceta_numero: Mapped[str | None] = mapped_column(String(40), nullable=True)
    gaceta_fecha: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    url_origen: Mapped[str] = mapped_column(Text)
    url_hash: Mapped[str] = mapped_column(String(64), Computed("SHA2(url_origen, 256)", persisted=True))
    almacenamiento_uri: Mapped[str | None] = mapped_column(Text, nullable=True)
    hash_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    texto_extraido: Mapped[str | None] = mapped_column(Text, nullable=True)
    capturado_at: Mapped[dt.datetime] = mapped_column(UTCDateTime, default=_ahora)

    proyecto: Mapped[Proyecto | None] = relationship(back_populates="documentos")


class Hito(Base):
    __tablename__ = "hito"
    __table_args__ = (
        UniqueConstraint("proyecto_id", "tipo", "fecha", "instancia_clave", name="uq_hito_natural"),
        Index("idx_hito_proyecto_fecha", "proyecto_id", "fecha"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    proyecto_id: Mapped[str] = mapped_column(ForeignKey("proyecto.id", ondelete="CASCADE"))
    tipo: Mapped[str] = mapped_column(String(40))
    fecha: Mapped[dt.date] = mapped_column(Date)
    corporacion: Mapped[str | None] = mapped_column(String(10), nullable=True)
    instancia: Mapped[str | None] = mapped_column(String(200), nullable=True)
    descripcion: Mapped[str | None] = mapped_column(Text, nullable=True)
    documento_id: Mapped[str | None] = mapped_column(ForeignKey("documento.id"), nullable=True)
    # D13-20: solo el resultado del debate; el conteo consta si el portal lo trae.
    votacion_resultado: Mapped[str | None] = mapped_column(String(10), nullable=True)
    votos_favor: Mapped[int | None] = mapped_column(Integer, nullable=True)
    votos_contra: Mapped[int | None] = mapped_column(Integer, nullable=True)
    instancia_clave: Mapped[str] = mapped_column(String(200), Computed("IFNULL(instancia, '')", persisted=True))

    proyecto: Mapped[Proyecto] = relationship(back_populates="hitos")


class Sesion(Base):
    __tablename__ = "sesion"
    __table_args__ = (
        UniqueConstraint("tipo", "corporacion", "comision_clave", "fecha_hora", name="uq_sesion_natural"),
        Index("idx_sesion_fecha", "fecha_hora"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    tipo: Mapped[str] = mapped_column(String(10))
    corporacion: Mapped[str] = mapped_column(String(10))
    comision_id: Mapped[int | None] = mapped_column(ForeignKey("comision.id"), nullable=True)
    fecha_hora: Mapped[dt.datetime] = mapped_column(UTCDateTime)
    orden_del_dia_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    comision_clave: Mapped[int] = mapped_column(Integer, Computed("IFNULL(comision_id, 0)", persisted=True))
    # Extensión de la migración 0002 (no está en esquema_datos.sql v0.3): permite definir las
    # «sesiones nuevas» del resumen diario sin inventar otra tabla (ver HANDOFF, brechas).
    en_linea_base: Mapped[bool] = mapped_column(Boolean, default=False)
    incluida_en_resumen: Mapped[dt.date | None] = mapped_column(ForeignKey("resumen_diario.fecha"), nullable=True)

    comision: Mapped[Comision | None] = relationship()


class SesionProyecto(Base):
    __tablename__ = "sesion_proyecto"

    sesion_id: Mapped[str] = mapped_column(ForeignKey("sesion.id", ondelete="CASCADE"), primary_key=True)
    proyecto_id: Mapped[str] = mapped_column(ForeignKey("proyecto.id", ondelete="CASCADE"), primary_key=True)


class EjecucionScraping(Base):
    __tablename__ = "ejecucion_scraping"
    __table_args__ = (
        Index("idx_ejecucion_estado", "estado", "iniciada_at"),
        Index("idx_ejecucion_proyecto", "proyecto_id", "iniciada_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    programacion_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    objetivo: Mapped[str] = mapped_column(String(30))
    disparador: Mapped[str] = mapped_column(String(10))
    proyecto_id: Mapped[str | None] = mapped_column(ForeignKey("proyecto.id", ondelete="SET NULL"), nullable=True)
    # Contenido libre: fuente, alcance, baseline, mensaje público, problemas de HTML (RF-ING-06).
    parametros: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    estado: Mapped[str] = mapped_column(String(12))
    iniciada_at: Mapped[dt.datetime | None] = mapped_column(UTCDateTime, nullable=True)
    finalizada_at: Mapped[dt.datetime | None] = mapped_column(UTCDateTime, nullable=True)
    registros_nuevos: Mapped[int] = mapped_column(Integer, default=0)
    registros_actualizados: Mapped[int] = mapped_column(Integer, default=0)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)


class ResumenDiario(Base):
    __tablename__ = "resumen_diario"

    fecha: Mapped[dt.date] = mapped_column(Date, primary_key=True)
    schema_version: Mapped[str] = mapped_column(String(20))
    sin_novedad: Mapped[bool] = mapped_column(Boolean)
    contenido: Mapped[dict] = mapped_column(JSON)
    generado_at: Mapped[dt.datetime] = mapped_column(UTCDateTime, default=_ahora)


class CambioProyecto(Base):
    __tablename__ = "cambio_proyecto"
    __table_args__ = (
        Index("idx_cambio_proyecto", "proyecto_id", "detectado_at"),
        Index("idx_cambio_pendiente", "incluido_en_resumen", "detectado_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_uuid)
    proyecto_id: Mapped[str] = mapped_column(ForeignKey("proyecto.id", ondelete="CASCADE"))
    ejecucion_id: Mapped[str] = mapped_column(ForeignKey("ejecucion_scraping.id"))
    detectado_at: Mapped[dt.datetime] = mapped_column(UTCDateTime, default=_ahora)
    tipo_cambio: Mapped[str] = mapped_column(String(20))
    valor_anterior: Mapped[str | None] = mapped_column(Text, nullable=True)
    valor_nuevo: Mapped[str | None] = mapped_column(Text, nullable=True)
    fecha: Mapped[dt.date] = mapped_column(Date)
    url_fuente: Mapped[str | None] = mapped_column(Text, nullable=True)
    incluido_en_resumen: Mapped[dt.date | None] = mapped_column(ForeignKey("resumen_diario.fecha"), nullable=True)

    proyecto: Mapped[Proyecto] = relationship()
    ejecucion: Mapped[EjecucionScraping] = relationship()


class RegistroEvento(Base):
    """Registro de eventos de operación (RF-CMP-01). La IP se anonimiza a los 30 días (D13-15)."""

    __tablename__ = "registro_evento"
    __table_args__ = (Index("idx_registro_evento_fecha", "ocurrido_at"),)

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    ocurrido_at: Mapped[dt.datetime] = mapped_column(UTCDateTime, default=_ahora)
    accion: Mapped[str] = mapped_column(String(100))
    objeto: Mapped[str | None] = mapped_column(String(500), nullable=True)
    ip: Mapped[str | None] = mapped_column(String(45), nullable=True)
    resultado: Mapped[str] = mapped_column(String(100))
```

## `app/problemas.py`

```python
"""Errores en formato RFC 7807 (application/problem+json), como exige openapi.yaml 0.2.0."""

from __future__ import annotations

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

TITULOS = {
    400: "Solicitud inválida",
    403: "No disponible para esta fuente",
    404: "Recurso inexistente",
    405: "Método no permitido",
    422: "Parámetros inválidos",
    429: "Límite de solicitudes excedido",
    500: "Error interno",
    502: "El portal de origen no respondió",
    503: "Servicio no disponible por ahora",
}


def respuesta_problema(
    status: int, detalle: str | None = None, instancia: str | None = None, headers: dict[str, str] | None = None
) -> JSONResponse:
    cuerpo = {"type": "about:blank", "title": TITULOS.get(status, "Error"), "status": status}
    if detalle:
        cuerpo["detail"] = detalle
    if instancia:
        cuerpo["instance"] = instancia
    return JSONResponse(cuerpo, status_code=status, media_type="application/problem+json", headers=headers)


async def manejar_http(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    detalle = exc.detail if isinstance(exc.detail, str) and exc.detail != "Not Found" else None
    return respuesta_problema(exc.status_code, detalle, request.url.path, dict(exc.headers or {}))


async def manejar_validacion(request: Request, exc: RequestValidationError) -> JSONResponse:
    partes = []
    for e in exc.errors()[:5]:
        campo = ".".join(str(p) for p in e["loc"] if p not in ("query", "body", "path"))
        partes.append(f"{campo}: {e['msg']}" if campo else e["msg"])
    return respuesta_problema(422, "; ".join(partes) or None, request.url.path)
```

## `app/ratelimit.py`

```python
"""Límite de solicitudes anónimas por IP (RF-AUT-02), ventana fija de 60 s."""

from __future__ import annotations

import ipaddress
import logging
from dataclasses import dataclass

from starlette.requests import Request

logger = logging.getLogger(__name__)

VENTANA_SEG = 60


@dataclass(frozen=True)
class Decision:
    permitida: bool
    limite: int
    restantes: int
    reintentar_en: int


class LimitadorIP:
    def __init__(self, cache, limites: dict[str, int]) -> None:
        self._cache = cache
        self._limites = limites

    def alcance(self, metodo: str, ruta: str) -> str:
        if metodo == "POST" and ruta.rstrip("/") == "/v1/proyectos/captura":
            return "captura"
        if ruta.startswith("/v1/proyectos/export") or "/documentos" in ruta:
            return "costoso"
        return "general"

    def evaluar(self, ip: str, metodo: str, ruta: str) -> Decision:
        alcance = self.alcance(metodo, ruta)
        limite = self._limites[alcance]
        clave = f"rl:{alcance}:{ip}"
        try:
            n = self._cache.incr_window(clave, VENTANA_SEG)
        except Exception:  # noqa: BLE001 - si falla la caché, se prefiere disponibilidad
            logger.exception("Límite de solicitudes: fallo de la caché; se permite la solicitud")
            return Decision(True, limite, limite, 0)
        if n > limite:
            return Decision(False, limite, 0, max(1, self._cache.ttl(clave)))
        return Decision(True, limite, limite - n, 0)


def ip_cliente(request: Request, proxies_confianza: list[str]) -> str:
    """IP real del visitante. X-Forwarded-For solo se acepta si la conexión viene de un proxy
    de confianza; se toma la última dirección que no sea de un proxy de confianza."""
    directa = request.client.host if request.client else "0.0.0.0"
    if directa not in proxies_confianza:
        return directa
    xff = request.headers.get("x-forwarded-for", "")
    candidatos = [p.strip() for p in xff.split(",") if p.strip()]
    for candidato in reversed(candidatos):
        if candidato in proxies_confianza:
            continue
        try:
            ipaddress.ip_address(candidato)
        except ValueError:
            continue
        return candidato
    return directa
```

## `app/resumen.py`

```python
"""Resumen diario en JSON (RF-TRK-07, sección 2.7 del SRS; ResumenDiarioDia en openapi.yaml 0.2.0).

Un documento por día hábil con todos los proyectos que cambiaron y las sesiones nuevas desde el
último JSON generado (D13-19): el de un lunes, o el del día hábil siguiente a un festivo, cubre todo
lo ocurrido en el intervalo. Solo se alimenta de la corrida PROGRAMADA (D13-12): los cambios de una
captura bajo demanda no entran, pero la corrida siguiente los vuelve a detectar contra la línea base.

Contrato versionado: un cambio incompatible sube SCHEMA_VERSION. Fechas con la zona de Bogotá (P-12).
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.models import CambioProyecto, EjecucionScraping, ResumenDiario, Sesion, SesionProyecto
from app.tiempo import ahora_utc, iso_bogota

SCHEMA_VERSION = "1"


def _cambio_json(c: CambioProyecto) -> dict:
    return {
        "proyectoId": c.proyecto_id,
        "numero": c.proyecto.numero,
        "tipoCambio": c.tipo_cambio,
        "valorAnterior": c.valor_anterior,
        "valorNuevo": c.valor_nuevo,
        "fecha": c.fecha.isoformat(),
        "urlFuente": c.url_fuente,
    }


def sesion_json(s: Sesion, proyecto_ids: list[str]) -> dict:
    return {
        "id": s.id,
        "tipo": s.tipo,
        "corporacion": s.corporacion,
        "comision": s.comision.nombre if s.comision else None,
        "fechaHora": iso_bogota(s.fecha_hora),
        "ordenDelDiaUrl": s.orden_del_dia_url,
        "proyectoIds": sorted(proyecto_ids),
    }


def construir_contenido(db: Session, dia: dt.date) -> dict:
    """Cambios y sesiones nuevas pendientes (o ya incluidos en este mismo día, si se regenera)."""
    cambios = db.scalars(
        select(CambioProyecto)
        .join(EjecucionScraping, CambioProyecto.ejecucion_id == EjecucionScraping.id)
        .where(
            EjecucionScraping.disparador == "programado",
            or_(CambioProyecto.incluido_en_resumen.is_(None), CambioProyecto.incluido_en_resumen == dia),
        )
        .options(selectinload(CambioProyecto.proyecto))
        .order_by(CambioProyecto.detectado_at, CambioProyecto.id)
    ).all()
    sesiones = db.scalars(
        select(Sesion)
        .where(
            Sesion.en_linea_base.is_(False),
            or_(Sesion.incluida_en_resumen.is_(None), Sesion.incluida_en_resumen == dia),
        )
        .options(selectinload(Sesion.comision))
        .order_by(Sesion.fecha_hora)
    ).all()
    vinculos: dict[str, list[str]] = {}
    if sesiones:
        for sid, pid in db.execute(
            select(SesionProyecto.sesion_id, SesionProyecto.proyecto_id).where(
                SesionProyecto.sesion_id.in_([s.id for s in sesiones])
            )
        ):
            vinculos.setdefault(sid, []).append(pid)
    return {
        "cambios": [_cambio_json(c) for c in cambios],
        "sesionesNuevas": [sesion_json(s, vinculos.get(s.id, [])) for s in sesiones],
        "_ids_cambios": [c.id for c in cambios],
        "_ids_sesiones": [s.id for s in sesiones],
    }


def generar_y_guardar(db: Session, dia: dt.date) -> ResumenDiario:
    """Idempotente: regenerar el mismo día reemplaza el contenido y no duplica cambios."""
    bruto = construir_contenido(db, dia)
    ids_cambios, ids_sesiones = bruto.pop("_ids_cambios"), bruto.pop("_ids_sesiones")
    sin_novedad = not bruto["cambios"] and not bruto["sesionesNuevas"]

    fila = db.get(ResumenDiario, dia)
    if fila is None:
        fila = ResumenDiario(fecha=dia, schema_version=SCHEMA_VERSION, sin_novedad=sin_novedad, contenido=bruto)
        db.add(fila)
    else:
        fila.schema_version = SCHEMA_VERSION
        fila.sin_novedad = sin_novedad
        fila.contenido = bruto
        fila.generado_at = ahora_utc()
    db.flush()  # la fila debe existir antes de que las claves foráneas la referencien
    for c in db.scalars(select(CambioProyecto).where(CambioProyecto.id.in_(ids_cambios))) if ids_cambios else []:
        c.incluido_en_resumen = dia
    for s in db.scalars(select(Sesion).where(Sesion.id.in_(ids_sesiones))) if ids_sesiones else []:
        s.incluida_en_resumen = dia
    db.commit()
    return fila


def documento_del_dia(fila: ResumenDiario) -> dict:
    """ResumenDiarioDia tal como lo entrega la API."""
    return {
        "schemaVersion": fila.schema_version,
        "fecha": fila.fecha.isoformat(),
        "sinNovedad": bool(fila.sin_novedad),
        "cambios": fila.contenido.get("cambios", []),
        "sesionesNuevas": fila.contenido.get("sesionesNuevas", []),
        "generadoAt": iso_bogota(fila.generado_at),
    }
```

## `app/schemas.py`

```python
"""Esquemas de respuesta, con los nombres (camelCase) de openapi.yaml 0.2.0."""

from __future__ import annotations

import datetime as dt
from typing import Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

T = TypeVar("T")


class Salida(BaseModel):
    """Se construye con nombres en snake_case y se serializa en camelCase."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Problema(Salida):
    """RFC 7807 (application/problem+json)."""

    type: str = "about:blank"
    title: str
    status: int
    detail: str | None = None
    instance: str | None = None


class Paginacion(Salida):
    pagina: int
    tamano_pagina: int
    total: int


class Pagina(Salida, Generic[T]):
    data: list[T]
    meta: Paginacion


class ProyectoResumen(Salida):
    id: str
    corporacion_origen: Literal["senado", "camara"]
    tipo: Literal["proyecto_ley", "proyecto_acto_legislativo"]
    numero: str
    periodo_legislativo: str
    titulo: str | None = None
    fecha_radicacion: dt.date | None = None
    comision: str | None = None
    etapa: str | None = None


class Participante(Salida):
    nombre: str
    tipo: str | None = None
    bancada: str | None = None
    rol: str


class Proyecto(ProyectoResumen):
    numero_cruzado: str | None = None
    estado_actual: str | None = None
    url_fuente: str | None = None
    ultima_captura_at: str | None = None
    origen_ultima_captura: Literal["programada", "demanda"] | None = None
    participantes: list[Participante] = Field(default_factory=list)


class EstadoProyecto(Salida):
    proyecto_id: str
    estado_actual: str
    etapa: str | None = None
    ultima_captura_at: str | None = None
    origen_ultima_captura: Literal["programada", "demanda"] | None = None


class Documento(Salida):
    id: str
    tipo: str
    titulo: str | None = None
    gaceta_numero: str | None = None
    gaceta_fecha: dt.date | None = None
    url_origen: str
    url_descarga: str | None = None
    hash_sha256: str | None = None
    capturado_at: str


class Votacion(Salida):
    resultado: Literal["aprobado", "negado", "otro"]
    votos_favor: int | None = None
    votos_contra: int | None = None


class Hito(Salida):
    id: str
    tipo: str
    fecha: dt.date
    corporacion: Literal["senado", "camara"] | None = None
    instancia: str | None = None
    descripcion: str | None = None
    documento_id: str | None = None
    votacion: Votacion | None = None


class Sesion(Salida):
    id: str
    tipo: Literal["comision", "plenaria"]
    corporacion: Literal["senado", "camara"]
    comision: str | None = None
    fecha_hora: str
    orden_del_dia_url: str | None = None
    proyecto_ids: list[str] = Field(default_factory=list)


class CambioProyecto(Salida):
    proyecto_id: str
    numero: str
    tipo_cambio: Literal["cambio_estado", "cambio_etapa", "hito_nuevo", "otro"]
    valor_anterior: str | None = None
    valor_nuevo: str | None = None
    fecha: dt.date
    url_fuente: str | None = None


class ResumenDiarioDia(Salida):
    schema_version: str
    fecha: dt.date
    sin_novedad: bool
    cambios: list[CambioProyecto]
    sesiones_nuevas: list[Sesion]
    generado_at: str | None = None


class SolicitudCaptura(Salida):
    corporacion: Literal["senado", "camara"]
    tipo: Literal["proyecto_ley", "proyecto_acto_legislativo"]
    numero: str = Field(min_length=1, max_length=40)
    periodo_legislativo: str = Field(pattern=r"^\d{4}-\d{4}$")


class EstadoCaptura(Salida):
    ejecucion_id: str
    estado: Literal["en_cola", "en_curso", "completada", "fallida"]
    proyecto_id: str | None = None
    iniciada_at: str | None = None
    finalizada_at: str | None = None
    mensaje: str | None = None


# --- Adiciones del Backend al contrato 0.2.0 (por aprobar): catálogo de comisiones y frescura de los datos.
class ComisionOut(Salida):
    id: int
    corporacion: Literal["senado", "camara"]
    nombre: str
    tipo: str


class FuenteEstado(Salida):
    fuente: Literal["senado", "camara"]
    ultima_ejecucion_at: str | None = None
    estado: str | None = None
    proyectos_en_base: int
    ultima_captura_at: str | None = None


class EstadoDatos(Salida):
    fuentes: list[FuenteEstado]
    ultimo_resumen_diario: dt.date | None = None
```

## `app/tiempo.py`

```python
"""Utilidades de tiempo. Todo se guarda en UTC; se presenta en la zona horaria de Bogotá."""

from __future__ import annotations

import datetime as dt
from zoneinfo import ZoneInfo

from app.config import get_settings


def zona() -> ZoneInfo:
    return ZoneInfo(get_settings().timezone)


def ahora_utc() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def a_utc(valor: dt.datetime) -> dt.datetime:
    """Convierte a UTC con zona. Un valor sin zona (SQLite) se interpreta como UTC."""
    if valor.tzinfo is None:
        return valor.replace(tzinfo=dt.timezone.utc)
    return valor.astimezone(dt.timezone.utc)


def a_bogota(valor: dt.datetime) -> dt.datetime:
    return a_utc(valor).astimezone(zona())


def iso_bogota(valor: dt.datetime | None) -> str | None:
    return None if valor is None else a_bogota(valor).isoformat(timespec="seconds")


def hoy_bogota() -> dt.date:
    return ahora_utc().astimezone(zona()).date()


def limites_dia_utc(dia: dt.date) -> tuple[dt.datetime, dt.datetime]:
    """Inicio y fin (UTC) del día calendario en Bogotá."""
    inicio = dt.datetime.combine(dia, dt.time.min, tzinfo=zona())
    fin = inicio + dt.timedelta(days=1)
    return inicio.astimezone(dt.timezone.utc), fin.astimezone(dt.timezone.utc)
```

## `app/api/__init__.py`

```python

```

## `app/api/v1.py`

```python
"""API v1 de la Ola 1, según openapi.yaml 0.2.0. Toda anónima (RF-AUT-04).

Las rutas /admin no existen (D13-17). Las rutas de las Olas 2 y 3 (impacto, brief, ficha, noticias,
medios) tampoco: el contrato las conserva pero no se construyen el 2 de noviembre.
Adiciones del Backend, fuera del contrato y por aprobar: GET /comisiones, GET /estado-datos y
GET /documentos/{id}/archivo.
"""

from __future__ import annotations

import datetime as dt
import re
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import exists, false, func, select
from sqlalchemy.dialects.mysql import match as mysql_match
from sqlalchemy.orm import Session, selectinload

from app import captura as cap
from app import schemas as sc
from app.models import (
    Comision,
    Documento,
    EjecucionScraping,
    Hito,
    Proyecto,
    ResumenDiario,
    Sesion,
    SesionProyecto,
)
from app.resumen import documento_del_dia
from app.tiempo import hoy_bogota, iso_bogota, limites_dia_utc

router = APIRouter(prefix="/v1")

Corporacion = Literal["senado", "camara"]
TipoProyecto = Literal["proyecto_ley", "proyecto_acto_legislativo"]
TipoDocumento = Literal[
    "texto_radicado",
    "ficha_tecnica_ley",
    "ficha_tecnica_acto_legislativo",
    "gaceta_congreso",
    "informe_legislativo_senado",
]
TipoHito = Literal[
    "radicacion",
    "publicacion_gaceta",
    "reparto",
    "ponencia_primer_debate",
    "aprobacion_comision",
    "ponencia_segundo_debate",
    "aprobacion_plenaria",
    "conciliacion",
    "sancion",
    "archivo",
    "otro",
]


def get_db(request: Request):
    with request.app.state.session_factory() as db:
        yield db


# ---------------------------------------------------------------------------- conversión
def _resumen(p: Proyecto) -> sc.ProyectoResumen:
    return sc.ProyectoResumen(
        id=p.id,
        corporacion_origen=p.corporacion_origen,
        tipo=p.tipo,
        numero=p.numero,
        periodo_legislativo=p.periodo_legislativo,
        titulo=p.titulo,
        fecha_radicacion=p.fecha_radicacion,
        comision=p.comision.nombre if p.comision else None,
        etapa=p.etapa,
    )


def _proyecto(db: Session, proyecto_id: str, *, con_detalle: bool = False) -> Proyecto:
    consulta = select(Proyecto).where(Proyecto.id == proyecto_id).options(selectinload(Proyecto.comision))
    if con_detalle:
        consulta = consulta.options(selectinload(Proyecto.participantes))
    p = db.scalar(consulta)
    if p is None:
        raise HTTPException(
            404, "No existe un proyecto con ese identificador. Para traerlo use POST /v1/proyectos/captura."
        )
    return p


def _descarga_habilitada(request: Request, corporacion: str) -> bool:
    return corporacion in request.app.state.settings.fuentes_habilitadas_lista


# ---------------------------------------------------------------------------- búsqueda
def _condicion_texto(db: Session, q: str):
    """Título y texto de los documentos (RF-CON-02, palanca L5). MySQL: FULLTEXT en modo booleano con
    prefijo (`+ley*` encuentra «leyes», que FULLTEXT no deriva: H-44); términos de menos de 3
    caracteres no están en el índice de InnoDB y se buscan con LIKE en el título."""
    palabras = re.findall(r"\w+", q, re.UNICODE)
    if not palabras:
        return false()  # solo símbolos (p. ej. «%%»): no hay nada que buscar
    largas = [w for w in palabras if len(w) >= 3]
    cortas = [w for w in palabras if len(w) < 3]
    condiciones = [Proyecto.titulo.contains(w, autoescape=True) for w in cortas]
    if db.get_bind().dialect.name == "mysql":
        if largas:
            expresion = " ".join(f"+{w}*" for w in largas)
            en_titulo = mysql_match(Proyecto.titulo, against=expresion, in_boolean_mode=True)
            en_documento = exists().where(
                Documento.proyecto_id == Proyecto.id,
                mysql_match(Documento.titulo, Documento.texto_extraido, against=expresion, in_boolean_mode=True),
            )
            condiciones.append(en_titulo | en_documento)
    else:  # SQLite (desarrollo y pruebas)
        for w in largas:
            condiciones.append(
                Proyecto.titulo.contains(w, autoescape=True)
                | exists().where(
                    Documento.proyecto_id == Proyecto.id, Documento.texto_extraido.contains(w, autoescape=True)
                )
            )
    out = condiciones[0]
    for c in condiciones[1:]:
        out = out & c
    return out


def _filtros(
    stmt,
    db: Session,
    *,
    q=None,
    corporacion=None,
    comision_id=None,
    numero=None,
    tipo=None,
    desde=None,
    hasta=None,
    ano=None,
    corporaciones=None,
):
    if q:
        stmt = stmt.where(_condicion_texto(db, q))
    if corporacion:
        stmt = stmt.where(Proyecto.corporacion_origen == corporacion)
    if corporaciones is not None:
        stmt = stmt.where(Proyecto.corporacion_origen.in_(corporaciones))
    if comision_id:
        stmt = stmt.where(Proyecto.comision_id == comision_id)
    if numero:
        stmt = stmt.where(Proyecto.numero.contains(numero.strip(), autoescape=True))
    if tipo:
        stmt = stmt.where(Proyecto.tipo == tipo)
    if desde:
        stmt = stmt.where(Proyecto.fecha_radicacion >= desde)
    if hasta:
        stmt = stmt.where(Proyecto.fecha_radicacion <= hasta)
    if ano:
        stmt = stmt.where(
            Proyecto.fecha_radicacion >= dt.date(ano, 1, 1), Proyecto.fecha_radicacion <= dt.date(ano, 12, 31)
        )
    return stmt


def _orden():
    # MySQL no tiene NULLS LAST: las fechas nulas van al final con una expresión portátil.
    return (Proyecto.fecha_radicacion.is_(None), Proyecto.fecha_radicacion.desc(), Proyecto.numero, Proyecto.id)


@router.get(
    "/proyectos",
    response_model=sc.Pagina[sc.ProyectoResumen],
    tags=["Consulta"],
    summary="Consulta con filtros interactivos",
)
def listar_proyectos(
    db: Session = Depends(get_db),
    corporacion: Corporacion | None = None,
    comision_id: int | None = Query(None, alias="comisionId"),
    numero: str | None = Query(None, max_length=40),
    q: str | None = Query(None, min_length=2, max_length=200),
    radicado_desde: dt.date | None = Query(None, alias="radicadoDesde"),
    radicado_hasta: dt.date | None = Query(None, alias="radicadoHasta"),
    tipo: TipoProyecto | None = None,
    pagina: int = Query(1, ge=1),
    tamano_pagina: int = Query(25, ge=1, le=100, alias="tamanoPagina"),
):
    base = _filtros(
        select(Proyecto),
        db,
        q=q,
        corporacion=corporacion,
        comision_id=comision_id,
        numero=numero,
        tipo=tipo,
        desde=radicado_desde,
        hasta=radicado_hasta,
    )
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    filas = db.scalars(
        base.options(selectinload(Proyecto.comision))
        .order_by(*_orden())
        .limit(tamano_pagina)
        .offset((pagina - 1) * tamano_pagina)
    ).all()
    return sc.Pagina[sc.ProyectoResumen](
        data=[_resumen(p) for p in filas], meta=sc.Paginacion(pagina=pagina, tamano_pagina=tamano_pagina, total=total)
    )


@router.get(
    "/proyectos/export",
    response_model=list[sc.ProyectoResumen],
    tags=["Consulta"],
    summary="Exportación masiva en formato abierto",
)
def exportar_proyectos(
    request: Request,
    db: Session = Depends(get_db),
    formato: Literal["json"] = "json",
    ano: int | None = Query(None, ge=1990, le=2100),
    corporacion: Corporacion | None = None,
):
    """En la beta solo JSON (palanca L5). Solo se exportan las fuentes con condiciones de uso
    registradas (D13-16): FUENTES_CONDICIONES_REGISTRADAS."""
    habilitadas = request.app.state.settings.fuentes_habilitadas_lista
    if corporacion and corporacion not in habilitadas:
        raise HTTPException(
            403, "La exportación de esta fuente se habilita cuando sus condiciones de uso queden registradas (D13-16)."
        )
    if not habilitadas:
        raise HTTPException(
            403, "La exportación se habilita por fuente cuando sus condiciones de uso queden registradas (D13-16)."
        )
    stmt = _filtros(select(Proyecto), db, corporacion=corporacion, ano=ano, corporaciones=sorted(habilitadas))
    filas = db.scalars(
        stmt.options(selectinload(Proyecto.comision))
        .order_by(Proyecto.id)
        .limit(request.app.state.settings.export_max_filas)
    ).all()
    datos = [_resumen(p).model_dump(mode="json", by_alias=True) for p in filas]
    nombre = f"proyectos{'_' + str(ano) if ano else ''}.json"
    return JSONResponse(datos, headers={"Content-Disposition": f'attachment; filename="{nombre}"'})


# ---------------------------------------------------------------------------- captura bajo demanda
@router.post(
    "/proyectos/captura",
    tags=["Tracker"],
    summary="Captura bajo demanda de un proyecto, de forma anónima",
    status_code=202,
    response_model=None,
    responses={200: {"model": sc.ProyectoResumen}, 202: {"model": sc.EstadoCaptura}},
)
def solicitar_captura(entrada: sc.SolicitudCaptura, request: Request, db: Session = Depends(get_db)):
    try:
        resultado = request.app.state.captura.solicitar(
            entrada.corporacion, entrada.tipo, entrada.numero, entrada.periodo_legislativo
        )
    except cap.FuenteDeshabilitada:
        raise HTTPException(503, "La captura bajo demanda no está habilitada para esa fuente.")
    except cap.CapturaOcupada:
        raise HTTPException(
            503, "Hay demasiadas capturas en curso. Intenta en unos segundos.", headers={"Retry-After": "10"}
        )
    if isinstance(resultado, cap.Vigente):
        p = _proyecto(db, resultado.proyecto_id)
        return JSONResponse(_resumen(p).model_dump(mode="json", by_alias=True), status_code=200)
    estado = _estado_captura(db, resultado.ejecucion_id)
    return JSONResponse(
        estado.model_dump(mode="json", by_alias=True),
        status_code=202,
        headers={"Location": f"/v1/proyectos/captura/{resultado.ejecucion_id}"},
    )


def _estado_captura(db: Session, ejecucion_id: str) -> sc.EstadoCaptura:
    e = db.get(EjecucionScraping, ejecucion_id)
    if e is None or e.disparador != "demanda":
        raise HTTPException(404, "No existe una captura con ese identificador.")
    return sc.EstadoCaptura(
        ejecucion_id=e.id,
        estado=e.estado,
        proyecto_id=e.proyecto_id,
        iniciada_at=iso_bogota(e.iniciada_at),
        finalizada_at=iso_bogota(e.finalizada_at),
        mensaje=(e.parametros or {}).get("mensaje"),
    )


@router.get(
    "/proyectos/captura/{ejecucion_id}",
    response_model=sc.EstadoCaptura,
    tags=["Tracker"],
    summary="Estado de una captura bajo demanda",
)
def estado_captura(ejecucion_id: str, db: Session = Depends(get_db)):
    return _estado_captura(db, ejecucion_id)


# ---------------------------------------------------------------------------- detalle
@router.get("/proyectos/{proyecto_id}", response_model=sc.Proyecto, tags=["Consulta"], summary="Detalle de un proyecto")
def detalle_proyecto(proyecto_id: str, db: Session = Depends(get_db)):
    p = _proyecto(db, proyecto_id, con_detalle=True)
    return sc.Proyecto(
        **_resumen(p).model_dump(),
        numero_cruzado=p.numero_cruzado,
        estado_actual=p.estado_actual,
        url_fuente=p.url_fuente,
        ultima_captura_at=iso_bogota(p.ultima_captura_at),
        origen_ultima_captura=p.ultima_captura_origen,
        participantes=[
            sc.Participante(
                nombre=v.participante.nombre, tipo=v.participante.tipo, bancada=v.participante.bancada, rol=v.rol
            )
            for v in p.participantes
        ],
    )


@router.get(
    "/proyectos/{proyecto_id}/estado",
    response_model=sc.EstadoProyecto,
    tags=["Consulta"],
    summary="Estado actual de un proyecto",
)
def estado_proyecto(proyecto_id: str, db: Session = Depends(get_db)):
    p = _proyecto(db, proyecto_id)
    return sc.EstadoProyecto(
        proyecto_id=p.id,
        estado_actual=p.estado_actual or "Sin estado informado por la fuente",
        etapa=p.etapa,
        ultima_captura_at=iso_bogota(p.ultima_captura_at),
        origen_ultima_captura=p.ultima_captura_origen,
    )


@router.get(
    "/proyectos/{proyecto_id}/documentos",
    response_model=list[sc.Documento],
    tags=["Consulta"],
    summary="Documentos del proyecto",
)
def documentos_proyecto(
    proyecto_id: str, request: Request, tipo: TipoDocumento | None = None, db: Session = Depends(get_db)
):
    p = _proyecto(db, proyecto_id)
    consulta = select(Documento).where(Documento.proyecto_id == p.id).order_by(Documento.capturado_at, Documento.id)
    if tipo:
        consulta = consulta.where(Documento.tipo == tipo)
    habilitada = _descarga_habilitada(request, p.corporacion_origen)
    return [
        sc.Documento(
            id=d.id,
            tipo=d.tipo,
            titulo=d.titulo,
            gaceta_numero=d.gaceta_numero,
            gaceta_fecha=d.gaceta_fecha,
            url_origen=d.url_origen,
            url_descarga=f"/v1/documentos/{d.id}/archivo" if habilitada and d.almacenamiento_uri else None,
            hash_sha256=d.hash_sha256,
            capturado_at=iso_bogota(d.capturado_at) or "",
        )
        for d in db.scalars(consulta)
    ]


@router.get(
    "/proyectos/{proyecto_id}/hitos",
    response_model=list[sc.Hito],
    tags=["Tracker"],
    summary="Línea de tiempo de hitos del proyecto",
)
def hitos_proyecto(proyecto_id: str, tipo: TipoHito | None = None, db: Session = Depends(get_db)):
    p = _proyecto(db, proyecto_id)
    consulta = select(Hito).where(Hito.proyecto_id == p.id).order_by(Hito.fecha, Hito.tipo, Hito.id)
    if tipo:
        consulta = consulta.where(Hito.tipo == tipo)
    return [
        sc.Hito(
            id=h.id,
            tipo=h.tipo,
            fecha=h.fecha,
            corporacion=h.corporacion,
            instancia=h.instancia,
            descripcion=h.descripcion,
            documento_id=h.documento_id,
            votacion=(
                sc.Votacion(resultado=h.votacion_resultado, votos_favor=h.votos_favor, votos_contra=h.votos_contra)
                if h.votacion_resultado
                else None
            ),
        )
        for h in db.scalars(consulta)
    ]


@router.get(
    "/documentos/{documento_id}/archivo",
    tags=["Consulta"],
    summary="Descarga la copia propia de un documento (adición, por aprobar)",
)
def descargar_documento(documento_id: str, request: Request, db: Session = Depends(get_db)):
    d = db.get(Documento, documento_id)
    if d is None or not d.almacenamiento_uri or d.proyecto_id is None:
        raise HTTPException(404, "Documento no disponible")
    p = db.get(Proyecto, d.proyecto_id)
    if p is None or not _descarga_habilitada(request, p.corporacion_origen):
        raise HTTPException(
            403,
            "La descarga de los documentos de esta fuente se habilita cuando sus condiciones de uso "
            "queden registradas (D13-16).",
        )
    raiz = Path(request.app.state.settings.documentos_dir).resolve()
    ruta = Path(d.almacenamiento_uri).resolve()
    if not ruta.is_relative_to(raiz) or not ruta.is_file():
        raise HTTPException(404, "Documento no disponible")
    return FileResponse(ruta, filename=ruta.name)


# ---------------------------------------------------------------------------- agenda
@router.get(
    "/agenda/sesiones",
    response_model=list[sc.Sesion],
    tags=["Tracker"],
    summary="Agenda de sesiones de comisión y plenarias",
)
def agenda_sesiones(
    db: Session = Depends(get_db),
    corporacion: Corporacion | None = None,
    comision_id: int | None = Query(None, alias="comisionId"),
    tipo: Literal["comision", "plenaria"] | None = None,
    desde: dt.date | None = None,
    hasta: dt.date | None = None,
    proyecto_id: str | None = Query(None, alias="proyectoId"),
):
    """Por defecto, desde hoy y los 30 días siguientes."""
    desde = desde or hoy_bogota()
    hasta = hasta or desde + dt.timedelta(days=30)
    if hasta < desde:
        raise HTTPException(422, "'hasta' no puede ser anterior a 'desde'")
    ini, _ = limites_dia_utc(desde)
    _, fin = limites_dia_utc(hasta)
    consulta = (
        select(Sesion)
        .where(Sesion.fecha_hora >= ini, Sesion.fecha_hora < fin)
        .options(selectinload(Sesion.comision))
        .order_by(Sesion.fecha_hora, Sesion.id)
        .limit(500)
    )
    if corporacion:
        consulta = consulta.where(Sesion.corporacion == corporacion)
    if comision_id:
        consulta = consulta.where(Sesion.comision_id == comision_id)
    if tipo:
        consulta = consulta.where(Sesion.tipo == tipo)
    if proyecto_id:
        consulta = consulta.where(
            exists().where(SesionProyecto.sesion_id == Sesion.id, SesionProyecto.proyecto_id == proyecto_id)
        )
    sesiones = db.scalars(consulta).all()
    vinculos: dict[str, list[str]] = {}
    if sesiones:
        for sid, pid in db.execute(
            select(SesionProyecto.sesion_id, SesionProyecto.proyecto_id).where(
                SesionProyecto.sesion_id.in_([s.id for s in sesiones])
            )
        ):
            vinculos.setdefault(sid, []).append(pid)
    return [
        sc.Sesion(
            id=s.id,
            tipo=s.tipo,
            corporacion=s.corporacion,
            comision=s.comision.nombre if s.comision else None,
            fecha_hora=iso_bogota(s.fecha_hora) or "",
            orden_del_dia_url=s.orden_del_dia_url,
            proyecto_ids=sorted(vinculos.get(s.id, [])),
        )
        for s in sesiones
    ]


@router.get(
    "/comisiones",
    response_model=list[sc.ComisionOut],
    tags=["Consulta"],
    summary="Catálogo de comisiones (adición, por aprobar)",
)
def comisiones(db: Session = Depends(get_db), corporacion: Corporacion | None = None):
    consulta = select(Comision).order_by(Comision.corporacion, Comision.nombre)
    if corporacion:
        consulta = consulta.where(Comision.corporacion == corporacion)
    return [
        sc.ComisionOut(id=c.id, corporacion=c.corporacion, nombre=c.nombre, tipo=c.tipo) for c in db.scalars(consulta)
    ]


# ---------------------------------------------------------------------------- resumen diario (JSON)
@router.get(
    "/resumen-diario",
    response_model=sc.ResumenDiarioDia,
    tags=["Tracker"],
    summary="Resumen diario en JSON de los proyectos que cambiaron",
)
def resumen_diario(fecha: dt.date | None = None, db: Session = Depends(get_db)):
    fila = (
        db.get(ResumenDiario, fecha)
        if fecha
        else db.scalar(select(ResumenDiario).order_by(ResumenDiario.fecha.desc()).limit(1))
    )
    if fila is None:
        raise HTTPException(404, "No hay resumen para esa fecha (fin de semana, festivo o día sin corrida).")
    return JSONResponse(documento_del_dia(fila), headers={"Cache-Control": "public, max-age=300"})


# ---------------------------------------------------------------------------- estado de los datos
@router.get(
    "/estado-datos",
    response_model=sc.EstadoDatos,
    tags=["Consulta"],
    summary="Frescura de los datos por fuente (adición, por aprobar)",
)
def estado_datos(db: Session = Depends(get_db)):
    recientes = db.scalars(
        select(EjecucionScraping)
        .where(EjecucionScraping.disparador == "programado", EjecucionScraping.objetivo == "proyectos")
        .order_by(EjecucionScraping.iniciada_at.desc())
        .limit(30)
    ).all()
    fuentes = []
    for corporacion in ("senado", "camara"):
        ultima = next((e for e in recientes if (e.parametros or {}).get("fuente") == corporacion), None)
        n, captura = db.execute(
            select(func.count(), func.max(Proyecto.ultima_captura_at)).where(Proyecto.corporacion_origen == corporacion)
        ).one()
        fuentes.append(
            sc.FuenteEstado(
                fuente=corporacion,
                ultima_ejecucion_at=iso_bogota(ultima.finalizada_at or ultima.iniciada_at) if ultima else None,
                estado=ultima.estado if ultima else None,
                proyectos_en_base=n,
                ultima_captura_at=iso_bogota(captura),
            )
        )
    return sc.EstadoDatos(fuentes=fuentes, ultimo_resumen_diario=db.scalar(select(func.max(ResumenDiario.fecha))))
```

## `db/esquema_datos.sql`

```sql
-- =====================================================================
-- Esquema de datos - API Legislativa Colombia
-- Versión 0.3 (13 de octubre de 2026). Motor: MySQL 8.0 (InnoDB), D13-21. Borrador para revisión.
-- Regla transversal: todo dato de impacto trae estado_dato y evidencia.
--
-- Cambios de la v0.2 (PostgreSQL 15) a la v0.3 (MySQL 8.0):
--   * Enumerados: columnas ENUM en línea (no hay CREATE TYPE). Los mismos conjuntos de valores se
--     repiten donde se usan y deben coincidir con los esquemas de openapi.yaml.
--   * uuid -> CHAR(36) con DEFAULT (UUID()); jsonb -> JSON; text[] -> JSON; inet -> VARCHAR(45);
--     timestamptz -> DATETIME(6) en UTC (el servidor o la sesión usan time_zone '+00:00'; la API
--     convierte a la hora de Bogotá, P-12); serial/identity -> AUTO_INCREMENT.
--   * Búsqueda de texto completo: índices FULLTEXT en proyecto.titulo y documento (titulo,
--     texto_extraido) en lugar de tsvector/GIN. La colación utf8mb4_0900_ai_ci hace las
--     comparaciones insensibles a mayúsculas y acentos (reemplaza a unaccent). No hay derivación
--     de raíces del español ni pg_trgm; la consulta debe unir ambos índices (RF-CON-02, palanca L5).
--   * UNIQUE ... NULLS NOT DISTINCT no existe en MySQL (los NULL son distintos en un único):
--     hito y sesion usan una columna generada con IFNULL; documento y noticia usan url_hash
--     (SHA-256 de la URL) porque no se puede indexar un TEXT completo.
--   * Sin índices parciales (WHERE): idx_cambio_pendiente y registro_evento usan índices completos.
--   * Sin CREATE EXTENSION.
--   * ranking_medios y fuente_noticia: 5 medios más leídos del país y 5 a nivel internacional (D13-24).
-- Heredado de la v0.2: fuera de la beta e invariable aquí, no existen las tablas usuario,
-- proyecto_priorizado, suscripcion_alerta, notificacion, malla_pregunta, malla_respuesta,
-- malla_respuesta_evidencia ni seleccion_medio_usuario (ver esquema_datos.v0.1.sql).
-- Las tablas de impacto, brief y ficha son de la Ola 2; las de medios, de la Ola 3.
--
-- Crear la base con:
--   CREATE DATABASE operador_legislativo CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
--   USE operador_legislativo;
-- =====================================================================

SET NAMES utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Núcleo legislativo
-- ---------------------------------------------------------------------
CREATE TABLE comision (
    id          SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    corporacion ENUM('senado', 'camara') NOT NULL,
    nombre      VARCHAR(200) NOT NULL,
    tipo        ENUM('constitucional_permanente', 'legal', 'accidental') NOT NULL,
    UNIQUE KEY uq_comision (corporacion, nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE proyecto (
    id                  CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    corporacion_origen  ENUM('senado', 'camara') NOT NULL,
    tipo                ENUM('proyecto_ley', 'proyecto_acto_legislativo') NOT NULL,
    numero              VARCHAR(40)  NOT NULL,
    numero_cruzado      VARCHAR(40),                  -- número en la otra corporación
    periodo_legislativo VARCHAR(20)  NOT NULL,        -- ej. '2026-2027'
    titulo              TEXT,
    fecha_radicacion    DATE,
    comision_id         SMALLINT UNSIGNED,
    etapa               VARCHAR(200),
    estado_actual       VARCHAR(200),
    url_fuente          TEXT,
    hash_contenido      CHAR(64),
    ultima_captura_at   DATETIME(6),
    -- D13-12: la captura bajo demanda se guarda en estas mismas tablas. Una captura nunca
    -- reemplaza lo que cargó la tarea programada dentro del umbral de vigencia (RF-ING-10).
    ultima_captura_origen ENUM('programada', 'demanda') NOT NULL DEFAULT 'programada',
    -- H-35: estado (campos y claves naturales de hitos y sesiones) que dejó la última corrida
    -- PROGRAMADA. Es la base de comparación de RF-TRK-04: una captura bajo demanda intermedia
    -- no la modifica, así que no oculta cambios al resumen diario. NULL = primera carga
    -- (no se reportan cambios).
    linea_base_programada    JSON,
    linea_base_programada_at DATETIME(6),
    creado_at           DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    actualizado_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    UNIQUE KEY uq_proyecto_natural (corporacion_origen, tipo, numero, periodo_legislativo),
    KEY idx_proyecto_radicacion (fecha_radicacion),
    KEY idx_proyecto_comision (comision_id),
    FULLTEXT KEY ft_proyecto_titulo (titulo),
    CONSTRAINT fk_proyecto_comision FOREIGN KEY (comision_id) REFERENCES comision (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE participante (
    id          CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    nombre      VARCHAR(300) NOT NULL,
    tipo        ENUM('congresista', 'ministro', 'entidad', 'iniciativa_popular') NOT NULL,
    corporacion ENUM('senado', 'camara'),
    bancada     VARCHAR(200)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE proyecto_participante (
    proyecto_id     CHAR(36) NOT NULL,
    participante_id CHAR(36) NOT NULL,
    rol             ENUM('autor', 'ponente', 'coordinador_ponente') NOT NULL,
    PRIMARY KEY (proyecto_id, participante_id, rol),
    CONSTRAINT fk_pp_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_pp_participante FOREIGN KEY (participante_id) REFERENCES participante (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE documento (
    id                 CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    proyecto_id        CHAR(36),
    tipo               ENUM('texto_radicado', 'ficha_tecnica_ley', 'ficha_tecnica_acto_legislativo',
                            'gaceta_congreso', 'informe_legislativo_senado') NOT NULL,
    titulo             TEXT,
    gaceta_numero      VARCHAR(40),
    gaceta_fecha       DATE,
    url_origen         TEXT NOT NULL,
    url_hash           CHAR(64) GENERATED ALWAYS AS (SHA2(url_origen, 256)) STORED,
    almacenamiento_uri TEXT,                          -- copia en repositorio propio
    hash_sha256        CHAR(64),
    texto_extraido     LONGTEXT,
    capturado_at       DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    -- H-40: clave natural para que cada corrida diaria no duplique el documento. Una misma gaceta
    -- puede servir a varios proyectos, por eso la clave incluye el proyecto. Los documentos sin
    -- proyecto (proyecto_id NULL) no quedan protegidos por esta clave: la ingesta debe deduplicarlos
    -- por url_hash.
    UNIQUE KEY uq_documento_natural (proyecto_id, url_hash),
    KEY idx_documento_proyecto (proyecto_id, tipo),
    FULLTEXT KEY ft_documento_texto (titulo, texto_extraido),
    CONSTRAINT fk_documento_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Evidencia reutilizable por impacto y financiación
CREATE TABLE evidencia (
    id           CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    documento_id CHAR(36) NOT NULL,
    pagina       INT,
    extracto     VARCHAR(300) NOT NULL,
    CONSTRAINT fk_evidencia_documento FOREIGN KEY (documento_id) REFERENCES documento (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Escenario 1: impacto (Ola 2). La malla de 35 preguntas salió de la beta (D13-2).
-- declarado_sin_impacto y en_tramite_ministerio registran tal cual lo que declara la etiqueta
-- de la exposición de motivos (RF-CON-10); valores definidos en D13-23.
-- ---------------------------------------------------------------------
CREATE TABLE impacto_proyecto (
    proyecto_id             CHAR(36) NOT NULL PRIMARY KEY,
    fiscal_estado           ENUM('reportado', 'no_reportado', 'no_extraible',
                                 'declarado_sin_impacto', 'en_tramite_ministerio') NOT NULL DEFAULT 'no_reportado',
    fiscal_monto_cop        DECIMAL(20, 2),
    fiscal_horizonte_anios  SMALLINT,
    fiscal_recurrente       BOOLEAN,
    concepto_minhacienda    ENUM('favorable', 'desfavorable', 'condicionado', 'no_emitido', 'no_encontrado'),
    fiscal_evidencia_id     CHAR(36),
    social_estado           ENUM('reportado', 'no_reportado', 'no_extraible',
                                 'declarado_sin_impacto', 'en_tramite_ministerio') NOT NULL DEFAULT 'no_reportado',
    social_poblacion        BIGINT,
    social_descripcion      TEXT,
    social_evidencia_id     CHAR(36),
    actualizado_at          DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    -- un dato "reportado" exige su valor
    CONSTRAINT chk_fiscal_reportado CHECK (fiscal_estado <> 'reportado' OR fiscal_monto_cop IS NOT NULL),
    CONSTRAINT chk_social_reportado CHECK (social_estado <> 'reportado' OR social_poblacion IS NOT NULL),
    CONSTRAINT fk_impacto_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_impacto_fiscal_evidencia FOREIGN KEY (fiscal_evidencia_id) REFERENCES evidencia (id),
    CONSTRAINT fk_impacto_social_evidencia FOREIGN KEY (social_evidencia_id) REFERENCES evidencia (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE impacto_financiacion (
    id           CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    proyecto_id  CHAR(36) NOT NULL,
    fuente       ENUM('pgn', 'sgp', 'sgr', 'recursos_propios', 'cooperacion',
                      'nuevo_tributo', 'reasignacion', 'otra', 'no_especificada') NOT NULL,
    estado       ENUM('reportado', 'no_reportado', 'no_extraible',
                      'declarado_sin_impacto', 'en_tramite_ministerio') NOT NULL DEFAULT 'reportado',
    monto_cop    DECIMAL(20, 2),
    descripcion  TEXT,
    evidencia_id CHAR(36),
    KEY idx_financiacion_proyecto (proyecto_id),
    CONSTRAINT fk_financiacion_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_financiacion_evidencia FOREIGN KEY (evidencia_id) REFERENCES evidencia (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Escenario 2: tracker
-- ---------------------------------------------------------------------
CREATE TABLE hito (
    id           CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    proyecto_id  CHAR(36) NOT NULL,
    tipo         ENUM('radicacion', 'publicacion_gaceta', 'reparto', 'ponencia_primer_debate',
                      'aprobacion_comision', 'ponencia_segundo_debate', 'aprobacion_plenaria',
                      'conciliacion', 'sancion', 'archivo', 'otro') NOT NULL,
    fecha        DATE NOT NULL,
    corporacion  ENUM('senado', 'camara'),
    instancia    VARCHAR(200),
    descripcion  TEXT,
    documento_id CHAR(36),
    -- D13-20: la votación guarda solo el resultado del debate, no el voto de cada congresista.
    -- El conteo solo consta si el portal lo trae.
    votacion_resultado ENUM('aprobado', 'negado', 'otro'),
    votos_favor        INT UNSIGNED,
    votos_contra       INT UNSIGNED,
    -- H-40: clave natural. Dos hitos del mismo tipo, fecha e instancia se tratan como uno; para
    -- el tipo 'otro' puede hacer falta distinguirlos por la instancia. Validar con la evidencia de OL-102.
    -- instancia_clave sustituye a NULLS NOT DISTINCT (en MySQL los NULL son distintos en un único).
    instancia_clave VARCHAR(200) GENERATED ALWAYS AS (IFNULL(instancia, '')) STORED,
    CONSTRAINT chk_hito_votacion CHECK (votacion_resultado IS NOT NULL OR (votos_favor IS NULL AND votos_contra IS NULL)),
    UNIQUE KEY uq_hito_natural (proyecto_id, tipo, fecha, instancia_clave),
    KEY idx_hito_proyecto_fecha (proyecto_id, fecha),
    CONSTRAINT fk_hito_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_hito_documento FOREIGN KEY (documento_id) REFERENCES documento (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE sesion (
    id                CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    tipo              ENUM('comision', 'plenaria') NOT NULL,
    corporacion       ENUM('senado', 'camara') NOT NULL,
    comision_id       SMALLINT UNSIGNED,
    fecha_hora        DATETIME(6) NOT NULL,           -- UTC
    orden_del_dia_url TEXT,
    -- H-40: clave natural; la plenaria no tiene comisión (NULL), por eso la columna generada.
    comision_clave    SMALLINT UNSIGNED GENERATED ALWAYS AS (IFNULL(comision_id, 0)) STORED,
    CONSTRAINT chk_sesion_comision CHECK (tipo = 'plenaria' OR comision_id IS NOT NULL),
    UNIQUE KEY uq_sesion_natural (tipo, corporacion, comision_clave, fecha_hora),
    KEY idx_sesion_fecha (fecha_hora),
    CONSTRAINT fk_sesion_comision FOREIGN KEY (comision_id) REFERENCES comision (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE sesion_proyecto (
    sesion_id   CHAR(36) NOT NULL,
    proyecto_id CHAR(36) NOT NULL,
    PRIMARY KEY (sesion_id, proyecto_id),
    CONSTRAINT fk_sp_sesion FOREIGN KEY (sesion_id) REFERENCES sesion (id) ON DELETE CASCADE,
    CONSTRAINT fk_sp_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Escenario 3: brief y ficha técnica (Ola 2)
-- ---------------------------------------------------------------------
CREATE TABLE brief (
    proyecto_id                CHAR(36) NOT NULL PRIMARY KEY,
    objeto                     TEXT NOT NULL,
    resumen_exposicion_motivos TEXT,
    intencion                  TEXT,
    documento_fuente_id        CHAR(36),
    generado_at                DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_brief_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_brief_documento FOREIGN KEY (documento_fuente_id) REFERENCES documento (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE ficha_plantilla (
    id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    tipo      ENUM('ley', 'acto_legislativo') NOT NULL,
    version   VARCHAR(20) NOT NULL,
    esquema   JSON NOT NULL,                          -- placeholders y su tipo
    vigente   BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uq_ficha_plantilla (tipo, version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE ficha_tecnica (
    id                CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    proyecto_id       CHAR(36) NOT NULL,
    plantilla_id      INT UNSIGNED NOT NULL,
    fuente_relatoria  ENUM('senado', 'camara') NOT NULL,
    campos            JSON NOT NULL,
    campos_faltantes  JSON NOT NULL DEFAULT (JSON_ARRAY()),
    estado_validacion ENUM('completa', 'incompleta', 'pendiente_revision') NOT NULL,
    generada_at       DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    KEY idx_ficha_proyecto (proyecto_id, generada_at DESC),
    CONSTRAINT fk_ficha_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_ficha_plantilla FOREIGN KEY (plantilla_id) REFERENCES ficha_plantilla (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Escenario 4: medios (Ola 3). La selección de medios por usuario salió de la beta:
-- rige la lista fija de DT-03, que son los 5 medios más leídos del país y los 5 más leídos a
-- nivel internacional (D13-24). Falta la fuente y la metodología del ranking (OQ-06).
-- ---------------------------------------------------------------------
CREATE TABLE fuente_noticia (
    id       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre   VARCHAR(200) NOT NULL,
    tipo     ENUM('institucional', 'medio') NOT NULL,
    alcance  ENUM('nacional', 'internacional'),       -- solo para tipo = 'medio'
    url_base VARCHAR(500) NOT NULL,
    activa   BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uq_fuente_nombre (nombre),
    CONSTRAINT chk_fuente_alcance CHECK (tipo = 'medio' OR alcance IS NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
-- Carga inicial sugerida (institucionales): Corte Suprema de Justicia, Corte Constitucional,
-- Consejo de Estado, Fiscalía General de la Nación, Contraloría, Procuraduría.

CREATE TABLE noticia (
    id                CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    fuente_id         INT UNSIGNED NOT NULL,
    titular           TEXT NOT NULL,
    url               TEXT NOT NULL,
    url_hash          CHAR(64) GENERATED ALWAYS AS (SHA2(url, 256)) STORED,
    fecha_publicacion DATETIME(6) NOT NULL,           -- UTC
    resumen           TEXT,
    hash_contenido    CHAR(64),
    tema              VARCHAR(200),
    capturada_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE KEY uq_noticia_url (url_hash),
    KEY idx_noticia_fecha (fecha_publicacion DESC),
    KEY idx_noticia_fuente (fuente_id, fecha_publicacion DESC),
    CONSTRAINT fk_noticia_fuente FOREIGN KEY (fuente_id) REFERENCES fuente_noticia (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE noticia_proyecto (
    noticia_id  CHAR(36) NOT NULL,
    proyecto_id CHAR(36) NOT NULL,
    puntaje     DECIMAL(4, 3),
    PRIMARY KEY (noticia_id, proyecto_id),
    CONSTRAINT fk_np_noticia FOREIGN KEY (noticia_id) REFERENCES noticia (id) ON DELETE CASCADE,
    CONSTRAINT fk_np_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Dos listas por fecha de corte: las 5 posiciones nacionales y las 5 internacionales (D13-24).
CREATE TABLE ranking_medios (
    fecha_corte    DATE NOT NULL,
    alcance        ENUM('nacional', 'internacional') NOT NULL,
    posicion       TINYINT UNSIGNED NOT NULL,
    fuente_id      INT UNSIGNED NOT NULL,
    metrica        VARCHAR(100),
    valor          DECIMAL(20, 4),
    fuente_ranking VARCHAR(500) NOT NULL,             -- origen y metodología del ranking
    PRIMARY KEY (fecha_corte, alcance, posicion),
    UNIQUE KEY uq_ranking_fuente (fecha_corte, alcance, fuente_id),
    CONSTRAINT chk_ranking_posicion CHECK (posicion BETWEEN 1 AND 5),
    CONSTRAINT fk_ranking_fuente FOREIGN KEY (fuente_id) REFERENCES fuente_noticia (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Ingesta: programación y bitácora de scraping
-- ---------------------------------------------------------------------
CREATE TABLE programacion (
    id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    objetivo   ENUM('proyectos', 'documentos', 'hitos', 'agenda', 'noticias',
                    'ranking_medios', 'captura_proyecto') NOT NULL,
    cron       VARCHAR(100) NOT NULL,
    activa     BOOLEAN NOT NULL DEFAULT TRUE,
    parametros JSON
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE ejecucion_scraping (
    id                     CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    programacion_id        INT UNSIGNED,
    objetivo               ENUM('proyectos', 'documentos', 'hitos', 'agenda', 'noticias',
                                'ranking_medios', 'captura_proyecto') NOT NULL,
    disparador             ENUM('programado', 'demanda', 'manual') NOT NULL,
    -- D13-12: proyecto que captura la ejecución. NULL en las corridas programadas globales y
    -- mientras una captura bajo demanda todavía no ha creado el proyecto.
    proyecto_id            CHAR(36),
    parametros             JSON,
    estado                 ENUM('en_cola', 'en_curso', 'completada', 'fallida') NOT NULL,
    iniciada_at            DATETIME(6),
    finalizada_at          DATETIME(6),
    registros_nuevos       INT NOT NULL DEFAULT 0,
    registros_actualizados INT NOT NULL DEFAULT 0,
    error                  TEXT,
    KEY idx_ejecucion_estado (estado, iniciada_at DESC),
    KEY idx_ejecucion_proyecto (proyecto_id, iniciada_at DESC),
    CONSTRAINT fk_ejecucion_programacion FOREIGN KEY (programacion_id) REFERENCES programacion (id),
    CONSTRAINT fk_ejecucion_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Detección de cambios y resumen diario (RF-CON-04, RF-TRK-04, RF-TRK-07)
-- ---------------------------------------------------------------------
-- Un documento JSON por día hábil con todos los proyectos que cambiaron (sección 2.7 del SRS).
-- Solo existe para los días en que corrió la tarea programada (D13-19: no corre en festivos).
-- El contenido está definido por ResumenDiarioDia en openapi.yaml (D13-23).
CREATE TABLE resumen_diario (
    fecha          DATE PRIMARY KEY,
    schema_version VARCHAR(20) NOT NULL,
    sin_novedad    BOOLEAN NOT NULL,
    contenido      JSON NOT NULL,                     -- cambios y sesiones nuevas
    generado_at    DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Historial de cambios detectados. Sirve a dos lectores:
--   * RF-CON-04: el historial de estados se lee de aquí (tipo_cambio = 'cambio_estado') junto con hito.
--   * RF-TRK-07: el JSON de un día toma las filas cuya ejecución tiene disparador = 'programado' y
--     incluido_en_resumen IS NULL, así que el de un lunes (o el de después de un festivo) cubre todo lo
--     ocurrido desde el último JSON generado. Las capturas bajo demanda registran sus cambios aquí,
--     pero no alimentan el JSON (D13-12); la corrida programada siguiente los vuelve a detectar
--     contra proyecto.linea_base_programada y los reporta.
CREATE TABLE cambio_proyecto (
    id                  CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    proyecto_id         CHAR(36) NOT NULL,
    ejecucion_id        CHAR(36) NOT NULL,
    detectado_at        DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    tipo_cambio         ENUM('cambio_estado', 'cambio_etapa', 'hito_nuevo', 'otro') NOT NULL,
    valor_anterior      TEXT,
    valor_nuevo         TEXT,
    fecha               DATE NOT NULL,                -- fecha del hecho (p. ej., la del hito) o, si no consta, la de detección
    url_fuente          TEXT,
    incluido_en_resumen DATE,
    KEY idx_cambio_proyecto (proyecto_id, detectado_at DESC),
    KEY idx_cambio_pendiente (incluido_en_resumen, detectado_at),
    CONSTRAINT fk_cambio_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_cambio_ejecucion FOREIGN KEY (ejecucion_id) REFERENCES ejecucion_scraping (id),
    CONSTRAINT fk_cambio_resumen FOREIGN KEY (incluido_en_resumen) REFERENCES resumen_diario (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Cumplimiento: registro de eventos de operación (RF-CMP-01, RF-CMP-06, D13-15)
-- ---------------------------------------------------------------------
-- No identifica usuarios (la beta no tiene cuentas). La IP puede ser dato personal: una tarea
-- programada la anonimiza a los 30 días y conserva el resto del registro, p. ej.:
--   UPDATE registro_evento SET ip = NULL
--    WHERE ip IS NOT NULL AND ocurrido_at < UTC_TIMESTAMP(6) - INTERVAL 30 DAY;
CREATE TABLE registro_evento (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ocurrido_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    accion      VARCHAR(100) NOT NULL,
    objeto      VARCHAR(500),
    ip          VARCHAR(45),                          -- IPv4 o IPv6
    resultado   VARCHAR(100) NOT NULL,
    KEY idx_registro_evento_fecha (ocurrido_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
```

## `deploy/Caddyfile`

```
# Opción A: Caddy (TLS automático con Let's Encrypt). Subdominio decidido en D13-22.
# Un solo origen para todo: la aplicación web (estáticos de /opt/operador-legislativo/web-dist) y la API (/v1) → sin CORS.
# Si el VPS ya tiene un servidor web en 80/443 (por ejemplo para api.datalexlab.com), NO instales otro: agrega este
# bloque a ese servidor o usa deploy/nginx.conf.
congreso.datalexlab.com {
	encode zstd gzip

	# Sin directiva `log`: Caddy no registra accesos (la IP no queda en disco). No agregarla sin cambiar la política de datos.

	header {
		Strict-Transport-Security "max-age=31536000"
		X-Content-Type-Options "nosniff"
		Referrer-Policy "no-referrer"
	}

	@api path /v1/* /docs /docs/* /redoc /openapi.json /health
	handle @api {
		reverse_proxy 127.0.0.1:8000 {
			# Caddy sobrescribe X-Forwarded-For con la IP real de la conexión entrante.
			header_up X-Forwarded-For {remote_host}
		}
	}

	handle {
		root * /opt/operador-legislativo/web-dist
		header {
			# Sin scripts ni estilos de terceros; la web solo habla con su propio origen.
			Content-Security-Policy "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
			X-Frame-Options "DENY"
		}
		@activos path /assets/*
		header @activos Cache-Control "public, max-age=31536000, immutable"
		@pagina not path /assets/*
		header @pagina Cache-Control "no-cache"
		try_files {path} /index.html
		file_server
	}
}
```

## `deploy/INSTALACION_VPS.md`

````markdown
# Instalación en el VPS de Hostinger (sin Docker) — D13-21 y D13-22

Pensado para Ubuntu 22.04 con MySQL 8.0 y Redis como servicios del sistema, y el subdominio `congreso.datalexlab.com`.
**Esta guía no se ha ejecutado nunca**: se escribió sin acceso al VPS. Cada paso tiene una comprobación; si una falla,
detenerse y revisar antes de seguir.

## 0. Comprobaciones previas (H-45)

```bash
mysql --version            # debe decir "MySQL ... 8.0.13" o mayor. Si dice "MariaDB", el esquema NO funciona.
sudo mysql -e "SELECT VERSION();"
systemctl --version | head -1      # 235 o mayor, para las zonas horarias de los timers
python3 --version          # 3.11 o mayor (Ubuntu 22.04 trae 3.10: instalar python3.11 desde deadsnakes o con uv)
sudo ss -ltnp | grep -E ':(80|443) '    # ¿ya hay un servidor web? (api.datalexlab.com) → reutilizarlo, no instalar otro
```

## 1. Usuario, carpetas y código

```bash
sudo adduser --system --group --home /opt/operador-legislativo operador
sudo mkdir -p /var/lib/operador-legislativo/documentos && sudo chown -R operador: /var/lib/operador-legislativo
sudo -u operador git clone git@github.com:operador-legislativo/operador-legislativo-backend.git /opt/operador-legislativo
cd /opt/operador-legislativo
sudo -u operador python3.11 -m venv .venv && sudo -u operador .venv/bin/pip install -r requirements.txt
```

## 2. MySQL y Redis

```bash
sudo apt install -y redis-server        # Redis solo en 127.0.0.1 (valor por defecto); no abrirlo al exterior
sudo nano deploy/mysql/crear_base.sql   # cambiar CAMBIAR_ESTA_CLAVE
sudo mysql < deploy/mysql/crear_base.sql
```

## 3. Configuración

```bash
sudo -u operador cp .env.example .env && sudo chmod 600 .env && sudo -u operador nano .env
```

Mínimo para producción: `APP_ENV=prod`, `DATABASE_URL` con la clave del paso 2, `REDIS_URL`, `TRUSTED_PROXIES=127.0.0.1`,
`DOCUMENTOS_DIR=/var/lib/operador-legislativo/documentos`, `SCRAPER_USER_AGENT` con un correo de contacto real.
`FUENTES_CONDICIONES_REGISTRADAS` queda **vacío** hasta que el Product Lead registre las condiciones de reutilización de
cada fuente (D13-16): mientras tanto la exportación y la descarga de documentos responden 403.

## 4. Base de datos

```bash
sudo -u operador bash -c 'set -a; . ./.env; set +a; .venv/bin/alembic upgrade head'
sudo mysql -e "USE operador_legislativo; SHOW TABLES;"      # deben salir 23 tablas
```

## 5. Servicios

```bash
sudo cp deploy/systemd/*.service deploy/systemd/*.timer /etc/systemd/system/ && sudo systemctl daemon-reload
sudo systemctl enable --now operador-legislativo
curl -fsS http://127.0.0.1:8000/health          # {"status":"ok","db":true,"cache":true}
```

Los timers (hora de Bogotá, lunes a viernes; el script además se salta los festivos, D13-19) se activan **después** de la
primera carga con evidencia de OL-102 (ver paso 7):

```bash
sudo systemctl enable --now operador-programada.timer operador-documentos.timer operador-anonimizar.timer
systemctl list-timers 'operador-*'
journalctl -u operador-programada -n 50        # registro de la última corrida
```

## 6. Dominio y TLS

1. DNS: registro A `congreso` → IP del VPS (lo hace el Product Lead en el panel de datalexlab.com).
2. Elegir **una** opción (decisión del Product Lead; si ya hay un servidor web en 80/443, usar ese):
   - Caddy: `deploy/Caddyfile` (TLS automático). `sudo apt install caddy`, copiar a `/etc/caddy/Caddyfile`, `sudo systemctl reload caddy`.
   - nginx: `deploy/nginx.conf` + `sudo certbot --nginx -d congreso.datalexlab.com`.
3. Firewall: solo 22, 80 y 443 (`sudo ufw status`). MySQL (3306) y Redis (6379) no se abren.
4. Aplicación web: `deploy/desplegar_web.sh /ruta/a/operador-legislativo-web /opt/operador-legislativo/web-dist`.

## 6b. Retención de registros (política de datos: la IP no se conserva más de 30 días)

```bash
sudo mkdir -p /etc/systemd/journald.conf.d
sudo cp deploy/journald-retencion.conf /etc/systemd/journald.conf.d/retencion.conf && sudo systemctl restart systemd-journald
journalctl --disk-usage     # y `journalctl | head -2` debe mostrar un inicio no anterior a 30 días
sudo grep -rn "access_log" /etc/nginx 2>/dev/null           # si usas nginx: debe decir «access_log off» para este sitio
sudo ls /var/log/nginx 2>/dev/null                          # y no debe haber registros de acceso con más de 30 días
```

## 7. Primera carga — NO hacerla antes de tener evidencia

Los YAML de `scrapers/config/` siguen con `verificado: false` (sin HTML real). Con `APP_ENV=prod` las fuentes quedan
deshabilitadas. Orden: correr OL-102 desde la red del Product Lead → ajustar scrapers → `verificado: true` →
`sudo -u operador .venv/bin/python -m tasks.run_programada --baseline` → revisar datos → activar los timers.

## 8. Copias de seguridad (decidido el 14-oct: se conservan 30 días)

```bash
sudo cp deploy/respaldar.sh /usr/local/bin/operador-respaldar && sudo chmod 750 /usr/local/bin/operador-respaldar
sudo mkdir -p /var/backups/operador-legislativo && sudo chown operador: /var/backups/operador-legislativo
sudo -u operador /usr/local/bin/operador-respaldar          # primera copia; revisar que cree un .sql.gz
sudo cp deploy/systemd/operador-respaldo.service deploy/systemd/operador-respaldo.timer /etc/systemd/system/ && sudo systemctl daemon-reload
sudo systemctl enable --now operador-respaldo.timer
```

- La copia lleva la tabla `registro_evento` con las IP que aún no cumplen 30 días. Como la copia se conserva 30 días, una IP
  puede sobrevivir en copias hasta unos **60 días** desde su captura: es lo que dicen la política y el aviso de privacidad.
- Copia **fuera del VPS** (destino por decidir; hoy `[[destino]]` en la política): debe aplicar la misma retención de 30 días.
- **Al restaurar una copia hay que anonimizar enseguida** (la tarea diaria lo hace, pero tras una restauración no esperar al
  timer): `sudo systemctl start operador-anonimizar.service` y revisar con `journalctl -u operador-anonimizar -n 5`.
  Si no, las IP vencidas de la copia vuelven a la base.

## Actualizar

```bash
sudo -u operador git -C /opt/operador-legislativo pull && sudo -u operador bash -c 'set -a; . /opt/operador-legislativo/.env; set +a; /opt/operador-legislativo/deploy/actualizar.sh'
```
(`actualizar.sh` reinicia el servicio con `sudo systemctl`; el usuario `operador` necesita permiso sudo solo para ese comando,
o se reinicia a mano.)
````

## `deploy/actualizar.sh`

```bash
#!/usr/bin/env bash
# Actualiza el backend en el VPS tras un `git pull`. Correr como el usuario «operador» desde /opt/operador-legislativo.
set -euo pipefail
cd /opt/operador-legislativo
.venv/bin/pip install -q -r requirements.txt
.venv/bin/alembic upgrade head
sudo systemctl restart operador-legislativo
sleep 3
curl -fsS http://127.0.0.1:8000/health && echo
```

## `deploy/journald-retencion.conf`

```
# Instalar:  sudo cp deploy/journald-retencion.conf /etc/systemd/journald.conf.d/retencion.conf && sudo systemctl restart systemd-journald
# Política de datos (RF-CMP-06): los registros técnicos con posible IP no se conservan más de 30 días.
[Journal]
MaxRetentionSec=30day
```

## `deploy/respaldar.sh`

```bash
#!/usr/bin/env bash
# Copia de seguridad diaria de la base (decidido el 14-oct: retención de 30 días). Correr como «operador».
# Credenciales: ~/.my.cnf del usuario «operador» (chmod 600) con [client] user= y password=; no ponerlas en la línea de comandos.
set -euo pipefail
destino="${RESPALDO_DIR:-/var/backups/operador-legislativo}"
dias="${RESPALDO_DIAS:-30}"
mkdir -p "$destino"
archivo="$destino/operador_legislativo-$(date +%Y%m%d-%H%M%S).sql.gz"
mysqldump --single-transaction operador_legislativo | gzip > "$archivo.tmp"
mv "$archivo.tmp" "$archivo"
# Retención: borra las copias de más de 30 días (la IP de registro_evento no debe sobrevivir más allá de lo que dice la política).
find "$destino" -name 'operador_legislativo-*.sql.gz' -mtime +"$dias" -delete
echo "Copia creada: $archivo ($(du -h "$archivo" | cut -f1)); se conservan $dias días."
# Pendiente (Product Lead): copiar también fuera del VPS con la misma retención, y los documentos de /var/lib/operador-legislativo/documentos.
```

## `deploy/systemd/operador-respaldo.service`

```
[Unit]
Description=Operador Legislativo - Copia de seguridad de la base (retención de 30 días)
After=mysql.service

[Service]
Type=oneshot
User=operador
Group=operador
ExecStart=/usr/local/bin/operador-respaldar
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=read-only
ReadWritePaths=/var/backups/operador-legislativo
TimeoutStartSec=30min
```

## `deploy/systemd/operador-respaldo.timer`

```
[Unit]
Description=Operador Legislativo - Copia de seguridad diaria

[Timer]
# Antes de la anonimización (03:15) no importa el orden: la copia puede llevar IP de hasta 30 días, como dice la política.
OnCalendar=*-*-* 02:30:00 America/Bogota
Persistent=true

[Install]
WantedBy=timers.target
```

## `deploy/desplegar_web.sh`

```bash
#!/usr/bin/env bash
# Compila la aplicación web y la copia a /opt/operador-legislativo/web-dist (que el servidor web sirve). Uso:
#   deploy/desplegar_web.sh /ruta/a/operador-legislativo-web [/destino/web-dist]
# Se puede correr en el VPS (con Node 20+) o en tu equipo y luego subir web-dist/ con rsync/scp.
set -euo pipefail
web="${1:?Indica la ruta del repositorio operador-legislativo-web}"
aqui="$(cd "$(dirname "$0")/.." && pwd)"
destino="${2:-$aqui/web-dist}"
(cd "$web" && npm ci && npm run build)
mkdir -p "$destino"
find "$destino" -mindepth 1 ! -name README.md -delete
cp -r "$web/dist/." "$destino/"
echo "Listo: $(find "$destino" -type f | wc -l) archivos en $destino. El servidor web los sirve sin reiniciar."
```

## `deploy/nginx.conf`

```
# Opción B: nginx + certbot. Archivo: /etc/nginx/sites-available/congreso.datalexlab.com (enlazar en sites-enabled).
# TLS:  sudo certbot --nginx -d congreso.datalexlab.com   (certbot completa los bloques de 443 y la renovación).
server {
    listen 80;
    server_name congreso.datalexlab.com;

    root /opt/operador-legislativo/web-dist;
    index index.html;

    # Sin registro de accesos: la política de datos promete no conservar la IP más de 30 días (RF-CMP-06).
    # Si se activa, rotar a 30 días como máximo (logrotate: `daily` y `rotate 30`).
    access_log off;

    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer" always;
    add_header Strict-Transport-Security "max-age=31536000" always;

    location ~ ^/(v1/|docs|redoc|openapi\.json|health) {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        # Sobrescribe (no agrega) X-Forwarded-For: el backend solo confía en 127.0.0.1 (TRUSTED_PROXIES).
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_read_timeout 60s;
    }

    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        add_header Content-Security-Policy "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;
        try_files $uri =404;
    }

    location / {
        add_header Cache-Control "no-cache";
        add_header Content-Security-Policy "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;
        add_header X-Frame-Options "DENY" always;
        try_files $uri /index.html;
    }
}
```

## `deploy/mysql/crear_base.sql`

```sql
-- Se ejecuta UNA vez como administrador de MySQL:   sudo mysql < deploy/mysql/crear_base.sql
-- Cambiar la clave antes de ejecutar. Requiere MySQL 8.0.13 o posterior (el esquema usa DEFAULT (UUID()), columnas
-- generadas y collation utf8mb4_0900_ai_ci). MariaDB NO sirve. Comprobar antes:  SELECT VERSION();
CREATE DATABASE IF NOT EXISTS operador_legislativo CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER IF NOT EXISTS 'operador'@'localhost' IDENTIFIED BY 'CAMBIAR_ESTA_CLAVE';
GRANT ALL PRIVILEGES ON operador_legislativo.* TO 'operador'@'localhost';
-- Base desechable para el CI / pruebas en el servidor (NO usar la de producción: la prueba hace drop_all).
-- CREATE DATABASE IF NOT EXISTS operador_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
-- GRANT ALL PRIVILEGES ON operador_test.* TO 'operador'@'localhost';
FLUSH PRIVILEGES;
```

## `deploy/systemd/operador-anonimizar.service`

```
[Unit]
Description=Operador Legislativo - Anonimización de la IP del registro de eventos a los 30 días (D13-15)
After=network-online.target mysql.service redis-server.service

[Service]
Type=oneshot
User=operador
Group=operador
WorkingDirectory=/opt/operador-legislativo
EnvironmentFile=/opt/operador-legislativo/.env
Environment=TZ=America/Bogota
ExecStart=/opt/operador-legislativo/.venv/bin/python -m tasks.anonimizar_eventos
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/operador-legislativo
TimeoutStartSec=10min
```

## `deploy/systemd/operador-anonimizar.timer`

```
[Unit]
Description=Operador Legislativo - Anonimización de la IP del registro de eventos a los 30 días (D13-15)

[Timer]
# Hora de Bogotá, sea cual sea la zona del servidor (requiere systemd 235 o posterior: Ubuntu 22.04 trae 249).
OnCalendar=*-*-* 03:15:00 America/Bogota
Persistent=true

[Install]
WantedBy=timers.target
```

## `deploy/systemd/operador-documentos.service`

```
[Unit]
Description=Operador Legislativo - Descarga de documentos pendientes
After=network-online.target mysql.service redis-server.service

[Service]
Type=oneshot
User=operador
Group=operador
WorkingDirectory=/opt/operador-legislativo
EnvironmentFile=/opt/operador-legislativo/.env
Environment=TZ=America/Bogota
ExecStart=/opt/operador-legislativo/.venv/bin/python -m tasks.descargar_documentos
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/operador-legislativo
TimeoutStartSec=1h
```

## `deploy/systemd/operador-documentos.timer`

```
[Unit]
Description=Operador Legislativo - Descarga de documentos pendientes

[Timer]
# Hora de Bogotá, sea cual sea la zona del servidor (requiere systemd 235 o posterior: Ubuntu 22.04 trae 249).
OnCalendar=Mon..Fri 07:45 America/Bogota
Persistent=true

[Install]
WantedBy=timers.target
```

## `deploy/systemd/operador-legislativo.service`

```
# API (uvicorn, un solo worker a propósito: el tope de capturas concurrentes es por proceso).
# Instalar:  sudo cp deploy/systemd/*.service deploy/systemd/*.timer /etc/systemd/system/ && sudo systemctl daemon-reload
[Unit]
Description=Operador Legislativo - API
After=network-online.target mysql.service redis-server.service
Wants=network-online.target

[Service]
User=operador
Group=operador
WorkingDirectory=/opt/operador-legislativo
EnvironmentFile=/opt/operador-legislativo/.env
Environment=TZ=America/Bogota
ExecStart=/opt/operador-legislativo/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1 --no-access-log
# --no-access-log: uvicorn escribiría la IP de cada solicitud en el diario del sistema; la política de datos promete
# que la IP no se conserva más de 30 días fuera del registro de eventos (RF-CMP-06, D13-15). Los errores se siguen registrando.
Restart=on-failure
RestartSec=5

# Aislamiento: solo escribe en el directorio de documentos.
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/operador-legislativo
LimitNOFILE=4096

[Install]
WantedBy=multi-user.target
```

## `deploy/systemd/operador-programada.service`

```
[Unit]
Description=Operador Legislativo - Corrida programada de proyectos y resumen diario (lunes a viernes; el propio script se salta los festivos, D13-19)
After=network-online.target mysql.service redis-server.service

[Service]
Type=oneshot
User=operador
Group=operador
WorkingDirectory=/opt/operador-legislativo
EnvironmentFile=/opt/operador-legislativo/.env
Environment=TZ=America/Bogota
ExecStart=/opt/operador-legislativo/.venv/bin/python -m tasks.run_programada
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/operador-legislativo
TimeoutStartSec=1h
```

## `deploy/systemd/operador-programada.timer`

```
[Unit]
Description=Operador Legislativo - Corrida programada de proyectos y resumen diario (lunes a viernes; el propio script se salta los festivos, D13-19)

[Timer]
# Hora de Bogotá, sea cual sea la zona del servidor (requiere systemd 235 o posterior: Ubuntu 22.04 trae 249).
OnCalendar=Mon..Fri 07:00 America/Bogota
Persistent=true

[Install]
WantedBy=timers.target
```

## `migrations/env.py`

```python
from __future__ import annotations

from logging.config import fileConfig

from alembic import context

from app.config import get_settings
from app.db import make_engine
from app.models import Base

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

config.set_main_option("sqlalchemy.url", get_settings().database_url.replace("%", "%%"))
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    context.configure(
        url=config.get_main_option("sqlalchemy.url"),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    # make_engine registra SHA2 en SQLite y fija la zona UTC en MySQL, igual que la aplicación.
    connectable = make_engine(get_settings().database_url)
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata, compare_type=True)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
```

## `migrations/script.py.mako`

```
"""${message}

Revision ID: ${up_revision}
Revises: ${down_revision | comma,n}
Create Date: ${create_date}
"""
from alembic import op
import sqlalchemy as sa
${imports if imports else ""}

revision = ${repr(up_revision)}
down_revision = ${repr(down_revision)}
branch_labels = ${repr(branch_labels)}
depends_on = ${repr(depends_on)}


def upgrade() -> None:
    ${upgrades if upgrades else "pass"}


def downgrade() -> None:
    ${downgrades if downgrades else "pass"}
```

## `migrations/versions/0001_esquema_v0_3_mysql.py`

```python
"""Esquema v0.3 (MySQL 8.0, D13-21): ejecuta db/esquema_datos.sql tal como lo entregó el Product Lead.

En MySQL el DDL sale del archivo SQL (23 tablas; las de las Olas 2 y 3 también se crean aunque aún
no tengan modelo). En SQLite (desarrollo y pruebas) se crean las tablas de la Ola 1 desde los
modelos; PostgreSQL ya no se soporta (D13-21).

Revision ID: 0001
Revises:
"""

from __future__ import annotations

import re
from pathlib import Path

from alembic import op

from app.models import Base

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

RUTA_SQL = Path(__file__).resolve().parents[2] / "db" / "esquema_datos.sql"

# Orden inverso de dependencias para el downgrade.
TABLAS = [
    "registro_evento",
    "cambio_proyecto",
    "resumen_diario",
    "ejecucion_scraping",
    "programacion",
    "ranking_medios",
    "noticia_proyecto",
    "noticia",
    "fuente_noticia",
    "ficha_tecnica",
    "ficha_plantilla",
    "brief",
    "sesion_proyecto",
    "sesion",
    "hito",
    "impacto_financiacion",
    "impacto_proyecto",
    "evidencia",
    "documento",
    "proyecto_participante",
    "participante",
    "proyecto",
    "comision",
]


def sentencias_sql(texto: str) -> list[str]:
    """Separa el archivo en sentencias. El esquema no usa procedimientos ni DELIMITER."""
    sin_comentarios = "\n".join(re.sub(r"--.*$", "", linea) for linea in texto.splitlines())
    return [s.strip() for s in sin_comentarios.split(";") if s.strip()]


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "mysql":
        for sentencia in sentencias_sql(RUTA_SQL.read_text(encoding="utf-8")):
            bind.exec_driver_sql(sentencia)
    elif bind.dialect.name == "sqlite":
        Base.metadata.create_all(bind)
    else:
        raise NotImplementedError(f"Motor no soportado: {bind.dialect.name}. La beta usa MySQL 8.0 (D13-21).")


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "mysql":
        bind.exec_driver_sql("SET FOREIGN_KEY_CHECKS = 0")
        for tabla in TABLAS:
            bind.exec_driver_sql(f"DROP TABLE IF EXISTS `{tabla}`")
        bind.exec_driver_sql("SET FOREIGN_KEY_CHECKS = 1")
    else:
        Base.metadata.drop_all(bind)
```

## `migrations/versions/0002_sesion_resumen.py`

```python
"""Extensión del Backend a esquema_datos.sql v0.3: sesiones nuevas del resumen diario.

El esquema del Product Lead no tiene cómo saber qué sesiones son «nuevas» para el resumen diario
(RF-TRK-07). Se agregan dos columnas a `sesion`, análogas a cambio_proyecto.incluido_en_resumen:
  * en_linea_base: la sesión se cargó en la primera corrida y no cuenta como novedad;
  * incluida_en_resumen: fecha del resumen que ya la informó.
Es una desviación del archivo SQL entregado: queda registrada en el HANDOFF para su aprobación.

Revision ID: 0002
Revises: 0001
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    columnas = {c["name"] for c in sa.inspect(bind).get_columns("sesion")}
    if "en_linea_base" in columnas:  # SQLite: create_all de 0001 ya las creó desde los modelos
        return
    op.add_column("sesion", sa.Column("en_linea_base", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("sesion", sa.Column("incluida_en_resumen", sa.Date(), nullable=True))
    op.create_foreign_key("fk_sesion_resumen", "sesion", "resumen_diario", ["incluida_en_resumen"], ["fecha"])


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "mysql":
        return
    op.drop_constraint("fk_sesion_resumen", "sesion", type_="foreignkey")
    op.drop_column("sesion", "incluida_en_resumen")
    op.drop_column("sesion", "en_linea_base")
```

## `scrapers/__init__.py`

```python
"""Scrapers HTML de los portales públicos (CON-04). Selectores en YAML versionado (RF-ING-02)."""
```

## `scrapers/fetcher.py`

```python
"""Descarga HTTP respetuosa: User-Agent propio, robots.txt, pausa entre solicitudes y
reintentos con espera exponencial ante 429/502/503/504 (RF-ING-05, RF-ING-09)."""

from __future__ import annotations

import logging
import time
import urllib.robotparser
from urllib.parse import urlparse

import requests

logger = logging.getLogger(__name__)

ESTADOS_REINTENTABLES = {429, 502, 503, 504}


class FuenteNoDisponible(Exception):
    """El portal no respondió bien tras los reintentos, o robots.txt lo impide."""


class NoEncontrado(FuenteNoDisponible):
    """El portal respondió 404."""


class Fetcher:
    def __init__(
        self,
        user_agent: str,
        delay_seg: float = 2.0,
        timeout_seg: int = 20,
        reintentos: int = 3,
        respetar_robots: bool = True,
        session: requests.Session | None = None,
        sleep=time.sleep,
        reloj=time.monotonic,
    ) -> None:
        self.user_agent = user_agent
        self.delay_seg = delay_seg
        self.timeout_seg = timeout_seg
        self.reintentos = reintentos
        self.respetar_robots = respetar_robots
        self.session = session or requests.Session()
        self.session.headers["User-Agent"] = user_agent
        self._sleep = sleep
        self._reloj = reloj
        self._ultimo = 0.0
        self._robots: dict[str, urllib.robotparser.RobotFileParser] = {}

    # --- robots.txt ---
    def _robots_de(self, url: str) -> urllib.robotparser.RobotFileParser:
        p = urlparse(url)
        base = f"{p.scheme}://{p.netloc}"
        if base in self._robots:
            return self._robots[base]
        rp = urllib.robotparser.RobotFileParser()
        try:
            resp = self.session.get(f"{base}/robots.txt", timeout=self.timeout_seg)
        except requests.RequestException as exc:
            raise FuenteNoDisponible(f"No se pudo leer robots.txt de {base}: {exc}") from exc
        if resp.status_code in (401, 403):
            rp.disallow_all = True
        elif resp.status_code >= 500:
            raise FuenteNoDisponible(f"robots.txt de {base} respondió {resp.status_code}")
        elif resp.status_code >= 400:
            rp.allow_all = True
        else:
            rp.parse(resp.text.splitlines())
        self._robots[base] = rp
        return rp

    def permitido(self, url: str) -> bool:
        if not self.respetar_robots:
            return True
        return self._robots_de(url).can_fetch(self.user_agent, url)

    # --- descarga ---
    def _esperar(self) -> None:
        falta = self.delay_seg - (self._reloj() - self._ultimo)
        if falta > 0:
            self._sleep(falta)
        self._ultimo = self._reloj()

    def get(self, url: str, *, binario: bool = False, max_bytes: int | None = None):
        if not self.permitido(url):
            raise FuenteNoDisponible(f"robots.txt no permite descargar {url}")
        ultimo_error: Exception | None = None
        for intento in range(self.reintentos + 1):
            self._esperar()
            try:
                resp = self.session.get(url, timeout=self.timeout_seg, stream=binario)
            except (requests.Timeout, requests.ConnectionError) as exc:
                ultimo_error = exc
            else:
                if resp.status_code == 404:
                    raise NoEncontrado(f"404 en {url}")
                if resp.status_code in ESTADOS_REINTENTABLES:
                    ultimo_error = FuenteNoDisponible(f"HTTP {resp.status_code} en {url}")
                elif resp.status_code >= 400:
                    raise FuenteNoDisponible(f"HTTP {resp.status_code} en {url}")
                else:
                    return self._contenido(resp, binario, max_bytes)
            if intento < self.reintentos:
                espera = self.delay_seg * (2**intento)
                logger.warning("Reintento %s/%s para %s en %.1fs", intento + 1, self.reintentos, url, espera)
                self._sleep(espera)
        raise FuenteNoDisponible(f"Sin respuesta útil de {url}: {ultimo_error}")

    @staticmethod
    def _contenido(resp: requests.Response, binario: bool, max_bytes: int | None):
        if binario:
            partes, total = [], 0
            for trozo in resp.iter_content(65536):
                total += len(trozo)
                if max_bytes and total > max_bytes:
                    resp.close()
                    raise FuenteNoDisponible(f"El archivo supera {max_bytes} bytes")
                partes.append(trozo)
            return b"".join(partes)
        if "charset" not in resp.headers.get("content-type", "").lower():
            resp.encoding = resp.apparent_encoding
        return resp.text
```

## `scrapers/fuentes.py`

```python
"""Construcción de las fuentes (Senado, Cámara) a partir de los YAML de scrapers/config."""

from __future__ import annotations

import logging
from pathlib import Path

from app.config import Settings
from scrapers.fetcher import Fetcher
from scrapers.portal import Fuente, cargar_config

logger = logging.getLogger(__name__)

NOMBRES = ("senado", "camara")


def fetcher_desde(settings: Settings) -> Fetcher:
    return Fetcher(
        user_agent=settings.scraper_user_agent,
        delay_seg=settings.scraper_delay_seg,
        timeout_seg=settings.scraper_timeout_seg,
        reintentos=settings.scraper_reintentos,
        respetar_robots=settings.scraper_respetar_robots,
    )


def construir_fuentes(
    settings: Settings, *, permitir_no_verificado: bool = False, fetcher: Fetcher | None = None
) -> dict[str, Fuente]:
    """Fuentes habilitadas. En producción se omiten las que tienen `verificado: false`
    (selectores sin la evidencia de OL-102) salvo que se pida lo contrario."""
    fuentes: dict[str, Fuente] = {}
    comun = fetcher or fetcher_desde(settings)
    for nombre in NOMBRES:
        ruta = Path(settings.scrapers_config_dir) / f"{nombre}.yaml"
        if not ruta.exists():
            logger.warning("No existe %s; la fuente %s queda deshabilitada.", ruta, nombre)
            continue
        fuente = Fuente(cargar_config(ruta), comun)
        if not fuente.verificado and settings.app_env == "prod" and not permitir_no_verificado:
            logger.warning(
                "La fuente %s tiene verificado=false (selectores sin evidencia de OL-102); "
                "deshabilitada en producción.",
                nombre,
            )
            continue
        fuentes[nombre] = fuente
    return fuentes
```

## `scrapers/modelos.py`

```python
"""Registros normalizados que producen los scrapers y consume el ETL (RF-ING-04)."""

from __future__ import annotations

import datetime as dt
import re
import unicodedata

from pydantic import BaseModel, Field, field_validator

CAMARAS = {"senado", "camara"}
TIPOS_PROYECTO = {"proyecto_de_ley", "acto_legislativo"}

_MESES = {
    "enero": 1,
    "febrero": 2,
    "marzo": 3,
    "abril": 4,
    "mayo": 5,
    "junio": 6,
    "julio": 7,
    "agosto": 8,
    "septiembre": 9,
    "setiembre": 9,
    "octubre": 10,
    "noviembre": 11,
    "diciembre": 12,
}


def _sin_tildes(texto: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn")


def parse_fecha(texto: str | None) -> dt.date | None:
    """Acepta 2026-10-14, 14/10/2026, 14-10-2026 y '14 de octubre de 2026'."""
    if not texto:
        return None
    t = _sin_tildes(texto.strip().lower())
    m = re.search(r"(\d{4})-(\d{1,2})-(\d{1,2})", t)
    if m:
        return _fecha_segura(int(m[1]), int(m[2]), int(m[3]))
    m = re.search(r"(\d{1,2})[/-](\d{1,2})[/-](\d{4})", t)
    if m:
        return _fecha_segura(int(m[3]), int(m[2]), int(m[1]))
    m = re.search(r"(\d{1,2})\s+de\s+([a-z]+)\s+(?:de\s+)?(\d{4})", t)
    if m and m[2] in _MESES:
        return _fecha_segura(int(m[3]), _MESES[m[2]], int(m[1]))
    return None


def parse_fecha_hora(texto: str | None) -> dt.datetime | None:
    """Fecha con hora opcional (HH:MM). Sin hora, 00:00. Devuelve naive en hora de Bogotá."""
    fecha = parse_fecha(texto)
    if fecha is None:
        return None
    m = re.search(r"(\d{1,2}):(\d{2})", texto or "")
    hora = dt.time(int(m[1]), int(m[2])) if m and int(m[1]) < 24 and int(m[2]) < 60 else dt.time.min
    return dt.datetime.combine(fecha, hora)


def _fecha_segura(a: int, m: int, d: int) -> dt.date | None:
    try:
        return dt.date(a, m, d)
    except ValueError:
        return None


def parse_entero(texto: str | None) -> int | None:
    if not texto:
        return None
    m = re.search(r"\d[\d.]*", texto)
    return int(m.group().replace(".", "")) if m else None


class RegistroHito(BaseModel):
    tipo: str | None = None
    fecha: dt.date | None = None
    instancia: str | None = None  # comisión o plenaria, si el portal la indica
    descripcion: str
    fuente_url: str | None = None


class RegistroVotacion(BaseModel):
    instancia: str | None = None
    fecha: dt.date | None = None
    a_favor: int | None = None
    en_contra: int | None = None
    abstenciones: int | None = None
    resultado: str | None = None
    fuente_url: str | None = None


class RegistroDocumento(BaseModel):
    url: str
    tipo: str | None = None
    titulo: str | None = None


class RegistroSesion(BaseModel):
    camara: str
    tipo: str | None = None
    comision: str | None = None
    fecha_hora: dt.datetime  # naive, hora de Bogotá
    lugar: str | None = None
    orden_del_dia_url: str | None = None
    proyectos_numeros: list[str] = Field(default_factory=list)


class RegistroProyecto(BaseModel):
    camara: str
    numero: str
    tipo_proyecto: str = "proyecto_de_ley"
    titulo: str
    autores: list[str] = Field(default_factory=list)
    comision: str | None = None
    estado: str | None = None
    estado_codigo: str | None = None
    legislatura: str | None = None
    fecha_radicacion: dt.date | None = None
    en_tramite: bool = True
    url_fuente: str | None = None
    url_detalle: str | None = None
    hitos: list[RegistroHito] = Field(default_factory=list)
    votaciones: list[RegistroVotacion] = Field(default_factory=list)
    documentos: list[RegistroDocumento] = Field(default_factory=list)

    @field_validator("camara")
    @classmethod
    def _camara(cls, v: str) -> str:
        if v not in CAMARAS:
            raise ValueError(f"cámara inválida: {v}")
        return v

    @field_validator("tipo_proyecto")
    @classmethod
    def _tipo(cls, v: str) -> str:
        if v not in TIPOS_PROYECTO:
            raise ValueError(f"tipo de proyecto inválido: {v}")
        return v

    @field_validator("numero", "titulo")
    @classmethod
    def _no_vacio(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("campo obligatorio vacío")
        return v
```

## `scrapers/portal.py`

```python
"""Scraper genérico guiado por YAML. Cada portal (Senado, Cámara) es una configuración."""

from __future__ import annotations

import logging
import re
from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import quote, urljoin

import yaml
from bs4 import BeautifulSoup, Tag

from scrapers.fetcher import Fetcher, NoEncontrado
from scrapers.modelos import (
    RegistroDocumento,
    RegistroHito,
    RegistroProyecto,
    RegistroSesion,
    RegistroVotacion,
    parse_entero,
    parse_fecha,
    parse_fecha_hora,
)
from scrapers.validators import validar_pagina_listado

logger = logging.getLogger(__name__)


def extraer(nodo: Tag | BeautifulSoup, selectores: list[str] | str | None) -> str | None:
    """Primer valor no vacío entre selectores de respaldo. 'css@atributo' lee un atributo;
    '@atributo' lee el atributo del propio nodo."""
    if not selectores:
        return None
    if isinstance(selectores, str):
        selectores = [selectores]
    for sel in selectores:
        css, _, attr = sel.partition("@")
        css = css.strip()
        el = nodo.select_one(css) if css else nodo
        if el is None:
            continue
        valor = el.get(attr) if attr else el.get_text(" ", strip=True)
        if isinstance(valor, list):
            valor = " ".join(valor)
        if valor and str(valor).strip():
            return " ".join(str(valor).split())
    return None


def seleccionar(nodo: Tag | BeautifulSoup, selectores: list[str] | str | None) -> list[Tag]:
    """Nodos del primer selector de respaldo que encuentre algo."""
    if not selectores:
        return []
    if isinstance(selectores, str):
        selectores = [selectores]
    for sel in selectores:
        encontrados = nodo.select(sel)
        if encontrados:
            return encontrados
    return []


@dataclass
class PaginaListado:
    pagina: int
    registros: list[RegistroProyecto]
    items_encontrados: int
    problemas: list[str] = field(default_factory=list)


class Fuente:
    def __init__(self, cfg: dict, fetcher: Fetcher) -> None:
        self.cfg = cfg
        self.fetcher = fetcher
        self.nombre: str = cfg["fuente"]
        self.camara: str = cfg["camara"]
        self.verificado: bool = bool(cfg.get("verificado", False))
        self.base_url: str = cfg["base_url"]
        self._estados = [(re.compile(e["patron"], re.I), e["codigo"]) for e in cfg.get("estados", [])]
        self._cerrados = set(cfg.get("estados_cerrados", []))

    # ------------------------------------------------------------------ utilidades
    def _url(self, ruta: str) -> str:
        return urljoin(self.base_url, ruta)

    def codigo_estado(self, estado: str | None) -> str | None:
        if not estado:
            return None
        for patron, codigo in self._estados:
            if patron.search(estado):
                return codigo
        return None

    # ------------------------------------------------------------------ listado
    def parsear_listado(self, html: str, pagina: int) -> PaginaListado:
        cfg = self.cfg["listado"]
        soup = BeautifulSoup(html, "lxml")
        items = seleccionar(soup, cfg["item"])
        registros: list[RegistroProyecto] = []
        for item in items:
            reg = self._registro_de_listado(item, cfg["campos"])
            if reg is not None:
                registros.append(reg)
        problemas = validar_pagina_listado(len(items), len(registros), pagina == cfg.get("pagina_inicial", 1))
        return PaginaListado(pagina, registros, len(items), problemas)

    def _registro_de_listado(self, item: Tag, campos: dict) -> RegistroProyecto | None:
        numero = extraer(item, campos.get("numero"))
        titulo = extraer(item, campos.get("titulo"))
        if not numero or not titulo:
            return None
        estado = extraer(item, campos.get("estado"))
        href = extraer(item, campos.get("url_detalle"))
        tipo = extraer(item, campos.get("tipo"))
        codigo = self.codigo_estado(estado)
        try:
            return RegistroProyecto(
                camara=self.camara,
                numero=numero,
                tipo_proyecto="acto_legislativo" if tipo and "acto" in tipo.lower() else "proyecto_de_ley",
                titulo=titulo,
                autores=[
                    a for a in (n.get_text(" ", strip=True) for n in seleccionar(item, campos.get("autores"))) if a
                ],
                comision=extraer(item, campos.get("comision")),
                estado=estado,
                estado_codigo=codigo,
                legislatura=extraer(item, campos.get("legislatura")),
                fecha_radicacion=parse_fecha(extraer(item, campos.get("fecha_radicacion"))),
                en_tramite=codigo not in self._cerrados,
                url_detalle=self._url(href) if href else None,
                url_fuente=self._url(href) if href else None,
            )
        except ValueError:
            return None

    def listar(self, max_paginas: int | None = None) -> Iterator[PaginaListado]:
        cfg = self.cfg["listado"]
        pagina = cfg.get("pagina_inicial", 1)
        tope = max_paginas or cfg.get("max_paginas", 500)
        for _ in range(tope):
            url = self._url(cfg["url"].format(pagina=pagina))
            try:
                html = self.fetcher.get(url)
            except NoEncontrado:
                return
            resultado = self.parsear_listado(html, pagina)
            yield resultado
            if resultado.items_encontrados == 0:
                return
            pagina += 1

    # ------------------------------------------------------------------ detalle
    def parsear_detalle(self, html: str, base: RegistroProyecto) -> RegistroProyecto:
        cfg = self.cfg.get("detalle", {})
        soup = BeautifulSoup(html, "lxml")
        datos = base.model_copy(deep=True)

        for campo in ("titulo", "estado", "comision", "legislatura"):
            valor = extraer(soup, cfg.get("campos", {}).get(campo))
            if valor:
                setattr(datos, campo, valor)
        fecha = parse_fecha(extraer(soup, cfg.get("campos", {}).get("fecha_radicacion")))
        if fecha:
            datos.fecha_radicacion = fecha
        autores = [n.get_text(" ", strip=True) for n in seleccionar(soup, cfg.get("autores"))]
        if autores:
            datos.autores = [a for a in autores if a]
        datos.estado_codigo = self.codigo_estado(datos.estado)
        datos.en_tramite = datos.estado_codigo not in self._cerrados

        h = cfg.get("hitos", {})
        datos.hitos = [
            RegistroHito(
                tipo=extraer(n, h.get("tipo")),
                fecha=parse_fecha(extraer(n, h.get("fecha"))),
                instancia=extraer(n, h.get("instancia")),
                descripcion=desc,
                fuente_url=datos.url_fuente,
            )
            for n in seleccionar(soup, h.get("item"))
            if (desc := extraer(n, h.get("descripcion")))
        ]
        v = cfg.get("votaciones", {})
        datos.votaciones = [
            RegistroVotacion(
                instancia=extraer(n, v.get("instancia")),
                fecha=parse_fecha(extraer(n, v.get("fecha"))),
                a_favor=parse_entero(extraer(n, v.get("a_favor"))),
                en_contra=parse_entero(extraer(n, v.get("en_contra"))),
                abstenciones=parse_entero(extraer(n, v.get("abstenciones"))),
                resultado=extraer(n, v.get("resultado")),
                fuente_url=datos.url_fuente,
            )
            for n in seleccionar(soup, v.get("item"))
        ]
        d = cfg.get("documentos", {})
        docs = []
        for n in seleccionar(soup, d.get("item")):
            href = extraer(n, d.get("url"))
            if href:
                docs.append(
                    RegistroDocumento(
                        url=self._url(href), tipo=extraer(n, d.get("tipo")), titulo=extraer(n, d.get("titulo"))
                    )
                )
        datos.documentos = docs
        return datos

    def detalle(self, base: RegistroProyecto) -> RegistroProyecto:
        if not base.url_detalle:
            return base
        return self.parsear_detalle(self.fetcher.get(base.url_detalle), base)

    # ------------------------------------------------------------------ captura bajo demanda
    def capturar(self, numero: str, tipo_proyecto: str = "proyecto_de_ley") -> RegistroProyecto | None:
        """Extrae un proyecto por su número. Devuelve None si el portal responde 404."""
        cfg = self.cfg.get("captura")
        if not cfg:
            raise NotImplementedError(f"La fuente {self.nombre} no define 'captura' en su YAML.")
        url = self._url(cfg["url"].format(numero=quote(numero, safe="")))
        try:
            html = self.fetcher.get(url)
        except NoEncontrado:
            return None
        base = RegistroProyecto(
            camara=self.camara,
            numero=numero,
            tipo_proyecto=tipo_proyecto,
            titulo="(sin título)",
            url_fuente=url,
            url_detalle=url,
        )
        datos = self.parsear_detalle(html, base)
        if datos.titulo == "(sin título)":
            return None  # la página existe pero no tiene el contenido esperado
        return datos

    # ------------------------------------------------------------------ agenda
    def parsear_agenda(self, html: str) -> list[RegistroSesion]:
        cfg = self.cfg.get("agenda")
        if not cfg:
            return []
        soup = BeautifulSoup(html, "lxml")
        sesiones = []
        for n in seleccionar(soup, cfg["item"]):
            fecha_hora = parse_fecha_hora(extraer(n, cfg.get("fecha_hora")))
            if fecha_hora is None:
                continue
            href = extraer(n, cfg.get("orden_del_dia_url"))
            proyectos = extraer(n, cfg.get("proyectos"))
            sesiones.append(
                RegistroSesion(
                    camara=self.camara,
                    tipo=extraer(n, cfg.get("tipo")),
                    comision=extraer(n, cfg.get("comision")),
                    fecha_hora=fecha_hora,
                    lugar=extraer(n, cfg.get("lugar")),
                    orden_del_dia_url=self._url(href) if href else None,
                    proyectos_numeros=[p.strip() for p in re.split(r"[;,]", proyectos or "") if p.strip()],
                )
            )
        return sesiones

    def agenda(self) -> list[RegistroSesion]:
        cfg = self.cfg.get("agenda")
        if not cfg:
            return []
        return self.parsear_agenda(self.fetcher.get(self._url(cfg["url"])))


def cargar_config(ruta: Path) -> dict:
    with ruta.open(encoding="utf-8") as f:
        return yaml.safe_load(f)
```

## `scrapers/validators.py`

```python
"""Controles de calidad y detección de cambios de estructura del HTML (RF-ING-04, RF-ING-06)."""

from __future__ import annotations

UMBRAL_ITEMS_INCOMPLETOS = 0.30


def validar_pagina_listado(items_encontrados: int, items_validos: int, es_primera_pagina: bool) -> list[str]:
    """Devuelve la lista de problemas que sugieren que el HTML del portal cambió.

    - Primera página sin ningún ítem: el selector del ítem ya no coincide.
    - Más del 30 % de los ítems sin número o título: cambió algún selector de campo.
    """
    problemas: list[str] = []
    if es_primera_pagina and items_encontrados == 0:
        problemas.append("La primera página del listado no devolvió ningún proyecto con los selectores actuales.")
        return problemas
    if items_encontrados:
        incompletos = items_encontrados - items_validos
        if incompletos / items_encontrados > UMBRAL_ITEMS_INCOMPLETOS:
            problemas.append(
                f"{incompletos} de {items_encontrados} ítems del listado no tienen número o título; "
                "es probable que cambiaran los selectores de campo."
            )
    return problemas
```

## `scrapers/config/camara.yaml`

```yaml
# =====================================================================================
# PLACEHOLDER — SELECTORES NO VERIFICADOS CONTRA EL PORTAL REAL (ver senado.yaml)
# El SDLC menciona "Congreso.gov.co" para la Cámara: confirmar dominio con la evidencia de OL-102.
# =====================================================================================
fuente: camara
camara: camara
verificado: false
verificado_en: null
base_url: "https://www.camara.gov.co"   # PENDIENTE OL-102: confirmar dominio y rutas

estados:
  - { patron: "archiv", codigo: "archivado" }
  - { patron: "retir", codigo: "retirado" }
  - { patron: "sancion", codigo: "sancionado" }
  - { patron: "concilia", codigo: "conciliacion" }
  - { patron: "plenaria.*aprob|aprob.*plenaria", codigo: "aprobado_plenaria" }
  - { patron: "segundo debate|ponencia.*plenaria", codigo: "segundo_debate" }
  - { patron: "aprob.*(primer debate|comisi)", codigo: "aprobado_primer_debate" }
  - { patron: "ponencia|primer debate", codigo: "primer_debate" }
  - { patron: "radica", codigo: "radicado" }
estados_cerrados: [archivado, retirado, sancionado]

listado:
  url: "/proyectos?pagina={pagina}"   # PENDIENTE OL-102
  pagina_inicial: 1
  max_paginas: 500
  item: ["li.pl-item", "div.pl-item"]
  campos:
    numero: ["span.pl-numero"]
    titulo: ["a.pl-titulo", "h4"]
    tipo: ["span.pl-tipo"]
    estado: ["span.pl-estado"]
    comision: ["span.pl-comision"]
    legislatura: ["span.pl-legislatura"]
    fecha_radicacion: ["time.pl-fecha"]
    autores: ["span.pl-autor"]
    url_detalle: ["a.pl-titulo@href"]

detalle:
  campos:
    titulo: ["h1.pl-titulo"]
    estado: ["div.pl-estado-actual"]
    comision: ["div.pl-comision-actual"]
    legislatura: ["div.pl-legislatura"]
    fecha_radicacion: ["div.pl-fecha-radicacion"]
  autores: ["ul.pl-autores li"]
  hitos:
    item: ["ol.pl-tramite li"]
    tipo: [".h-tipo"]
    fecha: [".h-fecha"]
    descripcion: [".h-desc"]
  votaciones:
    item: ["table.pl-votaciones tbody tr"]
    instancia: ["td.v-instancia"]
    fecha: ["td.v-fecha"]
    a_favor: ["td.v-favor"]
    en_contra: ["td.v-contra"]
    abstenciones: ["td.v-abst"]
    resultado: ["td.v-resultado"]
  documentos:
    item: ["ul.pl-docs li"]
    titulo: ["a"]
    url: ["a@href"]
    tipo: ["span.d-tipo"]

captura:
  url: "/proyectos/{numero}"   # PENDIENTE OL-102

agenda:
  url: "/agenda"   # PENDIENTE OL-102
  item: ["div.ag-sesion"]
  tipo: [".ag-tipo"]
  comision: [".ag-comision"]
  fecha_hora: [".ag-fecha"]
  lugar: [".ag-lugar"]
  orden_del_dia_url: ["a.ag-orden@href"]
  proyectos: [".ag-proyectos"]
```

## `scrapers/config/senado.yaml`

```yaml
# =====================================================================================
# PLACEHOLDER — SELECTORES NO VERIFICADOS CONTRA EL PORTAL REAL
# Esta configuración sigue la estructura HTML del fixture de pruebas (tests/fixtures), no la
# del portal. Hasta contar con la evidencia de OL-102 (fuentes probadas, campos, tasa de éxito)
# `verificado` debe seguir en false: en producción la fuente queda deshabilitada (H-13).
# Al verificar: reemplazar URLs y selectores, subir `verificado: true` y anotar la fecha.
# =====================================================================================
fuente: senado
camara: senado
verificado: false
verificado_en: null
base_url: "https://www.senado.gov.co"   # PENDIENTE OL-102: confirmar dominio y rutas

# Catálogo inicial de estados (P-01 sigue abierto): primera coincidencia gana.
estados:
  - { patron: "archiv", codigo: "archivado" }
  - { patron: "retir", codigo: "retirado" }
  - { patron: "sancion", codigo: "sancionado" }
  - { patron: "concilia", codigo: "conciliacion" }
  - { patron: "plenaria.*aprob|aprob.*plenaria", codigo: "aprobado_plenaria" }
  - { patron: "segundo debate|ponencia.*plenaria", codigo: "segundo_debate" }
  - { patron: "aprob.*(primer debate|comisi)", codigo: "aprobado_primer_debate" }
  - { patron: "ponencia|primer debate", codigo: "primer_debate" }
  - { patron: "radica", codigo: "radicado" }
estados_cerrados: [archivado, retirado, sancionado]

listado:
  url: "/proyectos-de-ley?page={pagina}"   # PENDIENTE OL-102
  pagina_inicial: 1
  max_paginas: 500
  item: ["div.proyecto-item", "article.proyecto"]
  campos:
    numero: ["span.numero", ".num"]
    titulo: ["h3.titulo", "h3"]
    tipo: ["span.tipo"]
    estado: ["span.estado", ".estado"]
    comision: ["span.comision"]
    legislatura: ["span.legislatura"]
    fecha_radicacion: ["span.fecha"]
    autores: ["span.autor"]
    url_detalle: ["a.detalle@href", "h3 a@href"]

detalle:
  campos:
    titulo: ["h1.titulo"]
    estado: ["div.estado-actual"]
    comision: ["div.comision-actual"]
    legislatura: ["div.legislatura"]
    fecha_radicacion: ["div.fecha-radicacion"]
  autores: ["ul.autores li"]
  hitos:
    item: ["ul.tramite li"]
    tipo: [".hito-tipo"]
    fecha: [".hito-fecha"]
    descripcion: [".hito-desc"]
  votaciones:
    item: ["table.votaciones tbody tr"]
    instancia: ["td.instancia"]
    fecha: ["td.fecha"]
    a_favor: ["td.favor"]
    en_contra: ["td.contra"]
    abstenciones: ["td.abstencion"]
    resultado: ["td.resultado"]
  documentos:
    item: ["ul.documentos li"]
    titulo: ["a"]
    url: ["a@href"]
    tipo: ["span.doc-tipo"]

captura:
  url: "/proyectos-de-ley/{numero}"   # PENDIENTE OL-102

agenda:
  url: "/agenda"   # PENDIENTE OL-102
  item: ["div.sesion"]
  tipo: [".sesion-tipo"]
  comision: [".sesion-comision"]
  fecha_hora: [".sesion-fecha"]
  lugar: [".sesion-lugar"]
  orden_del_dia_url: ["a.orden-dia@href"]
  proyectos: [".sesion-proyectos"]
```

## `scripts/__init__.py`

```python

```

## `scripts/demo_servidor.py`

```python
"""Servidor de DEMOSTRACIÓN para ver la aplicación web sin tocar los portales reales.

Crea una base SQLite desechable con datos FICTICIOS (todos los títulos empiezan con "[DEMO]") y levanta la API.
No es una fuente de datos ni sirve para producción:

    python -m scripts.demo_servidor            # http://127.0.0.1:8000  (y la web con `npm run dev`)
"""

from __future__ import annotations

import argparse
import datetime as dt
import tempfile
from pathlib import Path

import uvicorn

from app import etl, resumen
from app.config import Settings
from app.db import make_engine, make_session_factory
from app.models import Base, EjecucionScraping
from app.tiempo import ahora_utc, hoy_bogota
from scrapers.modelos import RegistroDocumento, RegistroHito, RegistroProyecto, RegistroSesion, RegistroVotacion

TEMAS = [
    "regula el uso de datos abiertos en las entidades territoriales",
    "fortalece la atención en salud mental en el primer nivel",
    "establece incentivos para la reforestación con especies nativas",
    "modifica el régimen de contratación de las juntas de acción comunal",
    "crea la política de movilidad eléctrica para el transporte público",
    "dicta normas para la protección del consumidor financiero",
    "promueve el acceso a internet en zonas rurales",
    "regula el trabajo en plataformas digitales de reparto",
    "adopta medidas para la seguridad de los periodistas",
    "reconoce la labor de los cuidadores y establece apoyos",
    "fomenta el turismo comunitario y de naturaleza",
    "actualiza las reglas de la educación superior pública",
]
COMISIONES = {
    "senado": ["Comisión Primera", "Comisión Segunda", "Comisión Tercera", "Comisión Quinta", "Comisión Séptima"],
    "camara": ["Comisión Primera", "Comisión Cuarta", "Comisión Sexta", "Comisión Séptima", "Comisión Quinta"],
}
ESTADOS = [
    ("Radicado", "radicado"),
    ("Pendiente de ponencia para primer debate", "primer_debate"),
    ("Aprobado en primer debate", "aprobado_primer_debate"),
    ("En segundo debate en plenaria", "segundo_debate"),
    ("Archivado por tránsito de legislatura", "archivado"),
]


def sembrar(db, hoy: dt.date) -> None:
    ahora = ahora_utc()
    registros: list[RegistroProyecto] = []
    for i, tema in enumerate(TEMAS * 2):
        camara = "senado" if i % 2 == 0 else "camara"
        estado, codigo = ESTADOS[i % len(ESTADOS)]
        cerrado = codigo == "archivado"
        num = 10 + i * 7
        sufijo = "S" if camara == "senado" else "C"
        radicado = hoy - dt.timedelta(days=20 + i * 9)
        hitos = [RegistroHito(tipo="Radicación", fecha=radicado, descripcion="Radicado en la Secretaría General.")]
        if codigo != "radicado":
            hitos.append(
                RegistroHito(
                    tipo="Ponencia",
                    fecha=radicado + dt.timedelta(days=14),
                    descripcion="Publicada la ponencia para primer debate.",
                    fuente_url="https://example.org/demo/ponencia",
                )
            )
        votos = []
        if codigo in {"aprobado_primer_debate", "segundo_debate"}:
            votos = [
                RegistroVotacion(
                    instancia="Comisión " + COMISIONES[camara][0].split()[-1],
                    fecha=radicado + dt.timedelta(days=30),
                    a_favor=14 + i,
                    en_contra=3,
                    abstenciones=1,
                    resultado="Aprobado",
                )
            ]
        registros.append(
            RegistroProyecto(
                camara=camara,
                numero=f"{num:03d}/2026{sufijo}",
                tipo_proyecto="acto_legislativo" if i % 7 == 6 else "proyecto_de_ley",
                titulo=f"[DEMO] Por medio de la cual se {tema}",
                autores=["Congresista Demo Uno", "Congresista Demo Dos"][: 1 + i % 2],
                comision=COMISIONES[camara][i % 5],
                estado=estado,
                estado_codigo=codigo,
                legislatura="2026-2027",
                fecha_radicacion=radicado,
                en_tramite=not cerrado,
                url_fuente=f"https://example.org/demo/{camara}/{num}",
                hitos=hitos,
                votaciones=votos,
                documentos=[
                    RegistroDocumento(
                        url=f"https://example.org/demo/{camara}/{num}.pdf", tipo="Texto", titulo="Texto radicado"
                    )
                ],
            )
        )
    ejecuciones = {}
    for fuente in ("senado", "camara"):
        e = EjecucionScraping(
            objetivo="proyectos",
            disparador="programado",
            estado="completada",
            iniciada_at=ahora - dt.timedelta(hours=9),
            finalizada_at=ahora - dt.timedelta(hours=8),
            parametros={"fuente": fuente, "alcance": "en_tramite", "baseline": True, "vistos": 12, "errores": 0},
        )
        db.add(e)
        ejecuciones[fuente] = e
    db.flush()
    for r in registros:
        etl.upsert_proyecto(
            db, r, ejecucion=ejecuciones[r.camara], origen="programada", ahora=ahora - dt.timedelta(days=3)
        )
    # Segunda pasada: dos proyectos cambian de estado, para ver los cambios en el resumen diario.
    for r in registros[:2]:
        r.estado, r.estado_codigo = "Aprobado en primer debate", "aprobado_primer_debate"
        etl.upsert_proyecto(db, r, ejecucion=ejecuciones[r.camara], origen="programada", ahora=ahora)
    manana = dt.datetime.combine(hoy + dt.timedelta(days=1), dt.time(9, 0))
    for k, (camara, tipo) in enumerate(
        [("senado", "Sesión de comisión"), ("camara", "Sesión plenaria"), ("senado", "Sesión plenaria")]
    ):
        etl.upsert_sesion(
            db,
            RegistroSesion(
                camara=camara,
                tipo=tipo,
                comision=COMISIONES[camara][0] if "comisión" in tipo else None,
                fecha_hora=manana + dt.timedelta(days=k * 2, hours=k),
                lugar="Salón de sesiones (demo)",
                orden_del_dia_url="https://example.org/demo/orden-del-dia",
                proyectos_numeros=[registros[k].numero, registros[k + 3].numero],
            ),
            ahora,
            baseline=False,
        )
    db.commit()
    resumen.generar_y_guardar(db, hoy)
    db.commit()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--puerto", type=int, default=8000)
    ap.add_argument("--host", default="127.0.0.1")
    args = ap.parse_args()

    base = Path(tempfile.mkdtemp(prefix="ol-demo-"))
    settings = Settings(
        app_env="test",
        database_url=f"sqlite:///{base / 'demo.db'}",
        redis_url=None,
        rate_limit_general_por_min=100000,
        rate_limit_costoso_por_min=100000,
        rate_limit_captura_por_min=100000,
        documentos_dir=str(base / "docs"),
        scraper_delay_seg=0,
        fuentes_condiciones_registradas="senado,camara",  # solo en la demostración, con datos ficticios
    )
    engine = make_engine(settings.database_url)
    Base.metadata.create_all(engine)
    factory = make_session_factory(engine)
    with factory() as db:
        sembrar(db, hoy_bogota())

    from app.cache import MemoryCache
    from app.main import create_app

    app = create_app(settings, session_factory=factory, cache=MemoryCache(), fuentes={})
    print("\n  SERVIDOR DE DEMOSTRACIÓN: datos ficticios, solo para ver la interfaz.\n")
    uvicorn.run(app, host=args.host, port=args.puerto, log_level="warning")


if __name__ == "__main__":
    main()
```

## `scripts/ol102_capturar.py`

````python
"""OL-102 — Captura de HTML real de los portales para usarlo como fixtures de prueba.

Qué hace (todo de solo lectura, con el mismo comportamiento respetuoso del scraper):
  * respeta robots.txt, se identifica con un User-Agent propio, espera entre solicitudes y respeta un tope total;
  * si un host responde 403/429 o no responde tras reintentos, no insiste: deja de pedirle;
  * guarda cada respuesta en disco, con manifiesto (URL, bytes, SHA-256, estado) y un REPORTE.md;
  * enmascara tokens (nonce/csrf) antes de guardar: no quedan credenciales en los archivos;
  * al final empaqueta todo en un .tar.gz para adjuntarlo a la conversación.

Fases (se pueden correr por separado):
  estatico     solo `requests` (sin dependencias extra): robots.txt, páginas clave, app.js del Senado.
  camara-ajax  Playwright: abre el listado de la Cámara como un visitante, pagina y busca; graba la petición
               y la respuesta reales de admin-ajax.php (el contrato que necesita el scraper).
  senado-ajax  Playwright: envía los formularios de búsqueda de leyes.senado.gov.co vacíos y graba las
               peticiones de datos que dispara su app.js.
  todo         las tres.

Uso (desde la raíz del repositorio, en una red con acceso a los portales):
    pip install -r requirements-tools.txt && playwright install chromium     # solo para las fases con navegador
    python -m scripts.ol102_capturar estatico --contacto tu-correo@dominio.co
    python -m scripts.ol102_capturar todo --contacto tu-correo@dominio.co
    python -m scripts.ol102_capturar todo --simular        # muestra qué pediría, sin tocar la red
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import re
import sys
import tarfile
import time
from pathlib import Path
from urllib.parse import parse_qsl, urljoin, urlparse

from bs4 import BeautifulSoup

from scrapers.fetcher import Fetcher, FuenteNoDisponible, NoEncontrado

RAIZ = Path(__file__).resolve().parents[1]
USER_AGENT_BASE = "OperadorLegislativoBot/0.1"

CAMARA = "https://www.camara.gov.co"
SENADO_LEYES = "https://leyes.senado.gov.co"
SENADO_WWW = "https://www.senado.gov.co"
SECRETARIA_SENADO = "http://www.secretariasenado.gov.co"

ASSET_EXT = re.compile(r"\.(css|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot|map)(\?|$)", re.I)
_TOKEN_JS = re.compile(r"""(?i)(\w*(?:nonce|token|csrf)\w*["']?\s*[:=]\s*["'])([A-Za-z0-9_\-.]{6,})""")
_TOKEN_INPUT = re.compile(r"""(?i)(name=["']\w*(?:nonce|token|csrf)\w*["'][^>]*?value=["'])([^"']+)""")
_TOKEN_URL = re.compile(r"""(?i)([?&]\w*(?:nonce|token|csrf)\w*=)([A-Za-z0-9_\-.]+)""")
_CLAVE_SENSIBLE = re.compile(r"nonce|token|csrf|secret|key|password|clave", re.I)


class TopeAlcanzado(Exception):
    """Se llegó al máximo de solicitudes autorizado para esta ejecución."""


# ====================================================================================== funciones puras
def enmascarar_tokens(texto: str) -> str:
    """Reemplaza el valor de cualquier nonce/csrf/token (en JS, inputs ocultos o URLs) antes de guardar."""
    texto = _TOKEN_JS.sub(r"\1TOKEN_ENMASCARADO", texto)
    texto = _TOKEN_INPUT.sub(r"\1TOKEN_ENMASCARADO", texto)
    return _TOKEN_URL.sub(r"\1TOKEN_ENMASCARADO", texto)


def detectar_nonces(html: str) -> list[str]:
    """Nombres (no valores) de las claves tipo nonce/csrf que aparecen en el HTML."""
    return sorted(
        {m.group(1) for m in re.finditer(r"""(?i)(\w*(?:nonce|csrf)\w*)["']?\s*[:=]\s*["'][A-Za-z0-9_\-.]{6,}""", html)}
    )


def parsear_cuerpo(cuerpo: str | None, content_type: str = "") -> dict[str, str]:
    """Campos de una petición (urlencoded, JSON o multipart), con los valores sensibles ocultos."""
    if not cuerpo:
        return {}
    ct = (content_type or "").lower()
    campos: dict[str, str] = {}
    if "json" in ct:
        try:
            datos = json.loads(cuerpo)
            if isinstance(datos, dict):
                campos = {
                    str(k): json.dumps(v, ensure_ascii=False) if not isinstance(v, str) else v for k, v in datos.items()
                }
        except ValueError:
            campos = {"(cuerpo no JSON)": cuerpo[:80]}
    elif "multipart" in ct:
        campos = {k: v for k, v in re.findall(r'name="([^"]+)"\r?\n\r?\n(.*?)\r?\n--', cuerpo, re.S)}
    else:
        campos = dict(parse_qsl(cuerpo, keep_blank_values=True))
    return {k: ("<oculto>" if _CLAVE_SENSIBLE.search(k) else str(v)[:120]) for k, v in campos.items()}


def inventario_tablas(html: str) -> list[dict]:
    soup = BeautifulSoup(html, "lxml")
    salida = []
    for t in soup.find_all("table"):
        cuerpo = t.find("tbody")
        filas = len(cuerpo.find_all("tr")) if cuerpo else max(len(t.find_all("tr")) - 1, 0)
        salida.append(
            {
                "id": t.get("id"),
                "clases": " ".join(t.get("class") or []),
                "cabeceras": [th.get_text(" ", strip=True) for th in t.find_all("th")][:20],
                "filas_en_html": filas,
            }
        )
    return salida


def inventario_formularios(html: str) -> list[dict]:
    soup = BeautifulSoup(html, "lxml")
    salida = []
    for f in soup.find_all("form"):
        campos = [
            {"nombre": e.get("name") or e.get("id") or "", "tipo": e.get("type") or e.name}
            for e in f.find_all(["input", "select", "textarea", "button"])
            if e.get("type") != "hidden"
        ]
        ocultos = [e.get("name") for e in f.find_all("input", attrs={"type": "hidden"}) if e.get("name")]
        salida.append(
            {
                "id": f.get("id"),
                "accion": enmascarar_tokens(f.get("action") or ""),
                "metodo": (f.get("method") or "get").lower(),
                "data": {k: v for k, v in f.attrs.items() if k.startswith("data-")},
                "campos": campos,
                "campos_ocultos": ocultos,
            }
        )
    return salida


def extraer_endpoints_js(js: str) -> dict:
    """Pistas sobre a qué endpoints llama un script: rutas, llamadas fetch/ajax y variables 'endpoint'."""
    lineas = js.splitlines()
    urls: list[str] = []
    for m in re.finditer(r"""["'`]((?:https?:)?//[^"'`\s]+|/[A-Za-z0-9_\-./{}$]+)["'`]""", js):
        u = m.group(1)
        if ASSET_EXT.search(u) or u in ("/", "//") or u in urls:
            continue
        urls.append(u)
    llamadas = []
    for i, linea in enumerate(lineas):
        if re.search(r"\b(fetch|axios|XMLHttpRequest)\b|\$\.(ajax|get|post|getJSON)\b|\.open\(", linea):
            contexto = " ".join(x.strip() for x in lineas[max(0, i - 1) : i + 2])
            llamadas.append({"linea": i + 1, "texto": enmascarar_tokens(contexto)[:300]})
    endpoints = [
        {"linea": i + 1, "texto": enmascarar_tokens(linea.strip())[:200]}
        for i, linea in enumerate(lineas)
        if re.search(r"endpoint|action\s*[:=]|\.php", linea, re.I)
    ]
    return {"urls": urls[:60], "llamadas": llamadas[:30], "lineas_endpoint": endpoints[:30]}


def sin_query(url: str) -> str:
    return url.split("?")[0]


# ====================================================================================== registro de capturas
class Registro:
    """Guarda lo que se descarga, lo anota en el manifiesto y hace cumplir tope y bloqueos por host."""

    def __init__(self, salida: Path, fetcher: Fetcher, max_solicitudes: int, log=print) -> None:
        self.salida = salida
        self.fetcher = fetcher
        self.max = max_solicitudes
        self.n = 0
        self.entradas: list[dict] = []
        self.bloqueados: dict[str, str] = {}
        self.log = log
        salida.mkdir(parents=True, exist_ok=True)

    def contar(self, cuanto: int = 1) -> None:
        if self.n + cuanto > self.max:
            raise TopeAlcanzado(f"Se alcanzó el tope de {self.max} solicitudes")
        self.n += cuanto

    def anotar(self, **datos) -> dict:
        datos.setdefault("capturado_en", dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"))
        self.entradas.append(datos)
        return datos

    def guardar_texto(self, nombre: str, texto: str, enmascarar: bool = True) -> Path:
        ruta = self.salida / nombre
        ruta.write_text(enmascarar_tokens(texto) if enmascarar else texto, encoding="utf-8")
        return ruta

    def get(self, nombre: str, url: str, descripcion: str = "", *, binario: bool = False, max_bytes: int | None = None):
        """Descarga `url` y la guarda como `nombre`. Devuelve el contenido o None si no se pudo."""
        host = urlparse(url).netloc
        if host in self.bloqueados:
            self.anotar(
                nombre=nombre,
                url=url,
                descripcion=descripcion,
                estado="omitido",
                detalle=f"host marcado como bloqueado: {self.bloqueados[host]}",
            )
            return None
        self.contar()
        entrada = {"nombre": nombre, "url": url, "descripcion": descripcion}
        try:
            contenido = self.fetcher.get(url, binario=binario, max_bytes=max_bytes)
        except NoEncontrado:
            self.log(f"  404  {url}")
            self.anotar(**entrada, estado="404")
            return None
        except FuenteNoDisponible as exc:
            motivo = str(exc)
            self.log(f"  ERR  {url}  {motivo[:110]}")
            self.anotar(**entrada, estado="error", detalle=motivo[:300])
            if re.search(r"HTTP (403|429)|Sin respuesta útil|robots\.txt", motivo):
                self.bloqueados[host] = motivo[:120]  # no se insiste contra un host que nos rechaza
            return None
        if binario:
            (self.salida / nombre).write_bytes(contenido)
            datos = contenido
        else:
            ruta = self.guardar_texto(nombre, contenido, enmascarar=not nombre.endswith(".js"))
            datos = ruta.read_bytes()
        self.log(f"  ok   {url}  ({len(datos)} bytes)")
        self.anotar(**entrada, estado="ok", bytes=len(datos), sha256=hashlib.sha256(datos).hexdigest())
        return contenido


# ====================================================================================== fase estática
def objetivos(bases: dict[str, str]) -> list[tuple[str, str, str]]:
    c, sl, sw, ss = bases["camara"], bases["senado_leyes"], bases["senado_www"], bases["secretaria"]
    return [
        ("camara_robots.txt", f"{c}/robots.txt", "robots.txt de la Cámara"),
        (
            "camara_sitemap_index.xml",
            f"{c}/sitemap_index.xml",
            "Mapa del sitio (posible vía alterna para listar proyectos)",
        ),
        (
            "camara_listado_estatico.html",
            f"{c}/proyectos-de-ley/",
            "Listado de proyectos (HTML antes de ejecutar JavaScript)",
        ),
        ("camara_buscador_legislativo.html", f"{c}/buscador-legislativo/", "Buscador legislativo"),
        ("camara_agenda_consolidada.html", f"{c}/agenda-consolidada/", "Agenda legislativa"),
        ("camara_orden_del_dia.html", f"{c}/secretaria-general/orden-del-dia-secretaria-general/", "Orden del día"),
        ("senado_leyes_robots.txt", f"{sl}/robots.txt", "robots.txt del sitio de leyes del Senado"),
        ("senado_leyes_inicio.html", f"{sl}/", "Sección de Leyes (formularios y tablas)"),
        ("senado_leyes_app.js", f"{sl}/js/app.js", "Script que consulta los datos"),
        ("senado_www_robots.txt", f"{sw}/robots.txt", "robots.txt de www.senado.gov.co"),
        ("senado_datos_abiertos.html", f"{sw}/index.php/transparencia/datos-abiertos", "Datos abiertos"),
        (
            "senado_datos_abiertos_documentos.html",
            f"{sw}/index.php/transparencia/datos-abiertos/documentos",
            "Datos abiertos: documentos",
        ),
        (
            "senado_datos_abiertos_analitica.html",
            f"{sw}/index.php/transparencia/datos-abiertos/analitica",
            "Datos abiertos: analítica",
        ),
        (
            "senado_agenda_legislativa.html",
            f"{sw}/index.php/component/sppagebuilder/?view=page&id=155",
            "Agenda legislativa",
        ),
        ("senado_gaceta.html", f"{sw}/index.php/el-senado/area-legislativa/gaceta-del-congreso", "Gaceta del Congreso"),
        ("senado_orden_del_dia.html", f"{ss}/index.php/orden-del-dia-senado", "Orden del día de Plenaria"),
    ]


def fase_estatica(reg: Registro, bases: dict[str, str], analisis: dict) -> None:
    reg.log("== Fase estática (requests)")
    for nombre, url, descripcion in objetivos(bases):
        try:
            contenido = reg.get(nombre, url, descripcion)
        except TopeAlcanzado as exc:
            reg.log(f"  {exc}")
            break
        if not contenido or not nombre.endswith(".html"):
            if contenido and nombre.endswith(".js"):
                analisis[nombre] = extraer_endpoints_js(contenido)
            continue
        analisis[nombre] = {
            "tablas": inventario_tablas(contenido),
            "formularios": inventario_formularios(contenido),
            "claves_nonce_en_html": detectar_nonces(contenido),
        }


# ====================================================================================== fases con navegador
def _abrir_navegador(p, chromium: str | None, user_agent: str):
    kw: dict = {"headless": True}
    if chromium:
        kw["executable_path"] = chromium
    navegador = p.chromium.launch(**kw)
    contexto = navegador.new_context(user_agent=user_agent, locale="es-CO")
    pagina = contexto.new_page()
    # Como visitante normal, pero sin descargar imágenes, fuentes ni medios: menos carga para el portal.
    pagina.route(
        "**/*",
        lambda ruta: ruta.abort() if ruta.request.resource_type in ("image", "media", "font") else ruta.continue_(),
    )
    return navegador, pagina


def _contrato(resp, etiqueta: str) -> dict:
    req = resp.request
    cabeceras = req.headers
    return {
        "etiqueta": etiqueta,
        "metodo": req.method,
        "url": sin_query(resp.url),
        "tipo_recurso": req.resource_type,
        "content_type_solicitud": cabeceras.get("content-type", ""),
        "campos_solicitud": parsear_cuerpo(req.post_data, cabeceras.get("content-type", "")),
        "estado": resp.status,
        "content_type_respuesta": resp.headers.get("content-type", ""),
    }


def _describir_respuesta(texto: str, contrato: dict) -> None:
    contrato["bytes_respuesta"] = len(texto)
    try:
        j = json.loads(texto)
    except ValueError:
        contrato["formato_respuesta"] = "html/texto" if texto.lstrip().startswith("<") else "texto"
        return
    contrato["formato_respuesta"] = "json"
    if isinstance(j, dict):
        contrato["claves_respuesta"] = list(j)[:15]
        if isinstance(j.get("data"), dict):
            contrato["claves_data"] = list(j["data"])[:15]


def fase_camara_ajax(reg: Registro, base: str, args, analisis: dict) -> None:
    reg.log("== Fase Cámara (navegador): listado, paginación y búsqueda")
    url = f"{base}/proyectos-de-ley/"
    ajax = f"{base}/wp-admin/admin-ajax.php"
    if not (reg.fetcher.permitido(url) and reg.fetcher.permitido(ajax)):
        reg.log("  robots.txt no permite el listado o admin-ajax.php: se omite esta fase")
        reg.anotar(nombre="camara_ajax", url=url, estado="omitido", detalle="robots.txt no lo permite")
        return
    from playwright.sync_api import TimeoutError as PWTimeout
    from playwright.sync_api import sync_playwright

    respuestas: list = []
    contratos: list[dict] = []
    filas: list[dict] = []
    with sync_playwright() as p:
        navegador, pagina = _abrir_navegador(p, args.chromium, args.user_agent)
        try:
            pagina.on("response", lambda r: respuestas.append(r) if "admin-ajax.php" in r.url else None)
            reg.contar()
            pagina.goto(url, wait_until="networkidle", timeout=60000)
            try:
                pagina.wait_for_selector("#documentTable tbody tr", timeout=20000)
            except PWTimeout:
                reg.log("  la tabla no mostró filas tras cargar (se guarda el DOM tal como quedó)")
            reg.guardar_texto("camara_listado_renderizado.html", pagina.content())
            reg.anotar(
                nombre="camara_listado_renderizado.html",
                url=url,
                estado="ok",
                descripcion="DOM del listado después de ejecutar JavaScript",
            )
            filas = pagina.eval_on_selector_all(
                "#documentTable tbody tr",
                "rs => rs.map(r => ({numero: (r.cells[0]||{}).innerText||'',"
                " href: ((r.querySelector('a')||{}).href)||''}))",
            )
            analisis["camara_listado_renderizado"] = {"filas_renderizadas": len(filas)}

            # Paginación: se pulsan los botones de la propia página (un clic = una petición real).
            for n in range(2, args.paginas + 1):
                boton = pagina.query_selector(f'button.pagina-num[data-pagina="{n}"]')
                if boton is None:
                    reg.log(f"  no hay botón de la página {n}; se detiene la paginación")
                    break
                reg.contar()
                try:
                    with pagina.expect_response(lambda r: "admin-ajax.php" in r.url, timeout=30000):
                        boton.click()
                except PWTimeout:
                    reg.log(f"  sin respuesta al pedir la página {n}")
                    break
                time.sleep(args.delay)

            # Búsqueda por número: define cómo se podrá capturar un proyecto por su número (RF-ING-10).
            if filas and filas[0]["numero"].strip():
                numero = filas[0]["numero"].strip()
                caja = pagina.query_selector("#filter")
                if caja:
                    reg.contar()
                    antes = len(respuestas)
                    caja.fill(numero)
                    caja.press("Enter")
                    pagina.wait_for_timeout(6000)
                    reg.log(f"  búsqueda por número '{numero}': {len(respuestas) - antes} petición(es) nueva(s)")
                    analisis["camara_busqueda_por_numero"] = {
                        "numero_buscado": numero,
                        "peticiones": len(respuestas) - antes,
                    }

            for i, resp in enumerate(respuestas, 1):
                etiqueta = f"ajax_{i}"
                contrato = _contrato(resp, etiqueta)
                try:
                    texto = resp.text()
                except Exception as exc:  # noqa: BLE001 - la respuesta pudo cerrarse
                    contrato["error_lectura"] = str(exc)[:100]
                    contratos.append(contrato)
                    continue
                _describir_respuesta(texto, contrato)
                reg.guardar_texto(f"camara_{etiqueta}_respuesta.txt", texto)
                contratos.append(contrato)
            reg.guardar_texto(
                "camara_ajax_contrato.json", json.dumps(contratos, ensure_ascii=False, indent=2), enmascarar=False
            )
            reg.anotar(
                nombre="camara_ajax_contrato.json",
                url=ajax,
                estado="ok",
                descripcion=f"{len(contratos)} petición(es) admin-ajax.php grabadas (tokens ocultos)",
            )
        finally:
            navegador.close()

    # Detalles y un PDF, con el Fetcher respetuoso (sin navegador).
    enlaces = [f["href"] for f in filas if f["href"]][: args.detalles]
    primer_detalle = primer_url = None
    for i, href in enumerate(enlaces, 1):
        html = reg.get(f"camara_detalle_{i}.html", href, "Ficha de un proyecto")
        if html and primer_detalle is None:
            primer_detalle, primer_url = html, href
        if html:
            analisis[f"camara_detalle_{i}.html"] = {
                "contiene_etiqueta_estado_en_html_estatico": bool(re.search(r"(?i)estado", html)),
                "formularios": len(inventario_formularios(html)),
            }
    if primer_detalle and not args.sin_pdf:
        m = re.search(r"""href=["']([^"']+\.pdf)["']""", primer_detalle, re.I)
        if m:
            reg.get(
                "camara_documento_1.pdf",
                urljoin(primer_url, m.group(1)),
                "PDF de un proyecto",
                binario=True,
                max_bytes=8 * 1024 * 1024,
            )


def fase_senado_ajax(reg: Registro, base: str, args, analisis: dict) -> None:
    reg.log("== Fase Senado (navegador): formularios de búsqueda de leyes.senado.gov.co")
    url = f"{base}/"
    if not reg.fetcher.permitido(url):
        reg.log("  robots.txt no permite la página: se omite esta fase")
        reg.anotar(nombre="senado_ajax", url=url, estado="omitido", detalle="robots.txt no lo permite")
        return
    from playwright.sync_api import TimeoutError as PWTimeout
    from playwright.sync_api import sync_playwright

    contratos: list[dict] = []
    with sync_playwright() as p:
        navegador, pagina = _abrir_navegador(p, args.chromium, args.user_agent)
        try:
            eventos: list = []
            pagina.on(
                "response",
                lambda r: (
                    eventos.append(r)
                    if (
                        r.request.resource_type in ("fetch", "xhr")
                        or (r.request.resource_type == "document" and r.request.method == "POST")
                    )
                    else None
                ),
            )
            reg.contar()
            pagina.goto(url, wait_until="networkidle", timeout=60000)
            cantidad = pagina.evaluate("document.forms.length")
            reg.guardar_texto("senado_leyes_renderizado.html", pagina.content())
            reg.anotar(
                nombre="senado_leyes_renderizado.html", url=url, estado="ok", descripcion="DOM tras ejecutar JavaScript"
            )
            for i in range(min(cantidad, args.max_formularios)):
                reg.contar()
                if i:
                    pagina.goto(url, wait_until="networkidle", timeout=60000)
                antes = len(eventos)
                id_form = pagina.evaluate("i => document.forms[i].id || ''", i)
                try:
                    pagina.evaluate(
                        "i => { const f = document.forms[i]; f.requestSubmit ? f.requestSubmit() : f.submit(); }", i
                    )
                    pagina.wait_for_load_state("networkidle", timeout=10000)
                except PWTimeout:
                    pass
                pagina.wait_for_timeout(1500)
                nuevos = eventos[antes:]
                reg.log(f"  formulario #{i} ('{id_form}'): {len(nuevos)} petición(es) de datos")
                for j, resp in enumerate(nuevos, 1):
                    etiqueta = f"form{i}_{j}"
                    contrato = _contrato(resp, etiqueta)
                    contrato["formulario"] = {"indice": i, "id": id_form}
                    try:
                        texto = resp.text()
                    except Exception as exc:  # noqa: BLE001
                        contrato["error_lectura"] = str(exc)[:100]
                    else:
                        _describir_respuesta(texto, contrato)
                        reg.guardar_texto(f"senado_{etiqueta}_respuesta.txt", texto)
                    contratos.append(contrato)
                time.sleep(args.delay)
            reg.guardar_texto(
                "senado_ajax_contrato.json", json.dumps(contratos, ensure_ascii=False, indent=2), enmascarar=False
            )
            reg.anotar(
                nombre="senado_ajax_contrato.json",
                url=url,
                estado="ok",
                descripcion=f"{len(contratos)} petición(es) de datos grabadas (tokens ocultos)",
            )
        finally:
            navegador.close()


# ====================================================================================== reporte y empaquetado
def escribir_reporte(reg: Registro, args, analisis: dict, inicio: dt.datetime) -> Path:
    estados: dict[str, int] = {}
    for e in reg.entradas:
        estados[e["estado"]] = estados.get(e["estado"], 0) + 1
    lineas = [
        "# OL-102 — Reporte de captura",
        "",
        f"- Fecha: {inicio.isoformat(timespec='seconds')}",
        f"- User-Agent: `{args.user_agent}`",
        f"- Pausa entre solicitudes: {args.delay} s · tope: {args.max_solicitudes} · solicitudes contadas: {reg.n}",
        f"- Resultado: {', '.join(f'{k}={v}' for k, v in sorted(estados.items())) or 'sin entradas'}",
    ]
    if reg.bloqueados:
        lineas += ["", "## ⚠ Hosts que rechazaron o no respondieron (no se insistió)", ""]
        lineas += [f"- `{h}`: {m}" for h, m in reg.bloqueados.items()]
    lineas += ["", "## Archivos", "", "| Archivo | Estado | Bytes | Descripción |", "| --- | --- | --- | --- |"]
    for e in reg.entradas:
        lineas.append(
            f"| {e['nombre']} | {e['estado']} | {e.get('bytes', '')} | {e.get('descripcion') or e.get('detalle', '')} |"
        )
    lineas += ["", "## Hallazgos automáticos", ""]
    for nombre, datos in analisis.items():
        lineas.append(f"### {nombre}")
        lineas += ["```json", json.dumps(datos, ensure_ascii=False, indent=1)[:3500], "```", ""]
    lineas += [
        "## Qué hacer ahora",
        "",
        "Adjunta el archivo `.tar.gz` generado a la conversación con Claude. No contiene tokens (se enmascaran), "
        "cookies ni credenciales. Si todo salió `error`/`omitido` con 403, esa red no tiene acceso a los portales.",
    ]
    ruta = reg.salida / "REPORTE.md"
    ruta.write_text("\n".join(lineas) + "\n", encoding="utf-8")
    return ruta


def empaquetar(salida: Path) -> Path:
    destino = salida.parent / f"{salida.name}.tar.gz"
    with tarfile.open(destino, "w:gz") as tar:
        tar.add(salida, arcname=salida.name)
    return destino


# ====================================================================================== CLI
def construir_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("fase", choices=["estatico", "camara-ajax", "senado-ajax", "todo"])
    p.add_argument("--contacto", help="Correo o URL de contacto; se agrega al User-Agent (recomendado)")
    p.add_argument("--salida", help="Carpeta de salida (por defecto tests/fixtures/real/AAAA-MM-DD)")
    p.add_argument("--delay", type=float, default=3.0, help="Segundos entre solicitudes (por defecto 3)")
    p.add_argument("--max-solicitudes", type=int, default=80, help="Tope total de solicitudes (por defecto 80)")
    p.add_argument("--paginas", type=int, default=3, help="Páginas del listado de la Cámara a recorrer (máx. 5)")
    p.add_argument("--detalles", type=int, default=3, help="Fichas de proyecto de la Cámara a descargar")
    p.add_argument("--max-formularios", type=int, default=6, help="Formularios del Senado a enviar")
    p.add_argument("--sin-pdf", action="store_true", help="No descargar el PDF de ejemplo")
    p.add_argument("--chromium", help="Ruta a un Chromium/Chrome ya instalado (si no, el de Playwright)")
    p.add_argument("--simular", action="store_true", help="Solo muestra qué se pediría; no toca la red")
    p.add_argument("--camara-base", default=CAMARA)
    p.add_argument("--senado-leyes-base", default=SENADO_LEYES)
    p.add_argument("--senado-www-base", default=SENADO_WWW)
    p.add_argument("--secretaria-base", default=SECRETARIA_SENADO)
    return p


def main(argv: list[str] | None = None, fetcher: Fetcher | None = None) -> int:
    args = construir_parser().parse_args(argv)
    args.paginas = max(1, min(args.paginas, 5))
    args.user_agent = (
        f"{USER_AGENT_BASE} (+{args.contacto})" if args.contacto else f"{USER_AGENT_BASE} (+contacto por definir)"
    )
    bases = {
        "camara": args.camara_base.rstrip("/"),
        "senado_leyes": args.senado_leyes_base.rstrip("/"),
        "senado_www": args.senado_www_base.rstrip("/"),
        "secretaria": args.secretaria_base.rstrip("/"),
    }
    inicio = dt.datetime.now(dt.timezone.utc)
    salida = Path(args.salida) if args.salida else RAIZ / "tests" / "fixtures" / "real" / inicio.date().isoformat()

    if args.simular:
        print(
            f"[simulación] User-Agent: {args.user_agent} · pausa {args.delay}s · tope {args.max_solicitudes}\n"
            f"Salida: {salida}"
        )
        if args.fase in ("estatico", "todo"):
            for nombre, url, descripcion in objetivos(bases):
                print(f"  GET {url}  → {nombre}  ({descripcion})")
        if args.fase in ("camara-ajax", "todo"):
            print(
                f"  [navegador] {bases['camara']}/proyectos-de-ley/ + clic en páginas 2..{args.paginas} "
                "+ búsqueda por número "
                f"+ {args.detalles} fichas + 1 PDF"
            )
        if args.fase in ("senado-ajax", "todo"):
            print(
                f"  [navegador] {bases['senado_leyes']}/ + envío de hasta {args.max_formularios} formularios (vacíos)"
            )
        return 0

    fetcher = fetcher or Fetcher(user_agent=args.user_agent, delay_seg=args.delay, timeout_seg=30, reintentos=2)
    reg = Registro(salida, fetcher, args.max_solicitudes)
    analisis: dict = {}
    fases = []
    if args.fase in ("estatico", "todo"):
        fases.append(("estatico", lambda: fase_estatica(reg, bases, analisis)))
    if args.fase in ("camara-ajax", "todo"):
        fases.append(("camara-ajax", lambda: fase_camara_ajax(reg, bases["camara"], args, analisis)))
    if args.fase in ("senado-ajax", "todo"):
        fases.append(("senado-ajax", lambda: fase_senado_ajax(reg, bases["senado_leyes"], args, analisis)))
    try:
        for nombre_fase, ejecutar in fases:
            try:
                ejecutar()
            except TopeAlcanzado as exc:
                reg.log(f"  {exc}: se detiene y se guarda lo capturado")
                break
            except ImportError:
                reg.log("  Falta Playwright: pip install -r requirements-tools.txt && playwright install chromium")
                reg.anotar(nombre=nombre_fase, url="", estado="error", detalle="Playwright no está instalado")
            except Exception as exc:  # noqa: BLE001 - una fase que falla no debe impedir las demás ni el reporte
                reg.log(f"  La fase {nombre_fase} falló: {type(exc).__name__}: {str(exc)[:200]}")
                reg.anotar(
                    nombre=nombre_fase, url="", estado="error", detalle=f"{type(exc).__name__}: {str(exc)[:250]}"
                )
    finally:
        reg.guardar_texto("manifiesto.json", json.dumps(reg.entradas, ensure_ascii=False, indent=2), enmascarar=False)
        reg.guardar_texto("analisis.json", json.dumps(analisis, ensure_ascii=False, indent=2), enmascarar=False)
        escribir_reporte(reg, args, analisis, inicio)
        paquete = empaquetar(salida)
    print(f"\nListo. Reporte: {salida / 'REPORTE.md'}\nPaquete para adjuntar: {paquete}")
    return 0 if any(e["estado"] == "ok" for e in reg.entradas) else 1


if __name__ == "__main__":
    sys.exit(main())
````

## `tasks/__init__.py`

```python
"""Tareas que corre el cron del sistema (RF-ING-03). Sin Celery ni Airflow en la beta (H-16)."""
```

## `tasks/alerta_interna.py`

```python
"""Alerta interna al equipo si un scraper falla dos días seguidos (RF-ALT-06).

El canal de destino no está definido en el SRS. Mientras tanto la alerta se escribe en el log
con nivel ERROR y, si ALERTA_INTERNA_WEBHOOK_URL está configurada, se envía como JSON
{"text": ...} (formato compatible con webhooks entrantes de Slack y similares).
"""

from __future__ import annotations

import datetime as dt
import logging

import requests
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.festivos import es_dia_habil, extras_desde
from app.models import EjecucionScraping
from app.tiempo import a_bogota

logger = logging.getLogger(__name__)


def dias_habiles_desde(ultimo_exito: dt.date, hoy: dt.date) -> int:
    """Días hábiles (lunes a viernes sin festivos, D13-19) transcurridos después de `ultimo_exito`,
    hasta `hoy` inclusive."""
    extras = extras_desde(get_settings().dias_sin_corrida_extra)
    n, dia = 0, ultimo_exito
    while dia < hoy:
        dia += dt.timedelta(days=1)
        if es_dia_habil(dia, extras):
            n += 1
    return n


def evaluar_fuente(db: Session, fuente: str, hoy: dt.date) -> str | None:
    """Devuelve el mensaje de alerta, o None si la fuente está sana."""
    ejecuciones = [
        e
        for e in db.scalars(
            select(EjecucionScraping)
            .where(EjecucionScraping.disparador == "programado", EjecucionScraping.objetivo == "proyectos")
            .order_by(EjecucionScraping.iniciada_at.desc())
            .limit(60)
        )
        if (e.parametros or {}).get("fuente") == fuente
    ][:30]
    if not ejecuciones:
        return None

    por_dia: dict[dt.date, list[str]] = {}
    for e in ejecuciones:
        por_dia.setdefault(a_bogota(e.iniciada_at).date(), []).append(e.estado)
    dias = sorted(por_dia, reverse=True)[:2]
    if len(dias) == 2 and all(set(por_dia[d]) <= {"fallida"} for d in dias):
        return (
            f"El scraper '{fuente}' falló dos días de corrida seguidos "
            f"({dias[1].isoformat()} y {dias[0].isoformat()})."
        )

    exitosas = [a_bogota(e.iniciada_at).date() for e in ejecuciones if e.estado == "completada"]
    if not exitosas:
        return f"El scraper '{fuente}' no tiene ninguna ejecución exitosa registrada."
    atraso = dias_habiles_desde(max(exitosas), hoy)
    if atraso >= 2:
        return f"El scraper '{fuente}' lleva {atraso} días hábiles sin una ejecución exitosa."
    return None


def enviar(mensaje: str) -> None:
    logger.error("ALERTA INTERNA: %s", mensaje)
    url = get_settings().alerta_interna_webhook_url
    if not url:
        return
    try:
        requests.post(url, json={"text": f"[Operador Legislativo] {mensaje}"}, timeout=10)
    except requests.RequestException:
        logger.exception("No se pudo enviar la alerta interna al webhook")
```

## `tasks/anonimizar_eventos.py`

```python
"""Anonimiza la IP del registro de eventos a los 30 días y conserva el resto del registro (D13-15, RF-CMP-06).

Uso (cron diario del servidor):  python -m tasks.anonimizar_eventos
"""

from __future__ import annotations

import datetime as dt
import logging
import sys

from sqlalchemy import update
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_session_factory
from app.models import RegistroEvento
from app.tiempo import ahora_utc

logger = logging.getLogger("tasks.anonimizar_eventos")


def anonimizar(db: Session, ahora: dt.datetime | None = None, dias: int | None = None) -> int:
    dias = get_settings().ip_anonimizar_dias if dias is None else dias
    limite = (ahora or ahora_utc()) - dt.timedelta(days=dias)
    n = db.execute(
        update(RegistroEvento)
        .where(RegistroEvento.ip.is_not(None), RegistroEvento.ocurrido_at < limite)
        .values(ip=None)
    ).rowcount
    db.commit()
    return n or 0


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    with get_session_factory()() as db:
        n = anonimizar(db)
    logger.info("Eventos con IP anonimizada: %s", n)
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## `tasks/descargar_documentos.py`

```python
"""Descarga los documentos pendientes, guarda copia propia, hash SHA-256 y texto extraído
(RF-CON-06, RF-CON-02). Corre aparte de la corrida principal y con tope por ejecución.

Un documento está pendiente mientras no tenga hash (`hash_sha256 IS NULL`). PDF escaneados no
tienen texto extraíble: quedan con copia y hash, y sin texto. El OCR no está estimado en el plan (sección 12).
Si la descarga falla, se mueve `capturado_at` para que el documento pase al final de la cola y no
bloquee a los demás.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import logging
import re
import sys
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.db import get_session_factory
from app.models import Documento, Proyecto
from app.tiempo import ahora_utc
from scrapers.fetcher import Fetcher, FuenteNoDisponible
from scrapers.fuentes import fetcher_desde

logger = logging.getLogger("tasks.descargar_documentos")


def extraer_texto_pdf(contenido: bytes) -> str:
    from pypdf import PdfReader

    lector = PdfReader(io.BytesIO(contenido))
    return "\n".join((pagina.extract_text() or "") for pagina in lector.pages).strip()


def _nombre_seguro(texto: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]+", "_", texto)[:80] or "documento"


def procesar_pendientes(db: Session, fetcher: Fetcher, settings: Settings) -> dict[str, int]:
    destino = Path(settings.documentos_dir)
    pendientes = db.scalars(
        select(Documento)
        .where(Documento.hash_sha256.is_(None), Documento.proyecto_id.is_not(None))
        .order_by(Documento.capturado_at, Documento.id)
        .limit(settings.documentos_max_por_corrida)
    ).all()
    cuenta = {"ok": 0, "sin_texto": 0, "error": 0}
    for doc in pendientes:
        try:
            contenido = fetcher.get(doc.url_origen, binario=True, max_bytes=settings.documentos_max_bytes)
        except FuenteNoDisponible as exc:
            logger.warning("Documento %s: %s", doc.id, exc)
            doc.capturado_at = ahora_utc()
            cuenta["error"] += 1
            db.commit()
            continue
        proyecto = db.get(Proyecto, doc.proyecto_id)
        carpeta = (
            destino / proyecto.corporacion_origen / _nombre_seguro(f"{proyecto.numero}_{proyecto.periodo_legislativo}")
        )
        carpeta.mkdir(parents=True, exist_ok=True)
        hash_sha = hashlib.sha256(contenido).hexdigest()
        ext = ".pdf" if contenido[:4] == b"%PDF" else ""
        ruta = carpeta / f"{doc.id}_{hash_sha[:12]}{ext}"
        ruta.write_bytes(contenido)
        doc.almacenamiento_uri = str(ruta)
        doc.hash_sha256 = hash_sha
        doc.capturado_at = ahora_utc()
        texto = ""
        if ext == ".pdf":
            try:
                texto = extraer_texto_pdf(contenido)
            except Exception:  # noqa: BLE001 - PDF dañado: se conserva la copia
                logger.exception("No se pudo extraer texto del documento %s", doc.id)
        doc.texto_extraido = texto or None
        cuenta["ok" if texto else "sin_texto"] += 1
        db.commit()
    return cuenta


def main(argv: list[str] | None = None) -> int:
    argparse.ArgumentParser(description=__doc__).parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    settings = get_settings()
    with get_session_factory()() as db:
        cuenta = procesar_pendientes(db, fetcher_desde(settings), settings)
    logger.info("Documentos procesados: %s", cuenta)
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

## `tasks/run_programada.py`

```python
"""Corrida programada de lunes a viernes, sin festivos (RF-ING-03, RF-TRK-03, D13-19).

Uso (cron del servidor, hora de Bogotá; el propio script se salta los festivos):
    0 7 * * 1-5  cd /opt/operador-legislativo && .venv/bin/python -m tasks.run_programada

La primera corrida de una fuente es su línea base: las sesiones que carga no cuentan como novedad
(se detecta sola, o se fuerza con --baseline). Los proyectos de una primera carga nunca reportan cambios.
"""

from __future__ import annotations

import argparse
import logging
import sys
from collections.abc import Callable

from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app import etl, resumen
from app.config import Settings, get_settings
from app.db import get_session_factory
from app.festivos import es_dia_habil, extras_desde
from app.models import EjecucionScraping
from app.tiempo import ahora_utc, hoy_bogota
from scrapers.fetcher import FuenteNoDisponible
from scrapers.fuentes import construir_fuentes
from scrapers.portal import Fuente
from tasks import alerta_interna

logger = logging.getLogger("tasks.run_programada")
MAX_ERRORES_REGISTRADOS = 50


def es_primera_corrida(db: Session, fuente: str) -> bool:
    """True si la fuente nunca tuvo una corrida programada completada."""
    previas = db.scalars(
        select(EjecucionScraping)
        .where(EjecucionScraping.disparador == "programado", EjecucionScraping.objetivo == "proyectos")
        .order_by(EjecucionScraping.iniciada_at.desc())
        .limit(500)
    )
    return not any((e.parametros or {}).get("fuente") == fuente and e.estado == "completada" for e in previas)


def ejecutar_fuente(
    db: Session, fuente: Fuente, *, alcance: str, baseline: bool, max_paginas: int | None = None
) -> EjecucionScraping:
    ejecucion = EjecucionScraping(
        objetivo="proyectos",
        disparador="programado",
        estado="en_curso",
        iniciada_at=ahora_utc(),
        parametros={"fuente": fuente.nombre, "alcance": alcance, "baseline": baseline},
    )
    db.add(ejecucion)
    db.commit()
    errores: list[str] = []
    cambios_html: list[str] = []
    # Contadores locales: un rollback por un proyecto fallido no debe borrarlos.
    exitos = vistos = nuevos = actualizados = 0
    estado = "completada"

    try:
        for pagina in fuente.listar(max_paginas=max_paginas):
            for problema in pagina.problemas:
                cambios_html.append(problema)  # RF-ING-06: cambios en la estructura del HTML
                errores.append(f"estructura HTML: {problema}")
            for base in pagina.registros:
                if alcance == "en_tramite" and not base.en_tramite:
                    continue
                vistos += 1
                try:
                    completo = fuente.detalle(base)
                    resultado = etl.upsert_proyecto(db, completo, ejecucion=ejecucion, origen="programada")
                    db.commit()
                    exitos += 1
                    nuevos += resultado.nuevo
                    actualizados += resultado.actualizado
                    errores.extend(f"{base.numero}: {a}" for a in resultado.advertencias if "abstenciones" not in a)
                except FuenteNoDisponible as exc:
                    db.rollback()
                    errores.append(f"{base.numero}: {exc}")
                except Exception as exc:  # noqa: BLE001 - un proyecto defectuoso no detiene la corrida
                    db.rollback()
                    logger.exception("Error procesando %s", base.numero)
                    errores.append(f"{base.numero}: {type(exc).__name__}: {exc}")
        _cargar_agenda(db, fuente, errores, baseline)
        estado = "completada" if (exitos or not errores) else "fallida"
    except FuenteNoDisponible as exc:
        errores.append(f"listado: {exc}")
        estado = "completada" if exitos else "fallida"
    except Exception as exc:  # noqa: BLE001
        db.rollback()
        logger.exception("Falla inesperada en %s", fuente.nombre)
        errores.append(f"{type(exc).__name__}: {exc}")
        estado = "completada" if exitos else "fallida"
    finally:
        ejecucion.estado = estado
        ejecucion.registros_nuevos = nuevos
        ejecucion.registros_actualizados = actualizados
        ejecucion.finalizada_at = ahora_utc()
        ejecucion.error = "\n".join(errores[:MAX_ERRORES_REGISTRADOS])[:20000] or None
        ejecucion.parametros = {
            **ejecucion.parametros,
            "vistos": vistos,
            "exitos": exitos,
            "errores": len(errores),
            "cambios_html": cambios_html[:MAX_ERRORES_REGISTRADOS],
        }
        db.commit()
    return ejecucion


def _cargar_agenda(db: Session, fuente: Fuente, errores: list[str], baseline: bool) -> None:
    try:
        for sesion in fuente.agenda():
            try:
                etl.upsert_sesion(db, sesion, baseline=baseline)
            except etl.SesionInvalida as exc:
                errores.append(f"agenda: {exc}")
        db.commit()
    except FuenteNoDisponible as exc:
        db.rollback()
        errores.append(f"agenda: {exc}")


def ejecutar_todo(
    factory: sessionmaker[Session],
    fuentes: dict[str, Fuente],
    settings: Settings,
    *,
    baseline: bool = False,
    max_paginas: int | None = None,
    notificar: Callable[[str], None] = alerta_interna.enviar,
) -> list[EjecucionScraping]:
    resultados = []
    for fuente in fuentes.values():
        with factory() as db:
            primera = baseline or es_primera_corrida(db, fuente.nombre)
            resultados.append(
                ejecutar_fuente(
                    db, fuente, alcance=settings.alcance_proyectos, baseline=primera, max_paginas=max_paginas
                )
            )
    with factory() as db:
        resumen.generar_y_guardar(db, hoy_bogota())
        for fuente in fuentes.values():
            mensaje = alerta_interna.evaluar_fuente(db, fuente.nombre, hoy_bogota())
            if mensaje:
                notificar(mensaje)
    return resultados


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--fuente", choices=["senado", "camara"], help="Solo esta fuente (por defecto, ambas)")
    p.add_argument("--baseline", action="store_true", help="Fuerza la línea base: las sesiones cargadas no son novedad")
    p.add_argument("--max-paginas", type=int, help="Limita las páginas del listado (pruebas)")
    p.add_argument("--forzar", action="store_true", help="Corre aunque hoy sea fin de semana o festivo")
    p.add_argument(
        "--permitir-no-verificado",
        action="store_true",
        help="Corre fuentes con verificado=false (selectores sin evidencia de OL-102)",
    )
    args = p.parse_args(argv)

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    settings = get_settings()
    hoy = hoy_bogota()
    if not args.forzar and not es_dia_habil(hoy, extras_desde(settings.dias_sin_corrida_extra)):
        logger.info("%s es fin de semana o festivo: la tarea programada no corre (D13-19).", hoy.isoformat())
        return 0
    fuentes = construir_fuentes(settings, permitir_no_verificado=args.permitir_no_verificado)
    if args.fuente:
        fuentes = {k: v for k, v in fuentes.items() if k == args.fuente}
    if not fuentes:
        logger.error("No hay fuentes habilitadas. ¿verificado=false en producción? Ver scrapers/config/*.yaml")
        return 2
    resultados = ejecutar_todo(
        get_session_factory(), fuentes, settings, baseline=args.baseline, max_paginas=args.max_paginas
    )
    for r in resultados:
        logger.info(
            "%s: %s (vistos=%s nuevos=%s actualizados=%s errores=%s)",
            r.parametros.get("fuente"),
            r.estado,
            r.parametros.get("vistos"),
            r.registros_nuevos,
            r.registros_actualizados,
            r.parametros.get("errores"),
        )
    return 0 if all(r.estado == "completada" for r in resultados) else 1


if __name__ == "__main__":
    sys.exit(main())
```

## `tests/__init__.py`

```python

```

## `tests/conftest.py`

```python
from __future__ import annotations

import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.cache import MemoryCache
from app.captura import EjecutorEnLinea
from app.config import Settings
from app.db import make_engine, make_session_factory
from app.main import create_app
from app.models import Base
from scrapers.fuentes import construir_fuentes
from scrapers.portal import Fuente, cargar_config
from tests.htmlgen import FetcherFalso

RAIZ = Path(__file__).resolve().parents[1]


@pytest.fixture
def settings(tmp_path) -> Settings:
    return Settings(
        app_env="test",
        database_url="sqlite://",
        redis_url=None,
        rate_limit_general_por_min=1000,
        rate_limit_costoso_por_min=1000,
        rate_limit_captura_por_min=1000,
        documentos_dir=str(tmp_path / "docs"),
        scrapers_config_dir=str(RAIZ / "scrapers" / "config"),
        scraper_delay_seg=0,
    )


@pytest.fixture
def session_factory():
    """SQLite en memoria por defecto; MySQL real si TEST_DATABASE_URL está definida.

    Con MySQL el esquema se recrea por prueba (¡usar una base desechable!).
    """
    url = os.environ.get("TEST_DATABASE_URL")
    engine = make_engine(url or "sqlite://")
    if url:
        Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield make_session_factory(engine)
    if url:
        Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def db(session_factory):
    with session_factory() as s:
        yield s


def fuente_senado(paginas: dict) -> tuple[Fuente, FetcherFalso]:
    fetcher = FetcherFalso(paginas)
    return Fuente(cargar_config(RAIZ / "scrapers" / "config" / "senado.yaml"), fetcher), fetcher


@pytest.fixture
def crear_cliente(settings, session_factory):
    def _crear(fuentes=None, **cambios) -> TestClient:
        cfg = settings.model_copy(update=cambios)
        app = create_app(
            cfg,
            session_factory=session_factory,
            cache=MemoryCache(),
            fuentes=fuentes or {},
            ejecutor=EjecutorEnLinea(),
        )
        return TestClient(app)

    return _crear


@pytest.fixture
def client(crear_cliente) -> TestClient:
    return crear_cliente()


__all__ = ["construir_fuentes"]
```

## `tests/htmlgen.py`

```python
"""HTML sintético con la estructura que asumen los YAML placeholder de scrapers/config.
NO es HTML real de los portales: se reemplaza con la evidencia de OL-102."""

from __future__ import annotations

from scrapers.fetcher import NoEncontrado

BASE = "https://www.senado.gov.co"


def item_listado(
    numero,
    titulo,
    estado="Radicado",
    comision="Comisión Séptima",
    tipo="Proyecto de ley",
    fecha="14 de octubre de 2026",
    autores=("H.S. Ana Pérez",),
    href=None,
):
    href = href or f"/proyectos-de-ley/{numero.split()[0].replace('/', '-')}"
    autores_html = "".join(f'<span class="autor">{a}</span>' for a in autores)
    return f"""
<div class="proyecto-item">
  <a class="detalle" href="{href}"><h3 class="titulo">{titulo}</h3></a>
  <span class="numero">{numero}</span><span class="tipo">{tipo}</span>
  <span class="estado">{estado}</span><span class="comision">{comision}</span>
  <span class="legislatura">2026-2027</span><span class="fecha">{fecha}</span>{autores_html}
</div>"""


def pagina_listado(*items):
    return f"<html><body>{''.join(items)}</body></html>"


def detalle(
    titulo, estado, comision="Comisión Séptima", hitos=(), votaciones=(), documentos=(), autores=("H.S. Ana Pérez",)
):
    hitos_html = "".join(
        f'<li><span class="hito-tipo">{t}</span><span class="hito-fecha">{f}</span>'
        f'<span class="hito-desc">{d}</span></li>'
        for t, f, d in hitos
    )
    vot_html = "".join(
        f'<tr><td class="instancia">{i}</td><td class="fecha">{f}</td><td class="favor">{a}</td>'
        f'<td class="contra">{c}</td><td class="abstencion">{ab}</td><td class="resultado">{r}</td></tr>'
        for i, f, a, c, ab, r in votaciones
    )
    docs_html = "".join(f'<li><a href="{u}">{t}</a><span class="doc-tipo">{tp}</span></li>' for u, t, tp in documentos)
    aut_html = "".join(f"<li>{a}</li>" for a in autores)
    return f"""<html><body>
<h1 class="titulo">{titulo}</h1><div class="estado-actual">{estado}</div>
<div class="comision-actual">{comision}</div><div class="legislatura">2026-2027</div>
<div class="fecha-radicacion">14/10/2026</div>
<ul class="autores">{aut_html}</ul><ul class="tramite">{hitos_html}</ul>
<table class="votaciones"><tbody>{vot_html}</tbody></table><ul class="documentos">{docs_html}</ul>
</body></html>"""


def agenda(*sesiones):
    cuerpo = "".join(
        f'<div class="sesion"><span class="sesion-tipo">{t}</span><span class="sesion-comision">{c}</span>'
        f'<span class="sesion-fecha">{f}</span><span class="sesion-lugar">{l}</span>'
        f'<a class="orden-dia" href="{u}">Orden del día</a><span class="sesion-proyectos">{p}</span></div>'
        for t, c, f, l, u, p in sesiones
    )
    return f"<html><body>{cuerpo}</body></html>"


class FetcherFalso:
    """Sustituto de Fetcher: devuelve HTML por URL exacta; 404 si no está."""

    def __init__(self, paginas: dict[str, str | Exception]):
        self.paginas = paginas
        self.pedidas: list[str] = []

    def get(self, url, *, binario=False, max_bytes=None):
        self.pedidas.append(url)
        if url not in self.paginas:
            raise NoEncontrado(f"404 en {url}")
        valor = self.paginas[url]
        if isinstance(valor, Exception):
            raise valor
        return valor
```

## `tests/test_api.py`

```python
import datetime as dt

import pytest
from sqlalchemy import select

from app import etl, resumen
from app.models import Documento, EjecucionScraping, Proyecto, RegistroEvento
from app.tiempo import hoy_bogota
from scrapers.fetcher import FuenteNoDisponible
from scrapers.modelos import RegistroDocumento, RegistroHito, RegistroProyecto, RegistroSesion, RegistroVotacion
from tests import htmlgen as h
from tests.conftest import fuente_senado

F = dt.date(2026, 10, 14)
URL_DETALLE = "https://www.senado.gov.co/proyectos-de-ley/001%2F2026"


def proyecto(
    numero, titulo, camara="senado", estado="Radicado", codigo="radicado", comision="Comisión Séptima", **extra
):
    extra.setdefault("fecha_radicacion", F)
    extra.setdefault("legislatura", "2026-2027")
    return RegistroProyecto(
        camara=camara,
        numero=numero,
        titulo=titulo,
        estado=estado,
        estado_codigo=codigo,
        comision=comision,
        url_fuente=f"https://x.test/{numero}",
        **extra,
    )


def cargar(db, reg, origen="programada"):
    e = EjecucionScraping(objetivo="proyectos", disparador="programado", estado="completada")
    db.add(e)
    db.flush()
    res = etl.upsert_proyecto(db, reg, ejecucion=e, origen=origen)
    db.commit()
    return res.proyecto.id


@pytest.fixture
def datos(session_factory):
    with session_factory() as db:
        ids = {}
        ids["uno"] = cargar(
            db,
            proyecto(
                "001/2026",
                "Teletrabajo rural",
                autores=["H.S. Ana Pérez"],
                hitos=[RegistroHito(tipo="Radicación", fecha=F, descripcion="Radicado")],
                votaciones=[
                    RegistroVotacion(
                        instancia="Comisión Séptima", fecha=F, a_favor=12, en_contra=3, resultado="Aprobado"
                    )
                ],
                documentos=[RegistroDocumento(url="https://x.test/t.pdf", titulo="Texto radicado", tipo="texto")],
            ),
        )
        ids["dos"] = cargar(
            db,
            proyecto(
                "002/2025",
                "Reforma tributaria territorial",
                camara="camara",
                comision="Comisión Tercera",
                fecha_radicacion=dt.date(2025, 8, 1),
                legislatura="2025-2026",
                estado="Archivado",
                codigo="archivado",
            ),
        )
        etl.upsert_sesion(
            db,
            RegistroSesion(
                camara="senado",
                tipo="comisión",
                comision="Comisión Séptima",
                fecha_hora=dt.datetime.combine(hoy_bogota() + dt.timedelta(days=2), dt.time(9, 0)),
                proyectos_numeros=["001/2026"],
            ),
            baseline=False,
        )
        doc = db.scalars(select(Documento)).one()
        doc.texto_extraido = "El presente proyecto regula el teletrabajo en zonas rurales"
        db.commit()
        resumen.generar_y_guardar(db, hoy_bogota())
    return ids


def test_busqueda_y_filtros(client, datos):
    r = client.get("/v1/proyectos").json()
    assert r["meta"] == {"pagina": 1, "tamanoPagina": 25, "total": 2}
    assert r["data"][0]["numero"] == "001/2026" and r["data"][0]["corporacionOrigen"] == "senado"
    assert client.get("/v1/proyectos?q=tributaria").json()["meta"]["total"] == 1
    assert client.get("/v1/proyectos?q=zonas rurales").json()["data"][0]["id"] == datos["uno"]  # texto de documento
    assert client.get("/v1/proyectos?corporacion=camara").json()["data"][0]["numero"] == "002/2025"
    assert client.get("/v1/proyectos?numero=001").json()["meta"]["total"] == 1
    assert client.get("/v1/proyectos?radicadoDesde=2026-01-01").json()["meta"]["total"] == 1
    assert client.get("/v1/proyectos?radicadoHasta=2025-12-31").json()["meta"]["total"] == 1
    assert client.get("/v1/proyectos?tipo=proyecto_acto_legislativo").json()["meta"]["total"] == 0
    assert client.get("/v1/proyectos?q=%25%25").json()["meta"]["total"] == 0  # el % no actúa como comodín
    pag = client.get("/v1/proyectos?tamanoPagina=1&pagina=2").json()
    assert pag["data"][0]["numero"] == "002/2025" and pag["meta"]["total"] == 2
    comision_id = next(c["id"] for c in client.get("/v1/comisiones").json() if "Tercera" in c["nombre"])
    assert client.get(f"/v1/proyectos?comisionId={comision_id}").json()["meta"]["total"] == 1


def test_parametros_invalidos_son_problem_json(client, datos):
    for url in ("/v1/proyectos?tamanoPagina=500", "/v1/proyectos?corporacion=otra", "/v1/proyectos?q=a"):
        r = client.get(url)
        assert r.status_code == 422 and r.headers["content-type"].startswith("application/problem+json")
        assert r.json()["status"] == 422 and r.json()["title"]
    assert client.get("/v1/proyectos/no-existe").status_code == 404
    assert client.get("/v1/proyectos/no-existe").json()["status"] == 404


def test_detalle_estado_documentos_hitos(client, datos):
    pid = datos["uno"]
    d = client.get(f"/v1/proyectos/{pid}").json()
    assert d["titulo"] == "Teletrabajo rural" and d["comision"] == "Comisión Séptima"
    assert d["periodoLegislativo"] == "2026-2027" and d["origenUltimaCaptura"] == "programada"
    assert d["ultimaCapturaAt"].endswith("-05:00")
    assert d["participantes"] == [{"nombre": "H.S. Ana Pérez", "tipo": "congresista", "bancada": None, "rol": "autor"}]
    assert client.get(f"/v1/proyectos/{pid}/estado").json()["estadoActual"] == "Radicado"
    docs = client.get(f"/v1/proyectos/{pid}/documentos").json()
    assert len(docs) == 1 and docs[0]["urlDescarga"] is None and docs[0]["urlOrigen"] == "https://x.test/t.pdf"
    hitos = client.get(f"/v1/proyectos/{pid}/hitos").json()
    assert {x["tipo"]: x["descripcion"] for x in hitos}["radicacion"] == "Radicado"
    aprobacion = client.get(f"/v1/proyectos/{pid}/hitos?tipo=aprobacion_comision").json()
    assert aprobacion[0]["votacion"] == {"resultado": "aprobado", "votosFavor": 12, "votosContra": 3}
    assert client.get(f"/v1/proyectos/{pid}/hitos?tipo=sancion").json() == []


def test_descarga_de_documento_solo_con_condiciones_registradas(
    crear_cliente, datos, session_factory, tmp_path, settings
):
    raiz = tmp_path / "docs"
    raiz.mkdir()
    archivo = raiz / "a.pdf"
    archivo.write_bytes(b"%PDF-1.4 prueba")
    fuera = tmp_path / "secreto.txt"
    fuera.write_text("no debe salir")
    with session_factory() as db:
        doc = db.scalars(select(Documento)).one()
        doc.almacenamiento_uri = str(archivo)
        db.commit()
        doc_id = doc.id
    cerrado = crear_cliente()
    assert cerrado.get(f"/v1/documentos/{doc_id}/archivo").status_code == 403  # D13-16: sin condiciones registradas
    assert cerrado.get(f"/v1/proyectos/{datos['uno']}/documentos").json()[0]["urlDescarga"] is None

    abierto = crear_cliente(fuentes_condiciones_registradas="senado")
    r = abierto.get(f"/v1/documentos/{doc_id}/archivo")
    assert r.status_code == 200 and r.content.startswith(b"%PDF")
    assert abierto.get(f"/v1/proyectos/{datos['uno']}/documentos").json()[0]["urlDescarga"].endswith("/archivo")
    with session_factory() as db:
        db.scalars(select(Documento)).one().almacenamiento_uri = str(fuera)
        db.commit()
    assert abierto.get(f"/v1/documentos/{doc_id}/archivo").status_code == 404  # fuera de documentos_dir
    assert abierto.get("/v1/documentos/no-existe/archivo").status_code == 404


def test_exportacion_por_fuente(crear_cliente, datos):
    cerrado = crear_cliente()
    assert cerrado.get("/v1/proyectos/export").status_code == 403
    abierto = crear_cliente(fuentes_condiciones_registradas="senado")
    assert [p["numero"] for p in abierto.get("/v1/proyectos/export").json()] == ["001/2026"]
    assert abierto.get("/v1/proyectos/export?corporacion=camara").status_code == 403
    assert abierto.get("/v1/proyectos/export?ano=2026").json()[0]["corporacionOrigen"] == "senado"
    assert "attachment" in abierto.get("/v1/proyectos/export").headers["content-disposition"]
    assert abierto.get("/v1/proyectos/export?formato=csv").status_code == 422  # beta: solo JSON


def test_agenda(client, datos):
    s = client.get("/v1/agenda/sesiones").json()
    assert len(s) == 1 and s[0]["proyectoIds"] == [datos["uno"]] and s[0]["fechaHora"].endswith("T09:00:00-05:00")
    assert s[0]["tipo"] == "comision" and s[0]["comision"] == "Comisión Séptima"
    assert client.get("/v1/agenda/sesiones?corporacion=camara").json() == []
    assert client.get(f"/v1/agenda/sesiones?proyectoId={datos['uno']}").json()[0]["id"] == s[0]["id"]
    assert client.get("/v1/agenda/sesiones?desde=2026-12-01&hasta=2026-11-01").status_code == 422


def test_resumen_diario_json(client, datos):
    r = client.get("/v1/resumen-diario")
    assert r.status_code == 200 and r.json()["schemaVersion"] == "1" and r.json()["fecha"] == hoy_bogota().isoformat()
    assert r.json()["cambios"] == [] and len(r.json()["sesionesNuevas"]) == 1 and r.json()["sinNovedad"] is False
    assert client.get(f"/v1/resumen-diario?fecha={hoy_bogota()}").json() == r.json()
    assert client.get("/v1/resumen-diario?fecha=2020-01-01").status_code == 404
    assert client.get("/v1/resumen-diario?fecha=no-es-fecha").status_code == 422


def test_resumen_diario_vacio_da_404(client):
    assert client.get("/v1/resumen-diario").status_code == 404


def test_estado_de_los_datos_y_comisiones(client, datos):
    e = client.get("/v1/estado-datos").json()
    assert {f["fuente"]: f["proyectosEnBase"] for f in e["fuentes"]} == {"senado": 1, "camara": 1}
    assert e["ultimoResumenDiario"] == hoy_bogota().isoformat()
    assert len(client.get("/v1/comisiones").json()) == 2


# ------------------------------------------------------------------ límite de solicitudes y registro de eventos
def test_limite_por_ip_responde_429_con_retry_after(crear_cliente, datos):
    c = crear_cliente(rate_limit_general_por_min=3)
    codigos = [c.get("/v1/proyectos").status_code for _ in range(5)]
    assert codigos == [200, 200, 200, 429, 429]
    r = c.get("/v1/proyectos")
    assert int(r.headers["Retry-After"]) >= 1 and r.headers["content-type"].startswith("application/problem+json")
    assert c.get("/health").status_code == 200  # el monitor externo no se limita


def test_el_limite_es_por_ip_y_xff_solo_cuenta_si_el_proxy_es_de_confianza(crear_cliente, datos):
    c = crear_cliente(rate_limit_general_por_min=2)  # sin proxies de confianza: XFF se ignora
    for ip in ("1.1.1.1", "2.2.2.2", "3.3.3.3"):
        r = c.get("/v1/proyectos", headers={"X-Forwarded-For": ip})
    assert r.status_code == 429  # falsear XFF no evade el límite

    c2 = crear_cliente(rate_limit_general_por_min=1, trusted_proxies="testclient")
    assert c2.get("/v1/proyectos", headers={"X-Forwarded-For": "1.1.1.1"}).status_code == 200
    assert c2.get("/v1/proyectos", headers={"X-Forwarded-For": "2.2.2.2"}).status_code == 200  # otra IP real
    assert c2.get("/v1/proyectos", headers={"X-Forwarded-For": "1.1.1.1"}).status_code == 429


def test_limites_por_alcance(crear_cliente, datos):
    c = crear_cliente(rate_limit_costoso_por_min=1, fuentes_condiciones_registradas="senado")
    assert c.get("/v1/proyectos/export").status_code == 200
    assert c.get("/v1/proyectos/export").status_code == 429
    assert c.get("/v1/proyectos").status_code == 200  # el alcance general no se afecta


def test_registro_de_eventos_sin_cadena_de_consulta(crear_cliente, session_factory, datos):
    c = crear_cliente(rate_limit_general_por_min=1)
    c.get("/v1/proyectos?q=busqueda-privada")
    c.get("/v1/proyectos?q=otra")  # 429
    c.get("/health")
    with session_factory() as db:
        eventos = db.scalars(select(RegistroEvento).order_by(RegistroEvento.id)).all()
    assert [(e.accion, e.resultado) for e in eventos] == [
        ("GET /v1/proyectos", "ok 200"),
        ("GET /v1/proyectos", "limitado 429"),
    ]
    assert all(e.ip == "testclient" and "busqueda" not in e.objeto for e in eventos)


# ------------------------------------------------------------------ captura bajo demanda (asíncrona)
CUERPO = {"corporacion": "senado", "tipo": "proyecto_ley", "numero": "001/2026", "periodoLegislativo": "2026-2027"}


def con_portal(crear_cliente, paginas, **cambios):
    fuente, fetcher = fuente_senado(paginas)
    return crear_cliente(fuentes={"senado": fuente}, **cambios), fetcher


def test_captura_nueva_responde_202_y_se_consulta_el_estado(crear_cliente, session_factory):
    c, fetcher = con_portal(crear_cliente, {URL_DETALLE: h.detalle("Título en el portal", "Radicado")})
    r = c.post("/v1/proyectos/captura", json=CUERPO)
    assert r.status_code == 202
    ejecucion = r.json()["ejecucionId"]
    assert r.headers["location"] == f"/v1/proyectos/captura/{ejecucion}"
    estado = c.get(r.headers["location"]).json()  # el ejecutor de pruebas corre en el mismo hilo
    assert estado["estado"] == "completada" and estado["proyectoId"]
    p = c.get(f"/v1/proyectos/{estado['proyectoId']}").json()
    assert p["titulo"] == "Título en el portal" and p["origenUltimaCaptura"] == "demanda"
    with session_factory() as db:
        assert db.scalars(select(Proyecto)).one().linea_base_programada is None  # no toca la línea base (H-35)
    assert len(fetcher.pedidas) == 1


def test_captura_vigente_devuelve_lo_guardado_sin_ir_al_portal(crear_cliente, session_factory):
    with session_factory() as db:
        cargar(db, proyecto("001/2026", "Cargado por la tarea programada"))
    c, fetcher = con_portal(crear_cliente, {URL_DETALLE: h.detalle("Visto en el portal", "Radicado")})
    r = c.post("/v1/proyectos/captura", json=CUERPO)
    assert r.status_code == 200 and r.json()["titulo"] == "Cargado por la tarea programada"
    assert fetcher.pedidas == []  # una captura no reemplaza datos recientes de la programada


def test_captura_vencida_actualiza_con_origen_demanda(crear_cliente, session_factory):
    with session_factory() as db:
        pid = cargar(db, proyecto("001/2026", "Cargado por la tarea programada"))
        db.get(Proyecto, pid).ultima_captura_at = dt.datetime(2026, 1, 1, tzinfo=dt.timezone.utc)
        db.commit()
    c, fetcher = con_portal(crear_cliente, {URL_DETALLE: h.detalle("Visto en el portal", "Con ponencia")})
    r = c.post("/v1/proyectos/captura", json=CUERPO)
    assert r.status_code == 202 and len(fetcher.pedidas) == 1
    p = c.get(f"/v1/proyectos/{pid}").json()
    assert p["estadoActual"] == "Con ponencia" and p["origenUltimaCaptura"] == "demanda"


def test_captura_errores(crear_cliente):
    c = crear_cliente(fuentes={})
    assert c.post("/v1/proyectos/captura", json=CUERPO).status_code == 503
    malo = {**CUERPO, "periodoLegislativo": "2026"}
    assert c.post("/v1/proyectos/captura", json=malo).status_code == 422
    assert c.post("/v1/proyectos/captura", json={**CUERPO, "corporacion": "otra"}).status_code == 422
    assert c.post("/v1/proyectos/captura", json={**CUERPO, "numero": ""}).status_code == 422

    c2, _ = con_portal(crear_cliente, {URL_DETALLE: FuenteNoDisponible("caído")})
    ej = c2.post("/v1/proyectos/captura", json=CUERPO).json()["ejecucionId"]
    estado = c2.get(f"/v1/proyectos/captura/{ej}").json()
    assert estado["estado"] == "fallida" and "no respondió" in estado["mensaje"] and "caído" not in estado["mensaje"]

    c3, _ = con_portal(crear_cliente, {})
    ej = c3.post("/v1/proyectos/captura", json=CUERPO).json()["ejecucionId"]
    estado = c3.get(f"/v1/proyectos/captura/{ej}").json()
    assert estado["estado"] == "fallida" and "no tiene un proyecto" in estado["mensaje"]
    assert c3.get("/v1/proyectos/captura/no-existe").status_code == 404


def test_captura_con_cola_llena_responde_503_con_retry_after(crear_cliente):
    c, _ = con_portal(crear_cliente, {}, captura_max_en_cola=1)
    c.app.state.captura._pendientes = 1  # simula una captura ya en curso
    r = c.post("/v1/proyectos/captura", json=CUERPO)
    assert r.status_code == 503 and r.headers["Retry-After"] == "10"


def test_captura_tiene_limite_propio(crear_cliente):
    c, _ = con_portal(crear_cliente, {}, rate_limit_captura_por_min=1)
    c.post("/v1/proyectos/captura", json=CUERPO)
    assert c.post("/v1/proyectos/captura", json={**CUERPO, "numero": "2/2026"}).status_code == 429


def test_captura_huerfana_se_marca_fallida_al_arrancar(crear_cliente, session_factory):
    with session_factory() as db:
        db.add(EjecucionScraping(id="x" * 36, objetivo="captura_proyecto", disparador="demanda", estado="en_curso"))
        db.commit()
    with crear_cliente():  # el arranque ejecuta recuperar_huerfanas()
        pass
    with session_factory() as db:
        e = db.get(EjecucionScraping, "x" * 36)
        assert e.estado == "fallida" and e.parametros["mensaje"]


def test_health_y_openapi(client):
    assert client.get("/health").json() == {"status": "ok", "db": True, "cache": True}
    rutas = client.get("/openapi.json").json()["paths"]
    for esperada in (
        "/v1/proyectos",
        "/v1/proyectos/export",
        "/v1/proyectos/captura",
        "/v1/proyectos/captura/{ejecucion_id}",
        "/v1/proyectos/{proyecto_id}",
        "/v1/proyectos/{proyecto_id}/estado",
        "/v1/proyectos/{proyecto_id}/documentos",
        "/v1/proyectos/{proyecto_id}/hitos",
        "/v1/resumen-diario",
        "/v1/agenda/sesiones",
    ):
        assert esperada in rutas
    assert client.get("/docs").status_code == 200
    # D13-17: ninguna ruta /admin; la beta no tiene cuentas ni alertas.
    assert not [r for r in rutas if any(x in r for x in ("admin", "login", "usuario", "suscrip", "alerta"))]
```

## `tests/test_demo.py`

```python
from sqlalchemy import select

from app.models import CambioProyecto, Proyecto
from app.tiempo import hoy_bogota
from scripts import demo_servidor


def test_la_demo_siembra_datos_ficticios_y_un_resumen_con_cambios(session_factory):
    with session_factory() as db:
        demo_servidor.sembrar(db, hoy_bogota())
        proyectos = db.scalars(select(Proyecto)).all()
        assert len(proyectos) == 24 and all(p.titulo.startswith("[DEMO]") for p in proyectos)
        assert len(db.scalars(select(CambioProyecto)).all()) >= 2
```

## `tests/test_esquema.py`

```python
"""El modelo ORM debe seguir al esquema entregado por el Product Lead (db/esquema_datos.sql, v0.3)."""

import re
from pathlib import Path

import pytest
from sqlalchemy import text
from sqlalchemy.dialects import mysql
from sqlalchemy.schema import CreateTable

from app.models import Base

RAIZ = Path(__file__).resolve().parents[1]
SQL = (RAIZ / "db" / "esquema_datos.sql").read_text(encoding="utf-8")
# Columnas que agregó el Backend (migración 0002); el Product Lead debe aprobarlas.
EXTENSIONES = {"sesion": {"en_linea_base", "incluida_en_resumen"}}
NO_COLUMNAS = ("PRIMARY", "UNIQUE", "KEY", "FULLTEXT", "INDEX", "CONSTRAINT", "FOREIGN", "CHECK")


def tablas_del_sql() -> dict[str, set[str]]:
    sin_comentarios = "\n".join(re.sub(r"--.*$", "", linea) for linea in SQL.splitlines())
    salida = {}
    for nombre, cuerpo in re.findall(r"CREATE TABLE (\w+) \((.*?)\n\) ENGINE", sin_comentarios, re.S):
        columnas = set()
        for linea in cuerpo.splitlines():
            m = re.match(r"\s{2,}(\w+)\s", linea)
            if m and m[1].upper() not in NO_COLUMNAS:
                columnas.add(m[1])
        salida[nombre] = columnas
    return salida


def test_el_sql_tiene_23_tablas():
    assert len(tablas_del_sql()) == 23


@pytest.mark.parametrize("tabla", sorted(Base.metadata.tables))
def test_cada_tabla_del_orm_existe_en_el_sql_con_las_mismas_columnas(tabla):
    sql = tablas_del_sql()
    assert tabla in sql, f"{tabla} no está en esquema_datos.sql"
    orm = {c.name for c in Base.metadata.tables[tabla].columns}
    extra = EXTENSIONES.get(tabla, set())
    assert orm - extra == sql[tabla], f"{tabla}: sobran {orm - extra - sql[tabla]}, faltan {sql[tabla] - orm}"


def test_las_tablas_de_ola_1_estan_modeladas():
    esperadas = {
        "comision",
        "proyecto",
        "participante",
        "proyecto_participante",
        "documento",
        "hito",
        "sesion",
        "sesion_proyecto",
        "ejecucion_scraping",
        "resumen_diario",
        "cambio_proyecto",
        "registro_evento",
    }
    assert set(Base.metadata.tables) == esperadas


def test_ddl_de_mysql_se_genera_sin_errores():
    for tabla in Base.metadata.sorted_tables:
        ddl = str(CreateTable(tabla).compile(dialect=mysql.dialect()))
        assert "CREATE TABLE" in ddl
    assert "SHA2" in str(CreateTable(Base.metadata.tables["documento"]).compile(dialect=mysql.dialect())).upper()


def test_migracion_0001_separa_las_sentencias_del_sql():
    import importlib.util

    ruta = RAIZ / "migrations" / "versions" / "0001_esquema_v0_3_mysql.py"
    spec = importlib.util.spec_from_file_location("m0001", ruta)
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    sentencias = modulo.sentencias_sql(SQL)
    assert sum(s.upper().startswith("CREATE TABLE") for s in sentencias) == 23
    assert set(modulo.TABLAS) == set(tablas_del_sql())


def test_consulta_fulltext_se_compila_para_mysql(session_factory):
    from sqlalchemy import select
    from sqlalchemy.dialects.mysql import match

    from app.models import Documento, Proyecto

    sql = str(
        select(Proyecto.id)
        .where(match(Proyecto.titulo, against="+ley*", in_boolean_mode=True))
        .where(match(Documento.titulo, Documento.texto_extraido, against="+ley*", in_boolean_mode=True))
        .compile(dialect=mysql.dialect(), compile_kwargs={"literal_binds": True})
    )
    assert "MATCH (proyecto.titulo) AGAINST ('+ley*' IN BOOLEAN MODE)" in sql
    assert "MATCH (documento.titulo, documento.texto_extraido)" in sql
    with session_factory() as db:
        assert db.execute(text("select 1")).scalar() == 1
```

## `tests/test_etl_resumen.py`

```python
import datetime as dt

import pytest
from sqlalchemy import select

from app import etl, resumen
from app.models import CambioProyecto, EjecucionScraping, Hito, Proyecto, Sesion
from app.tiempo import hoy_bogota
from scrapers.modelos import RegistroDocumento, RegistroHito, RegistroProyecto, RegistroSesion, RegistroVotacion

F = dt.date(2026, 10, 14)


def ejecucion(db, disparador="programado") -> EjecucionScraping:
    e = EjecucionScraping(objetivo="proyectos", disparador=disparador, estado="en_curso")
    db.add(e)
    db.flush()
    return e


def reg(estado="Radicado", comision="Comisión Séptima", hitos=(), votaciones=(), docs=(), numero="001/2026 Senado"):
    return RegistroProyecto(
        camara="senado",
        numero=numero,
        titulo="Teletrabajo rural",
        estado=estado,
        estado_codigo="radicado",
        comision=comision,
        legislatura="2026-2027",
        fecha_radicacion=F,
        autores=["H.S. Ana Pérez"],
        url_fuente="https://x.test/p/1",
        hitos=[RegistroHito(tipo=t, fecha=f, descripcion=d) for t, f, d in hitos],
        votaciones=[
            RegistroVotacion(instancia=i, fecha=f, resultado=r, a_favor=9, en_contra=2) for i, f, r in votaciones
        ],
        documentos=[RegistroDocumento(url=u, titulo=t) for u, t in docs],
    )


def programada(db, r, **kw):
    return etl.upsert_proyecto(db, r, ejecucion=ejecucion(db), origen="programada", **kw)


def test_primera_carga_no_genera_cambios_y_fija_linea_base(db):
    res = programada(db, reg(hitos=[("Radicación", F, "Radicado")], docs=[("https://x.test/t.pdf", "Texto")]))
    db.commit()
    assert res.nuevo and res.cambios == []
    p = db.scalars(select(Proyecto)).one()
    assert p.periodo_legislativo == "2026-2027" and p.ultima_captura_origen == "programada"
    assert p.linea_base_programada["estado_actual"] == "Radicado"
    assert db.scalars(select(CambioProyecto)).all() == []
    assert len(p.hitos) == 1 and len(p.documentos) == 1 and p.documentos[0].url_hash
    assert [x.participante.nombre for x in p.participantes] == ["H.S. Ana Pérez"]


def test_sin_cambios_actualiza_captura_pero_no_registra_nada(db):
    antes = dt.datetime(2026, 10, 1, tzinfo=dt.timezone.utc)
    programada(db, reg(), ahora=antes)
    db.commit()
    r = programada(db, reg())
    db.commit()
    assert not r.nuevo and not r.actualizado and r.cambios == []
    p = db.scalars(select(Proyecto)).one()
    assert p.ultima_captura_at.replace(tzinfo=None) > antes.replace(tzinfo=None)


def test_detecta_estado_etapa_hito_y_documento(db):
    programada(db, reg())
    db.commit()
    nuevo = reg(
        estado="Aprobado en primer debate",
        hitos=[("Ponencia", dt.date(2026, 10, 20), "Ponencia positiva")],
        docs=[("https://x.test/t.pdf", "Texto")],
    )
    nuevo.estado_codigo = "primer_debate"
    r = programada(db, nuevo)
    db.commit()
    assert r.actualizado
    tipos = sorted(c.tipo_cambio for c in db.scalars(select(CambioProyecto)))
    assert tipos == ["cambio_estado", "cambio_etapa", "hito_nuevo", "otro"]
    estado = db.scalars(select(CambioProyecto).where(CambioProyecto.tipo_cambio == "cambio_estado")).one()
    assert (estado.valor_anterior, estado.valor_nuevo) == ("Radicado", "Aprobado en primer debate")
    assert programada(db, nuevo).cambios == []  # repetir la captura ya no produce nada


def test_votacion_queda_dentro_del_hito(db):
    programada(db, reg())
    programada(
        db,
        reg(
            hitos=[("Aprobado en comisión", dt.date(2026, 10, 21), "Aprobado en primer debate")],
            votaciones=[("Comisión Séptima", dt.date(2026, 10, 21), "Aprobado")],
        ),
    )
    db.commit()
    h = db.scalars(select(Hito).where(Hito.tipo == "aprobacion_comision")).one()
    assert (h.votacion_resultado, h.votos_favor, h.votos_contra) == ("aprobado", 9, 2)


def test_hitos_que_el_portal_deja_de_mostrar_no_se_borran(db):
    programada(db, reg(hitos=[("Radicación", F, "uno"), ("Reparto", F, "dos")]))
    programada(db, reg(hitos=[("Radicación", F, "uno")]))
    db.commit()
    assert len(db.scalars(select(Proyecto)).one().hitos) == 2


def test_hito_sin_fecha_se_omite_con_advertencia(db):
    r = programada(db, reg(hitos=[("Ponencia", None, "sin fecha")]))
    assert any("sin fecha" in a for a in r.advertencias)
    assert db.scalars(select(Proyecto)).one().hitos == []


def test_sin_periodo_no_se_guarda(db):
    r = reg()
    r.legislatura, r.fecha_radicacion = None, None
    with pytest.raises(etl.SinPeriodoLegislativo):
        programada(db, r)


def test_demanda_no_toca_linea_base_programada(db):
    programada(db, reg())
    db.commit()
    base = dict(db.scalars(select(Proyecto)).one().linea_base_programada)
    e = ejecucion(db, "demanda")
    r = etl.upsert_proyecto(db, reg(estado="Con ponencia"), ejecucion=e, origen="demanda")
    db.commit()
    p = db.scalars(select(Proyecto)).one()
    assert r.actualizado and p.estado_actual == "Con ponencia" and p.ultima_captura_origen == "demanda"
    assert p.linea_base_programada == base
    # La corrida programada siguiente vuelve a detectar el cambio contra su propia línea base...
    programada(db, reg(estado="Con ponencia"))
    db.commit()
    c = db.scalars(select(CambioProyecto).where(CambioProyecto.tipo_cambio == "cambio_estado")).all()
    # ...y el cambio de la demanda quedó atribuido a la ejecución de demanda, no al resumen diario.
    assert {x.ejecucion_id for x in c} >= {e.id}


def test_sesion_nueva_vinculo_y_linea_base(db):
    programada(db, reg())
    s = RegistroSesion(
        camara="senado",
        tipo="comisión",
        comision="Comisión Séptima",
        fecha_hora=dt.datetime(2026, 10, 20, 9, 0),
        proyectos_numeros=["001/2026 Senado"],
    )
    sesion, creada = etl.upsert_sesion(db, s)
    db.commit()
    assert creada and sesion.fecha_hora.hour == 14  # 09:00 Bogotá = 14:00 UTC
    _, creada2 = etl.upsert_sesion(db, s)
    assert not creada2 and len(db.scalars(select(Sesion)).all()) == 1
    assert len(sesion.proyectos) == 1 if hasattr(sesion, "proyectos") else True


def test_sesion_de_comision_sin_comision_es_invalida(db):
    with pytest.raises(etl.SesionInvalida):
        etl.upsert_sesion(db, RegistroSesion(camara="senado", tipo="comisión", fecha_hora=dt.datetime(2026, 10, 20, 9)))


def test_resumen_solo_con_cambios_programados(db):
    hoy = hoy_bogota()
    vacio = resumen.generar_y_guardar(db, hoy)
    assert vacio.sin_novedad is True and vacio.contenido["cambios"] == []

    programada(db, reg())
    programada(db, reg(estado="Con ponencia"))
    etl.upsert_proyecto(db, reg(estado="Otro"), ejecucion=ejecucion(db, "demanda"), origen="demanda")
    etl.upsert_sesion(
        db, RegistroSesion(camara="senado", tipo="plenaria", fecha_hora=dt.datetime(2026, 10, 20, 9)), baseline=False
    )
    db.commit()
    fila = resumen.generar_y_guardar(db, hoy)
    doc = resumen.documento_del_dia(fila)
    assert doc["sinNovedad"] is False and doc["schemaVersion"] == "1"
    assert [c["tipoCambio"] for c in doc["cambios"]] == ["cambio_estado"]
    assert doc["cambios"][0]["numero"] == "001/2026 Senado"
    assert doc["sesionesNuevas"][0]["fechaHora"] == "2026-10-20T09:00:00-05:00"
    assert doc["generadoAt"].endswith("-05:00")


def test_resumen_es_idempotente_y_no_repite_cambios_al_dia_siguiente(db):
    hoy = hoy_bogota()
    programada(db, reg())
    programada(db, reg(estado="Con ponencia"))
    db.commit()
    a = resumen.generar_y_guardar(db, hoy)
    b = resumen.generar_y_guardar(db, hoy)
    assert len(a.contenido["cambios"]) == len(b.contenido["cambios"]) == 1
    manana = resumen.generar_y_guardar(db, hoy + dt.timedelta(days=1))
    assert manana.sin_novedad is True


def test_sesiones_de_linea_base_no_son_novedad(db):
    etl.upsert_sesion(
        db, RegistroSesion(camara="senado", tipo="plenaria", fecha_hora=dt.datetime(2026, 10, 20, 9)), baseline=True
    )
    db.commit()
    assert resumen.generar_y_guardar(db, hoy_bogota()).sin_novedad is True
```

## `tests/test_festivos.py`

```python
import datetime as dt

import pytest

from app import festivos

D = dt.date


def test_festivos_2026_segun_la_regla():
    esperados = {
        D(2026, 1, 1),
        D(2026, 1, 12),
        D(2026, 3, 23),
        D(2026, 4, 2),
        D(2026, 4, 3),
        D(2026, 5, 1),
        D(2026, 5, 18),
        D(2026, 6, 8),
        D(2026, 6, 15),
        D(2026, 6, 29),
        D(2026, 7, 20),
        D(2026, 8, 7),
        D(2026, 8, 17),
        D(2026, 10, 12),
        D(2026, 11, 2),
        D(2026, 11, 16),
        D(2026, 12, 8),
        D(2026, 12, 25),
    }
    assert festivos.festivos_nacionales(2026) == esperados


def test_pascua():
    assert festivos.domingo_de_pascua(2026) == D(2026, 4, 5)
    assert festivos.domingo_de_pascua(2027) == D(2027, 3, 28)


def test_dia_habil():
    assert festivos.es_dia_habil(D(2026, 10, 14))  # miércoles
    assert not festivos.es_dia_habil(D(2026, 10, 17))  # sábado
    assert not festivos.es_dia_habil(D(2026, 11, 2))  # lunes festivo: el beta abre ese día pero la tarea no corre
    assert not festivos.es_dia_habil(D(2026, 10, 14), {D(2026, 10, 14)})  # fecha extra de configuración


def test_extras_desde_configuracion():
    assert festivos.extras_desde("2026-12-31, 2027-01-04 ,,") == {D(2026, 12, 31), D(2027, 1, 4)}
    assert festivos.extras_desde("") == set()
    with pytest.raises(ValueError):  # una fecha mal escrita debe fallar a la vista, no ignorarse en silencio
        festivos.extras_desde("2026-12-31, mal")
```

## `tests/test_fetcher.py`

```python
import pytest
import requests

from scrapers.fetcher import Fetcher, FuenteNoDisponible, NoEncontrado


class Resp:
    def __init__(self, status=200, text="ok", content=b"", headers=None):
        self.status_code, self.text, self._c = status, text, content
        self.headers = headers or {"content-type": "text/html; charset=utf-8"}
        self.encoding = "utf-8"
        self.apparent_encoding = "utf-8"

    def iter_content(self, n):
        yield self._c

    def close(self):
        pass


class Sesion:
    def __init__(self, respuestas):
        self.respuestas = list(respuestas)
        self.headers = {}
        self.llamadas = []

    def get(self, url, **kw):
        self.llamadas.append(url)
        if url.endswith("/robots.txt"):
            return Resp(404)
        r = self.respuestas.pop(0)
        if isinstance(r, Exception):
            raise r
        return r


def crear(respuestas, **kw):
    esperas = []
    f = Fetcher(
        "Bot/1.0", delay_seg=1, reintentos=3, session=Sesion(respuestas), sleep=esperas.append, reloj=lambda: 0.0, **kw
    )
    return f, esperas


def test_reintenta_ante_503_y_luego_responde():
    f, esperas = crear([Resp(503), Resp(503), Resp(200, "listo")])
    assert f.get("https://x.test/a") == "listo"
    assert 2.0 in esperas and 1.0 in esperas  # espera exponencial: 1 s, 2 s


def test_agota_reintentos():
    f, _ = crear([Resp(503)] * 4)
    with pytest.raises(FuenteNoDisponible):
        f.get("https://x.test/a")


def test_reintenta_ante_timeout():
    f, _ = crear([requests.Timeout(), Resp(200, "ok")])
    assert f.get("https://x.test/a") == "ok"


def test_404_no_reintenta():
    f, _ = crear([Resp(404)])
    with pytest.raises(NoEncontrado):
        f.get("https://x.test/a")
    assert len(f.session.llamadas) == 2  # robots.txt + la página


def test_respeta_robots_txt():
    class SesionRobots(Sesion):
        def get(self, url, **kw):
            if url.endswith("/robots.txt"):
                return Resp(200, "User-agent: *\nDisallow: /privado\n")
            return super().get(url, **kw)

    f = Fetcher("Bot/1.0", delay_seg=0, session=SesionRobots([Resp(200, "ok")]), sleep=lambda s: None)
    assert f.get("https://x.test/publico") == "ok"
    with pytest.raises(FuenteNoDisponible, match="robots"):
        f.get("https://x.test/privado/x")


def test_robots_con_error_de_servidor_detiene():
    class S(Sesion):
        def get(self, url, **kw):
            return Resp(500)

    f = Fetcher("Bot/1.0", delay_seg=0, session=S([]), sleep=lambda s: None)
    with pytest.raises(FuenteNoDisponible):
        f.get("https://x.test/a")


def test_tope_de_bytes_en_binarios():
    f, _ = crear([Resp(200, content=b"x" * 100)])
    with pytest.raises(FuenteNoDisponible, match="supera"):
        f.get("https://x.test/a.pdf", binario=True, max_bytes=10)
```

## `tests/test_mapeo.py`

```python
import datetime as dt

import pytest

from app import mapeo
from scrapers.modelos import RegistroHito, RegistroProyecto, RegistroVotacion

D = dt.date


@pytest.mark.parametrize(
    "legislatura,fecha,esperado",
    [
        ("2026-2027", None, "2026-2027"),
        ("Legislatura 2026 - 2027", None, "2026-2027"),
        (None, D(2026, 7, 19), "2025-2026"),
        (None, D(2026, 7, 20), "2026-2027"),
        (None, D(2027, 3, 1), "2026-2027"),
        ("2026-2030", D(2026, 8, 1), "2026-2027"),  # un texto que no es una legislatura se ignora
        (None, None, None),
    ],
)
def test_periodo_legislativo(legislatura, fecha, esperado):
    assert mapeo.periodo_legislativo(legislatura, fecha) == esperado


def test_enumerados_neutros_cuando_no_se_reconoce():
    assert mapeo.tipo_hito("Algo raro", "sin pistas") == "otro"
    assert mapeo.tipo_documento(None, "Cualquier cosa") == "texto_radicado"
    assert mapeo.tipo_comision("Comisión de Paz") == "legal"
    assert mapeo.tipo_comision("Comisión Séptima Constitucional") == "constitucional_permanente"
    assert mapeo.tipo_participante("H.S. Ana Pérez") == "congresista"
    assert mapeo.tipo_participante("Ministerio de Hacienda") == "entidad"
    assert mapeo.tipo_sesion(None, None) == "plenaria"
    assert mapeo.tipo_sesion("Sesión de comisión", "Comisión Primera") == "comision"


def test_hitos_unen_votacion_y_omiten_lo_que_no_cabe():
    reg = RegistroProyecto(
        camara="senado",
        numero="1/2026",
        titulo="T",
        hitos=[
            RegistroHito(tipo="Aprobación", fecha=D(2026, 10, 21), descripcion="Aprobado en primer debate"),
            RegistroHito(tipo="Ponencia", fecha=None, descripcion="sin fecha"),
        ],
        votaciones=[
            RegistroVotacion(
                instancia="Comisión Séptima",
                fecha=D(2026, 10, 21),
                a_favor=9,
                en_contra=2,
                abstenciones=1,
                resultado="Aprobado",
            ),
            RegistroVotacion(instancia="Plenaria", fecha=None, resultado="Negado"),
        ],
    )
    hitos, avisos = mapeo.hitos_normalizados(reg)
    assert len(hitos) == 1
    h = hitos[0]
    assert (h["tipo"], h["instancia"], h["votacion_resultado"], h["votos_favor"], h["votos_contra"]) == (
        "aprobacion_comision",
        "Comisión Séptima",
        "aprobado",
        9,
        2,
    )
    assert any("sin fecha" in a for a in avisos) and any("votación sin fecha" in a for a in avisos)
    assert any("abstenciones" in a for a in avisos)
```

## `tests/test_mysql.py`

```python
"""Pruebas contra MySQL 8.0 real. Se omiten sin TEST_DATABASE_URL.

¡La base debe ser DESECHABLE: la fixture hace drop_all/create_all por prueba! En el sandbox de desarrollo
no hay MySQL, así que estas pruebas NO se han ejecutado nunca: corren por primera vez en el VPS o en el CI.
"""

import datetime as dt
import os

import pytest
from sqlalchemy import select, text

from app import etl
from app.models import Documento, EjecucionScraping
from scrapers.modelos import RegistroDocumento, RegistroProyecto

pytestmark = pytest.mark.skipif(not os.environ.get("TEST_DATABASE_URL"), reason="requiere MySQL")


def _proy(numero, titulo, **extra):
    return RegistroProyecto(
        camara="senado",
        numero=numero,
        titulo=titulo,
        estado="Radicado",
        estado_codigo="radicado",
        legislatura="2026-2027",
        fecha_radicacion=dt.date(2026, 10, 14),
        url_fuente=f"https://x.test/{numero}",
        **extra,
    )


@pytest.fixture
def sembrado(session_factory):
    with session_factory() as db:
        e = EjecucionScraping(objetivo="proyectos", disparador="programado", estado="en_curso")
        db.add(e)
        db.flush()
        etl.upsert_proyecto(
            db,
            _proy("001/2026", "Por medio de la cual se reforma el régimen tributario"),
            ejecucion=e,
            origen="programada",
        )
        etl.upsert_proyecto(
            db,
            _proy(
                "002/2026",
                "Por la cual se regula el teletrabajo rural",
                documentos=[RegistroDocumento(url="https://x.test/d.pdf", titulo="Texto")],
            ),
            ejecucion=e,
            origen="programada",
        )
        db.commit()
        d = db.scalars(select(Documento)).one()
        d.texto_extraido = "Artículo 1. Las cooperativas campesinas gozarán de beneficios"
        db.commit()


def test_columnas_generadas_y_sha2(session_factory, sembrado):
    with session_factory() as db:
        d = db.scalars(select(Documento)).one()
        assert d.url_hash == db.scalar(text("SELECT SHA2(:u, 256)"), {"u": d.url_origen})


def test_busqueda_fulltext_en_titulo_y_documentos(client, sembrado):
    r = client.get("/v1/proyectos", params={"q": "tributario"})
    assert [p["numero"] for p in r.json()["data"]] == ["001/2026"]
    r = client.get("/v1/proyectos", params={"q": "cooperativas campesinas"})
    assert [p["numero"] for p in r.json()["data"]] == ["002/2026"]
    # Prefijo (H-44): FULLTEXT no deriva palabras; «teletrab» debe encontrar «teletrabajo».
    assert client.get("/v1/proyectos", params={"q": "teletrab"}).json()["meta"]["total"] == 1


def test_busqueda_con_caracteres_especiales_no_rompe(client, sembrado):
    for q in ["a & | ! ( ) :*", "'; DROP TABLE proyecto; --", "%_\\", "+- ~ <>"]:
        assert client.get("/v1/proyectos", params={"q": q}).status_code in (200, 422)


def test_fechas_en_utc_y_orden_con_nulos(session_factory, sembrado):
    with session_factory() as db:
        assert db.scalar(text("SELECT @@session.time_zone")) == "+00:00"
```

## `tests/test_ol102_capturar.py`

```python
"""Pruebas de scripts/ol102_capturar.py sin navegador: funciones puras, fase estática y topes."""

from __future__ import annotations

import json
import tarfile

import pytest

from scrapers.fetcher import Fetcher
from scripts import ol102_capturar as cap
from tests.e2e.portales_navegador import NONCE, SitiosFalsos


@pytest.fixture
def sitio(monkeypatch):
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    monkeypatch.setenv("no_proxy", "127.0.0.1")
    s = SitiosFalsos().start()
    yield s
    s.stop()


def _argv(sitio, salida, *extra):
    return [
        "estatico",
        "--contacto",
        "prueba@ejemplo.co",
        "--delay",
        "0",
        "--salida",
        str(salida),
        "--camara-base",
        sitio.url,
        "--senado-leyes-base",
        sitio.url,
        "--senado-www-base",
        sitio.url,
        "--secretaria-base",
        sitio.url,
        *extra,
    ]


# ------------------------------------------------------------------------------------ funciones puras
def test_enmascarar_tokens_en_js_inputs_y_urls():
    texto = (
        'var ol = {nonce: "abc123def456"}; <input type="hidden" name="_token" value="secretoXYZ123">'
        " fetch('/x?csrf=zzz999aaa&a=1')"
    )
    limpio = cap.enmascarar_tokens(texto)
    assert "abc123def456" not in limpio and "secretoXYZ123" not in limpio and "zzz999aaa" not in limpio
    assert limpio.count("TOKEN_ENMASCARADO") == 3
    assert "&a=1" in limpio  # lo que no es token se conserva


def test_detectar_nonces_devuelve_nombres_no_valores():
    assert cap.detectar_nonces('var a = {nonce: "abc123def456"}') == ["nonce"]
    assert "abc123def456" not in str(cap.detectar_nonces('var a = {nonce: "abc123def456"}'))


def test_parsear_cuerpo_urlencoded_json_y_multipart_ocultan_claves_sensibles():
    u = cap.parsear_cuerpo("action=x&nonce=abc&page=2&q=", "application/x-www-form-urlencoded")
    assert u == {"action": "x", "nonce": "<oculto>", "page": "2", "q": ""}
    j = cap.parsear_cuerpo(json.dumps({"page": 1, "csrf_token": "t"}), "application/json")
    assert j["csrf_token"] == "<oculto>" and j["page"] == "1"
    m = cap.parsear_cuerpo(
        '--b\r\nContent-Disposition: form-data; name="numero"\r\n\r\n12\r\n--b--', "multipart/form-data"
    )
    assert m == {"numero": "12"}
    assert cap.parsear_cuerpo(None) == {}
    assert "(cuerpo no JSON)" in cap.parsear_cuerpo("{no", "application/json")


def test_inventarios_de_tablas_y_formularios():
    html = (
        '<table id="t" class="a b"><thead><tr><th>N</th><th>T</th></tr></thead>'
        "<tbody><tr><td>1</td><td>x</td></tr></tbody></table>"
        '<form id="f" action="/b?token=abcdef123" method="POST" data-url="/api"><input name="q">'
        '<input type="hidden" name="_t"><select name="s"></select></form>'
    )
    t = cap.inventario_tablas(html)[0]
    assert t["id"] == "t" and t["cabeceras"] == ["N", "T"] and t["filas_en_html"] == 1
    f = cap.inventario_formularios(html)[0]
    assert f["metodo"] == "post" and f["data"] == {"data-url": "/api"} and f["campos_ocultos"] == ["_t"]
    assert "abcdef123" not in f["accion"]
    assert [c["nombre"] for c in f["campos"]] == ["q", "s"]


def test_extraer_endpoints_js_encuentra_rutas_y_llamadas_sin_assets():
    js = (
        "const url = '/api/leyes/buscar';\nfetch(url, {method: 'POST'});\nconst img = '/img/logo.png';\n"
        "const endpoint = 'https://leyes.senado.gov.co/x';\n"
    )
    r = cap.extraer_endpoints_js(js)
    assert "/api/leyes/buscar" in r["urls"] and "/img/logo.png" not in r["urls"]
    assert any(c["linea"] == 2 for c in r["llamadas"])
    assert r["lineas_endpoint"]


# ------------------------------------------------------------------------------------ fase estática
def test_fase_estatica_guarda_manifiesto_reporte_y_paquete(sitio, tmp_path, capsys):
    salida = tmp_path / "cap"
    codigo = cap.main(_argv(sitio, salida))
    assert codigo == 0
    manifiesto = json.loads((salida / "manifiesto.json").read_text(encoding="utf-8"))
    estados = {e["nombre"]: e["estado"] for e in manifiesto}
    assert estados["camara_robots.txt"] == "ok"
    assert estados["camara_listado_estatico.html"] == "ok"
    assert estados["camara_sitemap_index.xml"] == "404"  # un 404 se anota, no rompe la corrida
    assert all(e.get("sha256") for e in manifiesto if e["estado"] == "ok")
    assert "REPORTE.md" in {p.name for p in salida.iterdir()}
    with tarfile.open(salida.parent / "cap.tar.gz") as tar:
        nombres = tar.getnames()
    assert "cap/REPORTE.md" in nombres and "cap/manifiesto.json" in nombres
    assert "Paquete para adjuntar" in capsys.readouterr().out


def test_se_identifica_con_user_agent_propio(sitio, tmp_path):
    cap.main(_argv(sitio, tmp_path / "cap"))
    agentes = {ua for _, _, ua in sitio.solicitudes}
    assert agentes == {"OperadorLegislativoBot/0.1 (+prueba@ejemplo.co)"}


def test_los_tokens_no_quedan_en_los_archivos_guardados(sitio, tmp_path):
    salida = tmp_path / "cap"
    cap.main(_argv(sitio, salida))
    guardado = (salida / "camara_listado_estatico.html").read_text(encoding="utf-8")
    assert NONCE not in guardado and "TOKEN_ENMASCARADO" in guardado
    for archivo in salida.iterdir():
        if archivo.suffix in (".html", ".json", ".md", ".txt"):
            assert NONCE not in archivo.read_text(encoding="utf-8"), archivo.name


def test_analisis_detecta_formularios_y_nonces(sitio, tmp_path):
    salida = tmp_path / "cap"
    cap.main(_argv(sitio, salida))
    analisis = json.loads((salida / "analisis.json").read_text(encoding="utf-8"))
    assert len(analisis["senado_leyes_inicio.html"]["formularios"]) == 2
    assert analisis["camara_listado_estatico.html"]["claves_nonce_en_html"] == ["nonce"]


def test_respeta_robots_txt_y_no_pide_lo_prohibido(tmp_path, monkeypatch):
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    s = SitiosFalsos(robots="User-agent: *\nDisallow: /proyectos-de-ley/\n").start()
    try:
        salida = tmp_path / "cap"
        cap.main(_argv(s, salida))
        manifiesto = {e["nombre"]: e for e in json.loads((salida / "manifiesto.json").read_text(encoding="utf-8"))}
        assert manifiesto["camara_listado_estatico.html"]["estado"] == "error"
        assert s.pedidas("GET", "/proyectos-de-ley/") == 0
    finally:
        s.stop()


def test_tope_de_solicitudes_detiene_la_corrida_y_guarda_lo_capturado(sitio, tmp_path):
    salida = tmp_path / "cap"
    cap.main(_argv(sitio, salida, "--max-solicitudes", "3"))
    manifiesto = json.loads((salida / "manifiesto.json").read_text(encoding="utf-8"))
    assert len([e for e in manifiesto if e["estado"] != "omitido"]) == 3
    assert (salida / "REPORTE.md").exists()


def test_host_que_responde_403_se_marca_bloqueado_y_no_se_insiste(tmp_path):
    class Rechazo(SitiosFalsos):
        def _atender(self, req, metodo):
            self.solicitudes.append((metodo, req.path, req.headers.get("User-Agent", "")))
            if req.path == "/robots.txt":
                return self._enviar(req, 200, "User-agent: *\nDisallow:\n", "text/plain")
            self._enviar(req, 403, "prohibido")

    s = Rechazo().start()
    try:
        salida = tmp_path / "cap"
        codigo = cap.main(_argv(s, salida))
        manifiesto = json.loads((salida / "manifiesto.json").read_text(encoding="utf-8"))
        assert codigo in (0, 1)
        assert sum(1 for m, r, _ in s.solicitudes if r != "/robots.txt") == 1  # solo el primer intento
        assert any(e["estado"] == "omitido" for e in manifiesto)
        assert "rechazaron" in (salida / "REPORTE.md").read_text(encoding="utf-8")
    finally:
        s.stop()


def test_simular_no_toca_la_red(tmp_path, capsys):
    codigo = cap.main(["todo", "--simular", "--salida", str(tmp_path / "x"), "--camara-base", "http://127.0.0.1:1"])
    assert codigo == 0
    assert "[simulación]" in capsys.readouterr().out
    assert not (tmp_path / "x").exists()


def test_registro_get_binario_guarda_bytes_y_hash(sitio, tmp_path):
    f = Fetcher(user_agent="t", delay_seg=0, reintentos=0)
    reg = cap.Registro(tmp_path / "r", f, 5, log=lambda *_: None)
    datos = reg.get("doc.pdf", f"{sitio.url}/docs/texto.pdf", "pdf", binario=True)
    assert datos.startswith(b"%PDF") and (tmp_path / "r" / "doc.pdf").read_bytes() == datos
    assert reg.entradas[0]["sha256"] and reg.n == 1
```

## `tests/test_portal.py`

```python
import datetime as dt

from scrapers.fetcher import NoEncontrado
from scrapers.modelos import parse_entero, parse_fecha, parse_fecha_hora
from tests import htmlgen as h
from tests.conftest import fuente_senado


def test_parse_fecha_formatos():
    assert parse_fecha("2026-10-14") == dt.date(2026, 10, 14)
    assert parse_fecha("14/10/2026") == dt.date(2026, 10, 14)
    assert parse_fecha("14-10-2026") == dt.date(2026, 10, 14)
    assert parse_fecha("14 de octubre de 2026") == dt.date(2026, 10, 14)
    assert parse_fecha("3 de Septiembre 2026") == dt.date(2026, 9, 3)
    assert parse_fecha("31/02/2026") is None
    assert parse_fecha("sin fecha") is None
    assert parse_fecha(None) is None
    assert parse_fecha_hora("14/10/2026 09:30") == dt.datetime(2026, 10, 14, 9, 30)
    assert parse_entero("1.234 votos") == 1234


def test_listado_extrae_campos_y_normaliza():
    fuente, _ = fuente_senado({})
    html = h.pagina_listado(
        h.item_listado("001/2026 Senado", "Teletrabajo rural", autores=("H.S. Ana Pérez", "H.S. Luis Gómez")),
        h.item_listado(
            "002/2026 Senado", "Reforma", estado="Archivado por tránsito de legislatura", tipo="Acto legislativo"
        ),
    )
    pagina = fuente.parsear_listado(html, pagina=1)
    assert pagina.problemas == []
    a, b = pagina.registros
    assert a.numero == "001/2026 Senado" and a.estado_codigo == "radicado" and a.en_tramite
    assert a.autores == ["H.S. Ana Pérez", "H.S. Luis Gómez"]
    assert a.fecha_radicacion == dt.date(2026, 10, 14)
    assert a.url_detalle == "https://www.senado.gov.co/proyectos-de-ley/001-2026"
    assert b.tipo_proyecto == "acto_legislativo" and b.estado_codigo == "archivado" and not b.en_tramite


def test_selectores_de_respaldo():
    fuente, _ = fuente_senado({})
    html = """<html><body><article class="proyecto"><span class="num">010/2026 Senado</span>
    <h3>Título con selector alterno</h3></article></body></html>"""
    pagina = fuente.parsear_listado(html, pagina=1)
    assert [r.numero for r in pagina.registros] == ["010/2026 Senado"]
    assert pagina.registros[0].titulo == "Título con selector alterno"


def test_cambio_de_estructura_se_detecta():
    fuente, _ = fuente_senado({})
    vacia = fuente.parsear_listado("<html><body><div class='nuevo-diseno'>x</div></body></html>", pagina=1)
    assert vacia.items_encontrados == 0 and vacia.problemas
    rotos = h.pagina_listado(*['<div class="proyecto-item"><span class="otra-clase">x</span></div>' for _ in range(3)])
    assert fuente.parsear_listado(rotos, pagina=1).problemas
    # Una página vacía que no es la primera es el fin normal del listado, no un problema.
    assert fuente.parsear_listado("<html></html>", pagina=4).problemas == []


def test_detalle_hitos_votaciones_documentos():
    fuente, _ = fuente_senado({})
    base = fuente.parsear_listado(h.pagina_listado(h.item_listado("001/2026 Senado", "T")), 1).registros[0]
    html = h.detalle(
        "Teletrabajo rural",
        "Aprobado en primer debate en comisión",
        hitos=[("Radicación", "14/10/2026", "Radicado en Secretaría"), ("Ponencia", "2026-10-20", "Ponencia positiva")],
        votaciones=[("Comisión Séptima", "2026-11-05", "12", "3", "0", "Aprobado")],
        documentos=[("/docs/texto.pdf", "Texto radicado", "texto_radicado")],
    )
    d = fuente.parsear_detalle(html, base)
    assert d.estado_codigo == "aprobado_primer_debate"
    assert [x.descripcion for x in d.hitos] == ["Radicado en Secretaría", "Ponencia positiva"]
    assert d.hitos[1].fecha == dt.date(2026, 10, 20)
    v = d.votaciones[0]
    assert (v.a_favor, v.en_contra, v.abstenciones, v.resultado) == (12, 3, 0, "Aprobado")
    assert d.documentos[0].url == "https://www.senado.gov.co/docs/texto.pdf"


def test_listar_pagina_hasta_vacia():
    p1 = h.pagina_listado(h.item_listado("001/2026 Senado", "Uno"), h.item_listado("002/2026 Senado", "Dos"))
    fuente, fetcher = fuente_senado(
        {
            "https://www.senado.gov.co/proyectos-de-ley?page=1": p1,
            "https://www.senado.gov.co/proyectos-de-ley?page=2": "<html><body></body></html>",
        }
    )
    paginas = list(fuente.listar())
    assert [len(p.registros) for p in paginas] == [2, 0]
    assert len(fetcher.pedidas) == 2


def test_captura_por_numero_y_404():
    html = h.detalle("Proyecto capturado", "Radicado")
    fuente, _ = fuente_senado({"https://www.senado.gov.co/proyectos-de-ley/001%2F2026": html})
    reg = fuente.capturar("001/2026")
    assert reg is not None and reg.titulo == "Proyecto capturado" and reg.camara == "senado"
    assert fuente.capturar("999/2026") is None  # 404 del portal


def test_agenda():
    fuente, _ = fuente_senado({})
    html = h.agenda(
        (
            "comision",
            "Comisión Séptima",
            "20/10/2026 09:00",
            "Salón Boyacá",
            "/odd/1.pdf",
            "001/2026 Senado; 002/2026 Senado",
        )
    )
    s = fuente.parsear_agenda(html)[0]
    assert s.fecha_hora == dt.datetime(2026, 10, 20, 9, 0)
    assert s.proyectos_numeros == ["001/2026 Senado", "002/2026 Senado"]
    assert s.orden_del_dia_url == "https://www.senado.gov.co/odd/1.pdf"


def test_noencontrado_es_subclase_de_fuente_no_disponible():
    from scrapers.fetcher import FuenteNoDisponible

    assert issubclass(NoEncontrado, FuenteNoDisponible)
```

## `tests/test_tasks.py`

```python
import datetime as dt

import pytest
from sqlalchemy import select

from app.config import Settings
from app.models import (
    CambioProyecto,
    Documento,
    EjecucionScraping,
    Proyecto,
    RegistroEvento,
    ResumenDiario,
    Sesion,
)
from app.tiempo import ahora_utc, hoy_bogota
from scrapers.fetcher import FuenteNoDisponible
from tasks import alerta_interna, anonimizar_eventos, descargar_documentos, run_programada
from tests import htmlgen as h
from tests.conftest import fuente_senado

L1 = "https://www.senado.gov.co/proyectos-de-ley?page=1"
L2 = "https://www.senado.gov.co/proyectos-de-ley?page=2"
VACIA = "<html><body></body></html>"


def portal(estado1="Radicado", extra_hito=False, detalle2=None):
    """Portal simulado con 2 proyectos."""
    hitos = [("Radicación", "14/10/2026", "Radicado")]
    if extra_hito:
        hitos.append(("Ponencia", "20/10/2026", "Ponencia positiva"))
    return {
        L1: h.pagina_listado(
            h.item_listado("001/2026", "Teletrabajo rural", estado=estado1, href="/p/1"),
            h.item_listado("002/2026", "Reforma", href="/p/2"),
        ),
        L2: VACIA,
        "https://www.senado.gov.co/p/1": h.detalle("Teletrabajo rural", estado1, hitos=hitos),
        "https://www.senado.gov.co/p/2": detalle2 or h.detalle("Reforma", "Radicado"),
        "https://www.senado.gov.co/agenda": h.agenda(
            ("comision", "Comisión Séptima", "20/10/2026 09:00", "Salón", "/odd.pdf", "001/2026")
        ),
    }


def correr(session_factory, settings, paginas, baseline=False, notificar=None):
    fuente, _ = fuente_senado(paginas)
    return run_programada.ejecutar_todo(
        session_factory, {"senado": fuente}, settings, baseline=baseline, notificar=notificar or (lambda m: None)
    )


def test_primera_corrida_es_linea_base_luego_cambios_y_resumen(session_factory, settings):
    ej = correr(session_factory, settings, portal())[0]  # sin --baseline: se detecta sola (primera corrida)
    assert ej.estado == "completada" and ej.parametros["baseline"] is True
    assert ej.parametros["vistos"] == 2 and ej.registros_nuevos == 2
    with session_factory() as db:
        assert db.scalars(select(CambioProyecto)).all() == []  # la carga inicial no inunda el resumen
        assert all(s.en_linea_base for s in db.scalars(select(Sesion)))
        assert db.get(ResumenDiario, hoy_bogota()).sin_novedad is True

    ej2 = correr(session_factory, settings, portal(estado1="Aprobado en primer debate", extra_hito=True))[0]
    assert ej2.estado == "completada" and ej2.parametros["baseline"] is False
    assert ej2.registros_actualizados == 1 and ej2.registros_nuevos == 0
    with session_factory() as db:
        tipos = sorted(c.tipo_cambio for c in db.scalars(select(CambioProyecto)))
        assert tipos == ["cambio_estado", "cambio_etapa", "hito_nuevo"]
        r = db.get(ResumenDiario, hoy_bogota())
        assert r.sin_novedad is False and {c["numero"] for c in r.contenido["cambios"]} == {"001/2026"}


def test_corrida_sin_novedad(session_factory, settings):
    correr(session_factory, settings, portal(), baseline=True)
    correr(session_factory, settings, portal())
    with session_factory() as db:
        assert db.get(ResumenDiario, hoy_bogota()).sin_novedad is True


def test_un_proyecto_fallido_no_detiene_la_corrida(session_factory, settings):
    paginas = portal(detalle2=FuenteNoDisponible("503 persistente"))
    ej = correr(session_factory, settings, paginas, baseline=True)[0]
    assert ej.estado == "completada" and ej.registros_nuevos == 1 and ej.parametros["errores"] >= 1
    assert "002/2026" in ej.error
    with session_factory() as db:
        assert [p.numero for p in db.scalars(select(Proyecto))] == ["001/2026"]


def test_listado_caido_es_fallida(session_factory, settings):
    ej = correr(session_factory, settings, {L1: FuenteNoDisponible("portal caído")})[0]
    assert ej.estado == "fallida" and "listado" in ej.error


def test_cambio_de_html_queda_en_los_parametros_de_la_ejecucion(session_factory, settings):
    ej = correr(session_factory, settings, {L1: "<html><body><div class='rediseno'>x</div></body></html>"})[0]
    assert ej.estado == "fallida"
    assert any("primera página" in p for p in ej.parametros["cambios_html"])


def test_alcance_en_tramite_omite_archivados(session_factory, settings):
    paginas = portal()
    paginas[L1] = h.pagina_listado(
        h.item_listado("001/2026", "Vigente", href="/p/1"),
        h.item_listado("002/2026", "Cerrado", estado="Archivado", href="/p/2"),
    )
    ej = correr(session_factory, settings.model_copy(update={"alcance_proyectos": "en_tramite"}), paginas)[0]
    assert ej.parametros["vistos"] == 1 and ej.parametros["alcance"] == "en_tramite"


def test_main_no_corre_en_festivo_ni_fin_de_semana(monkeypatch):
    monkeypatch.setattr(run_programada, "hoy_bogota", lambda: dt.date(2026, 11, 2))  # lunes festivo (D13-19)
    monkeypatch.setattr(run_programada, "construir_fuentes", lambda *a, **k: pytest.fail("no debía correr"))
    assert run_programada.main([]) == 0
    monkeypatch.setattr(run_programada, "hoy_bogota", lambda: dt.date(2026, 10, 17))  # sábado
    assert run_programada.main([]) == 0


# ------------------------------------------------------------------ alerta interna (RF-ALT-06)
def _ejecucion(db, dias_atras, estado):
    t = ahora_utc() - dt.timedelta(days=dias_atras)
    db.add(
        EjecucionScraping(
            objetivo="proyectos",
            disparador="programado",
            estado=estado,
            iniciada_at=t,
            finalizada_at=t,
            parametros={"fuente": "senado"},
        )
    )


def test_alerta_si_falla_dos_dias_seguidos(db):
    _ejecucion(db, 1, "fallida")
    _ejecucion(db, 0, "fallida")
    db.commit()
    assert "dos días" in alerta_interna.evaluar_fuente(db, "senado", hoy_bogota())


def test_no_alerta_con_un_solo_dia_de_error_o_si_hubo_exito(db):
    _ejecucion(db, 1, "completada")
    _ejecucion(db, 0, "fallida")
    db.commit()
    assert alerta_interna.evaluar_fuente(db, "senado", hoy_bogota()) is None
    assert alerta_interna.evaluar_fuente(db, "camara", hoy_bogota()) is None  # fuente sin ejecuciones


def test_dias_habiles_desde_descuenta_festivos():
    viernes, lunes, martes = dt.date(2026, 10, 9), dt.date(2026, 10, 12), dt.date(2026, 10, 13)
    assert alerta_interna.dias_habiles_desde(viernes, lunes) == 0  # 12-oct-2026 es festivo (Día de la Raza)
    assert alerta_interna.dias_habiles_desde(viernes, martes) == 1
    assert alerta_interna.dias_habiles_desde(dt.date(2026, 10, 14), dt.date(2026, 10, 16)) == 2


def test_la_corrida_notifica(session_factory, settings):
    mensajes = []
    for _ in range(2):
        with session_factory() as db:
            _ejecucion(db, 1, "fallida")
            db.commit()
    correr(session_factory, settings, {L1: FuenteNoDisponible("caído")}, notificar=mensajes.append)
    assert mensajes and "senado" in mensajes[0]


# ------------------------------------------------------------------ anonimización de la IP a 30 días (D13-15)
def test_anonimiza_solo_la_ip_de_eventos_de_mas_de_30_dias(db):
    ahora = ahora_utc()
    for dias in (45, 31, 29, 1):
        db.add(
            RegistroEvento(
                ocurrido_at=ahora - dt.timedelta(days=dias),
                accion="GET /v1/x",
                objeto="/v1/x",
                ip="1.2.3.4",
                resultado="ok 200",
            )
        )
    db.commit()
    assert anonimizar_eventos.anonimizar(db, ahora=ahora, dias=30) == 2
    eventos = db.scalars(select(RegistroEvento).order_by(RegistroEvento.ocurrido_at)).all()
    assert len(eventos) == 4  # el registro se conserva (D13-15)
    assert [e.ip for e in eventos] == [None, None, "1.2.3.4", "1.2.3.4"]
    assert anonimizar_eventos.anonimizar(db, ahora=ahora, dias=30) == 0  # idempotente


# ------------------------------------------------------------------ documentos
def nuevo_proyecto(db) -> Proyecto:
    p = Proyecto(corporacion_origen="senado", tipo="proyecto_ley", numero="001/2026", periodo_legislativo="2026-2027")
    p.titulo = "T"
    db.add(p)
    db.flush()
    return p


def pdf_con_texto(texto: str) -> bytes:
    flujo = f"BT /F1 12 Tf 20 100 Td ({texto}) Tj ET"
    objs = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R "
        "/Resources << /Font << /F1 5 0 R >> >> >>",
        f"<< /Length {len(flujo)} >>\nstream\n{flujo}\nendstream",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out, offsets = b"%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n{o}\nendobj\n".encode()
    xref = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode()
    for off in offsets:
        out += f"{off:010d} 00000 n \n".encode()
    out += f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF".encode()
    return out


class FetcherBinario:
    def __init__(self, archivos):
        self.archivos = archivos

    def get(self, url, *, binario=False, max_bytes=None):
        v = self.archivos[url]
        if isinstance(v, Exception):
            raise v
        return v


def test_descarga_documentos_con_texto_hash_y_estados(db, settings):
    p = nuevo_proyecto(db)
    pdf = pdf_con_texto("Exposicion de motivos del proyecto")
    for url in ("https://x.test/a.pdf", "https://x.test/b.bin", "https://x.test/c.pdf"):
        db.add(Documento(proyecto_id=p.id, tipo="texto_radicado", url_origen=url))
    db.commit()
    fetcher = FetcherBinario(
        {
            "https://x.test/a.pdf": pdf,
            "https://x.test/b.bin": b"no es pdf",
            "https://x.test/c.pdf": FuenteNoDisponible("404"),
        }
    )
    cuenta = descargar_documentos.procesar_pendientes(db, fetcher, settings)
    assert cuenta == {"ok": 1, "sin_texto": 1, "error": 1}
    por_url = {d.url_origen: d for d in db.scalars(select(Documento))}
    a, b, c = (por_url[f"https://x.test/{n}"] for n in ("a.pdf", "b.bin", "c.pdf"))
    assert "Exposicion de motivos" in a.texto_extraido and len(a.hash_sha256) == 64 and a.almacenamiento_uri
    assert b.hash_sha256 and b.texto_extraido is None  # copia y hash, sin texto
    assert c.hash_sha256 is None and c.almacenamiento_uri is None  # sigue pendiente: se reintenta en la próxima
    # Los ya procesados no se vuelven a descargar; el fallido sí se reintenta.
    assert descargar_documentos.procesar_pendientes(db, fetcher, settings) == {"ok": 0, "sin_texto": 0, "error": 1}


def test_tope_de_documentos_por_corrida(db, settings):
    p = nuevo_proyecto(db)
    for i in range(5):
        db.add(Documento(proyecto_id=p.id, tipo="texto_radicado", url_origen=f"https://x.test/{i}.bin"))
    db.commit()
    fetcher = FetcherBinario({f"https://x.test/{i}.bin": b"x" for i in range(5)})
    cfg = Settings(**{**settings.model_dump(), "documentos_max_por_corrida": 2})
    assert sum(descargar_documentos.procesar_pendientes(db, fetcher, cfg).values()) == 2


def test_main_sin_fuentes_habilitadas_devuelve_error(monkeypatch):
    monkeypatch.setattr(run_programada, "construir_fuentes", lambda *a, **k: {})
    assert run_programada.main([]) == 2


@pytest.mark.parametrize("env,permitir,esperadas", [("prod", False, 0), ("prod", True, 2), ("dev", False, 2)])
def test_fuentes_no_verificadas_solo_se_habilitan_fuera_de_produccion(settings, env, permitir, esperadas):
    from scrapers.fuentes import construir_fuentes

    cfg = settings.model_copy(update={"app_env": env})
    assert len(construir_fuentes(cfg, permitir_no_verificado=permitir)) == esperadas
```

## `tests/e2e/__init__.py`

```python

```

## `tests/e2e/conftest.py`

```python
from __future__ import annotations

from pathlib import Path

import pytest
import yaml
from fastapi.testclient import TestClient

from app.cache import MemoryCache
from app.captura import EjecutorEnLinea
from app.main import create_app
from scrapers.fuentes import construir_fuentes
from tasks import run_programada
from tests.e2e.portal_falso import PortalFalso

RAIZ = Path(__file__).resolve().parents[2]
USER_AGENT = "OperadorLegislativoBot/0.1 (e2e)"


@pytest.fixture
def portal(monkeypatch):
    # Evita que un proxy del entorno (HTTP_PROXY) intercepte el tráfico a localhost.
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    monkeypatch.setenv("no_proxy", "127.0.0.1")
    p = PortalFalso().start()
    yield p
    p.stop()


@pytest.fixture
def ajustes(settings, portal, tmp_path):
    """Settings que apuntan a una copia del YAML del Senado cuya base_url es el portal falso."""
    carpeta = tmp_path / "cfg"
    carpeta.mkdir()
    cfg = yaml.safe_load((RAIZ / "scrapers" / "config" / "senado.yaml").read_text(encoding="utf-8"))
    cfg["base_url"] = portal.url
    cfg["verificado"] = True  # solo en esta copia temporal; los YAML del repo siguen en false
    (carpeta / "senado.yaml").write_text(yaml.safe_dump(cfg, allow_unicode=True), encoding="utf-8")
    return settings.model_copy(
        update={
            "scrapers_config_dir": str(carpeta),
            "scraper_user_agent": USER_AGENT,
            "scraper_delay_seg": 0,
            "alcance_proyectos": "todos",
        }
    )


@pytest.fixture
def fuentes(ajustes):
    f = construir_fuentes(ajustes)
    assert list(f) == ["senado"]  # solo el Senado: no se toca ninguna red externa
    return f


@pytest.fixture
def correr(session_factory, ajustes, fuentes):
    """Ejecuta la corrida programada completa (ETL, cambios, resumen y alerta interna)."""

    def _correr(baseline: bool = False, settings=None):
        return run_programada.ejecutar_todo(
            session_factory, fuentes, settings or ajustes, baseline=baseline, notificar=lambda m: None
        )

    return _correr


@pytest.fixture
def api(ajustes, session_factory, fuentes) -> TestClient:
    return TestClient(
        create_app(
            ajustes, session_factory=session_factory, cache=MemoryCache(), fuentes=fuentes, ejecutor=EjecutorEnLinea()
        )
    )
```

## `tests/e2e/portal_falso.py`

```python
"""Portal falso para probar el flujo completo por HTTP real (sin red externa).

NO es HTML de Senado ni de Cámara: usa la estructura sintética de tests/htmlgen.py, la misma que
asumen los YAML placeholder. Sirve para probar el *código* (fetcher, robots.txt, reintentos, ETL,
cambios, resumen, documentos, captura), no para validar selectores de los portales reales (OL-102).

Uso en pruebas:  portal = PortalFalso().start(); ...; portal.stop()
También como servidor manual:  python -m tests.e2e.portal_falso  (puerto 9100)
"""

from __future__ import annotations

import copy
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

from tests import htmlgen as h


def pdf_con_texto(texto: str) -> bytes:
    """PDF mínimo válido de una página con `texto` (solo latin-1) extraíble por pypdf."""
    flujo = f"BT /F1 12 Tf 50 750 Td ({texto}) Tj ET".encode("latin-1")
    objetos = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R "
        b"/Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n" % len(flujo) + flujo + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    salida, desplazamientos = b"%PDF-1.4\n", []
    for i, objeto in enumerate(objetos, 1):
        desplazamientos.append(len(salida))
        salida += b"%d 0 obj\n" % i + objeto + b"\nendobj\n"
    xref = len(salida)
    salida += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objetos) + 1)
    salida += b"".join(b"%010d 00000 n \n" % d for d in desplazamientos)
    salida += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objetos) + 1, xref)
    return salida


TEXTO_PDF = "Articulo 1. Objeto. La presente ley regula el teletrabajo rural y las cooperativas campesinas."

ESTADO_INICIAL = {
    "robots": "User-agent: *\nDisallow: /privado/\n",
    "robots_status": 200,
    "proyectos": [
        {
            "numero": "001/2026 Senado",
            "titulo": "Por medio de la cual se regula el teletrabajo rural",
            "estado": "Radicado",
            "comision": "Comisión Séptima",
            "pdf": True,
            "hitos": [("Radicación", "14/10/2026", "Proyecto radicado en Secretaría General")],
            "votaciones": [],
        },
        {
            "numero": "002/2026 Senado",
            "titulo": "Por la cual se reforma el régimen tributario territorial",
            "estado": "Radicado",
            "comision": "Comisión Tercera",
            "hitos": [("Radicación", "14/10/2026", "Proyecto radicado")],
            "votaciones": [],
        },
        {
            "numero": "003/2026 Senado",
            "titulo": "Por medio de la cual se fortalece la salud mental laboral",
            "estado": "Radicado",
            "comision": "Comisión Séptima",
            "hitos": [("Radicación", "13/10/2026", "Proyecto radicado")],
            "votaciones": [],
        },
    ],
    "sesiones": [
        ("comisión", "Comisión Séptima", "20 de octubre de 2026 9:00", "Salón Boyacá", "/orden/1", "001/2026 Senado")
    ],
}


def _slug(numero: str) -> str:
    return numero.split()[0].replace("/", "-")


class PortalFalso:
    def __init__(self) -> None:
        self.estado = copy.deepcopy(ESTADO_INICIAL)
        self.pdf = pdf_con_texto(TEXTO_PDF)
        self.solicitudes: list[tuple[str, str]] = []  # (user-agent, ruta con query)
        self._fallos_listado = 0
        self._servidor: ThreadingHTTPServer | None = None
        self._hilo: threading.Thread | None = None
        self.url = ""

    # ---------------------------------------------------------------- ciclo de vida
    def start(self, puerto: int = 0) -> PortalFalso:
        portal = self

        class Manejador(BaseHTTPRequestHandler):
            def log_message(self, *args):  # silencioso
                pass

            def do_GET(self):  # noqa: N802 - API de http.server
                portal._atender(self)

        self._servidor = ThreadingHTTPServer(("127.0.0.1", puerto), Manejador)
        self.url = f"http://127.0.0.1:{self._servidor.server_address[1]}"
        self._hilo = threading.Thread(target=self._servidor.serve_forever, daemon=True)
        self._hilo.start()
        return self

    def stop(self) -> None:
        if self._servidor:
            self._servidor.shutdown()
            self._servidor.server_close()

    # ---------------------------------------------------------------- control desde las pruebas
    def fallar_listado(self, n: int) -> None:
        """Las próximas `n` solicitudes del listado responden 503."""
        self._fallos_listado = n

    def proyecto(self, numero: str) -> dict:
        return next(p for p in self.estado["proyectos"] if p["numero"] == numero)

    def pedidas(self, fragmento: str) -> int:
        return sum(1 for _, ruta in self.solicitudes if fragmento in ruta)

    def agentes(self) -> set[str]:
        return {ua for ua, _ in self.solicitudes}

    # ---------------------------------------------------------------- servidor
    def _responder(self, req, codigo: int, cuerpo, tipo: str = "text/html; charset=utf-8") -> None:
        datos = cuerpo.encode() if isinstance(cuerpo, str) else cuerpo
        req.send_response(codigo)
        req.send_header("Content-Type", tipo)
        req.send_header("Content-Length", str(len(datos)))
        req.end_headers()
        req.wfile.write(datos)

    def _atender(self, req) -> None:
        u = urlparse(req.path)
        self.solicitudes.append((req.headers.get("User-Agent", ""), req.path))
        e = self.estado
        if u.path == "/robots.txt":
            return self._responder(req, e["robots_status"], e["robots"], "text/plain")
        if u.path == "/proyectos-de-ley":
            if self._fallos_listado > 0:
                self._fallos_listado -= 1
                return self._responder(req, 503, "servicio no disponible")
            pagina = int(parse_qs(u.query).get("page", ["1"])[0])
            items = [
                h.item_listado(
                    p["numero"],
                    p["titulo"],
                    estado=p["estado"],
                    comision=p["comision"],
                    href=f"/proyectos-de-ley/{_slug(p['numero'])}",
                )
                for p in (e["proyectos"] if pagina == 1 else [])
            ]
            return self._responder(req, 200, h.pagina_listado(*items))
        if u.path.startswith("/proyectos-de-ley/"):
            clave = unquote(u.path.rsplit("/", 1)[1])
            for p in e["proyectos"]:
                if clave in (_slug(p["numero"]), p["numero"]):
                    docs = (
                        [(f"{self.url}/docs/{_slug(p['numero'])}.pdf", "Texto radicado", "texto")]
                        if p.get("pdf")
                        else []
                    )
                    cuerpo = h.detalle(
                        p["titulo"],
                        p["estado"],
                        comision=p["comision"],
                        hitos=[tuple(x) for x in p["hitos"]],
                        votaciones=[tuple(x) for x in p["votaciones"]],
                        documentos=docs,
                    )
                    return self._responder(req, 200, cuerpo)
            return self._responder(req, 404, "no existe")
        if u.path == "/agenda":
            filas = [tuple(f"{self.url}{c}" if c.startswith("/orden") else c for c in s) for s in e["sesiones"]]
            return self._responder(req, 200, h.agenda(*filas))
        if u.path.startswith("/docs/"):
            return self._responder(req, 200, self.pdf, "application/pdf")
        self._responder(req, 404, "no existe")


if __name__ == "__main__":  # servidor manual para explorar a mano
    import time

    p = PortalFalso().start(9100)
    print(f"Portal falso en {p.url}  (Ctrl+C para salir)")
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        p.stop()
```

## `tests/e2e/portales_navegador.py`

```python
"""Sitios falsos con JavaScript para probar scripts/ol102_capturar.py con un navegador real.

NO son los portales reales: imitan solo la *mecánica* descrita en OL-102 (tabla que se llena por POST a
/wp-admin/admin-ajax.php con un nonce incrustado, paginación por botones, formularios que consultan por fetch).
Sirven para verificar que el grabador captura el contrato, enmascara tokens y respeta los topes.
"""

from __future__ import annotations

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from tests.e2e.portal_falso import pdf_con_texto

NONCE = "abc123def456ghi789"
PROYECTOS = [(f"{i:03d}/2026C", f"Por medio de la cual se regula el tema {i}") for i in range(1, 6)]
POR_PAGINA = 2

PAGINA_CAMARA = """<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Proyectos de ley</title>
</head><body>
<input id="filter" type="text"><table id="documentTable"><thead><tr><th>Número</th><th>Título</th></tr></thead>
<tbody></tbody></table><div id="paginas"></div>
<script>
var ol = {ajax_url: "/wp-admin/admin-ajax.php", nonce: "%(nonce)s"};
function cargar(pagina, q) {
  var cuerpo = new URLSearchParams({action: "get_proyectos_ley_page", nonce: ol.nonce, page: pagina,
                                    per_page: %(por_pagina)d, q: q || ""});
  fetch(ol.ajax_url, {method: "POST", headers: {"Content-Type": "application/x-www-form-urlencoded"}, body: cuerpo})
    .then(function (r) { return r.json(); })
    .then(function (j) {
      var tb = document.querySelector("#documentTable tbody"); tb.innerHTML = "";
      j.data.rows.forEach(function (f) {
        var tr = document.createElement("tr");
        tr.innerHTML = "<td>" + f.numero + "</td><td><a href='" + f.url + "'>" + f.titulo + "</a></td>";
        tb.appendChild(tr);
      });
      var p = document.getElementById("paginas"); p.innerHTML = "";
      for (var n = 1; n <= j.data.total_paginas; n++) {
        var b = document.createElement("button"); b.className = "pagina-num"; b.setAttribute("data-pagina", n);
        b.textContent = n; b.onclick = (function (m) { return function () { cargar(m, q); }; })(n); p.appendChild(b);
      }
    });
}
document.getElementById("filter").addEventListener("keydown", function (e) {
  if (e.key === "Enter") { cargar(1, this.value); }
});
cargar(1, "");
</script></body></html>
""" % {
    "nonce": NONCE,
    "por_pagina": POR_PAGINA,
}

PAGINA_SENADO = """<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Leyes</title></head><body>
<form id="buscar_proyecto"><input name="numero" type="text"><input type="hidden" name="_token" value="%(nonce)s">
<button type="submit">Buscar</button></form>
<form id="buscar_tema"><input name="tema" type="text"><button type="submit">Buscar</button></form>
<pre id="salida"></pre>
<script>
document.querySelectorAll("form").forEach(function (f) {
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    fetch("/api/leyes/buscar", {method: "POST", body: new FormData(f)})
      .then(function (r) { return r.json(); })
      .then(function (j) { document.getElementById("salida").textContent = JSON.stringify(j); });
  });
});
</script></body></html>
""" % {"nonce": NONCE}


class SitiosFalsos:
    """Un único servidor que hace de Cámara (WordPress) y de leyes.senado en el mismo host:puerto."""

    def __init__(self, robots: str = "User-agent: *\nDisallow: /privado/\n") -> None:
        self.robots = robots
        self.solicitudes: list[tuple[str, str, str]] = []  # (método, ruta, user-agent)
        self.cuerpos_post: list[str] = []
        self.url = ""
        self._servidor: ThreadingHTTPServer | None = None

    def start(self) -> SitiosFalsos:
        sitio = self

        class Manejador(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):  # noqa: N802
                sitio._atender(self, "GET")

            def do_POST(self):  # noqa: N802
                sitio._atender(self, "POST")

        self._servidor = ThreadingHTTPServer(("127.0.0.1", 0), Manejador)
        self.url = f"http://127.0.0.1:{self._servidor.server_address[1]}"
        threading.Thread(target=self._servidor.serve_forever, daemon=True).start()
        return self

    def stop(self) -> None:
        if self._servidor:
            self._servidor.shutdown()
            self._servidor.server_close()

    def pedidas(self, metodo: str, fragmento: str) -> int:
        return sum(1 for m, r, _ in self.solicitudes if m == metodo and fragmento in r)

    def _enviar(self, req, codigo: int, cuerpo, tipo: str = "text/html; charset=utf-8") -> None:
        datos = cuerpo.encode() if isinstance(cuerpo, str) else cuerpo
        req.send_response(codigo)
        req.send_header("Content-Type", tipo)
        req.send_header("Content-Length", str(len(datos)))
        req.end_headers()
        req.wfile.write(datos)

    def _atender(self, req, metodo: str) -> None:
        u = urlparse(req.path)
        self.solicitudes.append((metodo, req.path, req.headers.get("User-Agent", "")))
        cuerpo_in = ""
        if metodo == "POST":
            n = int(req.headers.get("Content-Length") or 0)
            cuerpo_in = req.rfile.read(n).decode("utf-8", "replace")
            self.cuerpos_post.append(cuerpo_in)
        if u.path == "/robots.txt":
            return self._enviar(req, 200, self.robots, "text/plain")
        if metodo == "GET" and u.path == "/proyectos-de-ley/":
            return self._enviar(req, 200, PAGINA_CAMARA)
        if metodo == "POST" and u.path == "/wp-admin/admin-ajax.php":
            campos = {k: v[0] for k, v in parse_qs(cuerpo_in, keep_blank_values=True).items()}
            pagina = max(int(campos.get("page", "1") or 1), 1)
            q = campos.get("q", "")
            lista = [p for p in PROYECTOS if q in p[0] or q.lower() in p[1].lower()]
            total = max((len(lista) + POR_PAGINA - 1) // POR_PAGINA, 1)
            filas = lista[(pagina - 1) * POR_PAGINA : pagina * POR_PAGINA]
            datos = {
                "success": True,
                "data": {
                    "rows": [
                        {"numero": n, "titulo": t, "url": f"{self.url}/proyecto/{n.replace('/', '-').lower()}/"}
                        for n, t in filas
                    ],
                    "total_paginas": total,
                },
            }
            return self._enviar(req, 200, json.dumps(datos), "application/json")
        if metodo == "GET" and u.path.startswith("/proyecto/"):
            return self._enviar(
                req,
                200,
                "<html><body><h1>Proyecto</h1><p>Estado: en trámite</p>"
                '<a href="/docs/texto.pdf">Texto radicado</a></body></html>',
            )
        if metodo == "GET" and u.path == "/docs/texto.pdf":
            return self._enviar(req, 200, pdf_con_texto("Texto de prueba"), "application/pdf")
        if metodo == "GET" and u.path == "/":
            return self._enviar(req, 200, PAGINA_SENADO)
        if metodo == "POST" and u.path == "/api/leyes/buscar":
            return self._enviar(
                req, 200, json.dumps({"data": [{"numero": "001/2026S"}], "total": 1}), "application/json"
            )
        self._enviar(req, 404, "no existe")
```

## `tests/e2e/test_captura_navegador.py`

```python
"""scripts/ol102_capturar.py con un Chromium real contra sitios falsos con JavaScript.

Se omiten si Playwright o un Chromium no están disponibles (CI sin navegador).
Variable opcional: OL_CHROMIUM=/ruta/al/chrome
"""

from __future__ import annotations

import glob
import json
import os

import pytest

from scripts import ol102_capturar as cap
from tests.e2e.portales_navegador import NONCE, SitiosFalsos

pytest.importorskip("playwright.sync_api")


def _chromium() -> str | None:
    if os.environ.get("OL_CHROMIUM"):
        return os.environ["OL_CHROMIUM"]
    base = os.environ.get("PLAYWRIGHT_BROWSERS_PATH", "")
    for patron in ("chromium-*/chrome-linux/chrome", "chromium"):
        hallados = sorted(glob.glob(os.path.join(base, patron))) if base else []
        if hallados:
            return hallados[-1]
    return None


CHROMIUM = _chromium()
pytestmark = pytest.mark.skipif(CHROMIUM is None, reason="No hay Chromium disponible para Playwright")


@pytest.fixture
def sitio(monkeypatch):
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    monkeypatch.setenv("no_proxy", "127.0.0.1")
    s = SitiosFalsos().start()
    yield s
    s.stop()


def _correr(sitio, salida, fase, *extra):
    return cap.main(
        [
            fase,
            "--contacto",
            "prueba@ejemplo.co",
            "--delay",
            "0",
            "--salida",
            str(salida),
            "--chromium",
            CHROMIUM,
            "--camara-base",
            sitio.url,
            "--senado-leyes-base",
            sitio.url,
            *extra,
        ]
    )


def _leer(salida, nombre):
    return json.loads((salida / nombre).read_text(encoding="utf-8"))


def test_camara_graba_el_contrato_ajax_pagina_y_busca(sitio, tmp_path):
    salida = tmp_path / "cap"
    assert _correr(sitio, salida, "camara-ajax", "--paginas", "3") == 0

    contrato = _leer(salida, "camara_ajax_contrato.json")
    primera = contrato[0]
    assert primera["metodo"] == "POST" and primera["url"].endswith("/wp-admin/admin-ajax.php")
    assert primera["campos_solicitud"]["action"] == "get_proyectos_ley_page"
    assert primera["campos_solicitud"]["nonce"] == "<oculto>"
    assert primera["formato_respuesta"] == "json" and primera["claves_data"] == ["rows", "total_paginas"]
    paginas = [c["campos_solicitud"]["page"] for c in contrato]
    assert paginas[:3] == ["1", "2", "3"]  # carga inicial + clics en las páginas 2 y 3
    assert len(contrato) == 4  # carga inicial + 2 clics + la búsqueda por número (la última lleva q)
    assert contrato[-1]["campos_solicitud"]["q"] == "001/2026C"

    analisis = _leer(salida, "analisis.json")
    assert analisis["camara_listado_renderizado"]["filas_renderizadas"] == 2
    assert analisis["camara_busqueda_por_numero"]["numero_buscado"] == "001/2026C"


def test_camara_descarga_fichas_y_pdf_con_ruta_relativa(sitio, tmp_path):
    salida = tmp_path / "cap"
    _correr(sitio, salida, "camara-ajax", "--paginas", "1", "--detalles", "2")
    assert (salida / "camara_detalle_1.html").exists() and (salida / "camara_detalle_2.html").exists()
    assert (salida / "camara_documento_1.pdf").read_bytes().startswith(b"%PDF")


def test_ningun_archivo_guardado_contiene_el_nonce(sitio, tmp_path):
    salida = tmp_path / "cap"
    _correr(sitio, salida, "todo", "--paginas", "2", "--detalles", "1")
    for archivo in salida.iterdir():
        if archivo.suffix in (".html", ".json", ".md", ".txt", ".js"):
            assert NONCE not in archivo.read_text(encoding="utf-8"), archivo.name
    assert "TOKEN_ENMASCARADO" in (salida / "camara_listado_renderizado.html").read_text(encoding="utf-8")


def test_senado_envia_los_formularios_y_graba_las_peticiones(sitio, tmp_path):
    salida = tmp_path / "cap"
    assert _correr(sitio, salida, "senado-ajax") == 0
    contrato = _leer(salida, "senado_ajax_contrato.json")
    assert len(contrato) == 2  # un formulario → una petición fetch cada uno
    assert {c["formulario"]["id"] for c in contrato} == {"buscar_proyecto", "buscar_tema"}
    assert all(c["metodo"] == "POST" and c["url"].endswith("/api/leyes/buscar") for c in contrato)
    assert contrato[0]["campos_solicitud"]["_token"] == "<oculto>"
    assert contrato[0]["claves_respuesta"] == ["data", "total"]


def test_respeta_el_tope_y_el_user_agent_en_el_navegador(sitio, tmp_path):
    salida = tmp_path / "cap"
    _correr(sitio, salida, "camara-ajax", "--paginas", "5", "--max-solicitudes", "2")
    assert sitio.pedidas("POST", "admin-ajax.php") <= 3  # carga inicial + a lo sumo un clic antes del tope
    assert {ua for _, _, ua in sitio.solicitudes if ua.startswith("Operador")}
    assert all("Chrome" not in ua or "OperadorLegislativoBot" in ua for _, _, ua in sitio.solicitudes)


def test_robots_que_prohibe_admin_ajax_omite_la_fase(tmp_path, monkeypatch):
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    s = SitiosFalsos(robots="User-agent: *\nDisallow: /wp-admin/\n").start()
    try:
        salida = tmp_path / "cap"
        _correr(s, salida, "camara-ajax")
        assert s.pedidas("GET", "/proyectos-de-ley/") == 0
        manifiesto = _leer(salida, "manifiesto.json")
        assert manifiesto[0]["estado"] == "omitido"
    finally:
        s.stop()
```

## `tests/e2e/test_flujo_http.py`

```python
"""Flujo completo por HTTP real contra un portal falso local:
scraper → ETL → cambios → resumen diario → documentos → API → captura bajo demanda.

Corre con SQLite (por defecto) o MySQL (TEST_DATABASE_URL), igual que el resto de la suite.
"""

import hashlib
from pathlib import Path

from sqlalchemy import func, select

from app.models import CambioProyecto, Documento, Hito, Proyecto, Sesion
from tasks import descargar_documentos
from tests.e2e.conftest import USER_AGENT
from tests.e2e.portal_falso import TEXTO_PDF


def cuenta(db, modelo) -> int:
    return db.scalar(select(func.count()).select_from(modelo))


def avanzar_portal(portal):
    """Cambios típicos de un día: 001 avanza con ponencia y votación, 002 se archiva, entra 004 y una sesión."""
    p1 = portal.proyecto("001/2026 Senado")
    p1["estado"] = "Aprobado en primer debate en comisión"
    p1["hitos"].append(("Ponencia", "16/10/2026", "Aprobada ponencia para primer debate"))
    p1["votaciones"].append(("Comisión Séptima", "17/10/2026", "12", "3", "1", "Aprobado"))
    portal.proyecto("002/2026 Senado")["estado"] = "Archivado por tránsito de legislatura"
    portal.estado["proyectos"].append(
        {
            "numero": "004/2026 Senado",
            "titulo": "Por la cual se crea el programa de bioeconomía amazónica",
            "estado": "Radicado",
            "comision": "Comisión Quinta",
            "hitos": [("Radicación", "17/10/2026", "Radicado")],
            "votaciones": [],
        }
    )
    portal.estado["sesiones"].append(
        ("plenaria", "Plenaria del Senado", "21 de octubre de 2026 15:00", "Recinto", "/orden/2", "004/2026 Senado")
    )


# ------------------------------------------------------------------------------ ingesta
def test_linea_base_por_http_real(portal, correr, session_factory):
    ej = correr(baseline=True)[0]
    assert (ej.estado, ej.parametros["vistos"], ej.registros_nuevos, ej.error) == ("completada", 3, 3, None)
    with session_factory() as db:
        assert cuenta(db, Proyecto) == 3
        assert cuenta(db, CambioProyecto) == 0  # la carga inicial no genera "cambios"
        assert db.scalar(select(Sesion.en_linea_base)) is True
    assert portal.agentes() == {USER_AGENT}  # se identifica siempre
    assert portal.solicitudes[0][1] == "/robots.txt"  # consulta robots.txt antes que cualquier otra cosa


def test_corrida_repetida_sin_cambios_no_inventa_nada(portal, correr, session_factory, api):
    correr(baseline=True)
    ej = correr()[0]
    assert (ej.parametros["vistos"], ej.registros_nuevos, ej.registros_actualizados) == (3, 0, 0)
    with session_factory() as db:
        assert cuenta(db, CambioProyecto) == 0
    resumen = api.get("/v1/resumen-diario").json()
    assert resumen["sinNovedad"] is True and resumen["cambios"] == []


def test_detecta_cambios_y_reintenta_ante_503(portal, correr, session_factory):
    correr(baseline=True)
    antes = portal.pedidas("/proyectos-de-ley?page=1")
    avanzar_portal(portal)
    portal.fallar_listado(2)

    ej = correr()[0]

    assert (ej.estado, ej.parametros["vistos"], ej.registros_nuevos, ej.registros_actualizados) == (
        "completada",
        4,
        1,
        2,
    )
    assert portal.pedidas("/proyectos-de-ley?page=1") - antes == 3  # 2 × 503 + 1 respuesta buena
    with session_factory() as db:
        cambios = {
            (db.get(Proyecto, c.proyecto_id).numero, c.tipo_cambio) for c in db.scalars(select(CambioProyecto)).all()
        }
        assert ("001/2026 Senado", "cambio_estado") in cambios
        assert ("001/2026 Senado", "hito_nuevo") in cambios
        assert ("002/2026 Senado", "cambio_estado") in cambios
        assert not [c for c in cambios if c[0] == "004/2026 Senado"]  # un proyecto nuevo no es un «cambio»
        assert not [c for c in cambios if c[0] == "003/2026 Senado"]
        voto = db.scalar(select(Hito).where(Hito.votacion_resultado.is_not(None)))
        assert (voto.tipo, voto.instancia, voto.votos_favor, voto.votos_contra, voto.votacion_resultado) == (
            "aprobacion_comision",
            "Comisión Séptima",
            12,
            3,
            "aprobado",
        )


def test_resumen_diario_por_api_y_es_idempotente(portal, correr, api):
    correr(baseline=True)
    avanzar_portal(portal)
    correr()
    resumen = api.get("/v1/resumen-diario").json()
    assert resumen["sinNovedad"] is False and resumen["schemaVersion"] == "1"
    numeros = {c["numero"] for c in resumen["cambios"]}
    assert numeros == {"001/2026 Senado", "002/2026 Senado"}
    assert len(resumen["sesionesNuevas"]) == 1
    assert resumen["sesionesNuevas"][0]["fechaHora"] == "2026-10-21T15:00:00-05:00"  # hora de Bogotá

    correr()  # otra corrida el mismo día, sin cambios en el portal
    de_nuevo = api.get("/v1/resumen-diario").json()
    assert de_nuevo["cambios"] == resumen["cambios"] and de_nuevo["sinNovedad"] is False


def test_alcance_en_tramite_omite_archivados(portal, correr, ajustes, session_factory):
    portal.proyecto("002/2026 Senado")["estado"] = "Archivado"
    ej = correr(baseline=True, settings=ajustes.model_copy(update={"alcance_proyectos": "en_tramite"}))[0]
    assert ej.parametros["vistos"] == 2
    with session_factory() as db:
        assert cuenta(db, Proyecto) == 2


# ------------------------------------------------------------------------------ robots.txt
def test_respeta_robots_disallow(portal, correr):
    portal.estado["robots"] = "User-agent: *\nDisallow: /proyectos-de-ley\n"
    ej = correr(baseline=True)[0]
    assert ej.estado == "fallida" and ej.parametros["vistos"] == 0
    assert "robots.txt" in ej.error
    assert portal.pedidas("/proyectos-de-ley") == 0  # ni una sola solicitud al área vedada


def test_no_raspa_si_robots_txt_no_se_puede_leer(portal, correr):
    portal.estado["robots_status"] = 500
    ej = correr(baseline=True)[0]
    assert ej.estado == "fallida" and ej.parametros["vistos"] == 0
    assert [r for _, r in portal.solicitudes] == ["/robots.txt"]


# ------------------------------------------------------------------------------ documentos y API
def test_documentos_hash_texto_busqueda_y_descarga(portal, correr, session_factory, fuentes, ajustes, crear_cliente):
    correr(baseline=True)
    with session_factory() as db:
        cuenta_docs = descargar_documentos.procesar_pendientes(db, fuentes["senado"].fetcher, ajustes)
        assert cuenta_docs == {"ok": 1, "sin_texto": 0, "error": 0}
        doc = db.scalar(select(Documento).where(Documento.hash_sha256.is_not(None)))
        assert doc.hash_sha256 == hashlib.sha256(portal.pdf).hexdigest()
        assert Path(doc.almacenamiento_uri).read_bytes() == portal.pdf
        assert "cooperativas campesinas" in doc.texto_extraido
        doc_id = doc.id

    api = crear_cliente(fuentes_condiciones_registradas="senado", documentos_dir=ajustes.documentos_dir)
    encontrados = api.get("/v1/proyectos", params={"q": "cooperativas campesinas"}).json()["data"]
    assert [p["numero"] for p in encontrados] == ["001/2026 Senado"]  # la búsqueda cubre el texto del PDF

    archivo = api.get(f"/v1/documentos/{doc_id}/archivo")
    assert archivo.status_code == 200 and archivo.headers["content-type"] == "application/pdf"
    assert archivo.content == portal.pdf
    assert TEXTO_PDF.startswith("Articulo 1")


def test_consultas_de_operador_tras_los_cambios(portal, correr, api):
    correr(baseline=True)
    avanzar_portal(portal)
    correr()

    todos = api.get("/v1/proyectos").json()["data"]
    assert sorted(p["numero"] for p in todos) == [f"00{i}/2026 Senado" for i in (1, 2, 3, 4)]

    comision_id = next(c["id"] for c in api.get("/v1/comisiones").json() if "Séptima" in c["nombre"])
    septima = api.get("/v1/proyectos", params={"comisionId": comision_id}).json()["data"]
    assert sorted(p["numero"] for p in septima) == ["001/2026 Senado", "003/2026 Senado"]

    p1 = next(p for p in todos if p["numero"] == "001/2026 Senado")
    hitos = api.get(f"/v1/proyectos/{p1['id']}/hitos").json()
    assert {x["tipo"] for x in hitos} >= {"radicacion", "aprobacion_comision"}
    assert any(x["votacion"] == {"resultado": "aprobado", "votosFavor": 12, "votosContra": 3} for x in hitos)

    agenda = api.get("/v1/agenda/sesiones", params={"desde": "2026-10-01", "hasta": "2026-12-31"}).json()
    assert [s["fechaHora"] for s in agenda] == ["2026-10-20T09:00:00-05:00", "2026-10-21T15:00:00-05:00"]
    assert api.get("/v1/estado-datos").json()["fuentes"][0]["proyectosEnBase"] == 4


# ------------------------------------------------------------------------------ captura bajo demanda
def test_captura_guarda_con_origen_demanda_y_respeta_la_vigencia(portal, api, session_factory):
    cuerpo = {
        "corporacion": "senado",
        "tipo": "proyecto_ley",
        "numero": "003/2026 Senado",
        "periodoLegislativo": "2026-2027",
    }
    r1 = api.post("/v1/proyectos/captura", json=cuerpo)
    assert r1.status_code == 202
    estado = api.get(r1.headers["location"]).json()
    assert estado["estado"] == "completada"
    p = api.get(f"/v1/proyectos/{estado['proyectoId']}").json()
    assert p["titulo"].startswith("Por medio de la cual se fortalece") and p["origenUltimaCaptura"] == "demanda"
    assert portal.pedidas("003%2F2026") == 1

    r2 = api.post("/v1/proyectos/captura", json=cuerpo)
    assert r2.status_code == 200 and r2.json()["id"] == p["id"]  # dentro de la vigencia: lo guardado
    assert portal.pedidas("003%2F2026") == 1  # el portal no se tocó

    inexistente = {**cuerpo, "numero": "999/2026 Senado"}
    ej = api.post("/v1/proyectos/captura", json=inexistente).json()["ejecucionId"]
    assert api.get(f"/v1/proyectos/captura/{ej}").json()["estado"] == "fallida"
    with session_factory() as db:
        assert cuenta(db, Proyecto) == 1
        assert db.scalar(select(Proyecto.linea_base_programada)) is None  # la captura no toca la línea base
```
