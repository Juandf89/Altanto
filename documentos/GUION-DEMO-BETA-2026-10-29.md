# Guion y paquete de la demo de la beta — jueves 29 de octubre de 2026

Operador Legislativo (congreso.datalexlab.com). Preparado el **27-oct-2026 (martes, entre las 11:00 y las 12:30 de Bogotá)** para el Product Lead. Duración del guion: ~15 minutos, más 5 a 10 de preguntas. Apertura pública de la beta: lunes 2-nov (festivo).

## 0. Cómo leer este documento

Cada afirmación lleva una marca. Lo que no tiene marca es una instrucción o una frase para decir.

| Marca | Significa |
| --- | --- |
| **[V]** | Verificado por mí el 27-oct-2026 con solicitudes GET públicas a producción (no se llamó a `/interno/*`, no se usó ningún token). Los datos cambian cada día: **vuelve a comprobar los [V] en el checklist del 28 y del 29**. |
| **[C]** | Verificado leyendo el código de `main` (7a984b6). La web publicada coincide con ese código: busqué en el JavaScript servido por producción los textos de Agenda, comisión, «Cambió desde tu última revisión», copia de seguridad, vigencia de los textos legales y exportación **[V]**. |
| **[D]** | Tomado de un documento del repositorio y **no** re-verificado por mí (el documento se cita). |
| **[S]** | Suposición mía o cosa que no pude comprobar. |
| **[P]** | Pendiente: solo se puede comprobar el día (corrida de las 7:00, celular, etc.). |

**Cruce con el QA de producción: HECHO (27-oct, ~12:50).** Leí `documentos/QA-BETA-PRODUCCION-2026-10-27.md` (21 hallazgos, «QA H-nn»). Coincide con lo que encontré por mi lado (073/26, presupuesto, Medios, Agenda, límite por IP, documentos de la Cámara, comisión vacía, búsqueda «del texto») y añade seis cosas que **sí cambian el guion**: (1) QA H-06: la ficha de un proyecto de la Cámara con documentos de nombre largo **se desborda en celular (375 px)**: no enseñar fichas de la Cámara en el teléfono; (2) QA H-08: la «Segunda ponencia» nueva del 021/26 sale **sin número de Gaceta** (patrón con «Gaceta 1610/26»): saqué ese proyecto del guion; (3) QA H-09: el PDF del texto radicado del 193/26 **pesa 28 MB**: no abrirlo en vivo; (4) QA H-18: `/docs` trae jerga interna y «Try it out» (invita a probar el POST de captura): **no abrirlo**; (5) QA H-20: buscar un autor no devuelve nada (`q=Castillo` → 0); (6) QA H-15/H-13/H-12/H-14: autores con ruido, títulos del Senado en mayúsculas, títulos truncados en algunos proyectos y `numeroCruzado` siempre vacío. En mis hallazgos uso el prefijo «G-» (de este guion) para no confundirlos con los «QA H-nn». Mis casos (107/26, 193/26, 193/2026C, 048/2026C) no aparecen en la lista de «no abrir» del QA, y el 193/26 y el 170/26 son los que el QA también recomienda.

**Alcance de lo que hice.** Solo leí documentos y código, y consulté GET públicos (unas 130 solicitudes en total, con pausas; sin pasar el límite sostenido). No toqué otros archivos, no hice commit ni deploy. Un hallazgo práctico: al consultar `/documentos` varias veces seguidas **recibí HTTP 429** (el límite de esa ruta es de 10 por minuto por IP, `ratelimit.mjs`) **[V]**. Probablemente comparto IP con la sesión de QA (que también lo provocó: 11 consultas en un minuto → 429); sirve de aviso para el jueves (sección 5, G-10).

---

## 1. Resumen de una página: qué hay hoy en producción

Instantánea del 27-oct, ~11:30–12:30 **[V]**:

| Dato | Valor |
| --- | --- |
| `GET /health` | 200 `{"status":"ok","db":true,"cache":true}` |
| Última corrida | Senado 27-oct 11:03:28, **302** proyectos; Cámara 11:03:54, **416**; ambas «completada». **Esa corrida fue la que disparó a mano el workflow de GitHub, no el cron de las 7:00** (el cron de hoy no llegó al servidor; ver `INFORME-CRON-CORRIDA-DIARIA-2026-10-27.md`) **[D]** |
| Proyectos en la base | **718**: 302 del Senado y 416 de la Cámara. Todos de la legislatura **2026-2027** |
| Tipo | 696 proyectos de ley y 22 actos legislativos (**los 22 son de la Cámara; el Senado tiene 0 actos legislativos** en la base) |
| Etapa (nuestra lectura) | `primer_debate` 587 (82 %) · `radicado` 102 (14 %) · `segundo_debate` 15 · `aprobado_primer_debate` 11 · `aprobado_plenaria` 1 · sin etapa 2. **Radicado + primer debate = 689 de 718 (96 %)** |
| Sin comisión | **41** (5,7 %): 11 del Senado en etapa «radicado», 1 del Senado sin etapa y **29 de la Cámara en «primer debate»** |
| Radicación anterior al 20-jul-2026 | 11 proyectos del Senado con fecha de 2025 (p. ej. PL 055/26: 30-jul-2025). La ficha avisa «Fecha tal como la informa el portal…» |
| Hitos | Senado: hasta **3** (radicación, reparto, aprobación en comisión). Cámara: **1** (radicación) en los 15 proyectos de la Cámara que revisé. **Ningún** proyecto de los ~40 que miré trae votaciones |
| Resumen diario | Existe por API (JSON). Cambios por día: 16-oct 2 · 19-oct «sin novedad» · 20-oct **21** · 21-oct 15 · 22-oct 11 · 23-oct 2 · 26-oct 6 · 27-oct 1. `sesionesNuevas` siempre vacío |
| Agenda | `GET /v1/agenda/sesiones` devuelve `[]` |
| Medios | 10 medios en la lista, **2 activos** (Semana y El Espectador); 252 titulares del 18 al 27-oct; **193 de 252 (77 %) sin tema** |
| Exportación | `GET /v1/proyectos/export?corporacion=senado` → 200, 302 filas, 143 KB, cabecera `X-Atribucion` |
| API | `/openapi.yaml` 200; `/docs` responde 301 (redirige; no abrí la pantalla) |

---

## 2. Los casos reales (elegidos con datos de hoy)

Los cuatro principales están ordenados para contar una historia: caso completo del Senado → caso con Gacetas → la Cámara (otro formato) → el límite honesto. **Todos los ids son de producción y existen hoy [V].** Los datos pueden cambiar de estado de un día a otro; el estado exacto se compara en el checklist.

### Caso 1 (principal) — Senado, PL 107/26, inclusión crediticia
- **Ruta:** `/proyectos/7b8f8c72-422d-4303-9624-ee3de5ecd465`
- **Número / periodo / id:** PL 107/26 del Senado · legislatura 2026-2027 · `7b8f8c72-422d-4303-9624-ee3de5ecd465`
- **Título:** «Por la cual se promueve el fortalecimiento de la inclusión crediticia para la población vulnerable, micronegocios, trabajadores informales…»
- **Qué trae hoy [V]:** Comisión Tercera Constitucional Permanente · radicado 28-jul-2026 · **Estado del portal:** «PENDIENTE DISCUTIR PONENCIA PARA SEGUNDO DEBATE EN SENADO» · **Etapa (nuestra lectura):** «En segundo debate» · 10 autores · línea de tiempo con 3 hitos: radicación 28-jul, reparto 12-ago, aprobación en comisión 29-sep · 4 documentos: texto radicado, **Exposición de motivos (Gaceta 1017/2026), Primera ponencia (Gaceta 1168/2026), Segunda ponencia (Gaceta 1582/2026)**.
- **Qué señalar:** (1) la barra de color y el nombre de la cámara; (2) «Estado» (literal del portal) frente a «Etapa» (nuestra lectura) y que el portal manda; (3) la fecha de captura bajo el cuadro de datos; (4) la línea de tiempo; (5) las tres Gacetas con su número; (6) el botón «Seguir» (lo usamos en el minuto 10, con el caso 2).
- **Por qué es el mejor caso:** este mismo proyecto aparece en el resumen diario del **20-oct** (pasó de «primer debate» a «segundo debate»; hito nuevo «Aprobación en primer debate en el Senado»; documento nuevo «Segunda Ponencia — GACETA 1582/2026») **[V]**. Permite unir «proyecto» con «resumen del día» y con «Seguir».
- **Matiz que hay que saber [S]:** el hito de aprobación en comisión está fechado el 29-sep, pero el resumen lo registró como nuevo el 20-oct. La fecha del hito es la del portal; la del resumen es cuando lo detectamos. No expliques la causa (no la conozco).

