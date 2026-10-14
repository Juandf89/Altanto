# HANDOFF — Operador Legislativo — 14 de octubre de 2026 (tarde, «b»)

**Reemplaza** el aviso de reconciliación del `HANDOFF-…-2026-10-14.md`. Continúa del HANDOFF 13-oct (D13-12 a D13-24).
Instrucción del Product Lead (14-oct, 11:05): *usar su VPS de Hostinger con MySQL (sin Docker) y el subdominio de datalexlab para la beta*.

## 1. Qué quedó hecho

| Pieza | Estado | Verificado con |
| --- | --- | --- |
| Backend sobre `esquema_datos.sql` v0.3 (MySQL 8.0; ORM de las 12 tablas de la Ola 1) y `openapi.yaml` 0.2.0 | 🟢 código · 🔴 MySQL real sin probar | 129 pruebas pasan + 4 omitidas (`tests/test_mysql.py`, exigen MySQL); cobertura 92 %; black y flake8 limpios; e2e HTTP con portal falso |
| Migraciones Alembic (0001 ejecuta el SQL del Product Lead; 0002 añade 2 columnas a `sesion`) | 🟡 | upgrade/downgrade/upgrade en SQLite; en MySQL nunca |
| Captura por número asíncrona (200 vigente / 202 + Location), línea base, resumen diario, festivos, anonimización de IP a 30 días | 🟢 | pruebas sobre SQLite |
| Despliegue sin Docker: systemd (API + 3 timers), `crear_base.sql`, Caddyfile y nginx.conf, `INSTALACION_VPS.md`, `actualizar.sh`, `desplegar_web.sh` | 🔴 | **nada se ejecutó**; solo revisión de lectura |
| CI (GitHub Actions con servicio `mysql:8.0`) | 🟡 | no se ha corrido en GitHub |
| Web migrada al contrato 0.2.0 (tipos camelCase, uuid, `{data,meta}`, captura asíncrona con sondeo, hitos/documentos, comisiones, estado de datos, export JSON) | 🟢 | lint, tipos, 38 pruebas y build limpios; humo manual de `/v1/proyectos`, `/v1/comisiones`, `/v1/estado-datos` contra el servidor de demostración |
| Eliminados: Dockerfile, docker-compose, `.dockerignore`, `test_postgres.py` | — | — |

## 2. Desviaciones y puntos para decidir (todos del Product Lead)

1. **Vigencia de la captura vs. OQ-27.** D13-12 (aplicada: dentro del umbral se devuelve lo guardado; fuera, se vuelve a pedir al portal y se guarda) contradice tu respuesta anterior «caché aparte, nunca pisa lo cargado». Confirma cuál rige. La captura por demanda **nunca** toca `linea_base_programada` en ningún caso.
2. **Umbral de vigencia:** `CAPTURA_VIGENCIA_HORAS=24` es un valor provisional mío; el tuyo está pendiente.
3. **Esquema:** 2 columnas añadidas en `sesion` (`en_linea_base`, `incluida_en_resumen`, migración 0002). Pide tu aprobación o rediseño.
4. **Rutas fuera del contrato 0.2.0:** `GET /comisiones`, `GET /estado-datos`, `GET /documentos/{id}/archivo` (la web las usa). Pendiente de aprobación; si no se aprueban, hay que retirarlas del backend y de la web.
5. **Exportación y descarga de documentos:** quedan en 403 hasta que `FUENTES_CONDICIONES_REGISTRADAS` liste la fuente (D13-16: condiciones de reutilización por fuente). La demo las habilita solo para ver la interfaz.
6. **Heurísticas provisionales** en `app/mapeo.py` (texto del portal → enumerados del esquema): `estado → estado_actual`, `estado_codigo → etapa`, tipos de hito/documento/comisión. No hay evidencia real hasta OL-102.
7. **Datos que no se guardan:** hitos y votaciones sin fecha; abstenciones (D13-20 solo modela a favor/en contra).
8. **Un proyecto nuevo tras la línea base no cuenta como «cambio»** en el resumen diario (la primera corrida es línea base y no genera cambios).
9. **Huecos del contrato:** no hay ruta para el historial de cambios (RF-CON-04); el filtro `numero` es «contiene»; la captura «por número» exige 4 campos (corporación, tipo, número, periodo); si el periodo del portal difiere del pedido, se guarda el del portal.
10. **Festivos:** `app/festivos.py` los calcula por regla (Ley Emiliani + Pascua) y **no está verificado contra el calendario oficial**. Coincide con la lista 2026 que usé en prueba. `DIAS_SIN_CORRIDA_EXTRA` permite agregar fechas.
11. **Sin vistas en la web** para el resumen diario ni el historial de cambios.
12. Pendientes tuyos que siguen abiertos: H-31 (valores de límite por IP), roles, OQ-06/24/25/18, definición de «en trámite», textos legales (28-oct), servidor web (Caddy o nginx).

## 3. Lo que NO se probó (importante)

- **MySQL real**: ningún SQL, FULLTEXT en modo booleano, columnas generadas, JSON ni la migración 0001 han corrido en MySQL. `tests/test_mysql.py` existe pero **nunca se ha ejecutado**. El comportamiento de la búsqueda de texto puede diferir de SQLite.
- **El VPS**: unidades systemd, timers (`OnCalendar` en America/Bogota), Redis como servicio, Caddyfile, nginx.conf, certificado Let's Encrypt. Requiere el DNS de `congreso.datalexlab.com` apuntando al VPS.
- **H-45:** hay que verificar que el MySQL del VPS sea **MySQL ≥ 8.0.13** y no MariaDB (el esquema usa índices funcionales/columnas generadas). Paso 0 de `INSTALACION_VPS.md`.
- **Portales reales:** los selectores YAML siguen siendo placeholders (`verificado: false`). Sin OL-102 la ingesta real no funciona. Con `APP_ENV=prod` esas fuentes quedan deshabilitadas.
- **Web:** la auditoría axe-core (0 violaciones el día 14) se hizo sobre las pantallas **antes** de migrar al contrato 0.2.0; no se repitió. Tampoco se revisó con lector de pantalla ni en Safari/Firefox.
- No hay prueba de carga.

## 4. Lo que sigue (en orden)

1. **Tú:** DNS de `congreso.datalexlab.com`; verificar MySQL ≥ 8.0.13 (H-45); decidir servidor web.
2. **Tú:** correr OL-102 desde tu red: `python -m scripts.ol102_capturar todo --simular`, luego `todo --contacto <correo>`; adjuntar el `.tar.gz`.
3. **Tú:** responder los puntos 1–5 de la sección 2 (sobre todo vigencia/OQ-27 y rutas extra).
4. Instalar en el VPS siguiendo `deploy/INSTALACION_VPS.md` y correr `TEST_DATABASE_URL=… pytest` contra una base desechable: es la primera vez que se ejercitan MySQL y el despliegue; espera correcciones.
5. Con las capturas reales: reescribir scrapers/YAML y pruebas, revisar `mapeo.py`, `verificado: true`.
6. Repetir axe sobre la web migrada; textos legales definitivos antes del 28-oct; valores de H-31.

## 5. Archivos de esta fecha en el Project

- `claude/CODIGO-BACKEND-OPERADOR-LEGISLATIVO-2026-10-14b.md` — backend vigente (MySQL, sin Docker).
- `claude/CODIGO-WEB-OPERADOR-LEGISLATIVO-2026-10-14b.md` — web vigente (contrato 0.2.0).
- Los `…-2026-10-14.md` de código (PostgreSQL/Docker y web anterior) quedan **obsoletos**.
