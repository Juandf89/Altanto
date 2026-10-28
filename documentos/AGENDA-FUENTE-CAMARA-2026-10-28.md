# Agenda de sesiones de la Cámara de Representantes: fuente y lector

**Fecha:** 28 de octubre de 2026 · **Qué se hizo:** investigación de la fuente (solo lectura) y lector nuevo `servidor/raspador/agenda_camara.mjs` con sus pruebas y capturas reales. · **No se tocó** `lectores.mjs` ni ningún archivo existente.

## 1. Conclusión

**Sí hay una fuente utilizable.** El sitio `www.camara.gov.co` (WordPress) publica la agenda como un tipo de contenido propio, `evento`, y lo expone por su **API REST de WordPress**, en JSON, sin nonce, sin sesión y sin cookies:

`GET https://www.camara.gov.co/wp-json/wp/v2/evento?...`

Cada evento trae la hora de inicio (`meta.evento_datetime_start`, hora de Bogotá), el tipo (orden del día, plenaria, audiencia pública…), la comisión, el estado (vigente, programado, aplazado, cancelado) y el PDF del orden del día. **Lo que no trae:** los proyectos que se tratan (viven dentro del PDF) y el lugar (solo a veces, en el título). La cobertura hacia adelante es corta: del orden de **2 a 7 días** (sección 5).

## 2. Cortesía y alcance de la investigación

| Regla | Cómo se cumplió |
| --- | --- |
| User-Agent | `OperadorLegislativoBot/0.1 (+investigacion agenda)` en todas las solicitudes (con el `Fetcher` del repo) |
| Pausa ≥ 3 s | `delaySeg: 3` del `Fetcher`, que además hace fila |
| Máximo ~25 solicitudes | **23 en total, todas a `www.camara.gov.co`** (7 son el `robots.txt`, que el `Fetcher` pide al iniciar cada ejecución del script; fue un desperdicio mío) |
| Métodos | 21 `GET` y 2 `POST` a `admin-ajax.php` (acción ya usada por el lector actual, para verificar la numeración de proyectos) |
| robots.txt | `Disallow: /wp-admin/`, `Allow: /wp-admin/admin-ajax.php`, `Sitemap: …/sitemap_index.xml`. **`/wp-json/` no está vetado.** Verificado con la respuesta real del 28-oct |
| Bloqueos | Ningún 403, 429 ni captcha. Todas las respuestas fueron 200 |
| Sin login, sin cookies, sin producción de Operador Legislativo, sin `/interno/*`, sin MariaDB real | Cumplido |
| **No se descargó ningún PDF** | Los órdenes del día son PDF. Descargar archivos no estaba autorizado en el encargo, así que **no sé qué hay dentro** de ellos (ver sección 8) |
| `datos.gov.co` | **No se consultó hoy.** El informe de condiciones de uso (C7) cita un conjunto de «asistencia a plenarias y comisiones» (`48i3-vuny`): es asistencia histórica, no agenda futura. No verificado en esta sesión |

## 3. Candidatos documentados

| # | URL y método | Qué devuelve | Estado |
| --- | --- | --- | --- |
| **A** | `GET /wp-json/wp/v2/evento?per_page=100&page=N&orderby=date&order=desc&after=AAAA-MM-DDT00:00:00&_fields=…` | JSON (lista). Eventos con título, contenido (enlaces a PDF), `meta.evento_datetime_start/_end`, `class_list` (clases de WordPress con tipo, estado y comisión), `comision_evento` (ids de términos) | **Verificado y elegido.** Lo usa el módulo |
| **A2** | `GET /wp-json/wp/v2/comision_evento?per_page=100` (también `/evento-estado` y `/evento_tipo`) | Catálogos de términos: 32 de comisión/salón, 4 de estado, 10 de tipo | **Verificado.** El módulo usa `comision_evento` (1 solicitud) |
| **B** | `GET /wp-admin/admin-ajax.php?action=mi_calendario_eventos&comision_evento=&start=…&end=…` | JSON de FullCalendar: `id, title, start, end, url, commission, event_type, event_state, event_state_slug`. Filtra por rango de fechas **de la sesión**. Es lo que usa el calendario de la propia página (`mi-calendario.js`) | **Verificado** (28 eventos para 28-oct a 5-nov). **No se usó:** no trae el PDF del orden del día, y su `commission` viene sin normalizar. Es un buen plan B si cambia la REST. Captura en las fixtures |
| C | `GET /evento_tipo/orden-del-dia/` (HTML) | 726 KB; el listado **no está en el HTML**: lo pinta el calendario con JS | Verificado y descartado |
| D | `GET /wp-json/` | Índice de la REST: espacios de nombres `wp/v2`, `api_hcr/v1`, `leanpl/v1`… y rutas `/wp/v2/evento`, `/comision_evento`, `/evento-estado`, `/evento_tipo` | Verificado; así se descubrió A |
| E | `.ics`, feeds, `datos.gov.co` | **No probados** (A y B bastaban) | No verificado |