### Caso 2 — Senado, PL 193/26, erosión marino costera (el del handoff)
- **Ruta:** `/proyectos/35f9ba45-5c12-457e-a745-688e0a8651b7`
- **Número / periodo / id:** PL 193/26 del Senado · 2026-2027 · `35f9ba45-5c12-457e-a745-688e0a8651b7`
- **Qué trae hoy [V]:** Comisión Quinta Constitucional Permanente · radicado 19-ago-2026 · Estado del portal «PENDIENTE RENDIR PONENCIA PARA SEGUNDO DEBATE EN SENADO» · Etapa «Aprobado en primer debate» · 9 autores · hitos: radicación 19-ago, reparto 28-ago, aprobación en comisión 29-sep · documentos: texto radicado (PDF en `leyes.senado.gov.co`), **Exposición de motivos — Gaceta 1143/2026**, **Primera ponencia — Gaceta 1302/2026**.
- **Qué señalar:** el número de Gaceta como dato propio (antes del 26-oct salía vacío; hoy sale **[V]**); y el contraste con el caso 1: los dos están después de la comisión, pero uno dice «Aprobado en primer debate» y el otro «En segundo debate» porque el estado del portal dice «rendir» ponencia en uno y «discutir» ponencia en el otro. **Úsalo para explicar por qué mostramos el estado literal del portal.**
- **Qué NO prometer [V/C]:** el campo fecha de la Gaceta está vacío (`gacetaFecha: null`; el portal solo da número y año). Los enlaces de las Gacetas llevan a la **página general** de la Imprenta (`svrpubindc.imprenta.gov.co/senado/` con un fragmento `#…`), no directamente al número: el código lo dice así (`lectores.mjs`, «todas las gacetas enlazan a la misma página… se distinguen con un fragmento»). El QA comprobó que ese enlace carga (200) pero que el ancla no existe: llegas a la portada de la Imprenta y hay que buscar a mano (QA H-09). **No abras el «Texto radicado» de este proyecto en vivo: el PDF pesa 28 MB (QA H-09).** Muéstralo, di que enlaza al original y no lo abras.
- **Dónde está en la búsqueda:** `/?corporacion=senado&comision=2` (Senado, Comisión Quinta: 34 proyectos hoy, incluido este y el 021/26) **[V]**.

### Caso 3 — Cámara, PL 193/2026C, IVA a los pañales
- **Ruta:** `/proyectos/f8fc9378-46c3-44d4-b384-a8ebe76793fb`
- **Número / periodo / id:** PL 193/2026C de la Cámara · 2026-2027 · `f8fc9378-46c3-44d4-b384-a8ebe76793fb`
- **Qué trae hoy [V]:** Comisión Tercera Constitucional Permanente · radicado 12-ago-2026 · Estado «Trámite en Comisión» · Etapa «En primer debate» · 4 autores · «Ver en el portal oficial» lleva a una página **específica** del proyecto en `camara.gov.co` (el Senado lleva siempre a la portada `leyes.senado.gov.co`) · **1 solo hito** (radicación) · 2 documentos: el PDF «P.L.193-2026SC-EXENCION-DE-IVA-A-PANALES» y un enlace titulado «**index.xhtml**» (la página de la Imprenta).
- **Qué señalar:** el tema (es un tema que le importa a una UTL económica); que **«193»** existe en las dos cámaras con proyectos distintos (`/?numero=193` devuelve exactamente dos: Senado 193/26 y Cámara 193/2026C **[V]**) y que la numeración de la Cámara lleva «C» y año completo; y que el portal de la Cámara nos da menos hitos.
- **Cómo decir lo malo:** «Del lado de la Cámara hoy traemos el estado y la comisión, pero la línea de tiempo solo tiene la radicación. No sé aún si el portal no publica más o si nuestro lector no lo recoge; lo estamos revisando.» (**[S]**: la causa no está establecida.) Los documentos de la Cámara se muestran con el nombre del archivo y todos como «texto radicado» (incluso las ponencias) **[V]**; el «index.xhtml» se ve feo: no lo escondas, nómbralo.

### Caso 4 — Cámara, PL estatutario 048/2026C, sistema de salud (el caso «en plenaria»)
- **Ruta:** `/proyectos/9b400c1e-b0ac-4e56-b49f-8926d151926f`
- **Número / periodo / id:** PL 048/2026C de la Cámara · 2026-2027 · `9b400c1e-b0ac-4e56-b49f-8926d151926f`
- **Qué trae hoy [V]:** Comisión Primera Constitucional Permanente · radicado 22-jul-2026 · Estado «Trámite en Plenaria» · Etapa «En segundo debate» · «Modifica y adiciona la Ley Estatutaria 1751 de 2015…» · 1 autor · 1 hito (radicación) · 2 documentos (PDF del proyecto y un enlace «Publicación» a la Imprenta).
- **Para qué sirve:** mostrar que hay proyectos avanzados, y ser honestos con que el sistema no ve la votación en comisión de la Cámara (solo el estado). Úsalo **como máximo 60 segundos**.

### Reserva (si algún caso falla o el QA lo desaconseja) [V]
| Reserva | Ruta / id | Por qué |
| --- | --- | --- |
| Senado PL 170/26, alerta sísmica temprana (Comisión Sexta; aprobado en comisión el 13-oct, el más reciente) | `/proyectos/25d13dac-2698-47a1-b58b-a90df4461de3` | 3 documentos con Gacetas 1077/2026 y 1430/2026 |
| Senado PL 087/26, homenaje a San Benito Abad (Comisión Segunda) | `/proyectos/1108e9c5-8902-4391-a757-3a9308e87f00` | 4 documentos, Gacetas 1015, 1107 y 1378/2026; tema inocuo |
| Senado PL 001/26, no regresividad en la protección animal (Comisión Primera, 11 autores) | `/proyectos/83dd1790-1058-4791-a70a-23b0a99fefbb` | Es el único cambio del resumen del 27-oct («pendiente rendir» → «pendiente discutir ponencia»): sirve para hablar de seguimiento si el 107/26 falla. Solo 2 hitos y 2 documentos (hallazgo del QA, §c; yo no abrí su ficha) |
| Cámara, acto legislativo 143/2026C, categoría de Distrito a Leticia (Comisión Primera) | `/proyectos/9d9fb1f7-fca8-4c1a-90eb-34a18ba72c39` | Para enseñar el filtro «Acto legislativo»; trae ponencia en .docx. **Solo en escritorio** (nombres de archivo largos; ver QA H-06) |
| Cámara, acto legislativo 244/2026C, Distrito Especial de Manizales (Comisión Primera, 14 autores) | `/proyectos/0469ed31-7293-4472-bf4f-b565337c9f6d` | Lo recomienda el QA como ejemplo de la Cámara. **Es el que se desborda en celular** (QA H-06): solo en escritorio |

**Ya no uses el 021/26** (cambió de etapa el 26-oct y la ponencia nueva sale sin número de Gaceta: QA H-08).

