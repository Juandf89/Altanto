# HANDOFF — Operador Legislativo — 14 de octubre de 2026 (noche, «c»)

> **ACTUALIZACIÓN (14-oct, noche): CAMBIO DE PLANES.** Se comprobó en hPanel que la cuenta **no tiene VPS** y que su base de datos es **MariaDB 11.8.9**. El Product Lead decidió alojar la beta como **aplicación Node.js del hosting compartido** (D14-7). Por eso **las secciones 3 (parte de `deploy/`) y 4 (VPS) de este documento quedan obsoletas** y la decisión D14-4 se reemplaza. Leer **`DISENO-NODE-HOSTINGER-v0.1.md`**: trae lo medido, cómo se traduce cada pieza, las 5 decisiones que faltan y el orden de trabajo.

**Complementa** el `HANDOFF-…-2026-10-14b.md` (estado del código y lo no probado). Este recoge lo que pasó después: borradores legales, repositorio en GitHub, ajustes de retención de datos y el plan para configurar el VPS. **Para retomar: leer este documento y luego el 14b.**

## 1. Qué quedó hecho en esta sesión

| Pieza | Estado | Dónde |
| --- | --- | --- |
| Borradores legales de la beta (política de datos, aviso de privacidad, términos y condiciones) con sección 0 de decisiones y hallazgos | 🟡 borrador; **no publicable** hasta que lo revise un abogado (28-oct) | `documentos/BORRADORES-LEGALES-OPERADOR-LEGISLATIVO-v0.1.md` |
| Datos del responsable en los textos | 🟢 Juan Pablo López Mejía, persona natural; correo y fecha de vigencia 2-nov-2026; jurisdicción «Colombia». La cédula **no** va en los textos publicables | mismo archivo, sección 0.1 |
| Retención de datos: logs sin IP y copias a 30 días | 🟡 escrito, **nunca ejecutado en el VPS** | `backend/deploy/` (ver 2) |
| Repositorio privado `github.com/Juandf89/congreso`, rama `main`, con `backend/`, `web/`, `documentos/`, `diagramas/`, `herramientas/` | 🟢 subido (último commit `60694c6`; este handoff, aparte) | GitHub |
| Código extraído de los volcados a archivos reales y verificado en SQLite | 🟢 backend: 123 pruebas pasan y 5 se omiten, black y flake8 limpios · web: lint, tipos, 38 pruebas y build limpios | `backend/`, `web/` |

## 2. Decisiones del Product Lead en esta sesión (14-oct)

| # | Decisión |
| --- | --- |
| D14-1 | Responsable de datos: él mismo, como persona natural. Domicilio de contacto: «Colombia» (el abogado decide si basta). |
| D14-2 | La IP se trata como dato personal; la autorización se obtiene por conducta inequívoca (aviso visible y seguir usando el sitio). La plataforma es responsable y Hostinger, encargado. Se acepta la transmisión a EE. UU. apoyada en la lista de la SIC y en el contrato de Hostinger. Los términos se aceptan por el uso del sitio. |
| D14-3 | **Copias de seguridad: 30 días.** Como una copia puede llevar una IP aún sin anonimizar, la IP puede sobrevivir en copias hasta unos 60 días. La política y el aviso lo dicen así. |
| D14-4 | ~~Backend en Python en el VPS~~ — **reemplazada por D14-7**. |
| D14-5 | **MySQL real se prueba en el VPS**, no en el equipo local: no se descarga el ZIP de MySQL. |
| D14-6 | El repo de GitHub es **privado** y único (`congreso`), con carpetas por parte. |
| D14-7 | **La beta se aloja como aplicación Node.js en el hosting compartido (plan Business)**, no en un VPS. El backend Python pasa a ser la especificación de referencia. Decisiones abiertas en `DISENO-NODE-HOSTINGER-v0.1.md` §4. |

## 3. Cambios de código de esta sesión (en `backend/deploy/` y `web/`)