Detalle de A, tal como se ve en la respuesta real:

| Campo | Contenido (verificado) |
| --- | --- |
| `meta.evento_datetime_start` | `2026-10-28T10:00`, sin zona: **hora de Bogotá** (coincide con el título «Hora: 09:00 a.m.» de un caso comprobado). `evento_datetime_end` casi siempre vacío |
| `date` / `modified` | Fecha de **publicación** y de última edición del evento. **No** es la de la sesión. La REST solo filtra por esta (`after=`) |
| `class_list` | `evento_tipo-orden-del-dia`, `evento_tipo-plenaria`, `evento_tipo-audiencia-publica`, `evento_tipo-eventos`; `evento-estado-vigente|programado|aplazado|cancelado`; `comision_evento-comision-cuarta`, etc. |
| `content.rendered` | HTML con el PDF incrustado (`<a href="…/wp-content/uploads/2026/10/….pdf">`). Una circular puede traer dos PDF (orden del día y circular) |
| `title.rendered` | Texto libre, con entidades HTML. A veces trae fecha, hora, lugar y números de proyecto |
| `acf` | Vacío en todos los eventos vistos |

**Términos de comisión** (`comision_evento`): mezcla comisiones y lugares. Las siete constitucionales se llaman «Comisión Primera»… «Comisión Séptima» (el listado de proyectos las llama «Comisión Primera Constitucional Permanente»; **verificado** en el listado para Primera, Quinta y Séptima, **supuesto** el mismo patrón para Segunda, Tercera, Cuarta y Sexta, igual que ya hace el repo). También hay comisiones legales, especiales y accidentales, **tres salones** (Boyacá, Elíptico, Luis Carlos Galán), «Secretaría General» (así se etiquetan las plenarias) y etiquetas sueltas. Hay términos duplicados (Paz y Posconflicto ×2, la comisión accidental del terremoto ×2, uno en mayúsculas): el módulo los unifica.

## 4. Qué hace el módulo

`servidor/raspador/agenda_camara.mjs` (funciones puras, salvo `leerAgendaCamara`):

| Función | Qué hace |
| --- | --- |
| `leerAgendaCamara(fetcher, { baseUrl, ahora, diasAtras=14, diasPasados=1, porPagina=100, maxPaginas=3 })` | 1 solicitud por los términos de comisión + 1 por cada 100 eventos publicados en los últimos `diasAtras` días (normalmente 1 o 2). Solo `GET` con el `Fetcher` del repo. Devuelve `{ sesiones, omitidas, advertencias, solicitudes, eventosLeidos }` donde `sesiones` es `registroSesion[]`. Si la respuesta no es una lista JSON, falla con `FuenteNoDisponible` (RF-ING-06) |
| `parsearEventosAgenda(eventos, { terminosComision, desde })` | Convierte eventos en sesiones y lista **cada evento omitido con su motivo** |
| `extraerNumerosProyecto(texto)` | «P.L.E. 041/26 Cámara», «P.A.L. 022/26», «Proyecto de Ley No. 422 de 2026», «PL 010 y 575 de 2026» → `041/2026C`, `022/2026C`, … Descarta los «Senado» |
| `nombreComisionAgenda`, `estadoDelEvento`, `fechasDelTitulo`, `fechaHoraBogota`, `urlEventos`, `urlComisionesEvento` | Ayudas |

Reglas aplicadas (todas con prueba):