### Casos que NO hay que abrir en la demo [V]
| Proyecto | Por qué |
| --- | --- |
| **Senado PL 073/26** (`5374634b-f67b-455d-b696-a106556eb140`) | Muestra «Aprobado en plenaria» pero el estado del portal dice «RADICADO EN CÁMARA RETIRADO POR EL AUTOR MEDIANTE OFICIO DEL 18 DE AGOSTO DE 2026». **Es una etapa mal asignada** (debería ser retirado) y tiene 1 solo hito. Sale en el filtro Senado + Comisión Tercera. |
| **Senado PL 111/26 y Cámara 152/2026C** (presupuesto 2027) | El 111/26 no tiene etapa ni comisión (estado «PENDIENTE ENVIAR A SANCIÓN»); el resumen del 26-oct dice del 152/2026C «Sanción Presidencial => Otro» y etapa «aprobado_plenaria => null». Datos raros que invitan preguntas que no podemos contestar hoy. |
| **Senado PL 055/26** | Radicación del 30-jul-2025 (fuera de la legislatura) y sale en la búsqueda «salud mental». |
| Títulos truncados o con ruido (QA H-12): Senado 221/26, Cámara 140/2026C y 405/2026C, Senado 307/26 | El título empieza mal («MEDIO DE LA CUAL…», «or medio…»). No aparecen en mis casos |
| Búsqueda «salud mental» | Devuelve el 055/26 entre sus 6 resultados. Usa «inteligencia artificial» (14 resultados, todos limpios en los primeros 6) **[V]**. |

---

## 3. Guion de ~15 minutos, pantalla por pantalla

Preparación de escritorio (ver sección 7): navegador limpio, zoom al 125 %, pestañas ya cargadas, ventana del celular lista. **Un solo presentador toca el sitio** (sección 5, G-10, límite por IP).

| Min | Pantalla / ruta | Qué haces | Qué dices |
| --- | --- | --- | --- |
| 0:00–1:30 | Portada `/` (sin buscar aún) | Muestra la barra: Buscar, Mi seguimiento, Agenda, Medios, Consultar por número; el pie con «Estado de los datos» | Apertura (3.1) |
| 1:30–4:00 | `/` → buscar «inteligencia artificial» | 14 resultados; abre «Mostrar filtros»; filtra por Senado; quita filtros; luego `/?numero=193` | 3.2 |
| 4:00–7:00 | Caso 1: `/proyectos/7b8f8c72-…` | Recorre ficha, línea de tiempo, votaciones, documentos | 3.3 |
| 7:00–8:30 | Caso 2: `/proyectos/35f9ba45-…` | Gacetas 1143 y 1302; contraste con el caso 1 | 3.4 |
| 8:30–10:00 | Caso 3: `/proyectos/f8fc9378-…` (y, si hay tiempo, Caso 4) | El formato de la Cámara y el límite de los hitos | 3.5 |
| 10:00–12:00 | «Seguir» → `/seguimiento` | Seguir 2 proyectos; abrir Mi seguimiento; (opcional) cargar la lista simulada | 3.6 |
| 12:00–13:00 | `/estado-de-los-datos` y `/v1/resumen-diario?fecha=2026-10-20` | Tabla de última revisión; luego el JSON del resumen | 3.7 |
| 13:00–14:00 | `/agenda` y, de pasada, `/medios` | Mostrar el aviso honesto de la agenda | 3.8 |
| 14:00–15:00 | Portada | Cierre | 3.9 |

### 3.1 Apertura (0:00–1:30)
> «Quien sigue proyectos de ley hoy abre un portal en el Senado, otro en la Cámara y, para cada Gaceta, un tercero, y tiene que acordarse de qué miró ayer. Operador Legislativo junta Senado y Cámara en un solo lugar, muestra el estado del proyecto tal cual lo publica el portal, dice cuándo lo capturamos y siempre te manda al original. Hoy les muestro la beta tal como está: lo que ya funciona y lo que todavía no. Abre al público el 2 de noviembre, gratis y sin cuenta.»

No digas «alertas», «análisis», «inteligencia artificial» ni «todos los proyectos». Di «los proyectos en trámite de la legislatura 2026-2027» **[C]** (el texto de la propia pantalla vacía de búsqueda dice que la base solo trae proyectos en trámite de la legislatura actual).

### 3.2 Buscar (1:30–4:00) — ruta `/`
- Escribe `inteligencia artificial` → **«14 proyectos»** **[V]** (el número puede variar si entra un proyecto nuevo). Señala: cada fila trae número, tipo, etapa, comisión, fecha de radicación y el botón «Seguir»; el título es el enlace.
- Abre filtros (en el celular hay un botón «Mostrar filtros»): Cámara, Tipo (ley o acto legislativo), Número, Comisión, Fecha de radicación **[C]**.
- Escribe en Número `193` (o abre `/?numero=193`) → dos proyectos con el mismo número en cámaras distintas **[V]**. Explica los formatos: Senado «193/26», Cámara «193/2026C».
- **Qué decir sobre la búsqueda:** «Busca en el título del proyecto y en los títulos de sus documentos.» **No digas «busca por autor» ni «busca en el texto del proyecto»**: buscar el apellido de un autor no devuelve nada (QA H-20: `q=Castillo` → 0). La caja dice «Palabras del título o del texto», pero el campo de texto extraído de los documentos **nunca se llena** en el código del ETL (solo se guardan los enlaces; `texto_extraido` no se escribe en ningún lado) **[C]**. Ver hallazgo G-3.
- **Qué NO hacer:** no filtres por Senado + Comisión Tercera (sale el PL 073/26 mal etapado) ni abras el desplegable de comisiones del Senado si no quieres explicar «Senado: Económicas» **[V]** (hay 2 proyectos del Senado, 280/26 y 290/26, con esa «comisión»).

### 3.3 Caso 1: Senado PL 107/26 (4:00–7:00)
Abre `/proyectos/7b8f8c72-422d-4303-9624-ee3de5ecd465`. Orden de lectura:
1. **Encabezado y botones:** número con la cámara escrita; «Seguir» y «Ver en el portal oficial». Aclara: para el Senado el enlace lleva a la portada de `leyes.senado.gov.co`, no al proyecto **[V]**.
2. **Cuadro de datos:** Estado (literal), Etapa (nuestra lectura), Comisión, Radicado, Legislatura, Autores.
   > «Este “Estado” lo copiamos del portal. “Etapa” es nuestra manera de agruparlo y todavía la estamos afinando. Si no coinciden, manda el portal.»
3. **Fecha de captura:** «Datos del portal capturados el … (hora de Bogotá)». En producción debe decir **29 de octubre, ~7:0x**. Si dice otra fecha, la corrida no ocurrió (checklist). Nota **[S]**: esta fecha se renueva cada corrida, aunque el detalle del proyecto no se haya vuelto a pedir al portal (los documentos de estos proyectos siguen con captura del 16-oct **[V]**); por eso di «revisamos el portal a las 7:00», no «actualizamos cada documento a diario».
4. **Línea de tiempo:** tres hitos, cada uno con «Hito publicado por el portal».
5. **Votaciones:** no habrá ninguna. La pantalla dice «El portal no ha publicado votaciones para este proyecto» **[C]**. **Di otra cosa:** «Votaciones todavía no las traemos.» El lector no extrae votaciones **[C]** (`lectores.mjs` no crea ninguna), así que la frase de la pantalla afirma más de lo que sabemos (G-2).
6. **Documentos:** cuatro, tres con Gaceta. «Abrir en el portal» abre otra pestaña; no guardamos copias **[C]** (`urlDescarga` siempre null; la ruta de descarga no existe).

### 3.4 Caso 2: Senado PL 193/26 (7:00–8:30)
Abre `/proyectos/35f9ba45-5c12-457e-a745-688e0a8651b7`. Enséñalo en menos de 90 segundos: Gacetas 1143/2026 y 1302/2026, Comisión Quinta, 9 autores. Contraste con el caso 1 (sección 2). Frase: «El número de Gaceta es una de las cosas que más piden los asesores; hoy lo sacamos del título del documento en el portal del Senado. La fecha de la Gaceta todavía no.»

