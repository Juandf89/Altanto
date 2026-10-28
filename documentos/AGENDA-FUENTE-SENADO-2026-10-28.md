# Agenda de sesiones del Senado — fuente, lector y límites

**Fecha:** 28 de octubre de 2026 · **Quién y cómo:** ingeniería de datos (Claude), 21 solicitudes `GET` en total (ver anexo A), `User-Agent` `OperadorLegislativoBot/0.1 (+investigacion agenda)`, `robots.txt` respetado, sin login, sin cookies, sin POST, sin llamar a producción · **Código:** `servidor/raspador/agenda_senado.mjs` · **Pruebas:** `servidor/pruebas/agenda_senado.test.mjs` (20 pasan, 1 se omite según haya o no `pdfjs-dist`) · **Capturas:** `servidor/pruebas/fixtures/real/2026-10-28/` (con `MANIFIESTO.json`).

## 1. Conclusión

**Sí hay una fuente pública utilizable, pero no es una API: son PDF.** `leyes.senado.gov.co` confirma que no expone agenda (su `app.js` solo llama a los endpoints de búsqueda y detalle de proyectos). La agenda del Senado se publica en **dos listados de documentos PDF**, ambos con acceso libre y sin login:

| Fuente | Qué trae | Cuándo se publica |
| --- | --- | --- |
| **A. Agenda Legislativa semanal** (`www.senado.gov.co`, página «Agenda Legislativa») | Un PDF por semana con **todas** las sesiones (plenaria y comisiones): día, comisión, hora, lugar y el orden del día de cada una, con los proyectos de ley por número | Irregular: de 0 a 3 días antes del lunes (ver §4) |
| **B. Orden del día de la Plenaria** (`www.secretariasenado.gov.co/index.php/orden-del-dia-senado`) | Un PDF por sesión plenaria: fecha, hora y todos los proyectos que se votan. Si se reprograma sale «ORDEN DEL DIA MODIFICADO …» | De 0 a 2 días antes de la sesión |

El lector (`leerAgendaSenado`) usa las dos y deja que **B mande sobre A** cuando coinciden en la plenaria de un día. **Es utilizable, con tres advertencias que el Product Lead debe conocer antes de mostrarlo:** (1) **a las 11:46 (hora de Bogotá) de hoy el listado semanal no tenía agenda para esta semana (26–30 oct)**: el último PDF publicado es el del 19–23 oct, así que hoy el lector devuelve **solo la plenaria de hoy**; (2) se necesita una dependencia nueva (`pdfjs-dist`) para leer los PDF; (3) los términos de uso de `senado.gov.co` restringen reproducir contenido «sin autorización» y no hay licencia de datos abiertos para esto (§6).

## 2. Candidatos probados

Lo verificado lleva la respuesta real; lo supuesto está marcado.