| Regla | Detalle |
| --- | --- |
| **Qué es una sesión** | Evento de tipo orden del día, plenaria, audiencia pública, control político o sesión conjunta, con comisión (o plenaria). Se omiten con motivo: reservas de salón (`eventos`), reuniones de coordinadores, inscripciones, «Seguimiento de proyectos debatidos» y las **agendas semanales** |
| `tipo` | `Plenaria`, `Audiencia pública`, `Debate de control político` o `Sesión de comisión`; `mapeo.tipoSesion` lo reduce a plenaria o comisión |
| `comision` | Nombre canónico. Plenaria: `null` |
| `fechaHora` | `AAAA-MM-DDTHH:MM:00`, hora de Bogotá, como espera `upsertSesion` |
| `ordenDelDiaUrl` | Primer PDF que no sea una circular, del mismo origen del sitio. Si no hay, `null` |
| `lugar` | Solo si el título dice «Lugar: …». Si no, `null` |
| `proyectosNumeros` | Solo los que el **título** trae, en el formato del listado: `041/2026C` (3 cifras, año de 4, «C»). **Verificado** con el listado real: `041/2026C`, `141/2026C`… y que `022/2026C` es un acto legislativo (la numeración es compartida) |
| Canceladas y aplazadas | **No se devuelven** (van a `omitidas` con `cancelada` o `aplazada`). Estado por el término de WordPress o por la palabra «CANCELADA» en el título |
| Datos incoherentes | Fecha del título distinta de la del campo, o inicio de madrugada (antes de las 05:00): se omiten con una advertencia |
| Duplicados | Dos eventos de la misma sesión (orden del día y circular) se funden en una |

Pruebas: `servidor/pruebas/agenda_camara.test.mjs` (20 pruebas) contra las capturas reales. Los casos que la captura no trae (cancelada, año mal digitado, madrugada) se hacen **cambiando un campo de un evento real en memoria**, y cada prueba lo dice. Una prueba carga las sesiones con `upsertSesion` en una base en memoria y comprueba que enlazan un proyecto ya cargado y que no se duplican al repetir.

## 5. Límites (lo observado, con datos del 28-oct-2026)

| Pregunta | Respuesta |
| --- | --- |
| **¿Cuántos días hacia adelante llega?** | **Muy poco.** Miércoles 28-oct: lo más lejano publicado era el **viernes 30-oct** (2 días). En 120 eventos de sesión, la antelación con que se publica fue: mediana 3,8 días, percentil 90: 6,9, máximo 12,7. Las agendas de la semana siguiente se publican el viernes anterior (el 23-oct aparecieron las órdenes del día del 26 al 28). Esperar **de 2 a 7 días** según el día de la semana, nunca un calendario mensual. Verificado con 200 eventos y con la consulta por rango (candidato B) |
| **¿Con qué frecuencia cambia?** | Se publican hasta 10-18 eventos en los días de más actividad (200 eventos entre el 16-sep y el 27-oct, la mayoría reservas de salón y órdenes del día). Se editan el mismo día: el 28-oct a las 09:40 se marcó como aplazada una sesión de la Comisión Sexta; el 27-oct se modificó la hora de la Comisión Cuarta. **Conviene leer más de una vez al día** los días de sesión; con la corrida diaria se pierden cambios de última hora |
| **¿Las sesiones traen proyectos?** | **Casi nunca de forma estructurada.** El orden del día está en un PDF. Solo las **audiencias públicas** nombran el proyecto en el título (en la captura, 4 de 4). Las órdenes del día de comisión y de plenaria salen con `proyectosNumeros: []` |
| **Canceladas y reprogramadas** | La fuente las marca con los términos `cancelado` y `aplazado` y con texto en el título («CANCELADA», «REPROGRAMADA»). Una reprogramación puede ser una **edición del mismo evento** (cambia la hora) o un **evento nuevo**. En un aplazado no vi la fecha nueva en los campos. En el último conteo: vigente 182 · aplazado 6 · cancelado 5 · aplazado+vigente 4 · programado 2 · sin estado 1 |
| **Problema del ETL (no lo toqué)** | `upsertSesion` crea o actualiza, **pero nunca borra ni marca**. Si una sesión ya cargada se cancela o se cambia de hora, la fila vieja queda en la agenda. Hace falta, en el backend, una columna de estado o una limpieza de sesiones futuras de la Cámara que ya no vengan en la lectura. **Sin eso, la agenda mostrará sesiones fantasma** |
| **Calidad de los datos** | Errores humanos reales vistos: año 2025 en un orden del día de 2026 (`2025-10-20T09:00`); una plenaria con inicio `00:10`; un título que dice «MARTES 20 DE SEPTIEMBRE» en octubre; sesiones sin término de estado; términos de comisión duplicados. El módulo omite lo detectable y lo avisa, pero **un error que no contradiga el título pasa** |
| **Cobertura** | Plenaria y comisiones constitucionales, legales, especiales y accidentales de la Cámara. **No** cubre sesiones sin evento publicado. Las sesiones conjuntas aparecen una vez por comisión que las publica (cada comisión, su evento) |
| **Lugar** | Casi nunca. Los salones están en el catálogo, pero solo para las reservas, no para las sesiones |
| **No verificado** | Comportamiento desde la IP del hosting; la REST en horas pico; qué pasa con páginas posteriores a la 2 en una ventana grande; el `.ics`; que el patrón «Comisión X Constitucional Permanente» valga para Segunda, Tercera, Cuarta y Sexta |

