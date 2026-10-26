# Informe de calidad del backend — 26-oct-2026

Tres tareas de calidad sobre `servidor/`, sin cambiar el alcance funcional (congelado el 28-oct). Todo está **sin commitear** (la sesión principal integra). `npm test` dentro de `servidor/`: **152 pruebas, todas pasan** (las 126 anteriores + 26 nuevas: 6 de Gaceta, 12 de alerta interna, 8 de la tarea programada). No se corrió nada contra la MariaDB real ni se llamó a producción con credenciales (solo un `GET /v1/estado-datos` público).

## Resumen

| Tarea | Resultado |
| --- | --- |
| 1. Alerta interna (RF-ALT-06) | Verificada con reloj simulado y webhook falso. **Dos defectos reales corregidos** (una corrida forzada en fin de semana completaba «dos días seguidos»; un webhook que responde 4xx/5xx perdía la alerta sin dejar una línea). Se blindó la corrida para que un fallo de la alerta no la tumbe. |
| 2. `gacetaNumero` vacío | **Causa:** el esquema ya tenía `documento.gaceta_numero` y la API ya lo leía, pero ni el lector ni el ETL lo escribían. Corregido de punta a punta; los documentos ya cargados se completan solos al arrancar. No se tocó el esquema. |
| 3. Los 202 sin ejecución | **Causa no demostrable** con el código y la evidencia disponibles. Se acotaron las hipótesis, se descartaron varias con pruebas, y se cerró el punto ciego: ahora **cada** salida de la tarea (incluidas las que no hacen nada) deja línea en el log **y una fila en `registro_evento`**. |

---

## 1. Alerta interna por fallo (RF-ALT-06)

### Qué se probó (`servidor/pruebas/alerta_interna.test.mjs`)
Cada «jornada» corre `ejecutarTodo` de verdad con el reloj fijo a las 7:00 de Bogotá, una fuente que funciona o que falla, y un `fetch` falso como webhook. Si el día no es hábil, la jornada no corre (como la tarea real).

| Caso | Resultado |
| --- | --- |
| Martes ok, miércoles falla → sin alerta; jueves falla → alerta «falló dos días de corrida seguidos (14 y 15)» | ✔ |
| Sigue alertando mientras no haya éxito; un éxito la apaga | ✔ |
| Éxito en medio reinicia la cuenta (fallo, éxito, fallo → nada; segundo fallo seguido → alerta) | ✔ |
| Viernes fallido + lunes fallido → alerta; viernes ok + lunes fallido → no | ✔ |
| Festivo en medio (lunes 12-oct): viernes ok + martes fallido → no; viernes fallido + martes fallido → alerta | ✔ |
| `OL_DIAS_SIN_CORRIDA_EXTRA` no cuenta como día | ✔ |
| **Corrida forzada en sábado no completa «dos días seguidos»** | ✘ → corregido |
| Fuente que nunca tuvo éxito: alerta desde la primera falla | ✔ (comportamiento previo, ver decisión 1) |
| Sin webhook: solo línea `ALERTA INTERNA: …` en el log, la corrida termina bien | ✔ |
| El mensaje no incluye datos sensibles: cuerpo `{"text": "[Operador Legislativo] El scraper 'senado' falló dos días de corrida seguidos (… y …)."}`; ni la URL del webhook, ni el token, ni variables de la base, ni el detalle del error del portal aparecen en el mensaje ni en lo impreso | ✔ |
| **Webhook que responde 500 deja línea en el log** | ✘ → corregido |
| Webhook caído (rechazo de red) no rompe la corrida ni filtra la URL | ✔ |
| Si evaluar o enviar la alerta lanza, `ejecutarTodo` igual devuelve su resultado | ✘ (antes se perdía) → corregido |

### Qué se corrigió
- [`servidor/tareas/alerta_interna.mjs`](../servidor/tareas/alerta_interna.mjs)
  - `evaluarFuente`: la regla «falló dos días seguidos» ahora usa solo **días hábiles** y exige que sean **consecutivos**. Antes tomaba los dos últimos días *con corrida*, hábiles o no: `--forzar` un sábado tras un viernes fallido disparaba «dos días seguidos» con un solo día hábil fallido. Si entre ambos hubo un día hábil sin corrida, lo cubre la regla de «N días hábiles sin éxito» (que no cambió).
  - `enviar`: `fetch` no lanza ante 4xx/5xx; una URL vencida o mal escrita dejaba las alertas perdidas **sin ninguna línea**. Ahora se registra «respondió 500» (solo el código HTTP, nunca la URL).