| Cambio | Para qué |
| --- | --- |
| `--no-access-log` en `operador-legislativo.service` | uvicorn no escribe la IP de cada solicitud |
| `access_log off` en `nginx.conf`; `Caddyfile` sin directiva `log` | el servidor web no guarda IP |
| `deploy/journald-retencion.conf` (`MaxRetentionSec=30day`) | el diario del sistema no pasa de 30 días |
| `deploy/respaldar.sh`, `operador-respaldo.service` y `.timer` (02:30 Bogotá) | copia diaria de la base, borra las de más de 30 días |
| `INSTALACION_VPS.md` §6b y §8 | pasos de retención y de copias; **anonimizar enseguida tras restaurar** |
| `backend/requirements.txt`: `tzdata` en Windows | sin ella fallaban 44 pruebas por `ZoneInfoNotFoundError` |
| `web/eslint.config.js` (reconstruido), `@eslint/js`, `package-lock.json` | el volcado no traía la configuración de lint ni el lock |

## 4. Tarea que sigue: configurar el VPS de Hostinger

**Contexto.** `api.datalexlab.com` y `api-latio.datalexlab.com` son aplicaciones Node.js del **hosting compartido** (sin root, disco que no persiste). **No están en el VPS.** El VPS es otro producto: 4 vCPU, 8 GB, Ubuntu 22.04, centro de datos en Massachusetts. No sabemos aún si ya tiene un servidor web, MySQL ni Redis. Los comandos de este paso son de lectura salvo que se indique.

**Quién hace qué.** Los comandos del VPS los corre el Product Lead desde su PowerShell y me pega la salida. Claude no se conecta al VPS ni a producción. No se pega ninguna contraseña, clave privada ni token en el chat.

### Paso 1 — Datos que solo usted tiene (5 min)

1. En hPanel de Hostinger: **VPS → su servidor → IP address** (por ejemplo `123.45.67.89`). Anótela; no va al repositorio.
2. Confirme con qué usuario entra por SSH (normalmente `root`) y si usa contraseña o llave.

### Paso 2 — Comprobar qué hay en el VPS (10 min; no cambia nada)

En PowerShell, con su IP en lugar del ejemplo, una línea cada vez (la primera vez pregunta si confía en el servidor: escriba `yes`):

```powershell
ssh root@123.45.67.89 "lsb_release -d; python3 --version; systemctl --version | head -1"
```

```powershell
ssh root@123.45.67.89 "mysql --version; redis-server --version"
```

```powershell
ssh root@123.45.67.89 "ss -ltnp | grep -E ':(80|443|3306|6379) '"
```

```powershell
ssh root@123.45.67.89 "df -h /; free -m | head -2"
```

**Cómo leer la salida:**

| Se busca | Bien | Hay que actuar |
| --- | --- | --- |
| Ubuntu | 22.04 | otra versión: avisarme, la guía asume 22.04 |
| Python | 3.11 o más | Ubuntu 22.04 trae 3.10: hay que instalar 3.11 (deadsnakes) |
| systemd | 235 o más (22.04 trae 249) | menor: los timers en hora de Bogotá no funcionan |
| MySQL | `MySQL … 8.0.13` o mayor (**H-45**) | dice `MariaDB`: el esquema **no** funciona; hay que instalar MySQL 8.0 |
| Redis | cualquier 6 o 7 | no instalado: lo instala el paso 2 de la guía |
| Puertos 80/443 | sin salida = no hay servidor web (se instala Caddy); si sale `nginx`/`apache2`/`caddy`, se reutiliza | |
| Puertos 3306/6379 | solo en `127.0.0.1` | en `0.0.0.0`: cerrar al exterior (RNF-SEG-04) |

Pégueme las cuatro salidas. Con eso decido si instalamos Caddy o reutilizamos lo que haya.

### Paso 3 — DNS de `congreso.datalexlab.com`

1. Panel DNS de `datalexlab.com` (hPanel → Dominios → DNS / Zona DNS): registro **A**, nombre `congreso`, valor = IP del VPS, TTL por defecto.
2. Comprobar en su PowerShell (puede tardar unos minutos u horas):

```powershell
nslookup congreso.datalexlab.com
```

Debe devolver la IP del VPS. Sin esto, Let's Encrypt no puede emitir el certificado.

### Paso 4 — Corregir la guía antes de instalar (lo hago yo)

`backend/deploy/INSTALACION_VPS.md` se escribió antes de existir el repo y **tiene tres desajustes** que debo arreglar antes de que se ejecute:

