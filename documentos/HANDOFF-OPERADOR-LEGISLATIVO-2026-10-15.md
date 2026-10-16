# HANDOFF — Operador Legislativo — 15 de octubre de 2026 (cierre)

**Para retomar: leer este documento y luego `HANDOFF-OPERADOR-LEGISLATIVO-2026-10-14d.md` y `DISENO-NODE-HOSTINGER-v0.1.md`.** Este hand-off **cierra el punto 3.2 del 14d** (base MariaDB de prueba) y reemplaza su apartado «Cómo retomar».

## 1. Qué se hizo hoy

| Hecho | Resultado |
| --- | --- |
| `git pull` en la carpeta del proyecto | Nada que traer: `main` ya era igual a `origin/main` |
| `npm test` en `servidor/` | **76 pasan** sobre SQLite. `node_modules` ya estaba instalado; no hizo falta `npm install` |
| **Punto 3.2: pruebas contra la base de prueba real de Hostinger** (MariaDB **11.8.9**, base `…_ol_prueba`) | 🟢 **`npm run probar-mariadb`: 24 de 24** y 🟢 **`npm run test:mariadb`: 45 de 45** (ETL, API y tareas). Esquema aplicado dos veces sin error, 13 tablas |
| Commits empujados a `origin/main` | `a0014cf` (scripts de prueba contra MariaDB) y `b6eb44b` (modo SQL estricto y pruebas ajustadas) |
| Base de prueba | La borró y recreó el Product Lead con clave nueva (solo la sabe él). Quedó vacía de datos de prueba (las filas `zz-…` se borran al terminar) |

## 2. Hallazgos técnicos de la prueba

| Hallazgo | Qué se hizo |
| --- | --- |
| **El servidor del hosting arranca sin modo SQL estricto** (`IGNORE_SPACE, NO_AUTO_CREATE_USER, NO_ENGINE_SUBSTITUTION`). Ahí un enumerado inválido se guarda como texto vacío y un texto largo se corta sin error, mientras que el esquema y las pruebas con SQLite suponen que la base rechaza el dato malo | `servidor/conexion.mjs`: cada conexión del pool ejecuta `SET SESSION sql_mode` con `STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION`. La prueba mide el modo **de la sesión de la app** e informa el del servidor |
| MariaDB entrega las columnas `JSON` **como objeto**; SQLite, como texto | La app ya lee todo con `jsonDe` (acepta ambos). Cuatro pruebas leían la columna cruda con `JSON.parse`/`assert.equal`; ahora usan `jsonDe`. **Regla para pruebas nuevas: leer JSON con `jsonDe`** |
| El error **4025** es el CHECK violado de MariaDB (en MySQL sería 3819); `mysql2` lo llama con el nombre de otro error de MySQL | `probar_mariadb.mjs` compara los errores **por número** |
| La búsqueda `FULLTEXT` ignora tildes y mayúsculas; `ley*` (con prefijo) encuentra «leyes»; `ley` sin prefijo no | Es la forma de buscar raíces sin derivación (H-44) |
| La base de prueba tiene 13 tablas y la suite tarda **unos 4,5 minutos** | La latencia de red hasta Hostinger hace que cada prueba tarde de 3 a 15 s |

## 3. Cómo correr las pruebas contra la base de prueba

Requisitos: la base debe llamarse con «prueba» (los scripts se niegan si no) y tener **Remote MySQL** habilitado para la IP de quien corre. Los scripts nunca imprimen host, usuario ni clave. Comandos, en `servidor/`:

```
npm run probar-mariadb
npm run test:mariadb
```

Antes hay que definir en la sesión de PowerShell `OL_MYSQL_HOST`, `OL_MYSQL_USER`, `OL_MYSQL_PASSWORD`, `OL_MYSQL_DATABASE` (y `OL_MYSQL_PORT` si no es 3306). El host del servidor de bases lo muestra hPanel en **Databases → Remote MySQL**.

**Si lo corre Claude con las herramientas del Terminal:** se usó un lanzador de PowerShell que pide los datos con `Read-Host` (la clave con `-AsSecureString`), define las variables solo en esa sesión, corre los dos `npm run` y las borra al terminar. **Ese lanzador no está en el repositorio** (vivía en la carpeta temporal de la sesión y puede perderse); hay que recrearlo sin valores reales por defecto. La clave la escribe siempre el Product Lead en la pestaña, **nunca por el chat**; Claude lee el resultado con `read_terminal`.

## 4. Qué sigue (en orden)

