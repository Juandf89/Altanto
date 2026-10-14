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
