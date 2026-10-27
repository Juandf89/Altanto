# Endurecimiento del backend — 27-oct-2026

Cuatro correcciones pequeñas de robustez en `servidor/`, sin cambiar el alcance funcional, el esquema SQL ni la forma de la API. Continúa los puntos 8 y 9 de [INFORME-BACKEND-CALIDAD-2026-10-26.md](INFORME-BACKEND-CALIDAD-2026-10-26.md) y la observación menor del orden de documentos (sección 2). **Sin commitear ni desplegar.** `npm test` dentro de `servidor/`: **180 de 180** (170 anteriores + 10 nuevas, en `pruebas/robustez.test.mjs`; corrido 3 veces seguidas). No se corrió nada contra MariaDB ni contra producción.

| # | Punto | Resultado |
| --- | --- | --- |
| 1 | Corridas programadas huérfanas | Al arrancar, las `programado` + `en_curso` pasan a `fallida` con «interrumpida por reinicio del servicio» |
| 2 | Bandera `enCurso` sin tope | Vence a las 2 h: se registra, se deja constancia y se permite una tarea nueva |
| 3 | Orden de documentos | `ORDER BY tipo, titulo, url_origen, id` |
| 4 | 4xx de Express tratados como 500 | Se responde el 4xx en problem+json, sin el mensaje interno. **Reproducido primero**: `GET /v1/proyectos/%` daba 500 |

---

## 1. Corridas programadas huérfanas

**Qué se cambió**
- [`servidor/datos/ejecuciones.mjs`](../servidor/datos/ejecuciones.mjs): `recuperarProgramadasHuerfanas(db, {ahora})` ejecuta un solo `UPDATE ejecucion_scraping SET estado='fallida', finalizada_at=?, error='interrumpida por reinicio del servicio' WHERE disparador='programado' AND estado='en_curso'` y devuelve cuántas filas cambió. Cubre `proyectos` y `noticias` (ambas se crean `en_curso` con disparador `programado`). `recuperarProgramadasAlArrancar(db, {ahora, registro})` es la versión del arranque: **nunca lanza** y su única línea de log lleva la cantidad (`[arranque] corridas programadas interrumpidas por el reinicio: N`, solo si N > 0) o, si falla, `codigoDeError(e)` (código y errno; jamás el mensaje de mysql2, que trae usuario y host). Constante exportada `ERROR_REINICIO`.
- [`servidor/app.mjs`](../servidor/app.mjs): una llamada `await recuperarProgramadasAlArrancar(db)` después de las reparaciones y **antes** de `listen`, de modo que ninguna tarea nueva pueda estar en marcha cuando se ejecuta.

**Por qué.** La corrida programada vive dentro del proceso web: un despliegue o un reinicio de lsnode la mata y su fila quedaba `en_curso` para siempre (solo se recuperaban las capturas `demanda`, en `captura.mjs`). Esa fila no contaba como exitosa ni como fallida y no explicaba nada. Es idempotente: sin filas en curso no escribe nada (la segunda ejecución devuelve 0 y deja la base igual). No toca `parametros`, así que la fila sigue identificándose por fuente. No toca las capturas `demanda` (siguen a cargo de `recuperarHuerfanas`).

**Relación con `alerta_interna` (revisado y probado).** `evaluarFuente` lee solo corridas `programado` de `proyectos`, agrupa por día de Bogotá y exige `estado === "fallida"` para la regla «falló dos días seguidos». Efecto del cambio:
- Antes, una corrida interrumpida (`en_curso`) **no** era `fallida`: el día quedaba «no fallido» y la regla de dos días no saltaba; solo saltaba más tarde la de «N días hábiles sin ejecución exitosa» (que no depende del estado de la fila interrumpida).
- Ahora **una corrida interrumpida cuenta como fallida**: dos días hábiles seguidos con la corrida interrumpida por un reinicio disparan «falló dos días de corrida seguidos (…)» (probado: martes ok, miércoles y jueves interrumpidos → ese mensaje; sin la recuperación → «lleva 2 días hábiles sin una ejecución exitosa»). Un reinicio aislado entre corridas buenas **no** alerta (probado: ok, interrumpida, ok → `null`). Si el mismo día hay una corrida interrumpida y otra buena, tampoco cuenta el día como fallido (la regla exige que *todas* las del día sean fallidas).
- Consecuencia a vigilar: si el equipo despliega **todos los días hábiles mientras corre la tarea de las 7:00**, la alerta se disparará por «fallos» que son despliegues. Es la lectura correcta de «no hubo una corrida completa», pero conviene desplegar fuera de esa ventana.
- `esPrimeraCorrida` solo mira `completada`; una interrumpida no la cambia (si la fuente nunca completó, la siguiente corrida sigue siendo línea base).
- Las filas `noticias` no entran a `alerta_interna` (filtra `objetivo = 'proyectos'`); se recuperan igual para que no queden `en_curso`.

