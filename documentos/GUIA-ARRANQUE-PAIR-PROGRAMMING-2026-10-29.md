# Guía de arranque para la sesión de pair programming — jueves 29-oct-2026

Operador Legislativo (beta de seguimiento legislativo de Colombia). Escrita el **28-oct-2026** para quien **nunca ha visto el repositorio**. Meta: clonar y dejar funcionando servidor, pruebas, datos de demostración y web **en menos de 20 minutos**.

## 0. Cómo leer esta guía (y qué tan probada está)

- **Cada comando de esta guía lo ejecuté yo** en un clon limpio, sin tocar el repositorio original ni producción, salvo los marcados **(sin ejecutar)**.
- Entorno de la prueba: Windows 11 Pro, **Node 24.15.0**, npm 11.12.1, Git 2.49 (Git for Windows, que trae `core.autocrlf=true` de fábrica), PowerShell 5.1 y Git Bash. Código probado: `c446cb4` (y antes `5ed0c44`).
- Los comandos «bash» los corrí en **Git Bash de Windows**. En Linux o macOS reales: **sin ejecutar** (debería ser igual).
- **Tiempo medido, de punta a punta (PowerShell, caché de npm vacía, red doméstica): 3 min 19 s** de comandos: clonar 2 s · `npm ci` servidor 10 s · `npm test` servidor 9 s · levantar la demo 3 s · `npm ci` web 95 s · lint 13 s · typecheck 7 s · test web 10 s · build 38 s · Vite 10 s. No incluye instalar Node/Git ni leer esta guía. Con lectura, calcula 10–15 minutos.
- **Hay un problema que rompe una prueba en un clon normal de Windows (sección 3, paso 1).** Léelo antes de clonar.

---

## 1. Requisitos

| Qué | Versión | Nota |
| --- | --- | --- |
| Node.js | **22.13 o superior en la rama 22, o 24.x** | `servidor/package.json` exige `>=22.13` (usa `node:sqlite` sin bandera). La web usa Vite 8 y Vitest 5, que declaran `^22.12 \|\| ^24 \|\| >=26`: **Node 23 y 25 (impares) no están soportados por Vitest**. Probado solo con **24.15.0**. |
| npm | el que trae Node | Se usa `npm ci` (respeta `package-lock.json`). |
| Git | cualquiera reciente | En Windows, ver el paso 1. |
| MariaDB | **no hace falta** | La demo y las pruebas usan SQLite. MariaDB solo existe en producción y en una base de prueba que tiene el Product Lead. |
| Python | **no hace falta** | La carpeta `backend/` (Python) es la especificación original y **ya no es el servidor**. |

Comprobar: `node -v` (debe empezar por `v22.` con minor ≥ 13, o `v24.`) y `git --version`.
**Con un Node más viejo (por ejemplo 18, que es lo que trae Ubuntu en WSL):** `servidor` no puede ni importar `node:sqlite` y `npm ci` solo avisa. **(sin ejecutar: intenté probar con el Node 18 de WSL, pero el WSL no respondió y lo dejé.)**

---

## 2. Mapa del repositorio (una página)

```
operador legislativo/
├─ servidor/        API Node 22+/Express. LO QUE SE DESPLIEGA. Base: MariaDB en producción, SQLite en pruebas y demo.
│  ├─ raspador/     Lectores de los portales del Senado y la Cámara (+ config/*.yaml, fetcher con pausas y robots.txt)
│  ├─ datos/        Acceso a datos: etl.mjs (cargar y detectar cambios), consultas.mjs, ejecuciones.mjs, reparaciones.mjs
│  ├─ tareas/       Corrida programada, alerta interna, anonimización de IP, recolección de medios (RSS)
│  ├─ medios/       Catálogo de medios (yaml) y lectura de feeds
│  ├─ esquema/      ola1.mariadb.sql y ola1.sqlite.sql (16 tablas; se aplican solos al arrancar)
│  ├─ pruebas/      node:test. ayudas.mjs + fixtures/ (HTML sintético y capturas reales del 16-oct)
│  ├─ documentacion/ Swagger UI y copia GENERADA del contrato (openapi.yaml) que sirve /docs
│  └─ public/       La web compilada (se commitea: Hostinger despliega SOLO esta carpeta `servidor`)
├─ web/             React 19 + Vite 8 + TypeScript estricto + Tailwind 4. Sin librerías de estado ni de datos.
├─ documentos/      Especificación (SRS v0.6, plan v0.3, openapi.yaml, esquema SQL), HANDOFFs, informes de QA/seguridad
├─ herramientas/    copiar_web.mjs, publicar_openapi.mjs, verificar_corrida.mjs, verificar_despliegue.mjs, seguridad/ (solo local)
├─ backend/         Especificación en Python (FastAPI). NO es el servidor. No lo uses para arrancar nada.
├─ diagramas/       Diagramas de diseño (del 5-oct; algunos desactualizados)
├─ .github/workflows/verificar-corrida-diaria.yml   El único workflow que corre (ver sección 5)
└─ LEEME_indice.md, README.md   Índices (el índice quedó del 14-oct: trae partes obsoletas)
```

### Los 10 archivos clave