### 3.5 Caso 3 (y 4): la Cámara (8:30–10:00)
Abre `/proyectos/f8fc9378-46c3-44d4-b384-a8ebe76793fb`. Muestra que la Cámara trae comisión, estado y autores, que el botón «Ver en el portal oficial» lleva a la ficha específica y que la línea de tiempo tiene un solo hito. Si hay tiempo, `/proyectos/9b400c1e-b0ac-4e56-b49f-8926d151926f` (estado «Trámite en Plenaria», un hito).
**Solo en escritorio:** no pases fichas de la Cámara en el celular (G-12).
> «Aquí hay una diferencia entre las dos cámaras que quiero decir en voz alta: en la Cámara la línea de tiempo es más corta. Estamos mirando si es del portal o nuestra.»

### 3.6 Seguir y Mi seguimiento (10:00–12:00)
Lo que hace de verdad **[C]**:
- «Seguir» guarda el proyecto en el **almacenamiento local de este navegador** (clave `ol.seguimiento.v2`): id, cámara, tipo, número, título, el **estado** que tenía y la fecha en que lo seguiste. **No hay cuenta; la lista no se envía a ningún servidor.** Lo único que se pide al servidor es el estado actual del proyecto (`GET /v1/proyectos/{id}/estado`).
- «Mi seguimiento» (`/seguimiento`), cada vez que se abre, pide el estado actual de cada proyecto seguido y lo compara **solo con el texto de «Estado»**. Si cambió, marca «Cambió desde tu última revisión (antes: …)» y ofrece «Marcar como revisado».
- Es una **comparación al abrir la pantalla, no un aviso**: no hay correo, WhatsApp, notificación del navegador ni alerta de ningún tipo. Si no abres la pantalla, no te enteras. Y el estado que ves es el de la última corrida (7:00), no en vivo.
- Se pierde si borras los datos del sitio o cambias de navegador o equipo. Hay «Descargar mi lista» (JSON) y «Cargar una lista» para llevarla a otro navegador.
- No usa el resumen diario (la web no lo consume).
- Cada apertura de «Mi seguimiento» hace una solicitud por proyecto seguido; con la lista corta no hay problema. No sigas más de 4 o 5 en vivo.

Pasos en vivo:
1. Navegador limpio: «Mi seguimiento» sin elementos («Aún no sigues ningún proyecto»).
2. Desde la ficha del caso 2 (193/26) pulsa **Seguir** (pasa a «Siguiendo»; en el menú aparece «Mi seguimiento (1)»). Vuelve a la búsqueda y sigue otro con el botón compacto de la fila (si vas a hacer la simulación del paso 4, **no sigas el 107/26**).
3. Abre «Mi seguimiento»: muestra «Estado actual: …» y «El dato más antiguo de esta lista se capturó…».
4. **Demostración opcional del aviso, con simulación declarada.** Para que se vea «Cambió desde tu última revisión» sin esperar a que cambie un proyecto real, usa «Cargar una lista» con el archivo de abajo y dilo claramente: «Esta lista la armé yo simulando que seguí el 107/26 el 19 de octubre, cuando el portal lo tenía en “discutir ponencia para primer debate”. Hoy está en segundo debate, y eso es lo que la pantalla detecta.» El estado «anterior» es el real, tomado del resumen del 20-oct **[V]**. La mecánica (importar, comparar, mostrar el aviso) la verifiqué **[C]** leyendo el código, **no la ejecuté en un navegador [P]: ensayar antes**. Guarda esto como `mi-seguimiento-demo.json` (el archivo lo creas tú; yo no creé ninguno):

```json
{
  "version": 2,
  "seguidos": [
    {
      "id": "7b8f8c72-422d-4303-9624-ee3de5ecd465",
      "corporacionOrigen": "senado",
      "tipo": "proyecto_ley",
      "numero": "107/26",
      "titulo": "POR LA CUAL SE PROMUEVE EL FORTALECIMIENTO DE LA INCLUSIÓN CREDITICIA PARA LA POBLACIÓN VULNERABLE, MICRONEGOCIOS, TRABAJADORES INFORMALES Y SE DICTAN OTRAS DISPOSICIONES",
      "estadoVisto": "PENDIENTE DISCUTIR PONENCIA PARA PRIMER DEBATE EN SENADO",
      "seguidoEn": "2026-10-19T09:00:00.000Z"
    }
  ]
}
```
   Ojo: el título del archivo es mi reconstrucción del título que el API devolvió cortado en mi consola; compáralo con el de la ficha al ensayar (solo afecta lo que se lee en la lista). Si ya seguiste el 107/26 en el paso 2, «Cargar una lista» **no lo reemplaza** (solo agrega los que no están): para la simulación, no sigas el 107/26 en el paso 2; sigue otros dos y deja el 107/26 para la carga.
5. Muestra «Descargar mi lista» (baja `mi-seguimiento-operador-legislativo.json`).

### 3.7 Resumen del día y estado de los datos (12:00–13:00)
- **`/estado-de-los-datos`:** tabla por portal (última revisión, resultado, proyectos) y «Último resumen diario: …». Es la prueba pública de frescura. Debe decir el 29-oct ~7:0x **[P]**. Al pie hay «Descargar datos abiertos (JSON)» (ver abajo).
- **Resumen diario: no tiene pantalla.** Es un JSON que expone la API: `/v1/resumen-diario` (el más reciente) o `/v1/resumen-diario?fecha=AAAA-MM-DD` **[C]**. Cada cambio trae proyecto, número, tipo (`cambio_estado`, `cambio_etapa`, `hito_nuevo`, `otro` = documento nuevo), valor anterior y nuevo, fecha y enlace a la fuente; más `sesionesNuevas` (hoy siempre vacío por no haber agenda) y `sinNovedad`. Responde 404 en fin de semana, festivo o día sin corrida **[C]**. La web solo muestra la fecha del último resumen.
- **Muéstralo así:** abre una pestaña con `https://congreso.datalexlab.com/v1/resumen-diario?fecha=2026-10-20` (21 cambios **[V]**: p. ej. varios proyectos del Senado de «radicado» a «primer debate», y el 107/26 de «primer debate» a «segundo debate»). El día de la demo, usa el del 29 si tiene varios cambios; si tiene pocos, deja el del 20.
- **No muestres el del 26-oct completo**: trae la fila rara del presupuesto 152/2026C (hallazgo G-6).
- **Mensaje:** «Esto es la base de las futuras alertas, pero hoy no hay alertas: es un archivo diario.» (`RF-TRK-10` queda fuera de la beta **[D]**, plan §7.)
- **Exportación (si preguntan o si hay tiempo):** el botón baja un JSON con 9 campos por proyecto (id, cámara, tipo, número, periodo, título, fecha de radicación, comisión, etapa): **sin estado del portal, sin hitos, sin documentos y sin autores** **[V]**. La atribución a la Cámara/Senado y la licencia CC BY-SA 4.0 de los datos de la Cámara viajan en la **cabecera HTTP `X-Atribucion`** y en los Términos §5 **[V/C]**; **el archivo que baja quien usa el botón no la trae adentro** (G-4).

### 3.8 Lo que todavía no es (13:00–14:00)
- **`/agenda`:** muestra el título «Todavía no tenemos una fuente para la agenda de sesiones.» y explica que no puede decir si hay o no sesiones **[C]**. Es la verdad: `GET /v1/agenda/sesiones` devuelve `[]` **[V]**. Dilo tú primero: «Esta pantalla está en el menú pero no hay fuente; la dejamos con un aviso honesto en vez de una lista vacía engañosa.»
- **`/medios`:** pásalo en 20 segundos o no lo abras (sección 5 y G-5). Si lo abres, quédate en el recuadro de arriba («Medios que seguimos») y di que son 2 medios activos.
- **Sin cuentas, sin alertas, sin notificaciones** (sección 4).