- [`servidor/tareas/programada.mjs`](../servidor/tareas/programada.mjs) `ejecutarTodo`: la evaluación de alertas va en `finally` y cada fuente en su propio `try/catch`. Antes, si fallaba `generarYGuardar` no se evaluaba ninguna alerta, y si fallaba el envío la excepción tumbaba la tarea (se perdía el resultado y no se recolectaban los medios). También admite `fetchAlerta` inyectable (para pruebas).

### Límites que quedan (no son bugs del código, ver decisiones)
- **La alerta solo se evalúa al final de una corrida.** Si el cron no dispara, la tarea muere antes de terminar o sale sin ejecutar, **no hay alerta**: es exactamente el escenario de los 202. RF-ALT-06 no queda cubierto para «la corrida ni siquiera ocurrió».
- Mientras la fuente siga sin éxito, la alerta **se repite cada día** (no hay deduplicación).
- Si `OL_ALERTA_WEBHOOK_URL` no está en hPanel, la alerta solo va al log (que hoy nadie lee a diario). El SRS no define el canal.

---

## 2. Número de Gaceta vacío

### Causa
`documento.gaceta_numero VARCHAR(40)` y `gaceta_fecha DATE` **existen** en `esquema/ola1.mariadb.sql` y `ola1.sqlite.sql`; `documentosDeProyecto` ya devolvía `gacetaNumero`/`gacetaFecha`. Pero `registroDocumento` solo tenía `{url, tipo, titulo}` y el `INSERT` de `sincronizarHijos` (`datos/etl.mjs`) no incluía la columna. **No hay brecha de esquema.**

### Qué se hizo
- [`mapeo.mjs`](../servidor/mapeo.mjs) `numeroDeGaceta(texto)`: «Primera Ponencia — GACETA 1302/2026» → `"1302/2026"` (número/año; acepta también `Gaceta del Congreso No. 0085 de 2026` → `85/2026`; sin año devuelve `null`, no adivina).
- [`raspador/modelos.mjs`](../servidor/raspador/modelos.mjs): `registroDocumento` acepta `gacetaNumero` (por defecto `null`).
- [`raspador/lectores.mjs`](../servidor/raspador/lectores.mjs) `FuenteSenado.parsearDetalle`: pasa `numeroDeGaceta(<texto del enlace>)` a cada Gaceta. El «Texto radicado» queda sin número.
- [`datos/etl.mjs`](../servidor/datos/etl.mjs): el `INSERT` guarda `gaceta_numero` (solo en documentos `gaceta_congreso`; si el lector no lo trajo, lo deduce del título). Si el documento ya existía sin número, lo completa con un `UPDATE`. `hashRegistro` **excluye** `gacetaNumero`: sin esto los 300 proyectos del Senado ya cargados se marcarían como «actualizados» en la primera corrida (el campo se deduce del título, que ya está en la huella).
- [`datos/reparaciones.mjs`](../servidor/datos/reparaciones.mjs) `repararNumerosDeGaceta`, llamada desde `app.mjs` al arrancar (no impide arrancar si falla): completa `gaceta_numero` de las gacetas ya guardadas **desde el título, sin red**. Hace falta porque la corrida programada no vuelve a pedir el detalle de los proyectos sin cambios (`detalle_solo_si_cambia`), así que sin esto las filas de producción quedarían vacías indefinidamente. Es idempotente y reversible (`UPDATE documento SET gaceta_numero = NULL`).

### Pruebas (`servidor/pruebas/gaceta.test.mjs`)
Con la captura real `senado_detalle_pdly_avanzado.html` (PL 193/26): extrae `1143/2026` y `1302/2026`, el texto radicado no lleva número; la huella no cambia; el ETL lo guarda y `GET /v1/proyectos/{id}/documentos` (con y sin `?tipo=gaceta_congreso`) devuelve `gacetaNumero` con `gacetaFecha: null`; una gaceta ya guardada sin número lo recibe por la reparación y por relectura sin duplicar filas; un texto sin número reconocible no rompe la carga.

### Brechas que se documentan (no se cambiaron)
- **`gacetaFecha` sigue en `null`:** el portal del Senado solo da el número y el año; la fecha exigiría la Imprenta Nacional (otra fuente, con sus condiciones de uso). No se inventa.
- **Cámara:** sus documentos son los PDF de «Publicación» de la ficha (título = nombre de archivo); no se extrae número de Gaceta de ahí.
- `servidor/documentacion/openapi.yaml` (generado) describe `gacetaNumero` solo como `string`; el formato «número/año» no está documentado. No se tocó (lo regenera `herramientas/publicar_openapi.mjs`).
- Observación menor: `GET …/documentos` ordena por `capturado_at, id` y los documentos de un proyecto se capturan en el mismo instante con `id` aleatorio, así que el orden entre ellos **no es estable**.