**Pruebas** (`pruebas/robustez.test.mjs`): marca proyectos y noticias y deja intactas `completada`, `fallida` previa con su error y `demanda` `en_curso`; hora de fin y `parametros.fuente` conservados; idempotencia (segunda llamada = 0 y base idéntica); línea de log con la cantidad y silencio si no hay nada; base que falla con un mensaje con usuario/IP/base → solo `ER_DBACCESS_DENIED_ERROR · errno 1044`, no lanza; tres escenarios con `evaluarFuente`.

**Riesgos.**
- Si dos procesos comparten la base (p. ej. un `node tareas/programada.mjs` manual corriendo mientras se reinicia la app), el arranque marcaría `fallida` una corrida viva. No se pierde nada: esa corrida, al terminar, **sobrescribe** estado, fin y error en su `finally`. Es el mismo supuesto de proceso único que ya hace `recuperarHuerfanas`.
- El arranque queda ligado a una escritura más; si falla, solo se imprime el código y se sigue.
- No se probó `app.mjs` en sí (arranque con `process.exit` y `await` de nivel superior); se probó la función que invoca. Tampoco el `UPDATE` contra MariaDB (sentencia estándar; `ejecutar` devuelve `affectedRows` como `cambios`).

**Revertir.** Quitar la línea (y el `import`) de `app.mjs`; las funciones nuevas quedan sin uso. Para deshacer los datos ya marcados: `UPDATE ejecucion_scraping SET estado='en_curso', finalizada_at=NULL, error=NULL WHERE error='interrumpida por reinicio del servicio'` (no recomendado: devolvería filas fantasma).

---

## 2. Vencimiento de la bandera `enCurso`

**Qué se cambió** — [`servidor/crear_app.mjs`](../servidor/crear_app.mjs)
- Constante exportada `TOPE_TAREA_MS = 2 * 3600 * 1000`, con comentario del porqué.
- El booleano `enCurso` pasa a `tareaActual = { nombre, desde }`, con `desde` leído de `ahora()` (el reloj ya inyectable de `crearApp`). En `POST /interno/tareas/:nombre`, después del token y de comprobar que la tarea existe, `abandonarSiVencida()`: si pasaron **≥ 2 h**, escribe `[tareas] <nombre>: abandonada tras N min sin terminar; se permite una tarea nueva.`, deja una fila en `registro_evento` (`accion = 'TAREA <nombre>'`, `ip = NULL`, `resultado = 'abandonada por tiempo'`) y libera la bandera. Si no, sigue el 409 de siempre.
- Cada tarea captura su propio objeto: el `finally` solo libera la bandera si `tareaActual === esta`. Sin esto, la tarea vieja, al terminar tarde, **liberaría la bandera de la tarea nueva**.
- `GET /interno/estado-tareas`: `enCurso` es `true` solo si hay tarea y no ha vencido (la misma verdad que la ruta); la forma del JSON no cambia.

**Por qué.** Si una tarea se colgaba (promesa que no resuelve: `getConnection` sin tope, `fetch`), todas las solicitudes posteriores recibían 409 hasta reiniciar el proceso, y el cron y el workflow de verificación quedaban inservibles. Una corrida normal tarda ~1 minuto y `max_segundos` se limita a 1 h: 2 h solo se alcanzan si la tarea ya está colgada.