## 6. Términos de uso y licencia (una línea, según lo indicado)

La página de la agenda no trae aviso de licencia ni de reutilización; su pie solo enlaza «Términos y Condiciones» (el mismo PDF «Políticas de Privacidad y Condiciones de Uso» ya analizado en `FUENTES-CONDICIONES-DE-USO-2026-10-26.md`, C2), y el `robots.txt` permite `/wp-json/` y `admin-ajax.php`. El Product Lead dio por resuelto este punto con el artículo de datos abiertos de la Ley 1712 de 2014; no se reabre.

## 7. Recomendación

1. **Conectar el lector** (3 líneas, sección 9) y cargar la agenda en la corrida diaria. Es poco costoso: 2 solicitudes JSON de ~60 KB por corrida.
2. **Antes de mostrar la agenda al público**, resolver el problema de «sesiones fantasma» (sección 5): sin marca de cancelación o limpieza, una sesión cancelada seguirá apareciendo.
3. **Decir en la pantalla** que la agenda cubre solo los próximos días y que muchas sesiones no listan proyectos; enlazar siempre al PDF del orden del día de la Cámara.
4. Añadir una segunda lectura por la mañana los días de sesión (los cambios llegan el mismo día).
5. Si cambia la REST, el **candidato B** ya está verificado como alternativa.

## 8. Alternativas honestas para los proyectos de cada sesión

Para llenar `proyectosNumeros` en las órdenes del día habría que **leer el PDF** (el de plenaria se llama `Plenaria-Orden-del-Dia-Proyectos-AAAA-MM-DD.pdf`, es decir, sí lista proyectos). No lo hice: bajar PDF requiere autorización expresa y es un parser frágil (los PDF cambian de formato por comisión). Es decisión del Product Lead. La alternativa sin PDF es la actual: mostrar la sesión con el enlace al orden del día y los proyectos solo cuando el título los nombre.

## 9. Conexión (las 3 líneas exactas)

En `servidor/raspador/lectores.mjs`:

```js
// 1) con los demás imports, arriba:
import { leerAgendaCamara } from "./agenda_camara.mjs";

// 2) y 3) en FuenteCamara.agenda(), en lugar de `return []; // OL-102: …`:
const r = await leerAgendaCamara(this.fetcher, { baseUrl: this.baseUrl, ahora: this._ahora() });
return r.sesiones;
```

`cargarAgenda` (`tareas/programada.mjs`) ya recorre lo que devuelva `agenda()`. Una prueba (`agenda_camara.test.mjs`, última) ejecuta esas líneas sobre un `FuenteCamara` real con la captura y obtiene las 15 sesiones esperadas. Si el Senado cambia la misma función, conviene dejar `r.omitidas` y `r.advertencias` en el registro de la corrida.

## 10. Archivos

| Archivo | Qué es |
| --- | --- |
| `servidor/raspador/agenda_camara.mjs` | Lector nuevo |
| `servidor/pruebas/agenda_camara.test.mjs` | 20 pruebas |
| `servidor/pruebas/fixtures/real/2026-10-28/camara_agenda_eventos.json` | 25 de 46 eventos reales (recorte; cada evento completo) |
| `…/camara_agenda_comisiones.json` | Catálogo completo de `comision_evento` |
| `…/camara_agenda_calendario_ajax.json` | Candidato B, evidencia (no lo usa el módulo) |
| `…/MANIFIESTO.json` | URL, método, tamaño y SHA-256 originales de cada captura |

**Pruebas:** `npm test` en `servidor/` da 209 de 210. La que falla es «la copia publicada está al día con el contrato completo (openapi.yaml)» y **no tiene que ver con este cambio**: en este worktree recién creado Git dejó `openapi.yaml` con saltos de línea CRLF (`i/lf w/crlf`, `core.autocrlf=true`) y la comparación falla; en el checkout principal pasa.