| # | Candidato | Resultado | Estado |
| --- | --- | --- | --- |
| 1 | `https://leyes.senado.gov.co/js/app.js` | 200, 22 KB. Solo llama a `api/search_pdly.php`, `search_lys.php`, `search_pal.php`, `search_actos.php` y `api/get_detalle_{pdly,lys,pal,actos}.php`. **Ningún endpoint de agenda, orden del día, citación, comisión, plenaria ni calendario.** | Verificado |
| 2 | `https://leyes.senado.gov.co/robots.txt` | 404 (sin reglas) | Verificado |
| 3 | `https://www.senado.gov.co/` (menú) | 200. Enlaza «Agenda Legislativa» (`sppagebuilder` id=155), «Orden del Día Plenaria Senado» (hacia `secretariasenado.gov.co`), Comisiones (7 constitucionales, 10 legales, 5 accidentales, 5 especiales), «Datos Abiertos» y «Congreso Abierto» | Verificado |
| 4 | `https://www.senado.gov.co/robots.txt` | 200: 14 `Disallow` técnicos de Joomla (`/administrator/`, `/components/`, …). No afectan a `/index.php/documentos/…` ni a `sppagebuilder` | Verificado |
| 5 | **A.** `https://www.senado.gov.co/index.php/component/sppagebuilder/?view=page&id=155` | 200, HTML. Lista las 5 últimas agendas semanales («Agenda Legislativa del 19 al 23 de octubre de 2026», …) con `data-title` y `data-id`. Cada enlace sirve **directamente el PDF** (`application/pdf`) | Verificado |
| 6 | **A.** PDF `…/agenda-legislativa-actual/9671-…19-al-23-de-octubre-de-2026` (14 págs.) y `9661-…13-al-16-de-octubre-de-2026` (19 págs.) | 200. Texto seleccionable (no es imagen). Estructura regular, ver §3 | Verificado |
| 7 | **B.** `http://www.secretariasenado.gov.co/index.php/orden-del-dia-senado` (+ su `robots.txt`) | 200, HTML (Joomla/DOCman). 20 documentos por página, paginado (`?limit=20&limitstart=…`, 44 páginas de historia). Cada fila: título, fecha en el título, tamaño, «Nuevo». `robots.txt` (2013) solo bloquea rutas técnicas | Verificado |
| 8 | **B.** PDF `…/orden-del-dia-senado/18531-orden-del-dia-modificado-28-de-octubre-2026/file` (9 págs.) | 200, `Last-Modified: Wed, 28 Oct 2026 03:55:53 GMT`. «Para la sesión plenaria presencial del día miércoles 28 de octubre de 2026 / Hora: 3:30 p.m.» + 28 puntos con proyectos | Verificado |
| 9 | `datos.gov.co` (API de catálogo, búsqueda «agenda sesiones senado plenaria comisiones») | 200, 5 resultados. Del Senado solo hay **grabaciones de sesiones** (`9zp5-9rkj`, filas hasta ago-2022) y **votaciones** de plenaria (`ucmr-52df`, hasta may-2021); licencia CC BY-SA 4.0. **Ninguno es una agenda futura** | Verificado |
| 10 | `https://www.senado.gov.co/index.php/transparencia/datos-abiertos` | 200. Solo remite a «Documentos» y «Analítica» (hojas históricas ya descritas en `FUENTES-CONDICIONES-DE-USO-2026-10-26.md`). Sin agenda | Verificado |
| 11 | Noticia de prensa `…/noticias/7680-senado-anuncia-sesiones-durante-toda-la-presente-semana` (27-oct) | 200. Dice cómo se fija la agenda de la plenaria (§4) | Verificado |
| 12 | Sitio de transmisión (YouTube / Canal Congreso), citaciones por comisión en las páginas de cada comisión, `secretariasenado.gov.co` fuera de «orden del día» | **No probados** (límite de solicitudes y de alcance) | Supuesto: pueden existir otras páginas por comisión sin PDF; no se miraron |

## 3. Qué trae cada fuente (campos)

**Agenda semanal (A).** Estructura real, igual en las dos semanas leídas: encabezado de día en una línea (`MARTES 20 DE OCTUBRE DE 2026`), y por sesión un título en mayúsculas (`PLENARIA`, `COMISIÓN SEGUNDA`, `COMISIONES ECONÓMICAS CONJUNTAS`, `COMISIÓN DE ORDENAMIENTO TERRITORIAL-COT`, `COMISIÓN DE PAZ -SESIÓN CONJUNTA`, `COMISIÓN DE LA MUJER`, `COMISIÓN BICAMERAL`, `COMISIÓN SÉPTIMA-AUDIENCIA PÚBLICA`), `Hora: 9: 00 A.M.` (con espacios y puntos irregulares; `12: 00. M.` es mediodía), `Lugar: …` (no siempre) y el orden del día (llamado a lista, debates de control político con citados, proyectos de ley en primer o segundo debate con ponentes y gacetas). Semana 19–23: 9 sesiones; semana 13–16: 12 (más una «Feria de la Paz» que el lector descarta por no ser una sesión).

**Orden del día de la plenaria (B).** Encabezado fijo, fecha y hora en la 3.ª–5.ª línea, y los proyectos numerados («Proyecto de ley número 113 de 2026 Senado: …»), con ponente, gacetas y autores. El del 28-oct trae 26 proyectos de ley, 2 proyectos de acto legislativo y 1 informe de objeciones.

