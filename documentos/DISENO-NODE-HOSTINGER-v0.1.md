# Diseño del cambio a Node.js en el hosting compartido de Hostinger (v0.1)

**Fecha:** 14 de octubre de 2026 · **Estado:** decisiones 1 a 4 confirmadas el 14-oct; falta la 5 y las verificaciones de la sección 5 · **Sustituye** la decisión D13-21 (MySQL en un VPS sin Docker) y D14-4 (Python en el VPS)

## 1. Qué pasó

El Product Lead decidió alojar la beta como aplicación **Node.js del hosting compartido**, como `api.datalexlab.com`, porque su plan no incluye VPS. Lo comprobé en hPanel el 14-oct (solo lectura):

| Dato medido | Valor | Fuente |
| --- | --- | --- |
| Productos de la cuenta | 5 sitios web en un plan **Business** que vence el 4-ago-2027; **ningún VPS** | hPanel → Home y VPS |
| Base de datos del plan | **MariaDB 11.8.9** (`version` = `11.8.9-MariaDB-log`), InnoDB, `utf8mb4_uca1400_ai_ci` | phpMyAdmin → Variables |
| Bases existentes | una (`…_datalexs_free`, ~200 MB, la del bot de SECOP); crear otra es posible desde hPanel → Databases | hPanel |

**No es MySQL.** H-45 («verificar que no sea MariaDB») se cumplió en el sentido malo: es MariaDB. El esquema v0.3 se escribió y probó para MySQL 8.0.

## 2. Restricciones del hosting (de las notas del proyecto CLM; sin reconfirmar hoy)

- Sin acceso root, sin Docker, sin `systemd`, sin Redis propio, puertos fijos del proveedor.
- Node.js Web App bajo `lsnode`: un proceso, `listen()` sin guarda «is-main», Node 24.x fijado.
- **El disco no es persistente**: cada despliegue crea `hbuilds/versions/<id>`; lo que la app escribe se puede perder.
- Hostinger despliega **solo la carpeta raíz de la app**: el código no puede leer `../` ni otras carpetas del repositorio.
- Delante hay una CDN (`hcdn`) que cachea GET repetidos y oculta la IP real del visitante (medido el 13-oct: la última posición de `X-Forwarded-For` no es la IP del visitante). **Afecta el límite por IP (RF-AUT-02) y la política de datos.**

## 3. Cómo se traduce cada pieza del backend

| Hoy (Python en VPS) | En el hosting compartido (propuesta) | Riesgo |
| --- | --- | --- |
| FastAPI + SQLAlchemy | Node 24, **Express** + `mysql2` (compatible con MariaDB), JavaScript ESM como los otros repos | Reescritura completa (~2.000 líneas de aplicación, el raspador y 123 pruebas) |
| MySQL 8.0 | **MariaDB 11.8** del plan: nueva base `congreso` | Hay que adaptar el esquema y probarlo (4.1) |
| Redis (límite por IP; cierre de capturas simultáneas) | **En memoria del proceso** (un solo proceso) o una tabla en la base | Se reinicia con cada despliegue; la IP no es fiable detrás de la CDN (2) |
| Timers systemd (corrida programada, documentos, anonimización) | **Cron Jobs de hPanel** que llaman un endpoint protegido o ejecutan un script | **No verificado** que el plan los permita ni cómo (5) |
| BeautifulSoup + lxml | `cheerio` | Selectores YAML siguen sin verificar (OL-102) |
| Documentos descargados a `/var/lib/…` | **No guardar el archivo**: guardar `url_origen`, hash y texto extraído en la base; la descarga de archivos está en 403 mientras `FUENTES_CONDICIONES_REGISTRADAS` esté vacío (D13-16) | Decisión 2 |
| Caddy/nginx, TLS Let's Encrypt, firewall | **No aplica**: el hosting da TLS y el subdominio | Menos trabajo |
| `respaldar.sh`, `journald-retencion.conf`, `INSTALACION_VPS.md` | **Se descartan**; copias = las del plan/hPanel y exportación manual | La política de copias (30 días) debe revisarse (6) |
| Web estática (React) servida por Caddy | La app Node la sirve desde `public/` (un solo origen, sin CORS). **Como el hosting solo despliega la carpeta de la app, la web compilada debe copiarse dentro de esa carpeta** | Decisión 3 |

## 4. Decisiones que necesito del Product Lead

| # | Decisión | Mi recomendación |
| --- | --- | --- |
| 1 | **Confirmar el cambio** y que el backend Python (`backend/`) pasa a ser la **especificación ejecutable** de la que se porta a Node, no el servidor de la beta | Sí **Confirmada por el Product Lead el 14-oct.** |
| 2 | **Documentos:** guardar solo `url_origen`, hash y texto extraído; no el archivo (disco no persistente) | Sí; coherente con D13-16 **Confirmada por el Product Lead el 14-oct.** |
| 3 | **Un solo despliegue:** una app Node en `congreso.datalexlab.com` que sirve API (`/v1`) y web (`public/`); la web compilada se copia al repo con un script | Sí **Confirmada por el Product Lead el 14-oct.** |
| 4 | **Rama o carpeta de despliegue:** Hostinger despliega al empujar a la rama conectada. Para no publicar por accidente (ver el bot de SECOP), usar una **rama aparte `deploy`** o una carpeta con su propia app | Rama `deploy` **Confirmada por el Product Lead el 14-oct.** |
| 5 | **Cómo se programa la corrida diaria** (lunes a viernes, hora de Bogotá, sin festivos) | Un Cron Job Custom de hPanel que llama con `curl` a `/interno/tareas/programada` (los Cron Jobs existen y admiten comandos libres). **Confirmada por el Product Lead el 14-oct** |