### 3.9 Cierre (14:00–15:00)
> «Lo que ven es la primera entrega: consulta de proyectos del Senado y la Cámara con su estado, hitos y documentos, seguimiento local y un resumen diario de cambios en JSON. Falta —y no tiene fecha comprometida— el análisis (temas, impacto fiscal, fichas), más fuentes y las alertas. Antes de abrir el lunes quedan: la revisión del abogado de los textos legales, confirmar que la corrida de las 7:00 sale sola varios días seguidos, y una pasada de accesibilidad con lector de pantalla. Lo que les pido hoy: prueben tres cosas —buscar un proyecto que ustedes sigan, abrirlo y seguirlo— y díganme qué dato les parece mal.»

No prometas fechas para las Olas 2 y 3 (el plan dice «sin fecha comprometida», OQ-29 **[D]**).

---

## 4. Lo que es y lo que no es todavía

Cada fila tiene su verificación. «Cómo decirlo» está pensado para dicho en voz alta.

| # | Tema | Realidad | Cómo decirlo |
| --- | --- | --- | --- |
| 1 | **Cobertura** | 718 proyectos (302 Senado, 416 Cámara), solo legislatura 2026-2027, «en trámite» según el portal. No hay archivados ni histórico **[V/C]**. Incluye algún proyecto retirado (el 073/26) y 11 con radicación anterior a la legislatura. Senado: **0 actos legislativos** de 22 en total **[V]** (pendiente declarado en el handoff **[D]**) | «Tenemos los proyectos en trámite de esta legislatura. No decimos “todos”: faltan los actos legislativos del Senado y el histórico.» |
| 2 | **Etapa** | 96 % de los proyectos están en «radicado» o «primer debate». Las etiquetas son provisionales (P-01 abierta) **[C/D]**. Un caso mal etapado (073/26). La etapa se deduce del estado del portal | «Las etapas son nuestra lectura; el estado literal del portal es lo que vale. Casi todo está en primer debate porque la legislatura apenas empezó el 20 de julio.» (lo segundo es **[S]**, una explicación plausible, no medida) |
| 3 | **Proyectos sin comisión** | 41 (5,7 %). La pantalla dice «No informada por el portal» (no «por asignar», porque puede ser que el portal no la dé) **[V/C]**. 11 del Senado están en etapa «radicado»; **29 son de la Cámara en primer debate** (para esos, no sabemos si el portal la omite o el lector no la lee **[S]**) | «Cuando no hay comisión decimos “no informada por el portal”. Son 41 de 718.» |
| 4 | **Agenda de sesiones** | Sin fuente. API `[]`; pantalla con aviso **[V/C]**. Está en el menú | «No tenemos agenda todavía. La pantalla lo dice. Para saber si hay sesiones, el portal oficial.» |
| 5 | **Medios** | 2 de 10 activos (Semana, El Espectador). El Tiempo, BBC y NYT apagados hasta la revisión del abogado del 28-oct por condiciones de uso; Caracol, Pulzo, CNN, Yahoo Japón y Globo sin feed utilizable **[D]**. Solo guardan fuente, fecha, titular y enlace **[C]**. El «tema» (comisión) es automático y **77 % de los titulares no tienen tema; varios con tema están mal puestos** (p. ej. un titular de una muerte en Suba como «Comisión Séptima») **[V]**. La lista incluye noticias judiciales y políticas con nombres propios | «Medios es experimental: apagamos varios por sus condiciones de uso y el etiquetado por tema es automático y todavía impreciso.» |
| 6 | **Sin cuentas ni notificaciones** | No hay cuenta ni correo ni WhatsApp. «Seguir» es local al navegador **[C]** | «No pedimos datos. Lo que sigues vive en tu navegador. A cambio, no hay avisos: tienes que abrir la pantalla.» |
| 7 | **Votaciones** | No se extraen (el lector no las lee) **[C]**; ningún proyecto de los ~40 revisados las trae **[V]** | «Votaciones, todavía no.» |
| 8 | **Documentos** | Solo enlaces al original; nada se guarda **[C]**. Senado: número de Gaceta sí, fecha no. Cámara: nombre del archivo, tipos sin distinguir. Los enlaces de Gaceta van a la portada de la Imprenta **[V/C]** | «No guardamos copias de los documentos: te llevamos al original.» |
| 9 | **Búsqueda** | Título del proyecto + títulos de documentos. Sin texto completo **[C]**. La caja dice «del texto» | «Busca en títulos.» |
| 10 | **Actualización** | Una corrida por día hábil a las 7:00 de Bogotá (cron de hPanel `0 12 * * *` en UTC; la app se salta fines de semana y festivos); el workflow de GitHub a las 8:00 de Bogotá la dispara si falta **[D]**. Más: «Consultar por número» pide un proyecto puntual al portal en el momento **[C]**. La primera corrida real con el cron corregido es la del **28-oct a las 7:00** **[D]** | «Se actualiza una vez cada día hábil, a las 7 de la mañana. En fin de semana y festivo no.» |
| 11 | **Licencias de los portales** | La investigación del 26-oct no encontró ninguna fuente «claramente permitida». Cámara: los datos estructurados de proyectos están en datos.gov.co con **CC BY-SA 4.0**, pero los términos del sitio prohíben reproducir y almacenar sin autorización escrita; Senado: sin términos ni licencia vigente; Imprenta: términos que prohíben reproducir **[D]**. **Decisión del Product Lead (26-oct):** datos públicos, exportación habilitada con atribución; riesgo asumido y documentado **[D]** | «Son datos públicos. Habilitamos la exportación con atribución y asumimos un riesgo jurídico que documentamos; vamos a pedir confirmación escrita a la Cámara, el Senado y la Imprenta.» (**[S]**: lo de pedir confirmación es una recomendación del informe de fuentes, no una decisión tomada; dilo solo si el Product Lead la tomó) |
| 12 | **Alcance de la beta** | Sin clasificador temático, sin impacto fiscal y social, sin brief ni ficha técnica, sin otras fuentes (altas cortes, órganos de control), sin Gaceta como fuente propia **[D]** (Olas 2 y 3, «segunda entrega», sin fecha) | «Hoy es consulta y seguimiento. El análisis viene después.» |
| 13 | **Accesibilidad y celular** | 0 violaciones de axe-core en 10 rutas a 1280, 375 y 320 px. **No** se ha probado con lector de pantalla ni en dispositivos reales **[D]** | «Lo revisamos con herramientas; falta probarlo con personas usuarias de lector de pantalla.» |
| 14 | **Operación** | No hay monitor externo de disponibilidad, ni respaldo propio (solo copias del plan de hosting con retención y restauración sin verificar). Alerta interna de fallo solo se evalúa al final de una corrida **[D]** | «Es una beta: tiene monitoreo mínimo.» |
| 15 | **Seguridad** | Prueba del 21-oct (hecha por quien escribió el código) y revisión del código del 26-oct (otra sesión de Claude, no es la revisión humana independiente): 0 altos, 3 medios, 7 bajos, 2 informativos, con correcciones aplicadas **[D]**. HTTPS con HSTS y cabeceras de seguridad **[V]**. El límite por IP funciona (60 + 15 con cabeceras falsas) **[D]**. 0 vulnerabilidades en hPanel el 26-oct **[D]** | «Hicimos pruebas internas; falta una revisión independiente.» |

---

## 5. Hallazgos nuevos de esta preparación (para decidir antes del jueves)

Cosas que encontré al verificar y que cambian lo que se puede decir o mostrar. **El alcance está congelado desde el 28-oct**; los ajustes de texto son correcciones, pero cualquier despliegue debe hacerse el miércoles y antes de la tarde (sección 7).