**Cómo salen los datos del lector** (`registroSesion`):

| Campo | De dónde | Ejemplo real |
| --- | --- | --- |
| `fechaHora` | encabezado de día + «Hora:» (24 h, Bogotá, sin zona) | `2026-10-28T15:30:00` |
| `tipo` | «PLENARIA» → `plenaria`; cualquier otra → `comision` | `comision` |
| `comision` | `nombreComisionSenado`: «COMISIÓN SEXTA» → `Comisión Sexta Constitucional Permanente`; «COMISIÓN DE PAZ» → `Comisión Legal de Paz y Posconflicto` (así la nombra el propio texto del Senado); las demás conservan su nombre con iniciales (`Comisión de la Mujer`, `Comisión de Ordenamiento Territorial`, `Comisiones Económicas Conjuntas`) | `Comisión Segunda Constitucional Permanente` |
| `lugar` | línea «Lugar:» (se corrigen tildes graves del PDF); `null` si no hay | `Recinto de la Plenaria` |
| `ordenDelDiaUrl` | A: URL del PDF semanal; B: URL del PDF de esa plenaria | `…/18531-orden-del-dia-modificado-28-de-octubre-2026/file` |
| `proyectosNumeros` | solo «Proyecto de **ley** … N de AAAA **Senado**», formato del listado: `111/26`, `074/26`, `428/25`. Se descartan los números de la Cámara y los **actos legislativos** (el listado de `FuenteSenado` es solo de proyectos de ley) | `["111/26"]` |

Ejemplo de combinación de números: «Proyecto de Ley No. 401 de 2026 Cámara, 280 de 2026 Senado» → `280/26`; «Proyecto de ley número 243 de 2026 Senado – 136 de 2025 Cámara – Acumulado con …» → `243/26`.

## 4. Límites

| Pregunta | Respuesta | Evidencia |
| --- | --- | --- |
| ¿Cuántos días hacia adelante llega? | **Muy poco, y hoy casi nada.** Agenda semanal: el PDF 19–23 oct se creó el viernes 16-oct 17:02 (Bogotá) = 3 días antes de su lunes; el del 13–16 oct tiene `Last-Modified` martes 13-oct 09:03 (Bogotá) = **el mismo día que empezaba**. **Para la semana 26–30 oct no había PDF en el listado el 28-oct a las 11:46 (Bogotá).** Orden del día de plenaria: el del 27-oct lleva en el nombre `261025_114059` y el del 20-oct `261019_230121` (si es AAMMDD_HHMMSS: 25-oct 11:40 y 19-oct 23:01; interpretación mía); el modificado del 28-oct se guardó el 27-oct 22:55 (Bogotá). | `MANIFIESTO.json`, listados |
| ¿Hay huecos? | Sí. Entre las agendas semanales listadas faltan las semanas 7–11 sep, 5–9 oct y 26–30 oct. No se sabe si fue receso o no publicación. | Listado A (5 entradas: 14–18 sep, 21–25 sep, 28 sep–2 oct, 13–16 oct, 19–23 oct) |
| ¿Cada cuánto cambia? | La agenda semanal es un PDF estático (una versión por semana; no se vio una versión corregida). El orden del día de la plenaria cambia: la Secretaría publica uno nuevo y a veces uno «modificado» el mismo día. La plenaria misma se acuerda en la sesión anterior: la noticia del 27-oct cita al presidente del Congreso anunciando «mañana miércoles sesionaremos 2:30 de la tarde», pero el orden modificado dice **3:30 p.m.** | Noticia 7680; PDF 18531 |
| ¿Las sesiones traen proyectos? | **Sí**, por número de proyecto. Plenaria 28-oct: 26 proyectos de ley; Comisión Primera 13-oct: 10; Plenaria 13-oct: 5. Las sesiones de control político, audiencias y sesiones conjuntas **no** listan proyectos (solo citados y tema). Esos números se vinculan solo si el proyecto ya está cargado (`upsertSesion`); los de la legislatura anterior (`/25`) enlazan solo si siguen en la base. | Tests contra capturas |
| ¿Y las sesiones canceladas o reprogramadas? | **No hay un estado «cancelada».** En ninguno de los tres PDF aparece «cancelado», «suspendido» o «aplazado». Una reprogramación se ve como un orden del día nuevo («MODIFICADO») con otra hora, y la agenda semanal no se corrige. El lector hace que el orden del día **reemplace** la plenaria del mismo día en esa corrida, pero **`upsertSesion` no borra filas**: si el 27-oct se cargó una plenaria a las 14:30 y el 28-oct llega otra a las 15:30, quedan dos filas. Una sesión de comisión cancelada seguiría en la base. Se necesita un campo/estado para retirar sesiones (no se cambió el esquema). | Revisión de los PDF; lectura de `etl.mjs` |
| ¿Cubre la Cámara? | No. Solo el Senado. Las sesiones conjuntas aparecen una vez, como del Senado. | — |
| Otras limitaciones del formato | PDF generados a mano: la hora puede venir como `8: 00 A.M.`, `3:00 PM`, `12: 00. M.`; hay tildes graves (`COMISIÒN SÈPTIMA`); algunos títulos de proyecto se parten en dos líneas; la audiencia pública no trae «Lugar». Si una sesión no tiene hora legible o encabezado de día, **se omite y se informa en `problemas`**, no se inventa. | Pruebas |
| Nombre de comisiones no constitucionales | Para las legales/especiales/accidentales el nombre es el del título del PDF con iniciales (`Comisión de la Mujer`), que **no coincide necesariamente** con el nombre oficial. La tabla `comision` creará una fila por cada variante. Conviene fijar los nombres canónicos de esas comisiones antes de mostrarlas como filtro. | Supuesto no verificado contra el catálogo oficial |