| # | Archivo | Una línea |
| --- | --- | --- |
| 1 | `servidor/app.mjs` | Punto de entrada: abre la base, aplica el esquema, repara datos, marca corridas huérfanas, arma las tareas y escucha (puerto 3002 por defecto). |
| 2 | `servidor/crear_app.mjs` | La app Express: cabeceras de seguridad, `/health`, límite por IP, registro de eventos, `/v1`, `/interno/*`, sirve la web y `/docs`. Se puede crear sin red (las pruebas lo usan). |
| 3 | `servidor/rutas_v1.mjs` | Las rutas públicas `/v1` (proyectos, captura, agenda, comisiones, resumen diario, estado de los datos, noticias, medios). |
| 4 | `servidor/config.mjs` | Todas las variables `OL_*` y sus valores por defecto; nunca imprime valores. |
| 5 | `servidor/datos/etl.mjs` | `upsertProyecto` / `upsertSesion`: carga registros normalizados y detecta cambios contra la línea base. |
| 6 | `servidor/raspador/lectores.mjs` | Lectores reales: Senado (`search_pdly.php`) y Cámara (WordPress `admin-ajax.php`). |
| 7 | `servidor/tareas/tarea_programada.mjs` | La tarea diaria: salta fines de semana/festivos, corre Senado y Cámara, deja rastro en log y en `registro_evento`. |
| 8 | `servidor/pruebas/ayudas.mjs` | `baseEnMemoria`, `configPrueba`, `iniciarApp`, `FetcherFalso`, HTML sintético. Todo test nuevo empieza aquí. |
| 9 | `documentos/openapi.yaml` | Contrato completo de la API (versión 0.2.0). De aquí se genera la copia publicada. |
| 10 | `web/src/api/client.ts` | Cliente de la API de la web (`credentials: "omit"`, errores RFC 7807). Las pantallas están en `web/src/pages/`. |

Otros que conviene saber: `servidor/base_datos.mjs` (elige MariaDB o SQLite), `servidor/conexion.mjs` (misma interfaz para ambos), `servidor/ratelimit.mjs`, `servidor/sembrar_demo.mjs`, `herramientas/copiar_web.mjs`, `web/src/test/utiles.tsx`.

---

## 3. Instalación y verificación (probadas)

> **Regla de oro antes de empezar:** tu terminal no debe tener variables `OL_*` de producción. Compruébalo (solo muestra nombres):
> - PowerShell: `Get-ChildItem Env: | Where-Object Name -like 'OL_*' | ForEach-Object Name`
> - bash: `env | grep '^OL_' | cut -d= -f1`
>
> Debe salir **vacío**. Si sale algo, ciérrala y abre otra (ver sección 8).

### Paso 1. Clonar — ¡con las terminaciones de línea bien!

**Problema encontrado:** un clon normal en Windows (Git con `core.autocrlf=true`) deja **todos** los archivos con CRLF y **una prueba falla**: `la copia publicada está al día con el contrato completo`, porque `servidor/documentacion/openapi.yaml` queda con CRLF y el generador compara texto exacto. Resultado: `181 pruebas, 180 pasan, 1 falla` (ejecutado cinco veces, siempre igual). Con la opción de abajo: **todas pasan**.

```powershell
# PowerShell (ejecutado). Elige una carpeta SIN espacios. El repositorio es privado: pide acceso al Product Lead.
git clone -c core.autocrlf=input https://github.com/Juandf89/congreso.git operador-legislativo   # (sin ejecutar: la URL real; yo cloné desde la ruta local del repo)
cd operador-legislativo
git config core.autocrlf        # debe decir: input
git ls-files --eol | Select-String 'w/crlf' | Measure-Object | ForEach-Object Count    # debe decir 0
```

```bash
# bash (ejecutado con la ruta local; la URL real sin ejecutar)
git clone -c core.autocrlf=input https://github.com/Juandf89/congreso.git operador-legislativo
cd operador-legislativo
git config core.autocrlf && git ls-files --eol | grep -c 'w/crlf'     # input  y  0
```

- Si ya clonaste con CRLF: lo más simple es **borrar la carpeta y clonar otra vez** con la línea de arriba.
- Arreglo definitivo sugerido (**no lo apliqué al repo**): un archivo `.gitattributes` en la raíz con la línea `* text=auto eol=lf`. Lo probé en un clon: deja todo en LF aunque `autocrlf` sea `true`, y la prueba pasa (4 de 4 en `documentacion.test.mjs`).

### Paso 2. Servidor: dependencias y pruebas

```powershell
cd servidor
npm ci          # ~10 s. Avisa de un paquete deprecado (whatwg-encoding): es normal. "found 0 vulnerabilities".
npm test        # ~9 s
```

**Debe terminar con** `ℹ fail 0` (en `c446cb4`: `ℹ tests 185`, `ℹ pass 185`). El número crece con el tiempo; lo que importa es **0 fallos**. Si ves `fail 1` en `documentacion.test.mjs`, es el problema del paso 1.

Los comandos son idénticos en bash. No verás `ExperimentalWarning` con Node 24 (los scripts de npm ya usan `--no-warnings`; con Node 22.x, `node:sqlite` sí lo imprime si corres `node` a mano: **sin ejecutar**).

### Paso 3. Servidor con datos de demostración

```powershell
# PowerShell, en servidor/  (ejecutado)
npm run demo
```

Siembra una base SQLite local (`servidor/datos-dev.db`, ignorada por git) con **6 proyectos ficticios «[DEMO]», 4 sesiones y el resumen diario**, y arranca la API en `http://localhost:3002`. Salida esperada:

```
Datos de demostración sembrados en datos-dev.db: 6 proyectos, 4 sesiones y el resumen diario de 2026-10-28.
[arranque] entorno dev
[arranque] fuentes habilitadas: senado, camara
[arranque] escuchando en 3002
```

Verificar desde **otra terminal** (ejecutado):