### 4.1 Adaptación del esquema a MariaDB 11.8 (lo que sí parece compatible y lo que no se sabe)

| Elemento de `esquema_datos.sql` v0.3 | MariaDB 11.8 | Nota |
| --- | --- | --- |
| `CHAR(36) DEFAULT (UUID())` | Compatible (expresión por defecto desde 10.2.1) | MariaDB tiene tipo `UUID` nativo desde 10.7; no se necesita |
| Columnas `GENERATED ALWAYS … STORED` (`SHA2`, `IFNULL`) | Compatibles | Sin índices funcionales `((expr))`: no hay ninguno en el esquema |
| `JSON` | Es alias de `LONGTEXT` con `JSON_VALID`; **sin tipo binario** | `JSON NOT NULL DEFAULT (JSON_ARRAY())` no probado |
| `FULLTEXT` en InnoDB (modo booleano) | Compatible; ranking y raíces distintos de MySQL | H-44 sigue abierto |
| Colación `utf8mb4_uca1400_ai_ci` (por defecto) | Distinta de MySQL (`utf8mb4_0900_ai_ci`) | Fijar la colación en el esquema |
| `CHECK`, claves foráneas, enumerados en línea | Compatibles | |

**No se ha cargado nada.** Probar el esquema en MariaDB exige crear una base (de prueba) en el hosting: lo hace el Product Lead en hPanel o me autoriza a guiarlo; no descargo MariaDB al equipo (D14-5).

## 5. Qué se verificó en hPanel (14-oct, solo lectura) y qué falta

| Qué | Resultado | Consecuencia |
| --- | --- | --- |
| **Cron Jobs** del plan | Existen (Websites → sitio → Advanced → Cron Jobs). El formulario ofrece «PHP» y «Custom» (comando libre), con minuto, hora, día, mes y día de semana. Ya hay uno de PHP en la cuenta | Decisión 5: un Cron Job **Custom** con `curl -X POST -H "Authorization: Bearer …" https://congreso.datalexlab.com/interno/tareas/programada` (el endpoint ya existe, apagado salvo `OL_TOKEN_TAREAS`). **Sin medir:** la zona horaria del cron (¿UTC?: 07:00 de Bogotá = `0 12 * * 1-5` en UTC), el tope de tiempo de una ejecución y si `node` está en el PATH del cron |
| **Node** del plan | La app `api.datalexlab.com` corre **Node 22.x** (no 24). `package.json` pedía `>=24` | Corregido a `>=22.13` (`node:sqlite` sin bandera desde 22.13; en producción solo se usa mysql2) |
| **Despliegue** | La app está conectada a GitHub con **auto-despliegue**, rama `main` y **carpeta raíz configurable** (`server` en `datalex-lab`). Despliegue en ~11 s | La carpeta raíz de la nueva app será `servidor`; para no publicar por accidente, conectar una rama aparte (`deploy`) |
| **Cupo de apps** | «Web Apps 2/5», 50 GB de disco, 600 mil inodos, copias diarias del plan | Cabe una app Node más (`congreso.datalexlab.com`) |
| Portales de la Cámara y el Senado desde la IP del hosting | **Sin verificar** | Una captura de prueba (OL-102) desde el hosting |
| Posición de la IP del visitante en `X-Forwarded-For` | **Medido el 21-oct-2026** (`/interno/diagnostico-red`): el servidor del hosting llega por 127.0.0.1 y agrega la IP real al final de la cadena; sin CDN intermedia | `OL_PROXY_SALTOS` = 0 (con 1, un `X-Forwarded-For` falso evadía el límite) |
| Ubicación del centro de datos del hosting compartido | **Sin verificar** | Pregunta a Hostinger; los textos legales dicen «Massachusetts» solo del VPS descartado |
| Límite de memoria y de tiempo por solicitud | **Sin verificar** | La captura bajo demanda y la corrida programada pueden toparse con él |

## 6. Efecto en lo ya hecho

| Pieza | Efecto |
| --- | --- |
| `backend/` (Python) | Sirve de **especificación y de pruebas de referencia**. No se despliega |
| `backend/deploy/` (systemd, Caddy, nginx, `INSTALACION_VPS.md`, `respaldar.sh`, `journald-retencion.conf`) | **Obsoleto** para la beta |
| `documentos/esquema_datos.sql` v0.3 | Hay que derivar una versión MariaDB (`esquema_datos.mariadb.sql`) y probarla |
| `web/` | Casi intacto; cambia la ruta de despliegue y el script de copia |
| Borradores legales | **Hay que reescribir**: ya no hay VPS ni Redis ni logs de nginx; el centro de datos y los registros de Hostinger deben confirmarse; la retención de copias de 30 días (D14-3) debe revisarse según lo que ofrezca el plan |
| SRS v0.5 y plan v0.2 | Desactualizados en infraestructura (CON-02, CON-06, IE-07, RNF-SEG-04, RNF-OPS-*, RNF-DIS-*); **la reescritura en Node no está en las horas del plan** (H-14) |

## 7. Orden de trabajo propuesto

1. Product Lead: responde las decisiones 1 a 5 de la sección 4.
2. Verificaciones de la sección 5 (las de hPanel puedo leerlas yo; las del servidor, las corre el Product Lead).
3. Derivar y probar el esquema en MariaDB (base de prueba en el hosting).
4. Esqueleto de la app Node: configuración, base, `/health`, `/v1/proyectos` y el límite de solicitudes; con pruebas con `node:test`.
5. Portar por rutas, en el orden de la Ola 1 del plan, usando las pruebas de Python como especificación.
6. Reescribir los textos legales y el SRS/plan al terminar.