## 5. Costo de cada corrida y riesgos técnicos

- **Solicitudes por corrida:** 2 listados (HTML, ~100 KB y ~70 KB) + hasta 2 PDF semanales (0,8–1 MB) + hasta 3 PDF de plenaria (0,3–0,5 MB) + `robots.txt` de 2 hosts la primera vez. Hoy (sin agenda semanal vigente en el listado) son **3 solicitudes**. Con pausa de 2–3 s, menos de 40 s.
- **Dependencia nueva `pdfjs-dist@4.10.38`** (JavaScript puro, sin binarios; funciona en Node ≥ 22). Se importa solo al leer un PDF; sin ella el servidor arranca y la lectura de la agenda falla con «Falta la dependencia pdfjs-dist…» (un `FuenteNoDisponible`, que la corrida programada anota en `errores` sin tumbar lo demás). **No se probó en el hosting compartido** (peso de la instalación ~35 MB, memoria al abrir un PDF de 19 págs.). Alternativa si no cabe: un paso previo en otra máquina que convierta el PDF a texto, o `pdftotext` si el hosting lo tuviera (no se verificó).
- **No se probó desde la IP del hosting** (igual que en OL-102).
- **Frágil por naturaleza:** depende del formato de un documento redactado a mano. El lector falla de forma visible (`problemas`, o `FuenteNoDisponible` si no leyó nada), no con datos inventados; las pruebas con las capturas reales avisarán si un cambio rompe el parser en el repositorio, pero no si el Senado cambia el formato mañana.
- Se detiene ante `HTTP 403` o `429` y no insiste (probado).
- **Aviso de privacidad:** el PDF incluye nombres de senadores, ministros y funcionarios citados. Son datos públicos; el lector **no los extrae** (solo comisión, hora, lugar, URL y números de proyecto).

## 6. Términos de uso y licencia (no es asesoría legal)