```powershell
curl.exe -s http://localhost:3002/health                 # {"status":"ok","db":true,"cache":true}
curl.exe -s "http://localhost:3002/v1/proyectos?tamanoPagina=1"   # {"data":[{...,"titulo":"[DEMO] ...
curl.exe -s -o NUL -w "%{http_code}`n" http://localhost:3002/docs/    # 200
curl.exe -s -o NUL -w "%{http_code}`n" http://localhost:3002/interno/estado-tareas   # 404 (correcto: sin token, /interno está apagado)
```
```bash
curl -s http://localhost:3002/health
curl -s "http://localhost:3002/v1/proyectos?tamanoPagina=1"
```

(En Windows usa `curl.exe`: en PowerShell 5.1 `curl` es un alias de `Invoke-WebRequest`.)

Puerto distinto o límite más alto (ejecutado en PowerShell; en bash: `PORT=3011 OL_LIMITE_GENERAL=1000 npm run demo`):
```powershell
$env:PORT = "3011"; $env:OL_LIMITE_GENERAL = "1000"; npm run demo
```
Para parar: `Ctrl+C` en esa terminal. Si se quedó huérfano (PowerShell, ejecutado):
```powershell
Get-NetTCPConnection -LocalPort 3002 -State Listen | ForEach-Object { Stop-Process -Id $_.OwningProcess }
```
(Linux/macOS: `lsof -ti:3002 | xargs kill` — sin ejecutar.) **Cuidado:** en una máquina compartida mira primero de quién es el proceso; en la prueba había otras sesiones con servidores en 3002 y 5173.

### Paso 4. Web: dependencias, lint, tipos, pruebas y compilación

```powershell
cd ..\web        # bash: cd ../web
npm ci                   # ~95 s con caché vacía. "1 high severity vulnerability": ver sección 9, es de desarrollo.
npm run lint             # ~13 s, sin salida = bien (eslint src)
npm run typecheck        # ~7 s (tsc --noEmit)
npm test                 # ~10 s: "Test Files 2 passed", "Tests 46 passed (46)"
npm run build            # ~38 s: tsc --noEmit && vite build → web/dist (no se commitea)
```

### Paso 5. Web contra el backend local

El proxy de Vite manda `/v1` a `http://127.0.0.1:8000` **por defecto** (herencia del backend en Python). El backend Node escucha en **3002**. Hay que decírselo:

```powershell
# PowerShell (ejecutado)
$env:VITE_BACKEND = "http://127.0.0.1:3002"; npm run dev
```
```bash
# bash (ejecutado)
VITE_BACKEND=http://127.0.0.1:3002 npm run dev
```

Abre `http://localhost:5173`: debe decir **«6 proyectos»** con títulos «[DEMO] …». Si lo dejas sin la variable, la página abre pero las llamadas a `/v1` devuelven **502** y Vite imprime `ECONNREFUSED 127.0.0.1:8000` (ejecutado).
Otro puerto de Vite: `npm run dev -- --port 5188 --host 127.0.0.1` (ejecutado).

### Paso 6. «Estoy listo» (lista de comprobación)

- [ ] `servidor`: `npm test` → `fail 0`.
- [ ] `npm run demo` → `/health` responde `ok` y `/v1/proyectos` trae `[DEMO]`.
- [ ] `web`: lint, typecheck, test (46) y build sin errores.
- [ ] `http://localhost:5173` muestra los 6 proyectos de demostración.
- [ ] `git status` está **limpio** (la demo, `dist` y `node_modules` están ignorados; lo verifiqué).

### Paso 7. Copiar la web compilada a `servidor/public` (solo cuando se cambia `web/`)

```powershell
cd ..    # raíz del repo
node herramientas/copiar_web.mjs --dist web/dist     # ejecutado: "Listo: 29 archivos en servidor/public."
node herramientas/publicar_openapi.mjs --comprobar   # ejecutado: "La especificación publicada está al día."
```
En el clon limpio, después de compilar, `git status` quedó **limpio**: la web publicada en `servidor/public` coincide con lo que compila el código.

---

## 4. Pruebas: correr una, escribir una nueva

**Servidor:** `node:test` y `node:assert/strict`, sin framework. Archivos `servidor/pruebas/*.test.mjs`. Se corre sobre SQLite en memoria; **no toca la red ni ninguna base real**.

```powershell
# Un archivo (ejecutado; igual en bash). Desde servidor/
node --test --no-warnings pruebas/api.test.mjs
# Una prueba por parte de su nombre (ejecutado: corre 1 prueba)
node --test --no-warnings --test-name-pattern="parámetros inválidos" pruebas/api.test.mjs
```
> `npm test -- pruebas/api.test.mjs` **no** sirve para un solo archivo: el script ya trae el patrón `pruebas/*.test.mjs` y corre **todo** (lo comprobé: 183 pruebas). Usa `node --test` directo.

**Web (desde `web/`, ejecutado):**
```powershell
npx vitest run src/lib/lib.test.ts      # un archivo (17 pruebas)
npx vitest run -t "captura"             # por nombre
```

### El patrón de las pruebas del servidor

- `baseEnMemoria()` (en `ayudas.mjs`): SQLite `:memory:` con el esquema aplicado. Con `OL_PRUEBAS_MOTOR=mariadb` usaría la base de prueba del hosting: **no lo uses** (sección 8).
- `iniciarApp({ env, fuentes, tareas, ahora })`: levanta la app **real** en un puerto libre con base en memoria y devuelve `{ db, url, pedir(ruta, {metodo, cuerpo, ip, cabeceras}), cerrar() }`. `configPrueba` sube los límites a 1000 y la pausa del raspador a 0. Siempre cierra con `h.cerrar()` en un `finally`.
- Para sembrar datos: `registroProyecto(...)` (de `raspador/modelos.mjs`), `crearEjecucion(...)` y `upsertProyecto(...)` dentro de `db.transaccion(...)`, como en `api.test.mjs`.
- `FetcherFalso`: sustituye al raspador de red: devuelve el HTML/JSON que le des por URL exacta. Reloj inyectable (`ahora`) para fechas.
- **Fixtures reales:** `servidor/pruebas/fixtures/real/2026-10-16/` trae capturas **reales recortadas** de los portales (7 archivos: `senado_detalle_pdly_avanzado.html`, `senado_search_pdly_2026-2027.json`, `camara_ajax_legislatura_p1.json`, `camara_catalogos.json`, `camara_ficha_matricula-extraordinaria.html`, …, más `MANIFIESTO.json`). Si el portal cambia de formato, se captura de nuevo y se agrega una carpeta con la fecha. El HTML sintético (`itemListado`, `detalle`, `agenda` en `ayudas.mjs`) sigue la estructura que asume el YAML de prueba.