| Id | Hallazgo | Evidencia | Qué hacer |
| --- | --- | --- | --- |
| **G-1** | Senado PL 073/26: etapa «aprobado_plenaria» con estado «RADICADO EN CÁMARA RETIRADO POR EL AUTOR…» | **[V]** API (`/v1/proyectos?q=…` y detalle `5374634b-…`) | No mostrarlo. Avisar al equipo de datos: «retirado» debería ganar sobre la etapa deducida |
| **G-2** | «El portal no ha publicado votaciones para este proyecto» afirma más de lo que sabemos: el lector no extrae votaciones | **[C]** `DetallePage.tsx` y `lectores.mjs` | Cambiar el texto a «Todavía no mostramos votaciones.» (es un cambio de una línea en la web) o decirlo distinto en voz alta |
| **G-3** | La caja de búsqueda dice «Palabras del título o del texto», pero el texto de los documentos no se extrae | **[C]** `BuscarPage.tsx`; `texto_extraido` no se escribe en el ETL | Cambiar a «Palabras del título» o decirlo en voz alta |
| **G-4** | La atribución de la exportación solo viaja en la cabecera `X-Atribucion`; el JSON descargado desde la web no la lleva (es un arreglo de 9 campos por proyecto) | **[V]** | Decidir si el archivo debe incluirla (cambio de backend/web, posterior al congelamiento) o si basta con los Términos §5. Lo ve el abogado el 28-oct |
| **G-5** | Medios: 77 % de los titulares sin tema; temas mal puestos; contenido judicial/político con nombres propios; la lista «más leídos del mundo» incluye Yahoo Japón y Globo, que no sirven en español **[D]** | **[V]** | No navegar la lista de titulares en la demo. Decisión pendiente del Product Lead (handoff §5, punto 4) |
| **G-6** | Resumen diario del 26-oct: el presupuesto (Cámara 152/2026C) pasa de «Sanción Presidencial» a «Otro» y su etapa a vacío | **[V]** | No mostrar ese resumen; usar el del 20-oct |
| **G-7** | Cámara: 1 solo hito por proyecto; 29 proyectos de la Cámara en primer debate sin comisión; documentos con nombre de archivo y un «index.xhtml» | **[V]** | Decir «el lector de la Cámara trae menos». Revisar si es del portal o del lector |
| **G-8** | Enlaces genéricos: el «portal oficial» del Senado es siempre la portada y las Gacetas van a la página general de la Imprenta | **[V/C]** | Decirlo; no prometer «ir directo al documento» en el Senado |
| **G-9** | El texto bajo «Descargar datos abiertos» dice «Cada fuente se habilita cuando están registradas sus condiciones de reutilización», pero ambas fuentes ya están habilitadas por decisión del 26-oct | **[C]** `EstadoDatosPage.tsx` | Menor; corregir si hay despliegue de textos |
| **G-10** | Límite por IP: la ruta de documentos (cada ficha de proyecto la consulta) permite 10 por minuto por IP; el resto, 60 por minuto. Si el equipo abre el sitio a la vez desde la misma red, se disparará HTTP 429 | **[C]** `ratelimit.mjs`; yo mismo recibí 429 **[V]** | Un solo presentador; que el equipo pruebe después y desde datos móviles, o de a uno |
| **G-11** | La etiqueta de captura puede inducir a error: la fecha se renueva en cada corrida aunque el detalle no se haya vuelto a pedir (documentos con captura del 16-oct) | **[V]** | Decir «revisamos el portal cada mañana» |
| **G-12** | **Celular: la ficha de un proyecto de la Cámara se desborda** a 375 px cuando los documentos tienen nombres de archivo largos (QA H-06, medido en 244/2026C: ancho 420 > 375) | QA H-06 (**no lo reproduje**) | En el celular enseña solo fichas del Senado (107/26, 193/26). Arreglo de CSS (`overflow-wrap:anywhere`) si hay tiempo el miércoles |
| **G-13** | `/docs` (Swagger) muestra jerga interna («propuesta del redactor», «OQ-25», «D13-22») y «Try it out», que invita a probar el POST de captura | QA H-18 | No abrir `/docs` en la demo. Mencionar la API y mostrar, si acaso, `/openapi.yaml` ya sabiendo que tiene esa jerga |
| **G-14** | Texto del Senado en MAYÚSCULAS (299 de 302 títulos) y autores con ruido (puntos finales, «Dr.»); `numeroCruzado` vacío aunque hay parejas aparentes de proyectos en ambas cámaras; Senado con 4 números compuestos («157/26 Acum 152/26») | QA H-13, H-14, H-15 | No prometer «mismo proyecto en la otra cámara», «ponentes» ni «bancadas» (no hay) |
| **G-15** | Etiqueta accesible con errata: «el proyecto 458/2026C del la Cámara» (la oyen los lectores de pantalla; el texto visible no) | QA H-16 | Si se hace la pasada con lector de pantalla, corregir antes |
| **G-16** | La descripción pública de la API (`/openapi.yaml`) aún dice que exportación y descargas responden 403 | QA H-17 (junto con G-9) | Alinear si hay despliegue de textos |
| **G-17** | Opción de mitigación del límite por IP: subir `OL_LIMITE_GENERAL` y `OL_LIMITE_COSTOSO` (por defecto 60 y 10 **[C]** `config.mjs`) en hPanel solo para la demo, y volver a bajarlos el 2-nov | QA H-01 | **Es una decisión del Product Lead** (cambia configuración de producción y exige reiniciar). Si se hace, hacerlo el miércoles, no el jueves, y anotar la fecha en que se revierte. Sin eso, un solo presentador |

---

## 6. Preguntas probables y respuestas cortas

| Pregunta | Respuesta | Base |
| --- | --- | --- |
| **¿De dónde salen los datos?** | De los portales públicos: `leyes.senado.gov.co` y `www.camara.gov.co`. Leemos el listado y la ficha de cada proyecto con un identificador propio, respetando robots.txt y con pausas. Los documentos y Gacetas se enlazan; no los guardamos | **[C]** `senado.yaml`, `camara.yaml`, `fetcher.mjs` |
| **¿Cada cuánto se actualiza?** | Una vez cada día hábil a las 7:00 de Bogotá. También se puede pedir un proyecto concreto por número | **[D/C]**; **[P]** verificar corrida del 28 y 29 |
| **¿Y si el portal cambia?** | Si una revisión falla se conservan los datos anteriores y la pantalla «Estado de los datos» lo dice. Hay una alerta interna si falla dos días seguidos, pero no cubre «la corrida ni siquiera ocurrió» | **[C/D]** |
| **¿Cuántos proyectos hay?** | 718 hoy (302 Senado, 416 Cámara) | **[V]** |
| **¿Esto reemplaza al portal oficial?** | No. La fuente oficial es siempre el portal; lo decimos en el pie y en los Términos §4 | **[C]** |
| **¿Qué datos personales recogen?** | Solo la IP de quien visita: para limitar abusos (en memoria, un minuto) y en un registro de eventos (método, ruta, fecha y resultado; la IP se borra a los 30 días). Sin cuentas, sin cookies, sin analítica, sin recursos de terceros. Lo que sigues vive en tu navegador. También guardamos los nombres de autores y ponentes que publica el Congreso | **[C]** `LegalPages.tsx`, `Layout.tsx`. **No verificable en producción antes del 15-nov** que el borrado de IP a los 30 días funcione **[D]** |
| **¿Dónde están los servidores?** | Hostinger, Massachusetts (EE. UU.): hay transmisión internacional a un encargado. Pendientes de respuesta de Hostinger: CDN, retención de copias y logs, acuerdo de tratamiento de datos | **[C]** política §7; **[D]** handoff §3 |
| **¿Cuánto cuesta?** | Para quien lo usa en la beta, es gratis, «tal como está» y sin garantías (Términos §3). Los costos de operación son el plan de hosting y el dominio; **no tengo la cifra: el Product Lead debe ponerla**. La web no usa servicios de pago de terceros (la política de contenido solo admite el propio origen) | **[C]** términos; **[S]** costo |
| **¿Es seguro?** | HTTPS con HSTS; base de datos accesible solo desde la aplicación según la política (Remote MySQL apagado: falta comprobarlo y documentarlo **[D]**); límite de solicitudes por IP verificado; prueba interna y revisión de código hechas; **falta una revisión independiente** | **[V/D]** |
| **¿Qué falta para abrir el 2-nov?** | (1) Revisión del abogado de los textos legales y de las condiciones de los medios (28-oct, ya publicados como v1.0 pero el párrafo de atribución es nuevo); (2) que el cron de las 7:00 funcione sin ayuda (primera prueba real el 28-oct); (3) respuestas de Hostinger; (4) comprobar y documentar Remote MySQL apagado; (5) pasada con lector de pantalla y dispositivos reales; (6) decisión sobre la agenda (hoy en rojo: sin fuente) y sobre Medios; (7) opcional: confirmación escrita de las fuentes y monitor externo | Lista de salida del plan §10 y handoffs del 26-oct y 27-oct **[D]** |
| **¿Qué riesgos legales hay?** | (a) Los términos de la Cámara prohíben reproducir/almacenar sin autorización escrita; el raspado diario ya está en tensión con ellos; (b) el Senado y la Imprenta no tienen licencia clara; (c) datos personales (Ley 1581): textos v1.0 en revisión; (d) servidores públicos y UTL: el uso lo debe ajustar cada uno a la Ley 1952 de 2019; el servicio es una beta de validación, no un regalo (Términos §7) | **[D]** `FUENTES-CONDICIONES-DE-USO`; **[C]** términos |
| **¿Por qué “radicado” y “primer debate” para casi todo?** | La legislatura empezó el 20 de julio y la mayoría de proyectos están al comienzo del trámite. Además la etapa es nuestra lectura provisional | **[V]** cifras; causa **[S]** |
| **¿Hay alertas por WhatsApp o correo?** | No. El resumen diario en JSON es la base para hacerlas después; hoy no hay | **[D]** SRS/plan |
| **¿Puedo descargar los datos?** | Sí, el JSON de proyectos (9 campos) desde «Estado de los datos» o la API, con atribución por cabecera. No hay descarga de documentos | **[V/C]** |
| **¿Tiene API?** | Sí, anónima, con contrato en `/openapi.yaml` (15 operaciones). La pantalla de documentación `/docs` todavía tiene jerga interna: dilo si te piden verla | **[V]** `/openapi.yaml` 200; **[D]** número de operaciones |
| **¿Se puede usar en el celular?** | Sí, revisado en emulación a 375 y 320 px; sin prueba en dispositivos reales. Una ficha de la Cámara con documentos de nombre largo se desborda a 375 px (G-12) | **[D]**; **[P]** probar el jueves |
| **¿Quién responde por esto?** | Juan Pablo López Mejía como persona natural, responsable del tratamiento; sin relación institucional con el Congreso (Términos §1 y §7) | **[C]** |

