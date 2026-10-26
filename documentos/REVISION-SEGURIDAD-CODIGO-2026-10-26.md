# Revisión de seguridad del código del servidor — 26 de octubre de 2026

Revisión de solo lectura de `servidor/` (más el CSP y el servido estático), con enfoque OWASP Top 10 2021 y la superficie real de la beta. Pensada para ojos nuevos después de la `PRUEBA-SEGURIDAD-2026-10-21.md`, que escribió quien hizo el código. **Esta revisión tampoco es la revisión humana independiente que pide RNF-SEG-02:** la hizo otra sesión de Claude, sin acceso al hosting ni a producción. Sirve como segunda pasada técnica; no la sustituye (ver §6 y §7).

Estado del código revisado: `main` en `826c345` más los cambios sin commitear de otra sesión en `servidor/datos/etl.mjs`, `reparaciones.mjs`, `mapeo.mjs`, `raspador/lectores.mjs` y `raspador/modelos.mjs` (se leyeron tal como están en disco; el cambio nuevo es `numeroDeGaceta`, revisado para ReDoS: sin hallazgo). Los números de línea son de esos archivos.

## 1. Resumen

| Severidad | Cantidad | Hallazgos |
| --- | --- | --- |
| 🔴 Alta | 0 | — |
| 🟠 Media | 3 | RS-01, RS-02, RS-03 |
| 🟡 Baja | 7 | RS-04 a RS-10 |
| ⚪ Info | 2 | RS-11, RS-12 |

**Lo más importante:** el límite de solicitudes por ruta (el que protege la captura bajo demanda y los portales del Congreso) se evade con solo cambiar mayúsculas en la URL (RS-01), y la captura no tiene memoria de lo que ya falló, acepta periodos arbitrarios y su cola la puede acaparar una persona (RS-02). Ninguno de los dos expone datos ni permite escribir en la base; son de abuso y disponibilidad. **No hay inyección SQL, ni traversal, ni fuga de secretos, ni vulnerabilidades en las dependencias de producción.**

### Criterio de severidad
| Nivel | Criterio |
| --- | --- |
| 🔴 Alta | Un visitante anónimo, sin condiciones especiales, obtiene datos no públicos, puede escribir o ejecutar algo, o deja sin servicio a los demás de forma sostenida. |
| 🟠 Media | Un anónimo evade o degrada un control de abuso, o fuerza carga sobre la base o sobre un tercero (los portales), de forma acotada pero **reproducida**. |
| 🟡 Baja | Exige una condición previa improbable en esta beta (portal comprometido, IPv6, token débil, función hoy apagada) o es endurecimiento con impacto pequeño. |
| ⚪ Info | Sin impacto directo; observación. |

### Tabla de hallazgos
| Id | Sev. | Archivo:línea | Qué pasa | Estado de la prueba |
| --- | --- | --- | --- | --- |
| RS-01 | 🟠 | `ratelimit.mjs:8-12`, `crear_app.mjs:104`, `rutas_v1.mjs:87` | El alcance del límite distingue mayúsculas y Express no: `POST /V1/proyectos/captura` cuenta como «general» (60/min) y no como «captura» (5/min); lo mismo con exportación y documentos | Reproducido con la app real |
| RS-02 | 🟠 | `captura.mjs:148-192`, `rutas_v1.mjs:138-139`, `mapeo.mjs:15-18`, `lectores.mjs:250,355` | La captura repite la petición al portal por cada número inexistente, acepta cualquier periodo `AAAA-AAAA+1` y su cola de 10 la acapara una persona | Reproducido con portal simulado |
| RS-03 | 🟠 | `crear_app.mjs:70-79`, `conexion.mjs:140-148` | `/health` (y la web) no tienen límite y cada `/health` consulta la base; el pool es de 4 conexiones con cola sin tope | Conteo reproducido; efecto sobre MariaDB remota no medido |
| RS-04 | 🟡 | `cache.mjs:5,22-27`, `ratelimit.mjs:40-54` | Caché de 20.000 claves con evicción FIFO: 20.001 claves nuevas borran el contador de otro visitante; las IPv6 no se agrupan por /64 | Reproducido a nivel de caché; IPv6 simulada (hoy el dominio no tiene AAAA) |
| RS-05 | 🟡 | `crear_app.mjs:129-153`, `config.mjs:92` | `/interno/*` sin límite de intentos; el token no tiene longitud mínima (uno de 3 caracteres funciona); el diagnóstico devuelve todas las cabeceras | Reproducido |
| RS-06 | 🟡 | `problemas.mjs:37-47`, `rutas_v1.mjs:108,237` | Errores 4xx de Express y del lector de cuerpos salen como 500; `pagina` sin tope superior rompe el SQL (500) | Reproducido |
| RS-07 | 🟡 | `crear_app.mjs:84-98`, `tareas/anonimizar.mjs:12-16` | `registro_evento` nunca borra filas (solo anula la IP) y guarda como `objeto` cualquier ruta inventada de hasta 500 caracteres | Reproducido |
| RS-08 | 🟡 | `raspador/fetcher.mjs:94-98` | La pausa de cortesía entre solicitudes no se cumple con solicitudes concurrentes | Reproducido |
| RS-09 | 🟡 | `lectores.mjs:122,182-190,339-345`, `portal.mjs:78`, `fetcher.mjs:64` | URLs que vienen del portal se aceptan sin validar host ni esquema (`\evil.example` cambia el host; `javascript:`/`data:` se guardan como documento) | Reproducido con datos simulados del portal |
| RS-10 | 🟡 | `rutas_v1.mjs:114-130`, `datos/consultas.mjs:104-108`, `config.mjs:91` | La exportación (hoy cerrada) cargará hasta 100.000 filas en memoria por solicitud, 10 por minuto y por IP | Por lectura; hoy apagada |
| RS-11 | ⚪ | `crear_app.mjs:24,58-67` | Observaciones de cabeceras y CSP | — |
| RS-12 | ⚪ | `web/package.json` | `npm audit` de la web: 1 alta en `undici` dentro de `jsdom` (solo desarrollo) | Medido |

## 2. Alcance y método