### Ejemplo mínimo (ejecutado: 2 pruebas pasan, 1 s)

Guárdalo como `servidor/pruebas/mi_primera_prueba.test.mjs`. La primera mitad está copiada de `api.test.mjs` (`proyecto`/`cargar`/`h.pedir`); la segunda, de `gaceta.test.mjs` (lector contra captura real).

```js
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { crearEjecucion } from "../datos/ejecuciones.mjs";
import { upsertProyecto } from "../datos/etl.mjs";
import { FuenteSenado } from "../raspador/lectores.mjs";
import { registroProyecto } from "../raspador/modelos.mjs";
import { cargarConfig } from "../raspador/portal.mjs";
import { DIR_CONFIG_REAL, FetcherFalso, iniciarApp } from "./ayudas.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const FX = path.join(AQUI, "fixtures", "real", "2026-10-16");

test("la API lista un proyecto sembrado y responde 404 problem+json si el id no existe", async () => {
  const h = await iniciarApp(); // servidor real en un puerto libre, base SQLite en memoria
  try {
    const reg = registroProyecto({
      camara: "senado", numero: "001/2026", titulo: "Teletrabajo rural", estado: "Radicado", estadoCodigo: "radicado",
      comision: "Comisión Séptima", legislatura: "2026-2027", fechaRadicacion: "2026-10-14", urlFuente: "https://x.test/001",
    });
    const ejecucionId = await crearEjecucion(h.db, { objetivo: "proyectos", disparador: "programado", estado: "completada" });
    await h.db.transaccion((tx) => upsertProyecto(tx, reg, { ejecucionId, origen: "programada" }));

    const lista = await h.pedir("/v1/proyectos");
    assert.equal(lista.status, 200);
    assert.equal(lista.json.meta.total, 1);
    assert.equal(lista.json.data[0].numero, "001/2026");

    const nf = await h.pedir("/v1/proyectos/no-existe");
    assert.equal(nf.status, 404);
    assert.match(nf.cabeceras.get("content-type"), /^application\/problem\+json/);
  } finally {
    await h.cerrar(); // siempre: cierra el servidor y la base
  }
});

test("el lector del Senado entiende el detalle real capturado el 16-oct-2026", () => {
  const cfg = cargarConfig(path.join(DIR_CONFIG_REAL, "senado.yaml"));
  const fuente = new FuenteSenado(cfg, new FetcherFalso({}));
  const base = registroProyecto({ camara: "senado", numero: "193/26", titulo: "x", legislatura: "2026-2027", urlFuente: "https://leyes.senado.gov.co/" });
  const html = fs.readFileSync(path.join(FX, "senado_detalle_pdly_avanzado.html"), "utf8");
  const d = fuente.parsearDetalle(html, base);
  assert.ok(d.documentos.length > 0, "el detalle real trae documentos");
});
```

Córrelo con `node --test --no-warnings pruebas/mi_primera_prueba.test.mjs`. **No lo commitees** tal cual: es de práctica (bórralo o conviértelo en una prueba real con nombre de tema, p. ej. `pruebas/<tema>.test.mjs`).

**Pruebas primero:** para un bug, escribe la prueba que lo reproduce, míralo fallar, arréglalo. Así se hicieron los últimos arreglos (`GET /v1/proyectos/%` daba 500: `INFORME-ENDURECIMIENTO-2026-10-27.md`).

---

## 5. Arquitectura en 15 líneas