**Pruebas:** con reloj controlado, 202 → 409 inmediatamente → 409 a `TOPE − 1 ms` (sin línea de «abandonada») → 202 al llegar al tope; `estado-tareas` pasa de `enCurso: true` a `false`; log con «abandonada tras 120 min» sin el token; filas `iniciada`, `iniciada`, `abandonada por tiempo` en `registro_evento`; la tarea nueva sigue protegida (409). Segunda prueba: la tarea vieja termina después y la bandera de la nueva sigue puesta (409) hasta que ella termine.

**Riesgos.** El tope **no cancela** la tarea vieja (no se puede cancelar una promesa colgada): si por una lentitud extrema una corrida legítima pasara de 2 h, podrían solaparse dos (el `UPDATE` de huérfanas y el ETL toleran el solape; cada corrida crea su propia fila). Con los topes actuales (`max_segundos` ≤ 1 h) no debería ocurrir. La fila `abandonada por tiempo` es una cuarta fila posible en `registro_evento`, bajo la misma decisión pendiente del abogado sobre usar esa tabla para trazas.

**Revertir.** Volver a `let enCurso = false` y a la comprobación `if (enCurso)`; quitar `TOPE_TAREA_MS`, `tareaVencida` y `abandonarSiVencida`.

---

## 3. Orden determinista de `GET /v1/proyectos/{id}/documentos`

**Qué se cambió**
- [`servidor/datos/consultas.mjs`](../servidor/datos/consultas.mjs) `documentosDeProyecto`: `ORDER BY capturado_at, id` → `ORDER BY tipo, titulo, url_origen, id`. El JSON no cambia (se probó la lista exacta de claves).
- [`servidor/pruebas/gaceta.test.mjs`](../servidor/pruebas/gaceta.test.mjs): se eliminó el reordenamiento manual (`sort` por número) y los `.sort()` del filtro; ahora comprueba el orden directamente.

**Por qué.** Los documentos de un proyecto se capturan en el mismo instante y con `id` aleatorio, así que el orden entre ellos variaba entre lecturas. Por tipo agrupa (ficha técnica, gacetas, informes, texto radicado), por título las ordena legiblemente y `url_origen` desempata (única por proyecto por `url_hash`); `id` es solo el último recurso.

**Prueba** (`robustez.test.mjs`): cinco documentos de cuatro tipos, con un par de igual título; sus `id` se reasignan *al revés* del orden esperado y todos comparten `capturado_at` (con el criterio anterior salían invertidos); tres lecturas idénticas; filtro `?tipo=gaceta_congreso`; forma del JSON intacta. `gaceta.test.mjs` y `api.test.mjs` pasan.

**Riesgos.** El orden de textos depende de la colación del motor: MariaDB (`utf8mb4_unicode_ci`) ignora mayúsculas y tildes, SQLite compara binario. Es determinista en cada motor pero puede diferir entre ambos para títulos con tildes o mayúsculas distintas (un cliente que dependiera del orden anterior, por captura, vería un cambio; en la práctica era arbitrario). Sin índice nuevo: son pocos documentos por proyecto.

**Revertir.** Restaurar `ORDER BY capturado_at, id` en `consultas.mjs` (y el `sort` manual en `gaceta.test.mjs` si se quiere; la prueba nueva de orden fallaría).

---

## 4. Errores 4xx de Express como respuestas 4xx

**Reproducido antes del arreglo** (app de prueba): `GET /v1/proyectos/%` y `/v1/proyectos/%E0%A4%A` → **500** «Error interno» y `[error] URIError` en el log (`decode_param` de Express lanza un error con `status` 400 que el manejador no miraba).

**Qué se cambió** — [`servidor/problemas.mjs`](../servidor/problemas.mjs) `manejadorDeErrores`
- Un error con `status` o `statusCode` entero entre 400 y 499 responde ese código en `application/problem+json`, **sin** el mensaje del error. Solo los errores de URL mal codificada (`URIError` / `DECODE_PARAM_FAILED`) llevan un `detail` fijo nuestro («La dirección tiene caracteres mal codificados.»); el resto, ninguno. No se registra como `[error]` (eso queda para los 500).
- Los 5xx, los códigos que no son de error (200, texto) y los errores sin código siguen yendo a 500 con solo el `code`/`name` en el log, como antes.
- `TITULOS` suma 413, 414 y 415.
- Cambio de comportamiento a conocer: **«cuerpo demasiado grande» (`entity.too.large`) pasa de 400 a 413**, el código propio de ese error en body-parser (el mensaje «El cuerpo es demasiado grande.» no cambia). JSON inválido sigue siendo 400. No estaba en `openapi.yaml` ni en ninguna prueba previa.

