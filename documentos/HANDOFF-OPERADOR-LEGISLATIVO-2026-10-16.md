# HANDOFF — Operador Legislativo — 16 de octubre de 2026

**Para retomar: leer este documento y luego el del 15-oct y `DISENO-NODE-HOSTINGER-v0.1.md`.** Este cierra los puntos 2 y 3 del handoff del 15-oct (base de producción y primer despliegue).

## 1. Qué se hizo hoy

| Hecho | Resultado |
| --- | --- |
| Commit y push del handoff del 15-oct; se borró la copia suelta del mock-up de la raíz | `main` en `322f741` |
| Rama `deploy` creada en GitHub desde `main` | Hostinger despliega desde ahí; un push a `main` no despliega |
| **Base de producción** creada por el Product Lead en hPanel (bajo el sitio `datalexlab.com`) | `u129464025_ol_beta`, usuario `u129464025_ol_beta_usr`. El esquema lo aplica la app al arrancar |
| **App Node creada** en hPanel con el dominio temporal `lightslategrey-caribou-691949.hostingersite.com` | Repositorio `congreso`, rama `deploy`, carpeta raíz `servidor`, Express, Node 22.x |
| Primer despliegue | 🟢 **`/health` responde `{"status":"ok","db":true,"cache":true}`** y `/v1/estado-datos` lee la base real (0 proyectos). Socket de `lsnode` en uso |

## 2. Cómo se llegó (útil si vuelve a fallar)

| Síntoma en el registro de ejecución | Causa | Arreglo |
| --- | --- | --- |
| `503` y `SIN_CONFIG_MYSQL` | Faltaba `OL_MYSQL_DATABASE` en las variables | Se agregó y se redesplegó |
| `ER_ACCESS_DENIED_ERROR · conexión desde '::1', con contraseña: YES` | Contraseña equivocada (el servidor es `localhost`, que sí era el correcto) | Se cambió la contraseña del usuario y se actualizó `OL_MYSQL_PASSWORD` |
| Arranque: `[arranque] escuchando en …sock` | Todo correcto | — |

Cambios de código de esta sesión (en `main` y `deploy`): el arranque imprime **qué nombres** de `OL_MYSQL_*` faltan (`8122be8`) y un resumen seguro del error de la base, sin usuario, servidor ni clave (`9f572fd`). 77 pruebas pasan.

## 3. Estado de producción

- La app **solo sirve la API**: `servidor/public/` está vacío (la web no se ha copiado). La raíz `/` responde 404.
- **Las fuentes de los portales están deshabilitadas** (`verificado=false` en producción): la captura bajo demanda responde 503 y no hay corrida programada que cargar. Hace falta la evidencia de OL-102.
- Dominio: aún el temporal. Falta conectar `congreso.datalexlab.com`.
- Variables fijadas: `OL_ENTORNO`, `OL_MYSQL_HOST` (`localhost`, confirmado), `_USER`, `_DATABASE`, `_PASSWORD`, `OL_TOKEN_TAREAS`. Las credenciales no están en el chat ni en el repositorio.
- Observación: el bloque «Database → Connect a database» del panel de la app solo ofrece Supabase y MongoDB Atlas; **no hace falta** para MySQL.

## 4. Qué sigue (en orden)

| # | Qué | Quién |
| --- | --- | --- |
| 1 | Conectar `congreso.datalexlab.com` a la app (hPanel; DNS y certificado). Luego, `/health` en ese dominio | Product Lead; Claude comprueba |
| 2 | **Primera captura real de los portales (OL-102)** desde el hosting, con `scripts` del backend Python o una prueba equivalente: puede bloquear la IP del hosting. Con la evidencia, reescribir selectores YAML y `verificado: true` | Product Lead y Claude |
| 3 | Pasar la web compilada (`web/`) a `servidor/public/` con un script y desplegarla | Claude |
| 4 | Medir zona horaria y tope de tiempo del Cron Job y crearlo (`curl` a `/interno/tareas/programada` con `OL_TOKEN_TAREAS`, ya confirmado) | Product Lead |
| 5 | Preguntar a Hostinger: ubicación del centro de datos del hosting compartido y posición de la IP del visitante tras la CDN (`OL_PROXY_SALTOS`) | Product Lead |
| 6 | Reescribir los textos legales (sin VPS, Redis ni nginx) y ajustar SRS v0.5 y plan v0.2; revisión del abogado el 28-oct | Claude; abogado |

Hitos: **21-oct** revisión de avance; **28-oct** congelamiento de alcance y revisión de los textos legales; **30-oct** último día hábil; **2-nov** apertura de la beta (lunes festivo).

## 5. Qué NO está verificado

- Que la app aguante bajo carga o varias solicitudes simultáneas en el hosting.
- El límite por IP detrás de la CDN y `OL_PROXY_SALTOS`.
- Cron Jobs (zona horaria, tope de tiempo, si `node` está en el PATH; el plan usa `curl`).
- El parseo de HTML real de los portales (solo HTML sintético).
- El aviso `ExperimentalWarning: SQLite` aparece en producción porque `conexion.mjs` importa `node:sqlite` aunque no se use; es inocuo, pero conviene cargarlo solo cuando haga falta.

## 6. Actualización de la tarde del 16-oct: dominio, web y despliegue

| Hecho | Resultado |
| --- | --- |
| Web compilada en `servidor/public/` (29 archivos, 876 KB) con `herramientas/copiar_web.mjs`; `npm run demo` siembra datos ficticios locales | Commit `acee59c`, empujado a `main` y a `deploy` |
| Dominio: la app pasó a `congreso.datalexlab.com`. **El DNS de `datalexlab.com` NO está en Hostinger** (servidores de nombres `registrar-servers.com`, es decir Namecheap), así que hPanel no pudo crear el registro | El Product Lead agregó en su proveedor un registro **`A`: `congreso` → `82.197.83.149`** (TTL 300), el que pide el asistente de hPanel. **No** se cambiaron los servidores de nombres |
| Verificación (con la IP forzada, porque el DNS del equipo aún tenía la respuesta negativa en caché) | 🟢 `https://congreso.datalexlab.com/health` → 200 `ok`, `db:true`; `/v1/estado-datos` → lee la base de producción; `/` y `/agenda` → 200 (web y rutas del cliente); certificado HTTPS válido |

**Advertencia de operación:** el asistente de hPanel («Connect domain») ofrece por defecto «Connect via Nameservers». **No usarlo**: movería todo el DNS de `datalexlab.com` (correo, `api`, `api-latio`) a Hostinger. El registro se agrega solo con `A` en el proveedor actual.

**Para publicar un cambio de la web:** `node herramientas/copiar_web.mjs` (requiere `npm install` en `web/`), commitear `servidor/public` y `git push origin main:deploy`.

**Qué sigue** (actualiza la sección 4): ya no hacen falta los puntos 1 y 3. Quedan: OL-102 (primera captura real de los portales, selectores `verificado: true`), Cron Job con `curl` a `/interno/tareas/programada`, preguntas a Hostinger (centro de datos y IP tras la CDN), y reescribir textos legales, SRS y plan. Una observación de la web a revisar: en la agenda salen fechas como «Sábado, 17 De Octubre De 2026» (mayúsculas en «De»).