| Desajuste | Corrección prevista |
| --- | --- |
| El paso 1 clona `git@github.com:operador-legislativo/operador-legislativo-backend.git`, que no existe | Clonar `Juandf89/congreso` (privado) en `/opt/congreso`, con una **llave de despliegue de solo lectura** (`ssh-keygen -t ed25519` en el VPS y la clave pública en GitHub → Settings → Deploy keys). La clave privada no sale del VPS |
| La guía supone el backend en `/opt/operador-legislativo` y los `.service` lo tienen fijado; ahora el backend está en `congreso/backend/` | Enlace `/opt/operador-legislativo` → `/opt/congreso/backend`, o ajustar las rutas de los `.service` (a decidir al editar) |
| `desplegar_web.sh` espera un repositorio `operador-legislativo-web` aparte | La web está en `congreso/web/`; el script debe recibir esa ruta |

### Paso 5 — Instalación (después de los pasos 2 a 4)

Seguir `INSTALACION_VPS.md` corregida: usuario `operador` → MySQL y Redis → `.env` → `alembic upgrade head` (debe crear **23 tablas**) → servicio de la API → servidor web y TLS → retención de logs (§6b) → copias (§8). **No activar los timers** de la corrida programada hasta tener las capturas reales de los portales (OL-102).

### Paso 6 — Primera prueba de MySQL real

En una base **desechable** del VPS, aparte de la de producción:

```bash
TEST_DATABASE_URL="mysql+pymysql://usuario:clave@127.0.0.1/operador_prueba" .venv/bin/pytest tests/test_mysql.py
```

(Los datos de acceso los escribe usted en el VPS; no se pegan en el chat.) Es la primera vez que MySQL ejecuta la migración 0001, el FULLTEXT en modo booleano, las columnas generadas y el JSON; **espere correcciones**. Los 4 casos de `test_mysql.py` hoy se omiten.

## 5. Pendientes abiertos (de todas las listas)

| Qué | De quién |
| --- | --- |
| IP del VPS, resultado del paso 2 y registro DNS | Product Lead |
| Corregir `INSTALACION_VPS.md` (paso 4) | Claude |
| Acuerdo de tratamiento de datos de Hostinger; proveedor y ubicación de la copia fuera del VPS; correo de contacto definitivo (hoy un correo personal) | Product Lead |
| Revisión de los borradores legales; verificar plazos de la Ley 1581 (arts. 14 y 15), el art. 39 de la Ley 1952 y la vigencia de EE. UU. en la lista de la SIC | Abogado (28-oct) |
| Capturas reales de los portales (OL-102): `python -m scripts.ol102_capturar todo --simular`, luego `todo --contacto <correo>` | Product Lead |
| Responder los puntos 1 a 5 de la sección 2 del handoff 14b (vigencia de la captura y OQ-27, umbral de 24 h, columnas añadidas en `sesion`, rutas fuera del contrato 0.2.0, exportación y descarga) | Product Lead |
| Repetir la auditoría axe-core sobre la web migrada; valores de H-31; roles; OQ-06/24/25 | Product Lead y equipo |
| Repetir `pytest` con Playwright (`test_captura_navegador.py` se omite por falta de `playwright`) | Equipo |

## 6. Cómo retomar la próxima sesión

1. Abrir la carpeta `C:\Users\DELL\Desktop\operador legislativo` (ya es el repo de `Juandf89/congreso`; `git pull` antes de empezar).
2. Leer este handoff y el 14b.
3. Pegarme la salida del paso 2 y decir si el DNS ya apunta al VPS. Con eso corrijo la guía (paso 4) y seguimos con la instalación.

## 7. Qué no se verificó

- Nada se ejecutó en el VPS ni en Hostinger: ni los archivos de retención, ni los timers, ni el servidor web.
- `respaldar.sh` solo se revisó con `bash -n`; asume credenciales de MySQL en `~/.my.cnf`.
- La sintaxis de los `.service` y `.timer` nuevos no se comprobó con `systemd-analyze verify`.
- El `eslint.config.js` es una reconstrucción mía: el original no venía en el volcado.
- Los textos legales siguen con las citas de la sección 0.4 sin contrastar con el Diario Oficial.