- **Leído completo:** `crear_app.mjs`, `app.mjs`, `ratelimit.mjs`, `cache.mjs`, `captura.mjs`, `config.mjs`, `problemas.mjs`, `rutas_v1.mjs`, `base_datos.mjs`, `conexion.mjs`, `datos/{consultas,util,etl,medios,ejecuciones}.mjs`, `mapeo.mjs`, `raspador/{fetcher,portal,fuentes,lectores,modelos}.mjs`, `tareas/{anonimizar,alerta_interna,medios,programada}.mjs`, `medios/{feed,temas}.mjs`, `documentacion/{index.html,iniciar.js}`, el esquema MariaDB (índices y columnas).
- **Contexto previo:** `PRUEBA-SEGURIDAD-2026-10-21.md` y el handoff del 26-oct. No se repite H-1 (cerrado) ni lo que esa prueba ya cubrió (48 entradas hostiles).
- **Reproducción, solo en local, sin tocar producción ni los portales:**
  1. La app real (`PORT=3996 node servidor/app.mjs`, SQLite en una carpeta temporal) para RS-01 (exportación) y RS-06. Se apagó al terminar y se comprobó que dejó de responder.
  2. Un arnés de pruebas fuera del repositorio que importa `crearApp()` con SQLite en memoria y un **fetcher falso** que cuenta llamadas: así la captura se probó sin enviar una sola petición a los portales reales. Ráfagas, cola, caché, `/health` (el conteo de 300 consultas), `/interno` y estático se probaron ahí.
  3. Para `/interno` se usó un token de prueba generado al vuelo; no se leyó ni se usó ningún valor real de token, clave o variable de entorno.
- **Secretos:** patrones sobre todo el árbol versionado (`git grep`), archivos sensibles en el árbol y en el historial (47 commits), y `git log -S` sobre nombres de variables de secretos. Solo se imprimieron nombres de archivo y la forma de las líneas, nunca valores.
- **Dependencias:** `npm audit` de `servidor/` y `web/`, con y sin desarrollo.
- **Entorno de prueba:** Windows, Node 24.15; producción es Linux con Node 22.x. Las pruebas de traversal con `\` y `%5c` se hicieron igual, pero el sistema de archivos distinto es un límite (§6).

## 3. Hallazgos

### RS-01 — El límite por ruta se evade con mayúsculas 🟠 Media
**Dónde:** `ratelimit.mjs:8-12` (`alcance`), `crear_app.mjs:104` (le pasa `req.originalUrl` tal cual), `rutas_v1.mjs:87` (`express.Router()` con el valor por defecto, que no distingue mayúsculas).

**Qué pasa:** `alcance()` decide el cubo del límite comparando la ruta de forma exacta y en minúsculas (`/v1/proyectos/captura`, `/v1/proyectos/export`, `/documentos`). Express enruta sin distinguir mayúsculas, así que `/V1/proyectos/captura` llega al mismo manejador pero cae en el cubo «general» (60 por minuto) en vez de «captura» (5) o «costoso» (10). Es la misma clase de fallo que H-1 (un control de abuso que la entrada controla), aunque más acotado: no desactiva el límite, lo multiplica por 12 en captura y por 6 en exportación y documentos.

**Reproducción mínima (app real, sin llamar a los portales):**
```bash
PORT=3996 OL_RUTA_DB=/tmp/rs.db node servidor/app.mjs &
for i in $(seq 1 15); do curl -s -o /dev/null -w "%{http_code} " http://127.0.0.1:3996/v1/proyectos/export; done   # 403 ×10, 429 ×5
for i in $(seq 1 15); do curl -s -o /dev/null -w "%{http_code} " http://127.0.0.1:3996/V1/PROYECTOS/export; done   # 403 ×15, ningún 429
```
(403 es el estado normal de la exportación mientras no haya condiciones registradas; lo que importa es el 429.) Con el arnés y portal simulado: `POST /v1/proyectos/captura` ×20 → 5 aceptadas y 15 con 429; `POST /V1/proyectos/captura` ×20 → **20 aceptadas y 20 peticiones al portal simulado**; `/v1/Proyectos/Captura`, igual.

**Impacto real en esta beta:** quien lo sepa puede enviar 60 capturas por minuto por IP en lugar de 5, cada una con una petición al portal del Senado o de la Cámara (RS-02). Es justo el abuso hacia los portales que H-1 quería impedir. No hay fuga de datos.

**Corrección propuesta:**
```diff
--- a/servidor/ratelimit.mjs
+++ b/servidor/ratelimit.mjs
   function alcance(metodo, ruta) {
-    if (metodo === "POST" && ruta.replace(/\/+$/, "") === "/v1/proyectos/captura") return "captura";
-    if (ruta.startsWith("/v1/proyectos/export") || ruta.includes("/documentos")) return "costoso";
+    const r = ruta.toLowerCase();
+    if (metodo === "POST" && r.replace(/\/+$/, "") === "/v1/proyectos/captura") return "captura";
+    if (r.startsWith("/v1/proyectos/export") || r.includes("/documentos")) return "costoso";
     return "general";
   }