---

## 3. Misterio de los 202 sin ejecución

### Lo observado (26-oct)
Entre 10:30 y 10:45 de Bogotá, `POST /interno/tareas/programada` con token válido (cron y llamada manual) → `202 {"tarea":"programada","estado":"iniciada"}`; ninguna ejecución nueva en `estado-datos`; sin líneas en el Runtime logs tras el arranque de las 10:21. Producción aún sin el log de `ba28bb5`.
Comprobación mía a las 11:48 (GET público con parámetro de caché distinto): `estado-datos` **sigue mostrando solo** las corridas de las 02:00:30 (Senado, 301 proyectos) y 02:00:56 (Cámara, 413). Todo el ciclo de las 02:00 tardó ~56 s. **No es una caché desactualizada de la CDN.**

### Cómo puede terminar la tarea sin crear ejecución (flujo de `crear_app.mjs` + `app.mjs`)
La ruta responde 202 **antes** de que la tarea haga nada (`Promise.resolve().then(tarea)`); la bandera `enCurso` se libera en `finally`. Dentro de `tareas.programada` (código de producción de ese momento, antes de `ba28bb5`) los caminos eran:

| # | Camino | ¿Crea ejecución? | ¿Dejaba rastro? | ¿Compatible con lo observado? |
| --- | --- | --- | --- | --- |
| A | `anonimizarSeguro()` (traga sus errores) y luego `if (!esDiaHabil(hoyBogota(), extras)) return;` — **retorno silencioso** (sin ejecución, sin `[medios]`, sin log) | No | **Ninguno** | **Sí, es el único camino que explica *todo*** (incluida la ausencia de `[medios] …` del cron) — pero requiere que `esDiaHabil` dé `false` el 26-oct |
| B | `elegidas` vacío (fuente pedida no habilitada, o `verificado:false` en prod): `ejecutarTodo` con `{}` | No | Ninguno | No para el cron (correría `recolectarMediosSeguro` y escribiría `[medios] …`); la llamada manual sí podía |
| C | Excepción antes de `crearEjecucion` (p. ej. el `INSERT` en MariaDB) | No | Solo `console.error("[tareas] falla", nombre, e?.name)`: **`e?.name` es «Error» para todo error de mysql2** (el código `ER_…` estaba en `e.code`) y va por **stderr**, que no sabemos si el Runtime logs de hPanel muestra | Solo si el Runtime logs no muestra stderr |
| D | Cuelgue (`getConnection` sin tope de espera, `fetch`) | Puede | Ninguno | **No**: la bandera `enCurso` se quedaría puesta y la segunda solicitud (10:45) habría recibido **409**, no 202 |
| E | El proceso muere o lo reinicia lsnode | Depende | `[arranque]` de nuevo en el log | No: no hay líneas de arranque nuevas |

### Lo que se descartó con pruebas / lectura
- **Festivos y hora:** `festivos.mjs` da para 2026 los 18 festivos correctos (calculados con la regla Emiliani y la Semana Santa y revisados a mano); el 26-oct **es hábil**; `hoyBogota(2026-10-26T15:30Z)` = `2026-10-26`. Con ese instante la tarea **sí** crea la ejecución y recolecta medios (`tarea_programada.test.mjs`, primer caso). El corte de día usa Bogotá, no UTC (22:00 del domingo en Bogotá, que ya es lunes en UTC, se trata como domingo).
- **Token / ruta / bandera:** el 202 solo sale tras `exigirToken` válido y tarea existente; 409 si `enCurso`. La ruta funciona (prueba con 202 → ejecución).
- **Fuentes:** `senado.yaml` y `camara.yaml` tienen `verificado: true`; el 21-oct el mismo mecanismo (202 y trabajo en segundo plano tras responder) cargó catálogo y titulares de medios, o sea **lsnode no mata el trabajo posterior a la respuesta** en general. Las corridas de las 02:00 de hoy salieron bien con el código que ya tenía este flujo.
- **Diferencias SQLite/MariaDB:** el `INSERT` de `ejecucion_scraping` es el mismo que funcionó a las 02:00; no hay una diferencia demostrable que solo falle a las 10:30.