1. **Fuentes:** portales públicos del Senado (`search_pdly.php` + detalle) y de la Cámara (WordPress `admin-ajax.php` + ficha HTML). Son endpoints internos, sin contrato: si cambian, la página se reporta en `problemas`.
2. **Raspador** (`servidor/raspador`): `Fetcher` con User-Agent propio, pausa de 2 s, reintentos y `robots.txt`; un lector por portal → registros normalizados (`modelos.mjs`).
3. **ETL** (`datos/etl.mjs`): `upsertProyecto` en transacción; compara contra `linea_base_programada` y guarda hitos, documentos, participantes y `cambio_proyecto`; cada corrida es una fila de `ejecucion_scraping`.
4. **Base:** MariaDB 11.8 de Hostinger (variables `OL_MYSQL_*`); SQLite solo en desarrollo, pruebas y demo. La capa `conexion.mjs` da la misma interfaz a las dos. El disco del hosting no persiste: todo estado vive en MariaDB.
5. **Resumen diario** (`resumen.mjs`): un JSON por día hábil con los cambios desde el último; alimentado solo por la corrida programada.
6. **API `/v1`** (`rutas_v1.mjs`): anónima, JSON en camelCase, errores RFC 7807 (`application/problem+json`), límite por IP (`ratelimit.mjs`) y `registro_evento` (acción, ruta sin parámetros, IP anonimizada a los 30 días).
7. **Captura bajo demanda:** `POST /v1/proyectos/captura` → 200 si lo guardado está vigente (24 h) o 202 y se consulta `GET /v1/proyectos/captura/{id}`; corre en el mismo proceso y nunca toca la línea base.
8. **Web:** React compilada a `servidor/public` y servida por la **misma** app Express (un solo origen, sin CORS, CSP «solo propio origen», fuentes tipográficas autoalojadas). El seguimiento vive en `localStorage`.
9. **Corrida diaria:** el **Cron Job de hPanel** a las 12:00 UTC (**7:00 de Bogotá**) hace `POST /interno/tareas/programada` con la cabecera `X-Token-Tareas`; responde **202** y la tarea sigue en segundo plano dentro del proceso web (`tarea_programada.mjs`): se salta fines de semana y festivos (`festivos.mjs`, `OL_DIAS_SIN_CORRIDA_EXTRA`), carga Senado y Cámara (~1 min), luego medios (RSS) y la alerta interna.
10. **Vigilante:** el **workflow de GitHub** `verificar-corrida-diaria` (13:00 UTC, 8:00 de Bogotá, L–V, y a mano) corre `herramientas/verificar_corrida.mjs`: lee `/v1/estado-datos`; si falta la corrida de hoy la dispara con el secret `OL_TOKEN_TAREAS`, espera hasta 12 min y **falla** (correo) si no aparece o falló. GitHub puede retrasar el cron horas: es respaldo, no reemplazo.
11. **`/interno/*`:** apagado (404) salvo que exista `OL_TOKEN_TAREAS` de 24+ caracteres; 403 con token malo; `estado-tareas`, `diagnostico-red`, `tareas/:nombre`. Una tarea a la vez (409); una tarea «en curso» más de 2 h deja de bloquear.
12. **`registro_evento`** guarda también las filas `TAREA programada` (iniciada, resultado, `abandonada por tiempo`), sin IP: es la huella de cada salida de la tarea.
13. **Al arrancar** (`app.mjs`): aplica el esquema, repara nombres de comisión y números de Gaceta, marca `fallida` las corridas programadas que quedaron `en_curso` (un despliegue las mata) y anonimiza IPs cada 6 h.
14. **Despliegue:** Hostinger (lsnode, socket Unix) despliega la rama **`deploy`**, carpeta **`servidor`**. Por eso la web compilada y la copia del contrato viajan commiteadas dentro de `servidor/`.
15. **Contrato:** `documentos/openapi.yaml` (completo) → `herramientas/publicar_openapi.mjs` → `servidor/documentacion/openapi.yaml` (solo lo construido) → `/openapi.yaml` y `/docs`. Una prueba falla si la copia no está al día.

> **No hay CI que corra las pruebas.** `web/.github/workflows/ci.yml` y `backend/.github/...` están dentro de subcarpetas, y GitHub solo ejecuta los workflows de `.github/workflows/` en la raíz (allí solo está el verificador de la corrida). Las pruebas se corren **a mano antes de pedir un push**.

---

## 6. Convenciones del código y finales de línea

- **Español en todo:** identificadores (`registroProyecto`, `baseEnMemoria`, `iniciarApp`), mensajes, pruebas (el nombre dice qué comportamiento se garantiza), commits y textos de la interfaz.
- **Comentarios que explican el porqué**, con la referencia de la decisión cuando existe (`D13-12`, `H-35`, `RF-ING-10`, `OL-102`, fecha de la medición). No repitas lo que el código ya dice.
- **ES modules** (`.mjs`) en el servidor; sin `dotenv` (las variables van en el panel del hosting); SQL siempre con parámetros `?`; fechas guardadas en UTC y mostradas en hora de Bogotá (`tiempo.mjs`).
- **Nunca se imprime un secreto:** de un error de la base solo se imprime el código (`codigoDeError`), no el mensaje (trae usuario y host). Respeta esa regla en logs nuevos.
- **Web:** TypeScript estricto, sin librerías de estado, `fetch` con `credentials: "omit"`, `localStorage` siempre en `try/catch`, sin recursos de terceros, el color nunca es el único canal. Ver `web/CLAUDE.md` (ojo: su parte de despliegue y de demo está desactualizada, ver sección 9).
- **Commits:** en español, primera línea descriptiva y sin tildes en la mayoría del historial reciente (`git log --oneline -12`). Quien commitee con ayuda de IA agrega la línea `Co-Authored-By:` que corresponda.

### Finales de línea (CRLF/LF mezclados): qué pasa y cómo no ensuciar el diff

`git ls-files --eol` imprime, por archivo: `i/…` = cómo está en el **índice** (lo que se commitea), `w/…` = cómo está en tu **carpeta de trabajo**, `attr/…` = reglas de `.gitattributes` (no hay ninguno en el repo).

En el repositorio del Product Lead, hoy (ejecutado):

| Índice | Carpeta de trabajo | Archivos |
| --- | --- | --- |
| `i/lf` | `w/lf` | 218 |
| `i/lf` | `w/crlf` | 50 |
| `i/lf` | `w/mixed` | 1 (`documentos/HANDOFF-OPERADOR-LEGISLATIVO-2026-10-26.md`) |
| `i/-text` / `i/none` | binarios y archivos vacíos | 58 |

Lo importante: **el índice es 100 % LF** (nadie ha commiteado CRLF). La mezcla está solo en las carpetas de trabajo, porque Git for Windows convierte a CRLF al hacer checkout y algunas herramientas escriben LF.