---

## 7. Qué NO mostrar ni tocar, y plan B

### 7.1 No mostrar ni tocar
- **Nunca `/interno/*`** (tareas, estado de tareas, diagnóstico de red). Exige token y no debe aparecer en pantalla ni en el historial del navegador. Tampoco hPanel, phpMyAdmin, los secrets de GitHub Actions, el log del cron ni nada que contenga el token (ya estuvo visible en dos capturas **[D]**).
- **No ejecutes nada que cambie producción durante la demo:** nada de «Run workflow», nada de despliegues, ningún `POST`.
- **«Consultar por número» con un proyecto que no esté en la base:** pide el proyecto al portal en vivo y escribe en la base (límite de 5 por minuto; la revisión de seguridad ya marcó que repite la petición por cada número inexistente, RS-02 **[D]**). Si quieres mostrarla, hazlo con un número que ya esté en la base (por ejemplo `107/26` del Senado, periodo `2026-2027`), que debería responder «Ya lo teníamos guardado y es reciente» sin ir al portal **[C]** (depende del umbral de vigencia de 24 horas, que el plan dice que falta confirmar **[D]**; **[P] ensayar**; si no es vigente, sí irá al portal). Con un número nuevo solo si lo ensayaste en la tarde del 28.
- **`/docs`:** no abrir (G-13).
- **Medios:** no abrir la lista de titulares ni filtrar por tema (G-5). Con 20 segundos sobre el recuadro superior basta.
- **Los casos de la sección 2 marcados como «no abrir»** y la búsqueda «salud mental».
- **El desplegable de comisiones** del Senado si no quieres explicar «Económicas».
- **Textos legales:** puedes enseñar `/privacidad` y `/terminos` para decir que existen, pero están en revisión del abogado el 28-oct; si cambian después, la versión que hay en pantalla puede no ser la definitiva. Dicen «Versión 1.0 · Vigente desde el 2 de noviembre de 2026» **[C]**.
- **No hagas clic en enlaces externos «a ver qué pasa».** Prueba antes los dos o tres que uses (PDF de la Cámara del caso 3, «Ver en el portal oficial» de la Cámara, un enlace de Gaceta). No los probé **[S]**.
- **No cites cifras de usuarios, uso o desempeño**: no hay medición (las metas de disponibilidad y latencia «se miden con la beta», plan §10 **[D]**).

### 7.2 Plan B si producción falla durante la demo
**Qué preparar la noche del 28 o la mañana del 29 (todo en una carpeta local `demo/`):**
1. **Grabación de pantalla de 5 a 7 minutos** del recorrido completo de la sección 3 hecha con datos reales (Win+G o la herramienta que uses), con el navegador en zoom 125 %. Es la red de seguridad principal. Guárdala en el equipo y en un USB/teléfono.
2. **Capturas de pantalla** (PNG) de: portada; búsqueda «inteligencia artificial» (14); caso 1 completo (ficha, línea de tiempo, documentos); caso 2 (documentos con Gacetas); caso 3; «Mi seguimiento» con el aviso «Cambió desde tu última revisión»; «Estado de los datos»; agenda con el aviso; Medios (recuadro); la vista en celular (portada y ficha).
3. **JSON descargados** (con `curl.exe`, ver apéndice) del `estado-datos`, `resumen-diario?fecha=2026-10-20` y de los detalles, hitos y documentos de los casos 1, 2 y 3: para abrirlos en el bloc de notas si la web no carga pero la red sí.
4. **Diapositiva o PDF de una página** con los cuatro casos (número, id, ruta) por si hay que improvisar.
5. **Teléfono con datos móviles** como punto de acceso por si falla la red del lugar.

**Árbol de decisión durante la demo:**
| Síntoma | Qué hacer |
| --- | --- |
| Una pantalla tarda o dice «Hiciste muchas consultas seguidas. Espera N segundos» (429) | Es el límite por IP. Di «es el límite por IP funcionando», espera lo que indica y sigue en otra pestaña precargada. No recargues repetidamente |
| Un proyecto da error o sale raro | Pasa a la reserva (sección 2) sin comentar más |
| La web carga pero los datos no (error 5xx, «No pudimos completar la consulta») | Pasa a las capturas; di qué verían; muestra la grabación de los minutos que falten. No intentes diagnosticar en vivo |
| No hay red en la sala | Datos móviles; si no, grabación |
| Producción caída del todo | Grabación + capturas y la conversación sobre lo que es y no es (sección 4) |
| Opción de último recurso: la demo local con **datos ficticios** (`npm run demo` en `servidor/`, puerto 3002, títulos «[DEMO]», autores inventados **[C]**) | Solo si todo lo demás falla y declarándolo desde la primera frase: «datos de demostración, no reales». **Ojo:** `npm run demo` borra y regenera la base SQLite local de desarrollo `servidor/datos-dev.db` **[C]** y arrancará el código con los cambios sin commitear que hoy hay en `servidor/`. **No lo he probado.** Si lo vas a tener como plan C, pruébalo antes el 28 |

---

## 8. Checklists

### 8.1 Día anterior — miércoles 28-oct
Es también el día del abogado y la **primera prueba real del cron de hPanel con el comando corregido**.