### Hipótesis, de más a menos probable (ninguna demostrada)
1. **Retorno silencioso por «día no hábil» (camino A).** Es la única que cuadra con la ausencia total de rastro, incluido el `[medios]`. Exigiría que `esDiaHabil("2026-10-26")` fuera `false` en producción, y con el código solo ocurre si **`OL_DIAS_SIN_CORRIDA_EXTRA` contiene `2026-10-26`** (variable de hPanel, **no secreta**). *Verificable en 10 segundos: mirar su valor en hPanel.* (Una fecha mal escrita no sería silenciosa: `extrasDesde` lanza y eso cae en C.)
2. **Excepción invisible (camino C) por un error de la base** (o de otro tipo) que se imprime por stderr con solo el nombre `Error`. Si el Runtime logs no muestra stderr, no habría línea alguna. *Verificable:* con el cambio de abajo, una tarea que falla deja una fila `falló: <CÓDIGO>` en `registro_evento` aunque el Runtime logs no muestre nada.
3. **La solicitud no llegó a esta instancia/aplicación** (p. ej. otra instancia con su propia bandera). Sin evidencia a favor; la verificación de abajo lo distinguiría («no hay línea `aceptada` ni fila `TAREA`»).

Si la causa fue una excepción del hosting (memoria/procesos de CloudLinux, tope de lsnode), no hay en el código ni en la evidencia nada que la demuestre; **no se afirma**.

### Qué se cambió (puntos ciegos de diagnóstico)
- [`servidor/tareas/tarea_programada.mjs`](../servidor/tareas/tarea_programada.mjs) (nuevo): la tarea sale de `app.mjs` para poder probarla. Misma lógica, pero **toda salida deja una línea**: fin de semana/festivo/día extra («… no corre»), fuente no habilitada («no hay fuentes para correr (pedida: …; habilitadas: …)») —antes silenciosas—, inicio y resultado por fuente. Devuelve `omitida | sin fuentes | corrió`.
- [`servidor/crear_app.mjs`](../servidor/crear_app.mjs) (ruta `/interno/tareas/:nombre`): al aceptar la solicitud escribe `[tareas] <nombre>: aceptada`, y al terminar `terminó en N s` o `falló tras N s: <CÓDIGO>`; **además deja constancia en `registro_evento`** (`accion = 'TAREA <nombre>'`, `ip = NULL`, `resultado` = `iniciada` / `terminada: omitida|sin fuentes|corrió` / `falló: <CÓDIGO>`). No requiere cambio de esquema. Si la base falla, solo queda la línea del log.
- [`servidor/base_datos.mjs`](../servidor/base_datos.mjs) `codigoDeError(e)`: devuelve `code · errno N` (o el nombre) y **nunca el mensaje** (el de mysql2 trae usuario y host). Reemplaza al `e?.name` inútil en `crear_app`, `programada` y `app.mjs` (`[anonimizar]`, `[medios]`); `resumenErrorBase` lo reutiliza.
- Pruebas (`tarea_programada.test.mjs`): una base que rechaza el `INSERT` de la ejecución con un mensaje que trae usuario, IP y base → el log y la fila traen `ER_DBACCESS_DENIED_ERROR · errno 1044` y **nada** de lo demás; la ruta sigue sirviendo y libera la bandera.

### Cómo leer la corrida del 27-oct (7:00 de Bogotá) o la prueba manual
En phpMyAdmin: `SELECT ocurrido_at, resultado FROM registro_evento WHERE accion = 'TAREA programada' ORDER BY id DESC LIMIT 10;` (las horas están en UTC). Además, Runtime logs y `estado-datos`.

| Lo que se ve | Significa |
| --- | --- |
| Ni línea `aceptada` ni fila `TAREA programada` | La solicitud no llegó a esta aplicación (o el log no se captura **y** la base falló): revisar la respuesta real del cron |
| Fila `iniciada` sin fila final y sin `terminó` | La tarea murió o se colgó a mitad (¿reinicio del proceso? mirar si hay `[arranque]` nuevos); un POST posterior daría 409 |
| `terminada: omitida` (+ línea «… no corre») | Día no hábil **según la app**: revisar `OL_DIAS_SIN_CORRIDA_EXTRA` |
| `terminada: sin fuentes` | La fuente pedida no está habilitada |
| `falló: <CÓDIGO>` | Error de la base u otro; el código dice cuál |
| `terminada: corrió` + ejecución en `estado-datos` | Todo bien; si no hay ejecución, hay un bug nuevo |