| # | Qué | Quién |
| --- | --- | --- |
| 1 | ✅ **Hecho por el Product Lead el 15-oct y verificado por Claude en hPanel (solo lectura, Remote MySQL): quedan solo 2 reglas, ambas con una IP concreta (ninguna en `%`) y ya no existe la de la base de prueba:** cerrar el acceso abierto en Remote MySQL. La base de prueba había quedado con «Any Host» (`%`) y la del bot de SECOP (`…_datalexs_free`) también estaba en `%` con datos reales. Si hay que repetir las pruebas, habrá que volver a permitir una IP para la base de prueba y quitarla después | Product Lead |
| 2 | **Crear la base de producción** de la beta y cargarle el esquema (`npm run migrar`) | Product Lead crea; Claude guía |
| 3 | Crear la app Node en hPanel (`congreso.datalexlab.com`, carpeta raíz `servidor`, rama `deploy`) y cargar las variables `OL_MYSQL_*` y `OL_TOKEN_TAREAS`. Primer despliegue y `/health` | Product Lead |
| 4 | Primera captura real de los portales (OL-102) desde el hosting: puede bloquear la IP de un hosting compartido. Los selectores YAML siguen en `verificado: false` | Product Lead y Claude |
| 5 | Pasar la web compilada (`web/`) a `servidor/public/` con un script y probar el flujo completo | Claude |
| 6 | Medir la zona horaria y el tope de tiempo del Cron Job y crearlo (decisión 5 del diseño) | Product Lead |
| 7 | Preguntar a Hostinger: ubicación del centro de datos del hosting compartido y posición de la IP del visitante detrás de su CDN (`OL_PROXY_SALTOS`) | Product Lead |
| 8 | Ajustar el SRS v0.5 y el plan v0.2 a la infraestructura real, y **reescribir los textos legales** (sin VPS, Redis ni nginx) | Claude; revisión del abogado |

Hitos del plan: **21 de octubre** revisión de avance; **28 de octubre** congelamiento de alcance y revisión del abogado de los borradores legales; **30 de octubre** último día hábil; **2 de noviembre** (lunes festivo) apertura de la beta.

## 5. Qué NO está verificado

- **La app no ha corrido en el hosting.** Solo en local (SQLite) y, por pruebas, contra la base de prueba desde un computador. Falta el arranque real bajo `lsnode` con Node 22.x (en local se usa Node 24).
- **El parseo de HTML real de los portales** no se ha probado: las pruebas usan HTML sintético.
- **La IP del visitante detrás de la CDN** y el comportamiento del límite por IP (`OL_PROXY_SALTOS` en 1 por defecto): sin medir.
- **Cron Jobs** de hPanel: zona horaria, tope de tiempo y si `node` está en el PATH: sin medir.
- Las pruebas contra MariaDB se corrieron **desde un computador por internet**, no desde dentro del hosting.
- El SRS v0.5, el plan v0.2, `documentos/esquema_datos.sql` (MySQL 8.0) y los textos legales **describen una infraestructura que ya no existe** (VPS, Redis, MySQL 8.0). El esquema vigente es `servidor/esquema/ola1.mariadb.sql`.

## 5 bis. Estado de hPanel al cierre (leído por Claude el 15-oct, solo lectura)

| Pantalla | Lo que se vio |
| --- | --- |
| Remote MySQL | 2 reglas, cada una con una IP concreta: las bases `…_clm_and_grafos` y `…_datalexs_free`. **Ninguna base queda abierta a cualquier IP.** La de la base de prueba ya no está |
| Web Apps | Plan Business (vence el 4-ago-2027, 19 % de recursos). Apps: `datalexlab.com` y `api.datalexlab.com`. **Aún no hay app para `congreso.datalexlab.com`** |
| Subdominios | Solo se vio el formulario de creación; no se pudo leer una lista de subdominios existentes |
| Databases → Management | Solo se vio el formulario de creación (con campos que el navegador autocompletó; no se tocó); **no se pudo leer la lista de bases**, así que no se confirmó si la de prueba sigue existiendo. Ojo: no pulsar «Create» con esos valores autocompletados |

Para leer hPanel Claude abrió una pestaña propia en el Chrome del Product Lead (la herramienta no ve las pestañas que él ya tiene abiertas). No se cambió nada.

## 6. Datos de contexto

- Repositorio: `origin` = `https://github.com/Juandf89/congreso.git`, rama `main`. Hostinger despliega desde la rama `deploy`, no desde `main`.
- **Pendiente de seguimiento:** `MOCKUP-OPERADOR-LEGISLATIVO.html` en la raíz del repositorio (sin versionar; ya existe `documentos/mockup/MOCKUP-OPERADOR-LEGISLATIVO.html`; parece una copia suelta).
- **Seguridad:** las credenciales de la base nunca van en el chat, en archivos del repositorio ni en mensajes de commit. Los scripts de prueba imprimen solo códigos de error.
- **Decisiones vigentes de producto:** D13-12 a D13-24 (SRS v0.5, sección 5.4) y D14-n (hand-offs 14b, 14c y 14d). **D14-5:** no se descarga MariaDB al equipo. **D14-7:** la beta es una app Node.js del hosting compartido.
- **Convención:** documentos en español, semáforo 🟢🟡🔴, tablas sobre listas. El alcance lo define el Product Lead; no proponer recortes por iniciativa propia.

## 7. Cómo retomar

1. `git pull` en la carpeta del proyecto y `npm test` en `servidor/` (deben pasar 76).
2. Seguir con los puntos 2 y 3 de la sección 4 (base de producción y primer despliegue), que desbloquean todo lo demás. El punto 1 (cerrar el acceso `%`) ya lo hizo el Product Lead.