- [ ] **7:10 de Bogotá — verificar la corrida de las 7:00.** `GET https://congreso.datalexlab.com/v1/estado-datos?x=1` (cualquier parámetro distinto cada vez evita una copia vieja). Esperado: `ultimaEjecucionAt` de ambas fuentes ≈ **07:00** del 28-oct, `estado: completada`. Si dice ≈ 08:0x, la disparó el workflow de GitHub y **el cron de hPanel falló** (mirar `~/cron-ol.log`; el Product Lead). Si dice 11:03 del 27-oct, no hubo corrida del 28. **[P]**
- [ ] `GET /health` → `{"status":"ok","db":true,"cache":true}`.
- [ ] `GET /v1/resumen-diario` → 200 con `fecha` 2026-10-28 (404 = no hubo corrida).
- [ ] **Releer el QA de producción** (`documentos/QA-BETA-PRODUCCION-2026-10-27.md`) por si lo actualizaron o se corrigió algo (G-12, G-13, G-15, G-16); si hubo despliegue, repetir la verificación de los casos.
- [ ] **Rehacer la verificación de los casos** (una pasada, de uno en uno, sin pasar el límite de 10/min en documentos): abrir cada ruta de la sección 2 y comprobar número, estado, comisión, hitos y documentos. Anotar si cambió el estado de algún caso (lo normal es que algo cambie).
- [ ] **Fijar la búsqueda de apertura:** `inteligencia artificial` sigue dando ~14 resultados y los 6 primeros están limpios.
- [ ] **Decidir los hallazgos G-2, G-3, G-9, G-12, G-17** (textos, CSS y límite): si se corrigen, desplegar **hoy temprano** (con el flujo «main y deploy» que autoriza el Product Lead), esperando a que `estado-datos` no esté `en_curso`, y **volver a verificar todo lo de arriba**. **Congelar despliegues desde el miércoles a las 18:00 hasta después de la demo:** un reinicio mata una corrida en marcha y deja el proceso frío.
- [ ] Revisión del abogado de los textos legales: ¿cambió algo en `/privacidad` o `/terminos`? Si cambió, ¿ya está desplegado?
- [ ] **Grabar el video de respaldo y tomar las capturas** (7.2) con los datos del 28; guardarlos en el equipo y en un USB/teléfono.
- [ ] Guardar los JSON de respaldo (apéndice).
- [ ] **Ensayo completo cronometrado** (15 min) en un navegador limpio, con el celular. Incluye abrir los enlaces externos que usarás y la carga de `mi-seguimiento-demo.json`.
- [ ] **Probar en celular** (datos móviles, no la red de la oficina): portada, búsqueda, botón «Mostrar filtros», ficha del caso 1, «Seguir» y «Mi seguimiento». Anotar cualquier cosa rara.
- [ ] Preparar el equipo del presentador: cargador, adaptador de pantalla, resolución, red de respaldo (punto de acceso del teléfono), notificaciones silenciadas, sin pestañas personales ni de hPanel/GitHub abiertas.
- [ ] **Avisar al equipo:** durante la demo solo toca el sitio el presentador (G-10); que prueben después, a ser posible de a uno o con datos móviles.
- [ ] Anotar la hora a la que se hará el deploy, si lo hay.

### 8.2 Mañana de la demo — jueves 29-oct
- [ ] **7:10:** `estado-datos` con `ultimaEjecucionAt` ≈ 07:00 del 29-oct y `completada` en Senado y Cámara. **[P]** Comparar `proyectosEnBase` con ayer (302 / 416 ± nuevos).
- [ ] **8:10:** si faltaba la corrida de las 7:00, el workflow (8:00) debió dispararla; ver la ejecución. Si ninguna de las dos corrió, **la demo es con los datos del 28**: no es grave, pero dilo («la última revisión fue ayer a las 7») y cambia la pantalla «Estado de los datos» en el guion.
- [ ] `GET /health` → ok. `GET /v1/resumen-diario` → fecha 2026-10-29 (si es 404, no hubo corrida; usa `?fecha=2026-10-20` para el resumen).
- [ ] **Abrir los 4 casos** (y la reserva) una vez cada uno **al menos 30 minutos antes**, y comprobar el estado. Cuidado con el límite de 10/min en documentos: espacia las aperturas.
- [ ] **Calentar el servicio** abriendo la portada y una búsqueda 10–15 minutos antes (el primer acceso tras inactividad puede ser más lento **[S]**).
- [ ] **Navegador limpio:** perfil nuevo o ventana de incógnito (sin `localStorage`, sin lista de seguimiento previa), sin extensiones, zoom 125 %, ventana a pantalla completa. Verificar que «Mi seguimiento» diga «Aún no sigues ningún proyecto».
- [ ] **Pestañas precargadas** en este orden: portada; búsqueda; los 4 casos; `/seguimiento`; `/estado-de-los-datos`; `/v1/resumen-diario?fecha=2026-10-20`; `/agenda`. Mejor dejar cargadas que depender de la red en vivo.
- [ ] **Celular:** cargado, con datos móviles, la portada abierta y listo para enseñar el ancho de 375 px. Modo no molestar.
- [ ] Probar la carga del archivo de simulación (`mi-seguimiento-demo.json`) y borrarlo luego con «Dejar de seguir».
- [ ] Comprobar que la grabación y las capturas abren desde el equipo y desde el USB.
- [ ] **Sin despliegues, sin «Run workflow», sin tocar hPanel** desde ahora hasta que termine la demo.
- [ ] Leer en voz alta las cinco frases del cierre (sección 9).

### Apéndice — comandos de verificación (PowerShell, solo GET públicos)
```powershell
curl.exe -s https://congreso.datalexlab.com/health
curl.exe -s "https://congreso.datalexlab.com/v1/estado-datos?x=$(Get-Random)"
curl.exe -s https://congreso.datalexlab.com/v1/resumen-diario
curl.exe -s "https://congreso.datalexlab.com/v1/resumen-diario?fecha=2026-10-20" -o demo-resumen-20oct.json
# casos (detalle, hitos y documentos; la ruta /documentos admite 10 por minuto por IP)
curl.exe -s https://congreso.datalexlab.com/v1/proyectos/7b8f8c72-422d-4303-9624-ee3de5ecd465 -o demo-107-26.json
curl.exe -s https://congreso.datalexlab.com/v1/proyectos/7b8f8c72-422d-4303-9624-ee3de5ecd465/hitos -o demo-107-26-hitos.json
curl.exe -s https://congreso.datalexlab.com/v1/proyectos/7b8f8c72-422d-4303-9624-ee3de5ecd465/documentos -o demo-107-26-docs.json
curl.exe -s "https://congreso.datalexlab.com/v1/proyectos?q=inteligencia%20artificial&tamanoPagina=25" -o demo-busqueda-ia.json
```
Haz una pausa de unos segundos entre llamadas. **No** uses `/interno/*`.

---

## 9. Mensajes clave (una página)

1. **Un solo lugar para seguir el trámite.** Senado y Cámara juntos: 718 proyectos en trámite de la legislatura 2026-2027, con estado, comisión, autores, hitos y documentos, y siempre el enlace al original.
2. **Honestidad antes que cobertura.** Cada dato dice de dónde viene y cuándo se capturó; mostramos el estado literal del portal; donde no sabemos (comisión, votaciones, agenda), lo decimos. La fuente oficial es el portal.
3. **Se mantiene al día solo, cada día hábil a las 7:00.** Hay una pantalla pública de estado de los datos y un resumen diario de cambios en JSON, base de las alertas futuras.
4. **Sin cuentas y sin rastreo.** No pedimos datos; el seguimiento vive en tu navegador; no hay cookies ni analítica; la IP se borra a los 30 días. A cambio, hoy no hay avisos: es una comparación cuando abres «Mi seguimiento».
5. **Esto es la primera entrega de una beta.** Hoy: consulta y seguimiento. Después, sin fecha: análisis (temas, impacto, fichas), más fuentes y alertas. Lo que no está listo (agenda, medios, votaciones, actos legislativos del Senado) lo decimos de frente, y los riesgos jurídicos de las fuentes están documentados y asumidos por decisión del Product Lead.