Qué hace cada configuración (ejecutado en clones de prueba):
- **`core.autocrlf=true`** (default en Windows): si guardas un archivo en LF o en CRLF, `git diff` no muestra diferencia de finales de línea; `git add` solo avisa `LF will be replaced by CRLF` (inofensivo). Pero el clon queda en CRLF y falla la prueba del contrato (paso 1).
- **`core.autocrlf=input` o `false`** (recomendado `input` aquí): el clon queda en LF. **Si tu editor guarda un archivo en CRLF, `git diff` lo muestra completo como cambiado** (en la prueba: 48 líneas añadidas y 48 borradas en un archivo de 48 líneas sin ningún cambio real).

Reglas para no ensuciar el diff:
1. Antes de commitear: `git diff --stat`. Si un archivo que no tocaste en contenido sale con muchos cambios, mira `git diff --stat --ignore-cr-at-eol`: si con esa opción **no sale nada**, solo cambiaron los finales de línea.
2. Para devolverlo a LF (bash, ejecutado): `sed -i 's/\r$//' ruta/al/archivo`. Si no tenías cambios reales en él: `git checkout -- ruta/al/archivo`. (No uses `Set-Content` de PowerShell 5.1: reescribe la codificación.)
3. Configura el editor para **conservar** los finales de línea del archivo (VS Code: `"files.eol": "auto"`) y **nunca** uses «convertir todo el archivo».
4. **No corras `npm run format`** ni `prettier --write`: el repo no tiene configuración de Prettier y `prettier --check src` marca **24 archivos** de la web (aun ignorando los finales de línea): reformatearía media web y ensuciaría el diff.
5. Escribe archivos nuevos en LF.

---

## 7. Git y despliegue

- **Ramas:** `main` es la rama de trabajo. **`deploy`** es lo que Hostinger publica (carpeta `servidor`). Normalmente `deploy` va un paso atrás de `main` hasta que se autoriza el despliegue. Al escribir esta guía, `origin/main` estaba en `c446cb4` y `origin/deploy` en `5ed0c44` (el commit de diferencia es de documentos y herramientas, no cambia el servidor). Ver cuántos commits separan las ramas (ejecutado):
  ```bash
  git fetch origin                                    # (sin ejecutar: habla con GitHub)
  git log --oneline origin/deploy..origin/main        # (ejecutado sobre las referencias locales: mostró c446cb4)
  ```
- **Quién autoriza:** el **Product Lead (Juan Pablo López Mejía)** autoriza **cada** push y cada despliegue, uno por uno: «solo `main`» o «`main` y `deploy`». Quien conduce **no empuja por su cuenta**. El despliegue se hace con `git push origin main:deploy` (lo dicen los comentarios de `copiar_web.mjs` y `publicar_openapi.mjs`; **sin ejecutar**).
- **Antes de pedir un despliegue:** `npm test` (servidor), `npm run lint && npm run typecheck && npm test && npm run build` (web), `node herramientas/copiar_web.mjs --dist web/dist` y `node herramientas/publicar_openapi.mjs --comprobar` si tocaste la web o el contrato; luego `git status` (que solo estén tus cambios y `servidor/public`).
- **NUNCA desplegar con una corrida en curso.** Mira `https://congreso.datalexlab.com/v1/estado-datos`: si alguna fuente dice `"estado":"en_curso"`, espera. Tampoco entre 11:55 y 12:10 UTC (6:55–7:10 de Bogotá): el arranque del proceso nuevo marca como `fallida` la corrida viva y dos días hábiles así disparan la alerta interna. (Es un GET público; máximo unos pocos por minuto. **Sin ejecutar** en esta prueba.)
- **Después de desplegar:** revisar en hPanel la pestaña de vulnerabilidades (Security → Vulnerabilities) y `/health`.
- **Emergencias:** `OL_FUENTES_CONDICIONES_REGISTRADAS` vacía = exportación apagada; `OL_TOKEN_TAREAS` corto o ausente = `/interno/*` apagado. Las cambia el Product Lead en hPanel.
- Variables secretas de hPanel y el secret de GitHub (`OL_TOKEN_TAREAS`): **solo el Product Lead** las toca.

---

## 8. REGLAS DE SEGURIDAD para el equipo

1. **Nunca** tokens, claves, contraseñas, hosts de base ni el valor de ninguna variable `OL_*`: ni en el chat, ni en la terminal compartida, ni en un commit, ni en una captura de pantalla. Si se te escapa uno, avisa **de inmediato** al Product Lead (hay que rotarlo). Para mostrar tu entorno enseña solo los **nombres** (comando de la sección 3).
2. **Nunca correr pruebas ni scripts contra la base real.**
   - `npm test` usa SQLite en memoria y **ignora** las variables `OL_MYSQL_*` (lo comprobé con valores falsos: 187 de 187 pasan, no intenta conectar).
   - `OL_PRUEBAS_MOTOR=mariadb` (y `npm run test:mariadb`, `npm run probar-mariadb`) **vacían las tablas de datos** (`DELETE FROM …`) de la base a la que apunten. Solo con una base cuyo nombre contenga «prueba», y solo por quien tiene esas credenciales. Verifiqué la guarda: con un nombre sin «prueba» aborta con `exige OL_MYSQL_DATABASE con «prueba» en el nombre` antes de conectar. **La guarda solo mira el nombre**: confirma además que el host es el de la base de prueba. **En el pair: no se usa MariaDB.**
   - **`npm start` / `node app.mjs` NO tiene guarda:** si tu terminal tiene `OL_MYSQL_*`, se conecta a esa base y **escribe** (repara comisiones y Gacetas, marca corridas, anonimiza IPs). Lo comprobé con valores falsos: intentó conectar a ese host. `npm run demo` y `sembrar_demo.mjs` **sí** se niegan (salen con código 2 si hay `OL_MYSQL_*`).