--- a/servidor/rutas_v1.mjs
+++ b/servidor/rutas_v1.mjs
-  const router = express.Router();
+  const router = express.Router({ caseSensitive: true }); // y /V1/... deja de existir
```
Las dos líneas se refuerzan entre sí: la primera cierra el hueco aunque cambie el enrutado; la segunda hace que las variantes en mayúsculas den 404. Añadir a `seguridad.test.mjs` un caso que repita el bucle de arriba con `/V1/PROYECTOS/export` y exija 429 a la 11.ª.

### RS-02 — La captura bajo demanda amplifica sobre los portales y su cola se acapara 🟠 Media
**Dónde:** `captura.mjs:148-192` (`solicitar`), `rutas_v1.mjs:138-139` (validación), `mapeo.mjs:15-18` (`periodoValido`), `lectores.mjs:250,355-365` (el Senado pide **todo el listado de la legislatura** en cada captura).

**Qué pasa (cuatro puntos, todos reproducidos con el portal simulado):**
1. **Sin memoria de los fallos.** Un número que el portal no tiene termina como «fallida» y no deja nada que impida repetirlo: 7 solicitudes del mismo número inexistente → 7 peticiones al portal y 7 filas en `ejecucion_scraping`.
2. **Periodo arbitrario.** `periodoValido` solo exige `AAAA-AAAA+1`: `0000-0001`, `1990-1991` y `2999-3000` se aceptan y viajan al portal como `legislatura` (4 de 4 llegaron como POST al portal simulado). No son datos que la beta guarde.
3. **El número no tiene forma.** Cualquier cadena de 1 a 40 caracteres se acepta; en la Cámara viaja como término de búsqueda del portal.
4. **Cola acaparable.** El tope de 10 en cola y 2 concurrentes (`captura.mjs:171`) es global: con 12 solicitudes simultáneas de IP distintas, 10 se aceptaron y 2 recibieron 503; un visitante legítimo que llega después también recibe 503 («Hay demasiadas capturas en curso»). Con RS-01 una sola IP basta para mantenerla llena; con RS-01 corregido hacen falta varias.

Lo que **no** hay: SSRF. El visitante no controla ninguna URL: el host y la ruta salen del YAML y el número va con `encodeURIComponent` (Senado) o como campo de formulario (Cámara). Los tiempos reales de una captura contra los portales no se midieron (el fetcher era falso); la ocupación de la cola depende de ellos.

**Reproducción mínima:** con el arnés (portal simulado). Para repetir sin él, hay que apuntar `servidor/raspador/config/*.yaml` a un servidor local; **no** repetirlo contra la app real con `fuentes` habilitadas, porque llegaría a los portales.

**Impacto real:** carga evitable sobre los portales del Congreso (donde la beta es huésped y el respeto a su política es una condición de la fuente), crecimiento de `ejecucion_scraping` y una función estrella que un visitante puede dejar caída. Está acotado por 2 concurrentes y la pausa de 2 s (que además no se cumple, RS-08).

**Corrección propuesta (en orden de utilidad):**
```diff
--- a/servidor/captura.mjs  (en ejecutar(), rama «no encontrado»)
         if (registroPortal === null) {
           final.estado = "fallida";
           mensaje = MENSAJE_NO_ENCONTRADO;
+          cache.setJson(`captura-negativa:${k}`, ejecucionId, 600); // 10 min sin volver a preguntar al portal
--- a/servidor/captura.mjs  (en solicitar(), antes del candado)
+      const negativa = cache.getJson(`captura-negativa:${k}`);
+      if (negativa) return { vigente: false, ejecucionId: negativa };
--- a/servidor/rutas_v1.mjs  (tras periodoValido)
+    const actual = Number(periodoDeFecha(hoyBogota()).slice(0, 4));
+    const anio = Number(b.periodoLegislativo?.slice(0, 4));
+    if (!(anio >= actual - 3 && anio <= actual)) errores.push("periodoLegislativo: fuera del rango que la beta consulta");
+    if (typeof b.numero === "string" && !/^[\p{L}\p{N}][\p{L}\p{N} .\/-]{0,39}$/u.test(b.numero)) errores.push("numero: caracteres no admitidos");
```
Y un tope **global** de capturas por minuto, independiente de la IP, además de la cola: `if (cache.incrWindow("captura:global", 60) > config.capturaMaxPorMinuto) throw new CapturaOcupada()` (por ejemplo 20). El rango de periodos y el patrón del número son decisión del Product Lead (§5, D-2); si algún número real trae otros caracteres, el patrón los rechazaría.

### RS-03 — `/health` y la web sin límite; pool de la base sin cola acotada 🟠 Media (confianza baja sobre el impacto)
**Dónde:** `crear_app.mjs:70-79` (`/health` hace `SELECT 1` en cada llamada y está fuera del límite; el límite solo envuelve `/v1`, líneas 100-120), `conexion.mjs:140-148` (`createPool` con `connectionLimit: 4` y sin `queueLimit` ni tiempo de espera).

**Reproducción:** 300 `GET /health` seguidos → 300 respuestas 200 y 300 consultas a la base (contadas envolviendo `db.una`); 300 `GET /` → 300 respuestas 200. Sin 429 en ningún caso.

**Impacto real:** `/health` es anónimo y no cuesta nada llamarlo; cada llamada ocupa una de las 4 conexiones. Una inundación lo bastante grande hace esperar a las consultas de `/v1` en la cola del pool (sin tope, así que también crece la memoria). El hosting compartido puede tener su propio freno delante: **no se midió contra MariaDB remota**, donde cada consulta cuesta mucho más que en SQLite. Por eso se deja en Media y no en Alta.

**Corrección propuesta:**
```diff
--- a/servidor/crear_app.mjs
-  app.get("/health", async (req, res) => {
-    const estado = { status: "ok", db: true, cache: true };
-    try {
-      await db.una("SELECT 1 AS uno");
+  let salud = { t: 0, estado: null };
+  app.get("/health", async (req, res) => {
+    if (salud.estado && Date.now() - salud.t < 5000) return res.set("Cache-Control", "no-store").status(salud.estado.status === "ok" ? 200 : 503).json(salud.estado);
+    const estado = { status: "ok", db: true, cache: true };
+    try {
+      await db.una("SELECT 1 AS uno");
     } catch { ... }
+    salud = { t: Date.now(), estado };
--- a/servidor/conexion.mjs
     connectionLimit: conexiones,
     waitForConnections: true,
+    queueLimit: 100,       // más allá de esto la consulta falla rápido en vez de acumularse
+    connectTimeout: 10_000,
```
Si el hosting mide disponibilidad con `/health`, 5 s de caché no cambia nada. Alternativa: pasar `/health`, `/docs` y la web por un límite propio (p. ej. 120/min por IP).

### RS-04 — Caché de 20.000 claves con evicción FIFO e IPv6 sin agrupar 🟡 Baja
**Dónde:** `cache.mjs:5` (`maxClaves = 20_000`), `cache.mjs:22-27` (cuando está llena, borra la clave más antigua *insertada*, no la que vence primero), `ratelimit.mjs:40-54` (la clave del límite es la dirección completa).

**Reproducción:** (a) a nivel de caché: un contador de 60/60 de una IP se pierde (`null`) tras insertar 20.001 claves distintas; llenar la caché cuesta 12 ms. (b) Con 75 direcciones IPv6 distintas dentro del mismo /64 (simuladas con la cabecera, porque localmente no hay proxy que anexe la IP real) → 75 respuestas 200: cada dirección tiene su propio contador.

**Impacto real:** hoy bajo. Para llenar la caché hacen falta 20.000 «IP» distintas en menos de un minuto: con IPv4 es una red de bots; con IPv6, una sola conexión doméstica o móvil (/64 = 2⁶⁴ direcciones). **La consulta DNS del dominio (26-oct, resolutor local) no devolvió registro AAAA**, así que hoy el sitio no se alcanza por IPv6 y el vector está latente; basta con que Hostinger active IPv6 o una CDN para que deje de estarlo. Además la evicción puede borrar candados de captura (`captura-candado:*`) y permitir capturas duplicadas del mismo proyecto.

**Corrección propuesta:** (1) agrupar las IPv6 por /64 al formar la clave del límite y mapear `::ffff:a.b.c.d` a IPv4; (2) subir `maxClaves` a 100.000 (unos 10 MB) o llevar los contadores del límite a un mapa aparte del de candados para que unos no desalojen a los otros.
```js
// ratelimit.mjs — esbozo
function claveIp(ip) {
  const mapeada = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapeada) return mapeada[1];
  if (!ip.includes(":")) return ip;
  const [cab, cola = ""] = ip.split("::");
  const a = cab ? cab.split(":") : [], b = cola ? cola.split(":") : [];
  const todo = ip.includes("::") ? [...a, ...Array(8 - a.length - b.length).fill("0"), ...b] : a;
  return todo.slice(0, 4).map((h) => h.toLowerCase().padStart(4, "0")).join(":") + "::/64";
}
```
(usarla en `evaluar` y en `rl429log:` de `crear_app.mjs:108`; la IP **completa** se sigue guardando en `registro_evento`).

### RS-05 — `/interno/*`: sin límite de intentos, sin longitud mínima, diagnóstico amplio 🟡 Baja
**Dónde:** `crear_app.mjs:129-134` (`exigirToken`), `crear_app.mjs:138-153` (diagnóstico), `config.mjs:92` (`tokenTareas: env.OL_TOKEN_TAREAS || null`).

**Lo que está bien (verificado):** sin la variable la ruta no existe (404); la comparación es en tiempo constante (se hashean los dos lados con SHA-256 antes de `timingSafeEqual`); el token por query (`?token=`) no se acepta; `Authorization: Basic` + token correcto en `X-Token-Tareas` da 403 (sin fallback, aceptable); el diagnóstico excluye `authorization`, `cookie` y `x-token-tareas` y no devuelve variables de entorno; `GET` sobre las rutas de tareas da 404.

**Lo que no:**
1. 300 tokens falsos seguidos → 300 × 403, sin 429 ni retardo: `/interno` queda fuera del límite (que solo cubre `/v1`). Con el token de 64 caracteres que describe el handoff es inviable de adivinar; si alguien pusiera uno corto, no habría freno.
2. `config.mjs` no valida la longitud: con `OL_TOKEN_TAREAS` de 3 caracteres la ruta funcionó sin ninguna advertencia (el H-6 de la prueba anterior queda como «comprobar a mano»; aquí sigue sin comprobación en código).
3. `/interno/diagnostico-red` sigue en producción aunque H-1 está cerrado. Con token devuelve todas las cabeceras que llegan (incluidas las internas del proxy del hosting y las de la persona que consulta). No es público, pero es superficie que ya no cumple función.

**Corrección propuesta:**
```diff
--- a/servidor/config.mjs
-    tokenTareas: env.OL_TOKEN_TAREAS || null,
+    tokenTareas: tokenValido(env.OL_TOKEN_TAREAS),   // null (y aviso) si tiene menos de 32 caracteres
--- a/servidor/crear_app.mjs (exigirToken)
+  function exigirToken(req) {
+    if (!config.tokenTareas) throw new ErrorHttp(404);
+    const ip = ipCliente(req, config.proxySaltos, config.ipCabecera);
+    if (cache.ttl(`tok403:${ip}`) > 0 && cache.getJson(`tok403:${ip}`) >= 10) throw new ErrorHttp(429, "Demasiados intentos.");
     ...
-    if (!dado || !igualesEnTiempoConstante(dado, config.tokenTareas)) throw new ErrorHttp(403, "Token inválido.");
+    if (!dado || !igualesEnTiempoConstante(dado, config.tokenTareas)) { cache.incrWindow(`tok403:${ip}`, 60); throw new ErrorHttp(403, "Token inválido."); }
```
(`cache.getJson` devuelve el contador porque `incrWindow` guarda el número en `valor`; si se prefiere, exponer un `cache.contador(clave)`.) Y retirar `/interno/diagnostico-red` tras confirmar con el Product Lead, o dejarlo detrás de `OL_DIAGNOSTICO_RED=1`. **Antes de exigir 32 caracteres, confirmar que el token vigente los tiene** (el handoff dice 64): si no, el cron dejaría de funcionar en el siguiente despliegue.

### RS-06 — Errores 4xx que salen como 500, y `pagina` sin tope 🟡 Baja
**Dónde:** `problemas.mjs:37-47` (solo reconoce `ErrorHttp`, `entity.parse.failed` y `entity.too.large`; todo lo demás es 500), `rutas_v1.mjs:108` y `:237` (`pagina` con `min: 1` y sin `max`).

**Reproducción (app real y arnés):**
- `GET /v1/proyectos/%` → **500** (Express lanza `URIError` con `status 400` al decodificar el parámetro); el log dice `[error] URIError`.
- `POST /v1/proyectos/captura` con `Content-Encoding: gzip` y cuerpo que no es gzip → **500**.
- `GET /v1/proyectos?pagina=99999999999999999999` y `?pagina=` + 400 nueves → **500** (el `OFFSET` desborda en SQLite: `ERR_SQLITE_ERROR` en el log; en MariaDB se espera un error de sintaxis parecido, **no probado**).
- `pagina=9007199254740993` → 200 con lista vacía (el valor ya no es exacto, pero la consulta funciona).

**Impacto real:** no hay fuga (el cuerpo es `Error interno`, sin pila ni rutas, y el log solo trae el código). El costo es ruido: falsos 5xx en cualquier medición de disponibilidad, una línea `[error]` y una fila `error 500` en `registro_evento` por cada intento, y una forma barata de hacer subir las métricas de error.

**Corrección propuesta:**
```diff
--- a/servidor/problemas.mjs (manejadorDeErrores)
+    const estado = Number(err?.status ?? err?.statusCode);
+    if (estado >= 400 && estado < 500) return enviarProblema(res, estado, null, req.path);
     registro.error("[error]", err?.code || err?.name || "desconocido");
--- a/servidor/rutas_v1.mjs
-    const pagina = l.entero("pagina", { min: 1, porDefecto: 1 });
+    const pagina = l.entero("pagina", { min: 1, max: 100_000, porDefecto: 1 });   // en /proyectos y en /noticias
```

### RS-07 — `registro_evento` crece sin límite y guarda texto elegido por el visitante 🟡 Baja
**Dónde:** `crear_app.mjs:84-98` y `116-118` (una fila por cada solicitud a `/v1`, incluidos los 404), `tareas/anonimizar.mjs:12-16` (solo hace `UPDATE … SET ip = NULL`; no hay ningún `DELETE` en el código de `servidor/`), `esquema/ola1.mariadb.sql:187-194`.

**Reproducción:** 40 `GET /v1/<200 caracteres hex>` → 40 respuestas 404 y **40 filas nuevas**, con `objeto` de hasta 204 caracteres (el límite es 500). La tabla nunca se vacía.

**Impacto real:** hasta 60 filas por minuto por IP (el límite de 429 ya no escribe, H-2); con el tráfico previsto de la beta es lento, pero la cuota de la base del hosting es finita y desconocida, y un script paciente puede llenarla. Es además una cuestión de minimización de datos: se conserva, indefinidamente, la ruta completa de cada solicitud y, durante 30 días, la IP. La IP **sí** se anonimiza como dice la política (`app.mjs:47-55` al arrancar y cada 6 h, y en cada corrida programada).

**Corrección propuesta:** (1) registrar los 404 de rutas desconocidas con un `objeto` fijo (`/v1/(desconocida)`), no con el texto recibido; (2) borrar filas viejas en la misma tarea de anonimización:
```diff
--- a/servidor/tareas/anonimizar.mjs
   const r = await db.ejecutar("UPDATE registro_evento SET ip = NULL WHERE ip IS NOT NULL AND ocurrido_at < ?", [aSql(limite)]);
+  await db.ejecutar("DELETE FROM registro_evento WHERE ocurrido_at < ?", [aSql(new Date(ahora.getTime() - retencionDias * 86_400_000))]);
```
con `retencionDias` nuevo en `config.mjs` (por ejemplo 180). El plazo es decisión del Product Lead con el abogado (§5, D-3).

### RS-08 — La pausa de cortesía entre solicitudes no se cumple con concurrencia 🟡 Baja
**Dónde:** `raspador/fetcher.mjs:94-98` (`_esperar` calcula la espera y la duerme sin turno), `captura.mjs:41-69` (2 trabajos concurrentes) y `app.mjs:45,84` (la captura y la corrida programada comparten **el mismo** `Fetcher`).

**Reproducción:** 4 `get` concurrentes con `delaySeg = 0,4` → se disparan a los 1, 407, 408 y 409 ms: tres salen juntas.

**Impacto real:** RF-ING-05 promete «pausa entre solicitudes»; con capturas simultáneas (o una captura durante la corrida de las 7:00) los portales reciben ráfagas de 2 a 3 peticiones sin pausa. Es un asunto de buena ciudadanía hacia el Congreso más que de seguridad, pero encaja con RS-02. La petición de `robots.txt` tampoco pasa por la pausa.

**Corrección propuesta:**
```diff
--- a/servidor/raspador/fetcher.mjs
   async _esperar() {
-    const falta = this.delayMs - (this._reloj() - this._ultimo);
-    if (falta > 0) await this._dormir(falta);
-    this._ultimo = this._reloj();
+    this._turno = (this._turno || Promise.resolve()).then(async () => {
+      const falta = this.delayMs - (this._reloj() - this._ultimo);
+      if (falta > 0) await this._dormir(falta);
+      this._ultimo = this._reloj();
+    });
+    return this._turno;
   }
```

### RS-09 — URLs que vienen del portal se aceptan sin validar 🟡 Baja (defensa en profundidad)
**Dónde:** `lectores.mjs:122` (URL de detalle de la Cámara), `lectores.mjs:182-190` y `:332-345` (enlaces a documentos), `portal.mjs:78` (`_url`), `fetcher.mjs:64` (`redirect: "follow"`), `modelos.mjs:66` (`registroDocumento` no valida nada).

**Reproducción (datos simulados de la Cámara, sin red):**
- `link_web = "\\evil.example"` → `urlDetalle = https://evil.example/`: WHATWG trata la barra invertida como `/`, y `lectores.mjs:122` solo quita barras normales al inicio. Esa URL **se pide después** con `fetcher.get`.
- Documentos con `href="javascript:alert(1)"`, `data:text/html,hola` y `http://evil.example/a.pdf` → los tres se aceptan y se guardan en `documento.url_origen`, y la API los entrega como `urlOrigen`.

**Impacto real:** exige un portal comprometido o una intercepción de HTTPS: hoy es teórico. Si ocurriera, el servidor de la beta pediría URLs elegidas por el atacante (SSRF de segundo orden, incluidas direcciones internas porque los redireccionamientos se siguen sin límite de host) y la web mostraría un enlace `javascript:`. Lo mitiga que la web usa React 19 (que bloquea `javascript:` en `href`) y el CSP `default-src 'self'` sin `unsafe-inline` en scripts. Las noticias sí validan el esquema (`medios/feed.mjs:10-21`, `normalizarEnlace`); los documentos, no.

**Corrección propuesta:** una función única para las URLs de los portales y usarla en `_url`, en los dos lectores y en `registroDocumento`:
```js
export function urlDelPortal(href, baseUrl, { mismoOrigen = true } = {}) {
  let u; try { u = new URL(href, baseUrl); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (mismoOrigen && u.origin !== new URL(baseUrl).origin) return null;
  return u.toString();
}
```
y en `fetcher.mjs` `redirect: "manual"` aceptando solo un salto al mismo origen. Los documentos que legítimamente estén en otro host (Imprenta Nacional, por ejemplo) se pueden permitir con `mismoOrigen: false` y una lista de dominios `*.gov.co`. Esa lista es una decisión del Product Lead (§5, D-4).

### RS-10 — La exportación, cuando se abra, cargará mucha memoria 🟡 Baja hoy, 🟠 Media si se abre sin cambios
**Dónde:** `rutas_v1.mjs:114-130`, `datos/consultas.mjs:104-108` (`SELECT … LIMIT ?` con `exportMaxFilas`), `config.mjs:91` (100.000 por defecto), `ratelimit.mjs` (cubo «costoso»: 10 por minuto por IP).

**Qué pasa:** hoy responde 403 porque `OL_FUENTES_CONDICIONES_REGISTRADAS` está vacío (decisión D13-16). Cuando se habilite, cada solicitud leerá hasta 100.000 filas, las convertirá en objetos y las serializará con `res.json` en memoria: del orden de decenas de MB por solicitud, 10 por minuto por IP, en un proceso de hosting compartido con memoria limitada. No se midió porque la base de pruebas tiene pocos proyectos.

**Corrección propuesta (antes de abrir la exportación):** bajar el cubo «costoso» a 2–3 por minuto, fijar `OL_EXPORT_MAX_FILAS` en un valor realista (el total de proyectos en trámite cabe en unos miles), y guardar el resultado en memoria 5 minutos por combinación de filtros. Relacionado con la decisión 1 del handoff.

### RS-11 — Observaciones sobre cabeceras y CSP ⚪ Info
Verificado con la app real (`/`, `/docs/`, `/openapi.yaml`, `/v1/*`, `/health`, rutas inexistentes):
- Todas llevan `Strict-Transport-Security: max-age=31536000`, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` y `Permissions-Policy`. La web y `/docs` llevan CSP; `/v1` y `/health` no (son JSON con `nosniff`: aceptable).
- CSP: `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`. Sin scripts en línea ni de terceros. `unsafe-inline` solo en estilos (lo necesitan React y Swagger UI). Podría añadirse `object-src 'none'` (ya cubierto por `default-src`) y, si se quisiera cerrar más, `Cross-Origin-Opener-Policy: same-origin` y `Cross-Origin-Resource-Policy: same-origin`.
- HSTS sin `includeSubDomains` ni `preload`: razonable mientras `datalexlab.com` aloje otros subdominios.
- Rutas inexistentes (`/assets/nope.js`, `/robots.txt`, `/.env`) devuelven la página de la web con 200 (ya anotado como H-7); con `nosniff` el navegador no ejecuta ese HTML como script.
- Swagger UI 5.34.0 con `tryItOutEnabled: false` y `url` fija: no admite `?url=` ni `configUrl` de terceros, y el CSP bloquearía cargar una especificación ajena.
- El `fetcher` no limita el tamaño de lo que descarga salvo en los feeds (`maxBytes`, y aun así se bufferiza entero antes de comprobarlo; `fetcher.mjs:127-128`). Los portales son confiables; es solo robustez.

### RS-12 — Dependencias ⚪ Info
- `servidor/`: `npm audit` → **0 vulnerabilidades**, con y sin desarrollo (`express 4.22.3`, `cheerio 1.2.0` → `undici 7.30.1`, `mysql2 3.24.6`, `yaml 2.9.1`, `robots-parser 3.0.1`).
- `web/`: `npm audit --omit=dev` → 0. `npm audit` completo → **1 alta**: `undici 7.30.0` dentro de `jsdom 29.1.1`, que es una dependencia de desarrollo (pruebas). No entra en el paquete compilado ni en el despliegue. Se corrige con `npm audit fix` (subir `undici` a 7.30.1, igual que ya se hizo en `servidor/`); conviene hacerlo para no ver la advertencia y porque `web/` se compila en esta máquina.

## 4. Lo que se revisó y no tiene hallazgo

| Área | Qué se hizo | Resultado |
| --- | --- | --- |
| A03 Inyección SQL | Lectura de todas las consultas de `datos/{consultas,etl,medios,ejecuciones}.mjs`, `resumen.mjs` y `rutas_v1.mjs`; 13 entradas hostiles más en `/v1/proyectos` (`' OR 1=1--`, `%00`, `q[a]=…`, `%`, objetos en la query) | Todo con marcadores `?`. No hay `ORDER BY` ni `LIMIT` elegidos por el visitante (`ORDEN` es constante; `tamanoPagina` ≤ 100; `ano` entre 1990 y 2100; `actualizarEjecucion` arma columnas solo desde claves internas). `LIKE` con `ESCAPE '!'` y `escaparLike`. |
| FULLTEXT / LIKE | `condicionTexto`: las palabras salen de `q.match(/[\p{L}\p{N}_]+/gu)`; el booleano es `+palabra*` | Sin operadores de FULLTEXT posibles (`+ - < > ( ) ~ * " @` quedan fuera). Existen los índices `ft_proyecto_titulo` y `ft_documento_texto` en el esquema. Con `q` de hasta 200 caracteres el costo está acotado por el límite de 60/min. **No se probó en MariaDB real.** |
| Parámetros de la query | `lector()`: arreglos rechazados, objetos de `qs` se convierten en el texto `[object Object]` (inofensivo), enteros con `^-?\d+$`, fechas validadas | Sin hallazgo, salvo el tope de `pagina` (RS-06) |
| Client-side escaping de `mysql2.query` | Los parámetros que llegan a `query` son siempre cadenas, números o fechas validadas; ningún arreglo u objeto del visitante llega ahí | Sin hallazgo (el riesgo conocido de `query` con objetos no aplica) |
| A01 Control de acceso, `/interno/*` | Ver RS-05 | Comparación en tiempo constante, ruta inexistente sin token configurado, sin token en query |
| A05 Servido estático, `/docs`, `/openapi.yaml` | 22 rutas de traversal (`..`, `%2e%2e`, `%2f`, `\`, `%5c`, `%00`, doble codificación) bajo `/`, `/docs`, `/assets`; archivos del servidor (`/app.mjs`, `/package.json`, `/datos-dev.db`, `/esquema/*.sql`, `/node_modules/*`, `/.env`, `/.git/config`) | Ninguna devuelve código ni datos: `express.static` rechaza los `..` y el respaldo de la SPA devuelve la página. Las carpetas servidas son solo `public/` y `documentacion/` (esta con Swagger UI sin modificar y la especificación) |
| Respaldo de la SPA | `^/(?!v1/|interno/|health$).*` | `/v1`, `/health/`, `/interno` sin barra caen en la SPA (sin consecuencia). `/V1/...` ya no es un hueco una vez corregido RS-01 |
| A04 SSRF / URL elegida por el visitante | Rastreo del número y el periodo hasta la petición HTTP | El visitante no controla host, ruta ni esquema. Ver RS-02 (abuso de volumen) y RS-09 (datos del portal) |
| Fugas de información (RFC 7807) | Todas las respuestas de error del arnés | `type: about:blank`, título fijo, `detail` constante, `instance` con la ruta recibida (no es HTML; `problem+json` con `nosniff`). Sin pila, rutas del servidor, SQL ni mensajes de mysql2 |
| `/health` | Cuerpo | `{status, db, cache}` booleanos. Sin versión, host ni configuración. (Ver RS-03 por el costo) |
| Registro (`console.*`) | Todos los `console.*` y `registro.*` de `servidor/` | Solo códigos de error (`e.code`/`e.name`) y contadores. No imprimen mensajes de `mysql2`, URLs ni parámetros. `resumenErrorBase` oculta usuario y host. `app.mjs:31` imprime solo nombres de variables que faltan |
| Cuerpos grandes / JSON | `express.json({limit:"10kb"})` solo en la captura; 12 KB → 400; JSON roto → 400; arreglo → 422; `text/plain` → ignorado; `__proto__`/`constructor` → ignorados (422) | Sin hallazgo. (El `gzip` inválido sale 500: RS-06) |
| ReDoS | Todas las expresiones de `servidor/` (fetcher, lectores, mapeo, modelos, feed, temas, `numeroDeGaceta` sin commitear). La regla de estados del YAML (`new RegExp`, `portal.mjs:74`) viene del repositorio | Sin anidamientos peligrosos. Probadas con 50.000 espacios y 50.000 dígitos: 0–1 ms. Las expresiones de los lectores corren sobre texto del portal, no del visitante |
| Tareas largas dentro del proceso web | `/interno/tareas/:nombre` | `enCurso` impide dos a la vez; `max_paginas` ≤ 500 y `max_segundos` ≤ 3600; devuelve 202 y trabaja en segundo plano; los errores no tumban el proceso. La captura se limita a 2 concurrentes (ver RS-02/RS-08) |
| XML de los feeds | `cheerio` en `xmlMode` | Sin expansión de entidades personalizadas; el tamaño del feed se limita a 3 MB tras descargar (RS-11) |
| Webhook de alerta | `OL_ALERTA_WEBHOOK_URL` | Solo viene del entorno; el cuerpo es un texto fijo con el nombre de la fuente; no incluye datos del visitante |
| Secretos en el repositorio | `git grep` con 14 patrones (AWS, GitHub, Slack, JWT, claves privadas, URL con clave, etc.) sobre el árbol; archivos `.env`, `.pem`, `.key`, `.db`, `.bak` en árbol e historial; `git log -S` sobre `OL_TOKEN_TAREAS=`, `OL_MYSQL_PASSWORD=`, `X-Token-Tareas:`, `Bearer ` | **Sin credenciales.** Las coincidencias de `mysql://` están en 6 archivos de la pila anterior (`backend/.env.example`, CI, README, comentario de `config.py`, un handoff y el volcado de código del backend) y todas usan una clave de ejemplo (marcador), comprobado por su forma sin imprimirla. Las coincidencias de `X-Token-Tareas:` en el historial son comandos de ejemplo con marcadores (`<token>`, `$(Get-Clipboard)`, variables); ninguna trae un valor real. `servidor/datos-dev.db` existe en disco pero está ignorado y nunca se versionó |
| Datos personales | `registrarEvento` y `anonimizar` | La IP se anula a los 30 días (variable `OL_IP_ANONIMIZAR_DIAS`) al arrancar, cada 6 h y en cada corrida. Los 429 ya no escriben una fila por solicitud (H-2). No se guardan parámetros de consulta ni cuerpos. Ver RS-07 por la retención de las filas |

## 5. Decisiones que necesita el Product Lead

| # | Decisión | Mi recomendación |
| --- | --- | --- |
| D-1 | ¿Corregir RS-01, RS-02 (negativa y rango de periodos) y RS-06 antes del 2-nov? Son cambios pequeños, con pruebas fáciles, y tocan `servidor/`. | Sí. Los tres cabrían en un solo commit. Lo hace la sesión principal, no esta revisión |
| D-2 | **Captura bajo demanda:** ¿qué periodos legislativos se permiten (el actual y los 3 anteriores es mi propuesta), cuánto tiempo se recuerda un «no encontrado» (10 min) y cuál es el tope global de capturas por minuto (20)? ¿Aceptas rechazar números con caracteres raros? | Aceptar los valores de arriba; ajustarlos tras ver los números reales de proyectos |
| D-3 | **Registro de eventos:** ¿cuántos días se conservan las filas (propongo 180) y se sigue guardando la IP de cada lectura exitosa o solo la de errores y límites? Es un asunto de minimización que conviene hablar con el abogado el 28-oct. | Conservar la IP solo de errores y límites; 180 días de filas |
| D-4 | **Enlaces a documentos de otros hosts:** ¿se permite guardar enlaces fuera del dominio del portal (p. ej. la Imprenta Nacional) si son `https` y terminan en `.gov.co`? | Sí, con esa lista; rechazar todo lo demás |
| D-5 | ¿Se retira `/interno/diagnostico-red` o se deja tras una variable? | Retirarlo; cumplió su función con H-1 |
| D-6 | Confirmar que el token vigente de `/interno` tiene al menos 32 caracteres (el handoff dice 64) antes de que el código lo exija. | Verificarlo por la corrida del 27-oct y luego exigir 32 |
| D-7 | **Preguntas a Hostinger**, ya pendientes en el handoff: si el sitio tendrá IPv6 (hoy no hay registro AAAA) o una CDN delante. De eso depende RS-04 y el valor de `OL_PROXY_SALTOS` de H-1. | Añadirlas a la lista |
| D-8 | Antes de abrir la exportación (decisión 1 del handoff), ¿se acepta bajar su límite a 2–3 por minuto y su tope de filas? | Sí (RS-10) |
| D-9 | La revisión **independiente y humana** que pide RNF-SEG-02 sigue pendiente. Esta pasada reduce lo que esa persona tendría que encontrar, pero no la sustituye. | Mantenerla como requisito de la lista de salida; pedirle que repita RS-01, la captura (RS-02) y la prueba de `X-Forwarded-For` en producción |

## 6. Lo que no se pudo revisar

- **Producción y el hosting:** no se hizo ninguna petición HTTP a `congreso.datalexlab.com` (solo una consulta DNS de registros A y AAAA). No se vio la configuración de Hostinger (WAF, CDN, tiempos de espera, límite de memoria y de la base, cabeceras que agrega el borde). Si el borde reescribe mayúsculas o cachea, RS-01 y RS-03 cambian.
- **MariaDB real:** todo corrió sobre SQLite. No se probó el comportamiento de `MATCH … AGAINST` con entradas hostiles, el error exacto de `OFFSET` enorme (RS-06), el costo real de `/health` y de la cola del pool (RS-03), ni la colación y el modo estricto sobre los datos de la API.
- **Los portales reales:** no se contactaron. Los tiempos de una captura, el tamaño de las respuestas y lo que haría el portal ante RS-02 son estimaciones.
- **Linux y Node 22:** la prueba se hizo en Windows con Node 24. Las defensas de `express.static` contra el traversal son iguales, pero el sistema de archivos distinto es un límite.
- **`web/`:** solo el CSP, el servido estático y los enlaces que consumen URLs del servidor (`href` de `urlFuente`, `urlOrigen`, `ordenDelDiaUrl`). El resto de la web (XSS en componentes, almacenamiento local, etc.) no se revisó.
- **`backend/` (Python, pila anterior) y `herramientas/`:** no se revisaron; el handoff indica que la pila vigente es Node.
- **Archivos binarios:** los `.docx` de `documentos/` no se buscaron en busca de datos personales (la cédula del titular, H-5 de la prueba anterior, sigue siendo una decisión del Product Lead).
- **Historial completo:** se buscaron nombres de variables de secretos con `git log -S` y archivos sensibles, no entropía en todos los diffs.
- **Carga y denegación de servicio volumétrica:** no se hizo (la prueba del 21-oct ya lo declaró). RS-03 es una estimación por lectura y un conteo local.

## 7. Cómo repetir lo que se hizo

- RS-01, RS-03 y RS-06 con la app real: `PORT=3996 OL_RUTA_DB=<archivo temporal> node servidor/app.mjs` y los `curl` de cada hallazgo. **No** llamar a `POST /v1/proyectos/captura` contra esa instancia: la app real tiene los portales habilitados y llegaría a ellos.
- Para RS-02, RS-04, RS-05, RS-08 y RS-09 hizo falta un portal simulado. El arnés de esta revisión (`harness.mjs`, en la carpeta temporal de la sesión, fuera del repositorio) importa `crearApp()` con SQLite en memoria y un `fetcher` falso. Si se quiere conservar como prueba automática, el lugar natural es `servidor/pruebas/seguridad.test.mjs`, junto a los casos de H-1: los escenarios que hay que fijar son «`/V1/PROYECTOS/export` da 429 a la 11.ª», «un número inexistente repetido no vuelve al portal en 10 minutos», «un periodo fuera de rango da 422», «`/v1/proyectos/%` da 400» y «un token de 3 caracteres no activa `/interno`».
- Esta revisión no modificó ningún archivo del repositorio salvo este informe.

## 9. Correcciones aplicadas por la sesión principal (26-oct, después de este informe)
Solo las que no requieren una decisión del Product Lead. Pruebas nuevas en `servidor/pruebas/endurecimiento.test.mjs` (159 pruebas del servidor pasan).
| Id | Qué se hizo |
| --- | --- |
| RS-01 | `alcance()` compara la ruta en minúsculas: `/V1/PROYECTOS/CAPTURA` ya cae en el cubo «captura» |
| RS-02 (parcial) | Un número inexistente no se vuelve a pedir al portal durante 10 min (se devuelve la misma ejecución fallida) y hay un tope global de capturas por minuto (`OL_CAPTURA_MAX_POR_MIN`, 20 por defecto). **No** se aplicaron el rango de periodos ni el patrón del número: siguen siendo decisión del Product Lead |
| RS-03 | `/health` reutiliza su resultado 5 s |
| RS-04 (parcial) | La caché sube a 100.000 claves; la agrupación de IPv6 por /64 queda pendiente (el dominio no tiene AAAA) |
| RS-05 (parcial) | Un `OL_TOKEN_TAREAS` de menos de 24 caracteres deja `/interno/*` apagado (con aviso en el arranque). El diagnóstico sigue devolviendo todas las cabeceras |
| RS-06 | `pagina` tiene tope de 100.000 (422 en vez de 500). Los 4xx de Express como 500 siguen pendientes |
| RS-08 | Las solicitudes a los portales hacen fila y la pausa se cumple aunque haya capturas simultáneas |
| RS-09 | `urlDelPortal`: solo http(s) del mismo origen; las Gacetas admiten el dominio `gov.co`. No se cambió `redirect: "follow"` |
| Sin aplicar | RS-07 (retención del registro de eventos: decisión con el abogado), RS-10 (exportación apagada), RS-11 y RS-12 |