**Pruebas** (solicitudes reales contra la app de prueba): URL mal codificada en cuatro formas → 400 problem+json, título «Solicitud inválida», sin «URIError», «decode» ni rutas, y sin líneas `[error]` en el log; `POST /v1/proyectos/captura` con JSON inválido → 400, cuerpo de 12 kB (tope 10 kB) → 413, charset `iso-8859-1` → 415 y `Content-Encoding` desconocido → 415, sin el mensaje interno; una ruta estática mal codificada con la web servida → 4xx, no 500; unitaria del manejador (status 431 y statusCode 416 salen tal cual sin su mensaje; 503, 200, `"abc"` y error sin código → 500 con una sola línea de log sin el texto del error).

**Riesgos.** Cualquier librería que ponga `status` 4xx en un error y llegue al manejador se reenviará como ese 4xx (hoy solo lo hacen Express y body-parser; el raspador usa sus propios errores sin `status`). El `detail` de `URIError` es genérico a propósito. El registro de eventos anotará estas solicitudes como `error 400/413/415` (antes `error 500`), que es lo correcto.

**Revertir.** Quitar el bloque de `codigo` en `problemas.mjs` y devolver `entity.too.large` a 400.

---

## Archivos tocados

Código (5): `servidor/app.mjs`, `servidor/crear_app.mjs`, `servidor/problemas.mjs`, `servidor/datos/ejecuciones.mjs`, `servidor/datos/consultas.mjs`.
Pruebas (2): `servidor/pruebas/robustez.test.mjs` (nuevo, 10 pruebas), `servidor/pruebas/gaceta.test.mjs` (simplificada).
Documento: este informe.
Sin cambios: esquema SQL, `servidor/public`, `web/`, dependencias, `openapi.yaml`, deduplicación de alertas, agrupación IPv6. No se hizo commit, push, deploy ni cambio de rama. Los finales de línea de cada archivo se conservaron (el `git diff --stat` muestra solo las líneas cambiadas).

## Pruebas

`npm test` en `servidor/`: **180 de 180** (170 previas + 10 nuevas: 3 de huérfanas, 2 del tope, 1 de orden, 4 de 4xx). Una primera ejecución previa a mis cambios mostró una vez el archivo `gaceta.test.mjs` fallando como bloque (165 de 170 contadas) y no se repitió en las siguientes cuatro ejecuciones completas ni al correrlo solo; parece un fallo intermitente ajeno (otras sesiones comparten la carpeta), pero no lo pude reproducir ni explicar.

**No verificado:** nada corrió contra MariaDB. `robustez.test.mjs` no está en la lista de `pruebas/correr_en_mariadb.mjs` (no se tocó); conviene añadirlo cuando se corra `npm run test:mariadb`, sobre todo por el `UPDATE` de huérfanas y el `ORDER BY` bajo la colación de MariaDB. El arranque real de `app.mjs` con la llamada nueva no se ejecutó.

## Para el Product Lead

1. Los puntos 8 y 9 de las decisiones del informe del 26-oct quedan **resueltos en código** (pendiente de aprobar y desplegar). Al desplegar, el primer arranque marcará como interrumpida cualquier corrida que el propio despliegue haya matado: esperado.
2. Aviso de operación: desplegar mientras corre la tarea de las 7:00 deja una corrida «interrumpida» que cuenta como fallida para la alerta interna; dos días hábiles seguidos así disparan la alerta.
3. Conviene que el abogado (28-oct) sepa que `registro_evento` puede recibir también `abandonada por tiempo` (misma tabla y mismas columnas que las demás filas `TAREA …`).
4. `413` en lugar de `400` para cuerpos grandes en la captura: si se prefiere conservar el 400, es una línea en `problemas.mjs`.