3. **Nunca llamar a `/interno/*` con credenciales reales en la demo** ni definir localmente `OL_TOKEN_TAREAS` con el valor real. En la demo local `/interno/*` responde 404 (no hay token) y así debe quedarse. Para pruebas locales se usan tokens inventados (las pruebas usan `token-largo-de-prueba-123456`). Tampoco se llama a `/interno/*` de producción desde el pair.
4. **Límite de 60 solicitudes por minuto por IP** (`/v1`, ventana fija de 60 s; 429 con `Retry-After`). Aplica **también en local** (lo medí: 60 respuestas 200 y luego 429; `/health` no cuenta). Más estrictos: `/v1/proyectos/export` y `/documentos`: 10/min; captura `POST`: 5/min. En producción **toda la oficina comparte una IP**: si el equipo navega o hace pruebas contra `congreso.datalexlab.com` a la vez, se agota el cupo. Reglas: solo GET públicos, **máximo ~30 por minuto en total**, con pausas, nunca bucles. Para trabajo local sube el límite: `OL_LIMITE_GENERAL=1000` (paso 3).
5. **Las herramientas de `herramientas/seguridad/` son solo para localhost** (por lectura, ambas se niegan a correr contra otro host sin `--permitir-remoto`; lo comprobé con `carga_humo.mjs`). No uses esa bandera.
6. **La demo local tiene las fuentes reales habilitadas** (`fuentes habilitadas: senado, camara`). La pantalla `/consultar` y `POST /v1/proyectos/captura` con un número que no esté en la base harían **solicitudes reales a los portales del Senado y la Cámara desde tu IP** (por lectura del código; no lo ejecuté). Usa los proyectos [DEMO] y no captures números nuevos en la demo.
7. **Antes de cada commit:** `git status` y `git diff --stat`. No commitees `.env*`, `*.db`, `dist/`, `node_modules/` (ya están en `.gitignore`), ni volcados de bases, ni capturas con datos reales de personas. Evita `git add -A` a ciegas.
8. **Compartir pantalla:** no abras hPanel, las variables de entorno ni los secrets de GitHub. La terminal compartida es legible por todos (y por los asistentes): trátala como pública.

---

## 9. Si algo falla (lo que yo encontré)

| Síntoma | Causa | Arreglo |
| --- | --- | --- |
| `npm test`: `fail 1`, prueba `la copia publicada está al día con el contrato completo`, mensaje «no está al día: ejecuta node herramientas/publicar_openapi.mjs» | Clon con CRLF (Git for Windows, `autocrlf=true`): `servidor/documentacion/openapi.yaml` queda con CRLF y el generador compara texto exacto. **Reproducible siempre.** | Volver a clonar con `git clone -c core.autocrlf=input …` (paso 1). **No** ejecutes `publicar_openapi.mjs` para «arreglarlo»: ensuciarías un archivo. Arreglo de fondo sugerido: `.gitattributes` con `* text=auto eol=lf` (o que la prueba normalice `\r\n`). |
| `npm test`: cuenta menos pruebas (p. ej. 175 en vez de 181) y `fail 2`: un archivo de pruebas falla **entero** | `gaceta.test.mjs` (6 pruebas) falló como bloque **una vez** en ~30 ejecuciones, justo después del primer `npm ci`; no se repitió (ni 12 veces suelto ni 8 veces en el conjunto). **Sin causa demostrada**; ya lo había visto la sesión del 27-oct. Sospecha (no probada): antivirus leyendo los fixtures recién clonados. | Repetir `npm test`. Si persiste: `node --test --no-warnings pruebas/gaceta.test.mjs` y guardar el mensaje de error. |
| `npm test -- pruebas/x.test.mjs` corre todo | El script de npm ya incluye el patrón. | `node --test --no-warnings pruebas/x.test.mjs` |
| `npm run demo` falla con `EPERM, Permission denied … datos-dev.db` | Ya hay una demo (o cualquier proceso) con el archivo SQLite abierto; Windows no deja borrarlo para volver a sembrar. | Parar la demo anterior (`Ctrl+C` o el comando de la sección 3, paso 3) y repetir. |
| `Error: listen EADDRINUSE: address already in use :::3002` | Otro proceso (tuyo o de otra sesión) usa el puerto. | Parar ese proceso, o usar otro: `$env:PORT="3011"` (y apuntar Vite con `VITE_BACKEND`). Mira de quién es antes de matarlo. |
| La web abre pero no hay datos; consola: 502 en `/v1/...`; Vite imprime `ECONNREFUSED 127.0.0.1:8000` | El proxy de Vite apunta por defecto al puerto 8000 (backend Python, ya no existe). | `VITE_BACKEND=http://127.0.0.1:3002` (paso 5). |
| Todo empieza a responder 429 | Límite de 60/min por IP también en local (el navegador, Vite y `curl` comparten `127.0.0.1`). | Esperar un minuto (`Retry-After`) o arrancar la demo con `OL_LIMITE_GENERAL=1000`. |
| `npm audit` en `web/`: «1 high severity vulnerability» (`undici` 7.30.0) | Dependencia **de desarrollo** (`jsdom` → `undici`); no viaja en la web publicada. En `servidor/`: 0. | No bloquea el arranque. `npm audit fix` cambia el lockfile: no lo hagas sin avisar. `servidor/` ya usa `undici` 7.30.1 (corregido el 26-oct); `web/` arrastra 7.30.0 por `jsdom`. |
| `npm run format` / `prettier --write` reescribe ~24 archivos | No hay `.prettierrc`; los valores por defecto no son el estilo del repo. | No lo corras. Sigue el estilo del archivo que editas. |
| `git diff` muestra un archivo entero cambiado sin que lo hayas tocado | Finales de línea (sección 6). | `git diff --stat --ignore-cr-at-eol`, luego `sed -i 's/\r$//' archivo` o `git checkout -- archivo`. |
| `web/README.md` y `web/CLAUDE.md` dicen «`python -m scripts.demo_servidor`», «uvicorn … 8000» y «`deploy/desplegar_web.sh`» | **Documentación desactualizada** (venía del backend en Python). `LEEME_indice.md` también (del 14-oct: habla de VPS, MySQL 8.0 y Caddy). | Ignorar esas partes y seguir esta guía. Arreglo sugerido: cambiar el valor por defecto de `VITE_BACKEND` en `web/vite.config.ts` a `http://127.0.0.1:3002` y reescribir esos párrafos. **No lo hice (instrucción de no tocar el repo).** |
| El PowerShell pinta en rojo `NativeCommandError` al ejecutar un comando de Node que escribe en `stderr` | Es solo cosmético en Windows PowerShell 5.1 (el comando sí terminó; mira el código de salida con `$LASTEXITCODE`). | Ignorar, o usar PowerShell 7 / bash. |
| Al guardar logs con `>` en PowerShell 5.1 salen en UTF-16 y `grep` no encuentra nada | PS 5.1 redirige en UTF-16. | Usar `\| Tee-Object archivo` o Git Bash. |
| `ExperimentalWarning: SQLite is an experimental feature` | `node:sqlite` en Node 22.x si corres `node` sin `--no-warnings`. **(sin ejecutar; con Node 24.15 no aparece)** | Usa los scripts de `npm` (ya traen `--no-warnings`) o agrega la bandera. |
| Mensajes de Node 18 o Vitest rechazando Node 23/25 | Versión no soportada (`engines`). **(sin ejecutar)** | Instalar Node 22.13+ o 24.x. |
| `npm ci` avisa `deprecated whatwg-encoding` (servidor) o `eslint@9.39.5 no longer supported` (web) | Avisos de dependencias; no son errores. | Ignorar. |

