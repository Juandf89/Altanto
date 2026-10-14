# HANDOFF — Operador Legislativo — 14 de octubre de 2026 (cierre, «d»)

**Reemplaza** las partes del VPS de los handoffs 14b y 14c. **Para retomar: leer este documento y `DISENO-NODE-HOSTINGER-v0.1.md`.**

## 1. Qué cambió hoy

| Hecho | Detalle |
| --- | --- |
| La cuenta de Hostinger **no tiene VPS** | Plan Business compartido (5 sitios, vence 2027-08-04). Medido en hPanel el 14-oct |
| La base del plan es **MariaDB 11.8.9**, no MySQL | `version` = `11.8.9-MariaDB-log` en phpMyAdmin. Los proyectos anteriores no lo habían medido |
| **D14-7:** la beta va como app Node.js del hosting compartido | El backend Python (`backend/`) pasa a ser la especificación; `backend/deploy/` es obsoleto |
| Decisiones 1 a 4 del diseño confirmadas por el Product Lead | Ver `DISENO-NODE-HOSTINGER-v0.1.md` §4 (la 5, cómo se programa la corrida diaria, sigue abierta) |
| **Port parcial a Node en `servidor/`** | Commit `8810810`. Ver sección 2 |

## 2. Estado de `servidor/` (Node 24, Express 4, mysql2, cheerio)

| Pieza | Estado |
| --- | --- |
| Esquema `esquema/ola1.mariadb.sql` (12 tablas de la Ola 1) y gemelo SQLite para pruebas | 🟢 **cargado con éxito en MariaDB 11.8.9** (14-oct noche): importado por phpMyAdmin en la base de prueba `…_ol_prueba` (13 consultas, 13 tablas, 3 índices FULLTEXT, CHECK de sesión e hito y las 3 columnas JSON como `longtext` con `json_valid`). **Pruebas de datos hechas a mano por phpMyAdmin (14-oct noche, filas `zz-…` ya borradas):** `MATCH … AGAINST` en modo booleano con prefijo (`+ley*` encuentra «leyes»), en título y en el texto de documentos, insensible a mayúsculas; igualdad sin tildes (`utf8mb4_unicode_ci`); `JSON_VALUE` y `JSON_VALID` sobre `longtext`; orden con nulos al final; `innodb_ft_min_token_size` = 3. Las 12 comprobaciones dieron lo esperado. **Sin probar:** el rechazo de duplicados y de JSON inválido por la base, y la app/`npm test` contra MariaDB |
| Capa de datos (`conexion.mjs` copiado de `server_grafos`, `datos/*`, `base_datos.mjs`, `migrar.mjs`) | 🟡 escrita; solo probada con SQLite |
| ETL, resumen diario, captura bajo demanda, rutas `/v1`, límite por IP y caché en memoria | 🟢 probados sobre SQLite (actualización 14-oct noche: 76 pruebas pasan) |
| Raspador (`fetcher`, `portal`, YAML placeholders) | 🟡 fetcher y validadores probados; el parseo de HTML **no**; selectores siguen `verificado: false` |
| Tareas (`programada`, `anonimizar`, `alerta_interna`) y `/interno/tareas/:nombre` | 🟢 probadas sobre SQLite; el endpoint está apagado salvo que exista `OL_TOKEN_TAREAS` |
| Pruebas | **76 pasan** (`npm test` dentro de `servidor/`): esquema, calendario, mapeo, caché, límite, configuración, fetcher, raspador (HTML sintético), ETL, API por HTTP real, captura, tareas, alertas y anonimización. Arranque verificado: `app.mjs` levanta con SQLite, `/health` responde, y con `OL_ENTORNO=prod` sin `OL_MYSQL_*` se niega a arrancar. Las pruebas encontraron un fallo real (el registro de eventos perdía el prefijo `/v1`), ya corregido |

**Cambios frente al backend Python, para aprobar:**
- No existe `GET /v1/documentos/{id}/archivo`: el disco del hosting no persiste y los documentos no se guardan como archivo (decisión 2). `urlDescarga` es siempre `null`.
- `/interno/tareas/:nombre` (token) para que un Cron Job de hPanel dispare las tareas con `curl`. No es una ruta `/admin`.
- El registro de eventos guarda solo las llamadas a `/v1`, no las páginas estáticas.
- Sin columnas generadas: `url_hash`, `instancia_clave` y `comision_clave` las escribe la aplicación. Colación `utf8mb4_unicode_ci`.
- La IP del visitante se toma de `X-Forwarded-For` descartando `OL_PROXY_SALTOS` (por defecto 1) direcciones de la derecha. **Sin medir** detrás de la CDN de Hostinger.

## 3. Qué sigue (en orden)

1. ~~Pruebas de ETL, API, captura y tareas~~ — **hechas el 14-oct (noche)**: 76 pasan.
2. ~~Base MariaDB de prueba~~ — **creada** (`…_ol_prueba`, usuario `…_Datalexlab`, bajo el sitio `datalexlab.com`) y esquema cargado. Falta: probar inserciones y `MATCH … AGAINST` reales, y correr `npm test` / la app contra ella (exige Remote MySQL o ejecutarlo dentro del hosting).
3. ~~Verificar Cron Jobs, Node y carpeta del repo~~ — **hecho** (ver `DISENO-NODE-HOSTINGER-v0.1.md` §5): Cron Jobs Custom disponibles, Node **22.x**, carpeta raíz configurable, cupo de apps 2/5. **Decisión 5 confirmada** (cron con `curl`). Falta medir la zona horaria y el tope de tiempo del cron, y crearlo cuando exista la app.
4. Primera captura real de portales (OL-102) desde el hosting: puede bloquear la IP de un hosting compartido.
5. Pasar la web compilada (`web/`) a `servidor/public/` con un script y probar el flujo completo.
6. Ajustar SRS v0.5 y plan v0.2 (infraestructura), reescribir los textos legales (sin VPS, Redis ni logs de nginx; ubicación del centro de datos del hosting y retención de copias por confirmar con Hostinger).
7. Preguntar a Hostinger: ubicación del centro de datos del hosting compartido y posición de la IP del visitante tras su CDN.

## 4. Pendientes que siguen abiertos de los handoffs anteriores

Vigencia de la captura y OQ-27 (24 h provisional), columnas añadidas en `sesion`, rutas fuera del contrato 0.2.0 (`/comisiones`, `/estado-datos`), H-31 (límites por IP), revisión del abogado de los borradores legales (28-oct), acuerdo de tratamiento de datos de Hostinger, OL-102, textos legales. Ver 14b y 14c.

## 5. Cómo retomar

1. `git pull` en `C:\Users\DELL\Desktop\operador legislativo`.
2. En `servidor/`: `npm install` (el `node_modules` de esta sesión estaba enlazado a una carpeta temporal y no viaja) y `npm test`: deben pasar 76.
3. Seguir con el punto 3.2 (base MariaDB de prueba en el hosting).

## 6. Qué no se verificó

- Nada de `servidor/` corrió contra MariaDB ni en el hosting. `app.mjs` solo arrancó en local con SQLite.
- La compatibilidad del esquema con MariaDB 11.8 (JSON como alias de texto, `FULLTEXT` con InnoDB, CHECK) es lectura de documentación, no prueba.
- Los textos legales siguen describiendo un VPS.