1. **`www.senado.gov.co` — «Términos, Condiciones de uso y Aviso Legal»** (`/index.php/component/sppagebuilder/?view=page&id=243&Itemid=0`, leída hoy completa en su HTML). El acceso es «libre y gratuito». Entre las conductas que el usuario se compromete a no hacer figura reproducir, copiar, distribuir, comunicar públicamente, transformar o modificar los contenidos «a menos que se cuente con la autorización del titular» de los derechos o ello esté legalmente permitido; también, obstaculizar el acceso de otros usuarios con un consumo masivo de sus recursos informáticos. Excluyen garantía de exactitud y de actualización («finalidad meramente informativa»). Se reservan el derecho de modificar las condiciones en cualquier momento. **No hay una licencia de reutilización de datos** en esa página.
2. **`secretariasenado.gov.co`** (órdenes del día): no se encontró aviso legal, términos ni licencia en las páginas leídas; su `robots.txt` (2013) solo bloquea rutas técnicas. **No es lo mismo que autorización.** Es un dominio distinto del que tiene los términos anteriores; si le aplican por ser del mismo Senado es una pregunta jurídica abierta (ver J-10 de `FUENTES-CONDICIONES-DE-USO-2026-10-26.md`).
3. **`datos.gov.co`:** los conjuntos del Senado que sí tienen licencia (CC BY-SA 4.0: grabaciones de sesiones y votaciones) **no son la agenda**; la agenda no está federada como dato abierto.
4. **Qué hace y qué no hace el lector frente a esos términos:** no copia el PDF ni el orden del día (se guarda el **enlace** `ordenDelDiaUrl` y datos de hechos: hora, comisión, lugar, números de proyecto); el volumen es de ~3 a 7 solicitudes por corrida, bajo el consumo que describen como abusivo. Aun así, **la cláusula de reproducción es la misma que `FUENTES-CONDICIONES-DE-USO` ya marcó como «no concluyente»** para el resto del Senado. La recomendación de esa ficha (pedir confirmación escrita al Senado, D-2) cubre también la agenda. Las fixtures del repositorio contienen texto de los PDF (agenda y orden del día), no el PDF: quien decida publicar el repositorio debe tenerlo en cuenta.

## 7. Cómo conectarlo (sin editar `lectores.mjs`; lo aplica quien integre)

En `servidor/raspador/lectores.mjs`:

1. Con los demás `import`: `import { leerAgendaSenado } from "./agenda_senado.mjs";`
2. En `FuenteSenado.agenda()`, reemplazar `return [];` por: `return leerAgendaSenado(this.fetcher, { ahora: this._ahora() });`
3. En `servidor/` (queda en `package.json`): `npm install pdfjs-dist@4.10.38`

Con eso `tareas/programada.mjs` (`cargarAgenda`) recibe las sesiones y las pasa a `upsertSesion`. La prueba «conexión con FuenteSenado.agenda()» de `agenda_senado.test.mjs` reproduce esas dos líneas con una subclase y pasa. El import circular `lectores.mjs` ↔ `agenda_senado.mjs` es inocuo (la función de `lectores.mjs` solo se usa al ejecutar, no al cargar).

**Cosas que conviene decidir al conectar:** (a) `diasAtras` (hoy 0: solo sesiones desde hoy); (b) retirar de la base las sesiones sustituidas o canceladas (§4); (c) el nombre canónico de las comisiones no constitucionales; (d) mensaje en la web mientras no haya agenda publicada: «El Senado aún no ha publicado la agenda de esta semana» (hoy sería lo correcto).

## 8. Recomendación

1. **Conectar el lector, mostrarlo como «beta» y con la fuente a la vista** («Fuente: Agenda Legislativa y Orden del día del Senado», con el enlace al PDF que ya guarda `ordenDelDiaUrl`). Es lo más honesto que hay y es de la propia entidad.
2. **No prometer cobertura:** la web debe decir que la agenda depende de lo que el Senado publique y que hoy el Senado la publica tarde y con huecos. Para esta semana solo habrá plenaria.
3. **Enviar la solicitud de confirmación de términos al Senado** (D-2 del documento de condiciones), incluyendo la agenda y el dominio `secretariasenado.gov.co`.
4. **Antes de producción:** probar `pdfjs-dist` en el hosting; si no cabe, plan B documentado en §5.
5. **Mientras tanto o como complemento:** enlazar a «Agenda Legislativa» (`senado.gov.co`) y a «Orden del Día Plenaria Senado» (`secretariasenado.gov.co`) desde la pantalla de agenda.
6. **A futuro:** si el Senado federa la agenda en `datos.gov.co` (obligación general de la Res. MinTIC 1519 de 2020, citada en `FUENTES-CONDICIONES-DE-USO`), cambiar al dato abierto y retirar el parser de PDF.