Observación menor de la interfaz (no es de arranque): en la lista de resultados el texto accesible del botón Seguir sale «el proyecto 101/2026 **del la** Cámara» (`web/src/components/BotonSeguir.tsx`, línea 48: concatena «del » + «la Cámara»). Mejor arreglarlo antes de que alguien use un lector de pantalla en la demo.

---

## 10. Acuerdos de trabajo para el pair (propuesta; el equipo la confirma al empezar)

1. **Roles:** una persona **conduce** (teclado) y otra **navega** (piensa, lee la documentación, vigila la seguridad). Se cambian cada **25 minutos** (temporizador), no cuando uno se canse.
2. **Pruebas primero:** para cada cambio, la prueba que falla antes del arreglo (sección 4). Si no se puede probar, se dice por qué.
3. **Commits pequeños:** un cambio lógico por commit, mensaje en español, `git diff --stat` antes de commitear (sección 6), sin mezclar formato con lógica.
4. **Verificación antes de cada commit:** `npm test` en `servidor/` o `npm run lint && npm run typecheck && npm test` en `web/`, según lo tocado. Como no hay CI, esta es la única red de seguridad.
5. **Quién hace push:** **solo el Product Lead autoriza y empuja** (o quien él designe en ese momento, por escrito en el chat). Nadie empuja a `deploy` sin la frase «main y deploy» del Product Lead y sin revisar `estado-datos` (sección 7).
6. **Nada de producción:** no se llama a `/interno/*`, no se toca hPanel, no se corre nada contra MariaDB. Los GET públicos son pocos y espaciados (sección 8).
7. **Lo que se decide aquí y lo que no:** valores abiertos de producto y textos legales (OQ-13, H-31, P-01) **no se deciden en el pair**; se anotan para el Product Lead (ver `web/CLAUDE.md` y el último HANDOFF).
8. **Cierre:** el navegante anota qué quedó hecho, qué quedó a medias y qué no se verificó; el conductor deja `git status` limpio o explica por qué no.

---

## 11. Qué NO pude verificar

- Clonar desde **GitHub** (repositorio privado, sin credenciales): clonar desde la ruta local es equivalente, pero la URL en esta guía es **sin ejecutar**.
- **Node 22.x** y **Node 18**: solo corrí con 24.15.0. El intento con el Node 18 de WSL se colgó (no pude comprobar el mensaje de error).
- **Linux/macOS reales:** los comandos de bash se ejecutaron en Git Bash de Windows.
- **MariaDB** (`test:mariadb`, `probar-mariadb`): no se ejecutó, a propósito.
- **Despliegue** (`git push origin main:deploy`), el workflow de GitHub y el cron de hPanel: no se ejecutaron.
- La primera ejecución de `npm test` mostró un bloque (`gaceta.test.mjs`) fallando; no pude reproducirlo ni ver su error.
- Con **`npm ci` y caché caliente** los tiempos son menores; con una red lenta, el `npm ci` de la web (372 paquetes) es lo que más tarda.

## Apéndice: tiempos medidos (PowerShell, caché de npm vacía, `c446cb4`)

| Paso | Segundos |
| --- | --- |
| `git clone` (local) | 2,1 |
| servidor: `npm ci` | 10,2 |
| servidor: `npm test` (185 pruebas) | 8,7 |
| demo: de `npm run demo` a `/health` ok | 2,7 |
| web: `npm ci` | 95,1 |
| web: `npm run lint` | 12,8 |
| web: `npm run typecheck` | 7,1 |
| web: `npm test` (46 pruebas) | 10,4 |
| web: `npm run build` | 37,5 |
| Vite: de `npm run dev` a responder | 9,6 |
| **Total** | **198,6 (3 min 19 s)** |