**Si no hay causa demostrable, se dice:** hoy no la hay. La verificación real sigue siendo la corrida del 27-oct, ahora con rastro garantizado.

---

## Archivos tocados

Código: `servidor/app.mjs`, `crear_app.mjs`, `base_datos.mjs`, `mapeo.mjs`, `datos/etl.mjs`, `datos/reparaciones.mjs`, `raspador/lectores.mjs`, `raspador/modelos.mjs`, `tareas/alerta_interna.mjs`, `tareas/programada.mjs`, `tareas/tarea_programada.mjs` (nuevo).
Pruebas: `pruebas/alerta_interna.test.mjs`, `pruebas/gaceta.test.mjs`, `pruebas/tarea_programada.test.mjs` (nuevas), `pruebas/ayudas.mjs` (`iniciarApp` acepta `tareas` como función y un `registro`). Documento: este informe.

**No verificado:** las pruebas nuevas corren con SQLite; el `INSERT/UPDATE` de `gaceta_numero`, la reparación y la fila de `registro_evento` no se ejecutaron contra MariaDB (`npm run test:mariadb`, que ya cubre `etl`, `api` y `tareas`, corre `gaceta` y `tarea_programada` solo si se añaden a la lista de `pruebas/correr_en_mariadb.mjs`; no se tocó). Nada se desplegó.

## Decisiones que necesita el Product Lead

1. **Mirar hoy en hPanel el valor de `OL_DIAS_SIN_CORRIDA_EXTRA`** (no es secreta) y confirmar que no contiene `2026-10-26`. Es la comprobación más barata de la hipótesis 1.
2. **Autorizar el despliegue** (`main` y `deploy`) de estos cambios *antes de las 7:00 del 27-oct* para que la corrida de mañana ya deje rastro. Sin desplegar, la corrida de mañana repite el punto ciego. El despliegue ejecuta además la reparación de Gaceta sobre los documentos de producción (es una escritura masiva pequeña, idempotente y reversible).
3. **¿La alerta debe cubrir «la corrida ni siquiera ocurrió»?** Hoy RF-ALT-06 solo se evalúa al terminar una corrida. Opciones: (a) aceptarlo para la beta y vigilar `estado-datos` a mano; (b) un monitor externo gratuito que consulte `/v1/estado-datos` y avise si `ultimaEjecucionAt` tiene más de ~26 h (sin código); (c) evaluar la alerta también en el temporizador de 6 h que ya existe en `app.mjs` (cambio de código, **posterior al congelamiento de alcance**). Recomiendo (b).
4. **Canal de la alerta:** ¿existe `OL_ALERTA_WEBHOOK_URL` en producción? Si no, la alerta solo va al log. El SRS no define el canal (Slack, correo, etc.).
5. **Fuente que nunca ha tenido éxito:** hoy alerta desde la **primera** falla (el comportamiento previo, con prueba). ¿Se mantiene (útil el primer día en el hosting) o se exige también «dos días»?
6. **Repetición de la alerta:** se reenvía cada día mientras dure el fallo. ¿Se deduplica (una por episodio)?
7. **Constancia de tareas en `registro_evento`:** ¿se acepta usar esa tabla para las trazas de la tarea (3 filas por día, sin IP ni datos personales)? Si el texto legal describe `registro_evento` solo como registro de uso de la API, conviene que el abogado (28-oct) lo vea; la alternativa es una tabla propia (cambio de esquema, fuera de alcance).
8. **Ejecuciones programadas huérfanas:** si un despliegue o reinicio mata una corrida, su fila queda `en_curso` para siempre (solo se recuperan las capturas bajo demanda) y cuenta como no exitosa. ¿Se marcan «interrumpidas» al arrancar? (Cambio pequeño, no incluido.)
9. **Bandera `enCurso` sin tope:** si una tarea se cuelga, todas las siguientes reciben 409 hasta reiniciar. ¿Se agrega un vencimiento (p. ej. 2 h)? (No incluido.)
10. **`gacetaFecha` y Gaceta de la Cámara:** quedan vacías. ¿Se quiere resolverlas (Imprenta Nacional como fuente, con su revisión de condiciones de uso) o se declara el límite en el SRS (IE-13 hoy dice «`gacetaNumero` sale vacío»; ya no es cierto para el Senado)?
11. **Correr `npm run test:mariadb`** contra la base de prueba del hosting con los archivos nuevos añadidos a la lista (lo hace quien tenga las variables `OL_MYSQL_*`; yo no las toco).