## Anexo A — Registro de solicitudes (21 `GET`; todas respondieron 200 salvo el `robots.txt` de `leyes.senado.gov.co`, 404)

| # | Recurso | Nota |
| --- | --- | --- |
| 1–2 | `leyes.senado.gov.co/robots.txt` (404), `/js/app.js` | |
| 3–4 | `www.senado.gov.co/robots.txt`, `/` | |
| 5–6 | `robots.txt` otra vez, listado «Agenda Legislativa» | |
| 7–8 | `robots.txt` (×2) | Repetidas por un defecto de mi script (cada ejecución volvía a pedir el `robots.txt`); corregido guardando el archivo |
| 9–10 | PDF semanal 19–23 oct (×2) | La primera se descargó como texto y quedó ilegible; se repitió en binario |
| 11 | PDF semanal 13–16 oct | |
| 12–13 | `secretariasenado.gov.co/robots.txt`, listado de órdenes del día | |
| 14–16 | PDF del orden modificado 28-oct (×3) | Dos repeticiones por el mismo error de descarga en texto |
| 17–18 | `datos.gov.co/robots.txt`, API de catálogo | `Crawl-delay: 1` |
| 19 | Noticia 7680 | |
| 20 | `senado.gov.co/…/datos-abiertos` | |
| 21 | Términos de uso (id=243) | |

**Cortesía — desviaciones que debo declarar:** (1) las solicitudes 1→2 (0,9 s) y 3→4 (0,6 s) fueron un `robots.txt` seguido de la página sin la pausa de 3 s (mi script no pausaba tras el `robots.txt` en la primera solicitud del proceso); lo corregí desde la solicitud 5; (2) 5 solicitudes fueron repeticiones evitables (números 7, 8, 10, 15 y 16). Total 21 < 25. Nunca hubo 403, 429 ni bloqueo. No se usaron cookies, login ni formularios. Los PDF originales y las respuestas completas se guardaron solo en el directorio temporal de la sesión; el repositorio recibe únicamente el recorte descrito en el `MANIFIESTO.json` (URL, fecha, bytes y SHA-256 de cada original).

## Anexo B — Verificado y supuesto

**Verificado (con respuesta real):** `app.js` sin agenda; estructura y contenido de las dos agendas semanales y del orden del día modificado; listados A y B; `Last-Modified` de los PDF 9661 y 18531; datos.gov.co sin agenda vigente; texto de los términos del Senado; la discrepancia 2:30 p.m. (anuncio) / 3:30 p.m. (orden modificado) del 28-oct; el parser contra las tres capturas; la conexión con `FuenteSenado` por subclase; la extracción con `pdfjs-dist` 4.10.38 de los tres PDF reales (Node 24, Windows).
**Supuesto o no probado:** frecuencia real de publicación de la agenda semanal (solo hay 5 entradas visibles); si los huecos de semanas son receso; el comportamiento desde el hosting; la ruta `https` de `secretariasenado.gov.co` (se usó `http`, la única probada); formato de agendas anteriores a septiembre; si hay «comunicados» de cancelación (se vio uno de la plenaria del 25-ago, no se leyó); si la «oposición» (orden del 15-oct) tiene tratamiento distinto (el lector la trata como una plenaria más); el nombre oficial de las comisiones legales; que la salida de `pdfjs-dist` en otro entorno sea idéntica a las fixtures (el parser funciona con la salida de `pdftotext -layout` y con la de `pdfjs-dist`, comprobado en las tres capturas).

**Estado de la suite:** `npm test` en `servidor/`: 211 pruebas, 209 pasan, 1 omitida (la prueba que exige que **no** esté `pdfjs-dist`), 1 falla — `documentacion.test.mjs` («la copia publicada está al día con el contrato completo»), **ajena a este cambio**: compara dos copias de `openapi.yaml` y en este checkout de Windows ambas están con fin de línea CRLF (`core.autocrlf=true`). No toqué ese archivo.
