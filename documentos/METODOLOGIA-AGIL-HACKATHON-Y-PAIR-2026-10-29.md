# Metodología ágil para la sesión de pair programming y el hackathon de la beta — 29-oct-2026

Operador Legislativo (congreso.datalexlab.com). Beta pública: **lunes 2-nov** (festivo; apertura). Último día hábil: **viernes 30-oct**. Alcance **congelado desde el 28-oct** y despliegues congelados desde el miércoles 28 a las 18:00 hasta después de la demo (GUION-DEMO-BETA-2026-10-29.md).

**Para qué sirve este documento:** que el equipo trabaje en la sesión de pair y en el hackathon con las mismas reglas, un tablero, tiempos claros, una definición común de «hecho» y un cierre que alimente el siguiente handoff. Parte de [BACKLOG-PAIR-PROGRAMMING-2026-10-29.md](BACKLOG-PAIR-PROGRAMMING-2026-10-29.md) y de [GUIA-ARRANQUE-PAIR-PROGRAMMING-2026-10-29.md](GUIA-ARRANQUE-PAIR-PROGRAMMING-2026-10-29.md) (que no se repiten aquí) y del estado de la beta del 29-oct (producción, `main` y `deploy` en `e934d27`; servidor 216 pruebas, web 99).

**Plan concreto de esta noche (jueves 29-oct, 5 p. m. a 12 a. m., 5 personas):** [PLAN-HACKATHON-2026-10-29.md](PLAN-HACKATHON-2026-10-29.md). Este documento es el método general; el plan trae la agenda, el reparto y la integración de esa noche.

**Marcas:** **[V]** verificado en los documentos o en el repositorio el 29-oct; **[P]** propuesta del redactor, el equipo la confirma al empezar; **[?]** dato que no tengo y el Product Lead debe fijar.

---

## 0. Lo esencial en una página

| Pregunta | Respuesta |
| --- | --- |
| **Qué método** | **Sprint de una sola sesión** (Scrum-lite) con **tablero Kanban** y límite de trabajo en curso. Un objetivo por sesión, tareas pequeñas con prueba primero, revisiones cortas cada 30 minutos y un cierre con demo y retro. **[P]** |
| **Quién decide** | El **Product Lead** (Juan Pablo López Mejía) **diseñó el producto pero no es su dueño** **[V]**. Por la regla vigente del proyecto decide alcance, textos y riesgos y **es el único que autoriza push y deploy** **[V]**. El **dueño del producto es otra persona [?]**: hay que confirmar qué decisiones le corresponden (alcance, textos legales, despliegue). |
| **Qué se puede tocar** | Solo corrección, calidad, pruebas, robustez y documentación. **Nada es función nueva** **[V]**. |
| **Qué nunca se hace** | Desplegar, tocar hPanel, `/interno/*`, MariaDB real, tokens, textos legales, el límite por IP o el esquema SQL (§7). |
| **Cuándo está «hecho»** | Cuando cumple la **definición de hecho** de §5, que incluye la prueba que fallaba y ahora pasa. |
| **Cómo se mide** | Tareas hechas por ronda frente a lo estimado (S 30 min, M 60, L 90), pruebas añadidas y decisiones pendientes (§9). |
| **Cómo termina** | Demo de 3 minutos por pareja, retro de 20 y un **cierre escrito** que se convierte en el handoff del 29 o 30-oct (§11). |

---

## 1. Principios

1. **El alcance está congelado, la calidad no.** Cada tarea hace que lo que ya existe sea más correcto, más probado o más claro. Si una idea es una función nueva, va al **estacionamiento** (§8), no al tablero.
2. **Prueba primero.** Para cada cambio, la prueba que falla antes del arreglo y pasa después. Si no se puede probar, se dice por qué **[V]** (guía, §10).
3. **Lo pequeño y entregable gana a lo grande y a medias.** Tareas de 30 a 90 minutos, una rama por tarea, commits pequeños.
4. **La seguridad es parte de «hecho», no un paso aparte.** Sin secretos en ningún sitio, sin producción, sin MariaDB real.
5. **Decisiones a quien corresponde, sin bloquear al equipo.** Si una tarea necesita decisión y no llega, se **parquea** y se pasa a la siguiente; nadie decide por el Product Lead.
6. **Se muestra lo que se sabe y lo que no.** Lo no verificado se marca como tal en el commit, el tablero y el cierre, igual que en los informes del proyecto.
7. **Ritmo humano.** Rotaciones, pausas y un cierre puntual. La beta se abre el lunes: nadie debe llegar cansado a la verificación del viernes.

---

## 2. Roles

| Rol | Quién | Qué hace |
| --- | --- | --- |
| **Product Lead** (diseñó el producto) | Juan Pablo López Mejía | Prioriza, responde las decisiones, acepta o rechaza el trabajo en la demo, autoriza **cada** push y deploy («solo `main`» o «`main` y `deploy`») por la regla vigente **[V]**. |
| **Dueño del producto** | **[?]** | Persona distinta del Product Lead. Si hay una decisión de alcance, textos legales o despliegue que le corresponda, se le lleva por el Product Lead; el equipo **no la asume** |
| **Participantes que no programan** | **[?]** (no todos programan) | Hacen **tareas sin código** (§5 y el plan de la noche): recorrido como usuario, verificación de datos contra el portal, revisión de textos, pasada de accesibilidad con dispositivos reales, guía de uso. Pueden ser **navegante de producto** de un programador |
| **Facilitador** | Líder técnico **[P]** | Lleva el tiempo, mantiene el tablero, protege el alcance, resuelve conflictos de archivos (§6), no programa en la sesión. |
| **Integrador** | Una persona fija, distinta del facilitador **[P]** | Recibe las ramas listas, corre las suites completas, resuelve conflictos y deja un `main` verde **solo cuando el Product Lead lo autoriza**. |
| **Parejas A, B y C** | Datos, servidor y web, como en el backlog **[V]** | Cada pareja: **conductor** (teclado) y **navegante** (piensa, lee, vigila la seguridad). Se cambian cada **25 minutos**. |
| **Guardián de seguridad** | Rota por ronda; es el navegante de una pareja **[P]** | Antes de cada commit revisa: `git status`, `git diff --stat`, que no haya secretos ni archivos `.db`, `.env`, `dist/`. |
| **Escriba de decisiones** | El facilitador **[P]** | Anota en la tabla de decisiones (§8) cada pregunta al Product Lead y su respuesta. |

Si el equipo es menor de seis personas **[?]**, las parejas se reducen a las que hay y las tareas de la ronda 2 se vuelven «si sobra». Si alguien usa un asistente de IA: la persona conduce y decide; el commit lleva la línea `Co-Authored-By:` que corresponda; la **terminal compartida es legible por todos y por los asistentes**, así que nunca se escribe un secreto en ella **[V]** (guía, §8).

---

## 3. Ceremonias y tiempos

| Ceremonia | Cuándo | Duración | Qué sale de ella |
| --- | --- | --- | --- |
| **Preparación** | Antes de empezar | 20 min por persona | Repositorio clonado y funcionando (§10, checklist de preparación) |
| **Kickoff / planificación** | Al inicio | 15 min | Objetivo de la sesión, parejas, tareas elegidas, decisiones pendientes y semáforo de riesgo |
| **Rondas de trabajo** | Núcleo de la sesión | 75 a 90 min | Ramas con tareas hechas |
| **Revisión de pulso** | Cada 30 min dentro de la ronda | 5 min | Estado por pareja (verde, amarillo, rojo) y bloqueos |
| **Ventana de decisiones** | Dos veces por sesión | 10 min | Respuestas del Product Lead anotadas |
| **Ventana de integración** | Al final de cada ronda | 10 a 15 min | Ramas revisadas e integradas (solo con autorización) |
| **Demo** | Al final | 3 min por pareja | Lo hecho, con la prueba que fallaba |
| **Retro** | Al final | 20 min | Tres acuerdos para la próxima sesión |
| **Cierre escrito** | Al terminar | 15 min | Plantilla de §11 |

**Regla de oro del tiempo:** si una tarea pasa del doble de su tamaño, el facilitador la revisa con la pareja y decide: partir, parquear o pedir ayuda. No se estira en silencio.

---

## 4. Tablero

Un solo tablero para la sesión de pair y el hackathon. Puede ser un **GitHub Project** del repositorio (lo crea el Product Lead, porque son ajustes del repositorio) o la tabla de §12 en un documento compartido. Mientras no exista otro, se usa la de §12.

| Columna | Qué significa | Límite |
| --- | --- | --- |
| **Por decidir** | Necesita una respuesta del Product Lead antes de empezar | — |
| **Lista** | Cumple la **definición de listo** (abajo) | — |
| **En curso** | Una pareja la tiene | **1 por pareja** |
| **En revisión** | Rama terminada, esperando navegante cruzado e integrador | 3 en total |
| **Hecha** | Cumple la **definición de hecho** y está integrada (o integrable) | — |
| **Parqueada** | Bloqueada por decisión, dependencia o tiempo; se vuelve a mirar en el siguiente pulso | — |

**Etiquetas de cada tarjeta:** tamaño (S/M/L), tipo (datos, servidor, web, pruebas, docs), **riesgo en producción** (verde: nada; amarillo: cambia lo que la API devuelve; rojo: escribe datos de producción, toca seguridad o es texto legal) y **PL** si necesita decisión.

**Definición de listo (para entrar en «Lista»):**
1. Tiene un identificador, tamaño y archivos principales.
2. Dice cuál es la **prueba que fallará primero**.
3. Las decisiones del Product Lead que necesita están respondidas, o se marca **PL** y no entra.
4. No choca con otra tarea en los mismos archivos (§6), o el orden está acordado.
5. Está claro qué toca en producción (el backlog lo resume en su §9).

---

## 5. Definición de hecho

Una tarea está **hecha** cuando cumple **todo** lo siguiente:

| # | Criterio | Cómo se comprueba |
| --- | --- | --- |
| 1 | **Prueba roja → verde** | La prueba falla sin el arreglo y pasa con él; el mensaje del commit cita la prueba |
| 2 | **Suite verde** | `npm test` en `servidor/` (hoy 216 pruebas); en `web/`: `npm run lint && npm run typecheck && npm test && npm run build` (hoy 99 pruebas). Durante la ronda se corre solo el archivo tocado; la suite completa se corre **una vez antes de entregar** |
| 3 | **Diff limpio** | `git diff --stat`; si un archivo que no tocaste en contenido aparece con muchos cambios, se corrige (el repositorio ya fija LF con `.gitattributes`) |
| 4 | **Sin secretos ni basura** | Ningún `.env*`, `*.db`, `dist/`, volcado de base ni captura con datos de personas; nada impreso de variables `OL_*` |
| 5 | **Una rama por tarea**, commits pequeños en español | Rama sugerida `tarea/T-05-documentos-camara` **[P]**; sin mezclar formato con lógica |
| 6 | **Nada desplegado ni tocado en producción** | Sin push a `deploy`, sin `/interno/*`, sin hPanel |
| 7 | **Web:** accesibilidad básica | Teclado y foco, textos veraces, el color no es el único canal; a 375 px sin desborde |
| 8 | **Documentación mínima** | El mensaje del commit y la tarjeta dicen qué cambió, qué toca en producción y **qué no se verificó** |
| 9 | **Revisión cruzada** | El navegante de **otra** pareja lee el diff y firma en la tarjeta |

**Para tareas sin código** (recorrido como usuario, verificación de datos, revisión de textos, guía de uso, pasada de accesibilidad) la definición de hecho es distinta: (1) el **entregable existe** como documento, tabla o lista en el repositorio o en el tablero; (2) cada hallazgo trae **evidencia** (captura sin datos de personas, dirección de la pantalla, pasos para repetirlo, o el dato del portal y el de la plataforma lado a lado); (3) lo que **no se pudo comprobar** está escrito; (4) una segunda persona lo leyó; (5) las **propuestas de redacción** quedan marcadas como propuestas: las decide el Product Lead (o el dueño del producto, si le corresponde).

Si algo no se pudo comprobar (por ejemplo, un layout que jsdom no mide), la tarjeta pasa a «Hecha» **solo si** la limitación queda escrita y el Product Lead la acepta.

---

## 6. Cómo repartir el trabajo sin pisarse

Reglas tomadas de la matriz de conflictos del backlog **[V]**:

- **Mismo archivo, funciones distintas:** T-05 y T-06 tocan `servidor/datos/consultas.mjs` → T-05 primero; T-06 después, y preferiblemente la misma pareja o con rama basada en la integrada.
- `web/src/pages/DetallePage.tsx`: T-08 antes que cualquier cambio de texto.
- Las pruebas nuevas van en **archivos nuevos**, no en `lectores.test.mjs`, `app.test.tsx` o `api.test.mjs`, salvo un bloque acotado.
- **Quien integra** corre las suites completas **después** de cada fusión.

### Reparto de las tareas abiertas (propuesta)

Estado del backlog al 29-oct **[V]**: **hechas** T-01, T-02, T-07, T-10 y T-13; T-14 quedó superada por la agenda de la Cámara. **Abiertas:** T-03, T-04, T-05, T-06, T-08, T-09, T-11 y T-12. Suma de lo abierto: 390 minutos de trabajo en pareja; la capacidad de tres parejas en dos rondas (90 + 75 min) es de 495, es decir, **cabe con holgura** y queda tiempo para la pasada de accesibilidad con lector de pantalla **[P]**.

| Pareja | Ronda 1 (≈ 90 min) | Ronda 2 (≈ 75 min) |
| --- | --- | --- |
| **A · datos** | **T-03** (S, 30): «Pendiente enviar a sanción» tiene etapa · luego **T-12a** (60): fixtures reales como guardas de H-05, H-07 y H-08 | **T-06** (M, 60): autores sin punto final ni «Dr.» · cierre de **T-12b** (15) |
| **B · servidor** | **T-05** (M, 60): documentos de la Cámara con título legible · **T-04** (S, 30): rutas con extensión inexistente responden 404 | **T-11** (M, 60): API pública sin jerga interna (la frase de «Descargas» necesita al Product Lead; sin ella, todo menos esa frase) |
| **C · web** | **T-08** (S, 30) · **T-09** (S, 30) · empieza la **pasada de accesibilidad real** (30) | Termina la pasada de accesibilidad con **lector de pantalla y celular real** (45) y deja el informe |

**Semáforo de riesgo (para el kickoff):** T-03, T-04, T-05, T-06, T-08 y T-09 son verdes o amarillas (no escriben datos); **T-12 es verde** (solo pruebas); **T-11 es amarilla** (cambia lo publicado en `/docs`). Nada de lo abierto es rojo, y por eso puede hacerse sin decisión, salvo la frase de T-11.

---

## 7. Lo que NO se hace en la sesión ni en el hackathon

Resumen de la sección 7 del backlog **[V]**; ante la duda, se pregunta al Product Lead:

| No hacer | Por qué |
| --- | --- |
| Desplegar, empujar a `deploy`, «Run workflow», tocar el cron, hPanel, variables o secretos | Congelamiento; solo el Product Lead |
| Llamar a producción o a `/interno/*`; leer o imprimir tokens, claves o variables | Regla del proyecto. Los GET públicos son pocos (máx. ~30 por minuto en total, sin bucles) porque toda la oficina comparte una IP y el límite es de 60 por minuto |
| Correr `npm run test:mariadb` o cualquier cosa con `OL_MYSQL_*`; usar `npm start` con esas variables puestas | Vacían tablas o escriben en la base real; `npm start` no tiene guarda |
| Tocar el límite por IP, el esquema SQL o los textos legales y la redacción de etapas | Control de seguridad, alcance congelado o decisión del Product Lead y el abogado |
| `UPDATE`/`DELETE` masivos sobre producción «como atajo» | Una reparación con escritura la decide el Product Lead |
| `npm run format` / `prettier --write`, `npm audit fix`, subir dependencias | Ensucian el diff o cambian el lockfile sin revisión |
| `npm run demo` sin leer su advertencia | Borra y regenera `servidor/datos-dev.db` |
| La demo local con fuentes reales: capturar números nuevos | Haría solicitudes reales a los portales desde tu IP |

---

## 8. Decisiones y estacionamiento

### Ventana de decisiones

El facilitador lleva al Product Lead, en las dos ventanas de 10 minutos, **solo** las preguntas del tablero en «Por decidir». Formato de cada una: **pregunta · opciones · recomendación del equipo · efecto en el producto**. Si no hay respuesta, la tarjeta pasa a **Parqueada** y el equipo continúa; **nunca** se elige por el Product Lead.

Decisiones que el backlog dejó pendientes **[V]** y que conviene tener resueltas antes de empezar:

| # | Decisión | Desbloquea | Recomendación del backlog |
| --- | --- | --- | --- |
| 1 | Frase de «Descargas» en la descripción de la API (exportación habilitada con atribución) | T-11 | Una frase alineada con Términos §5 |
| 2 | ¿Qué debe decir `robots.txt` (indexar o no la beta)? | Nota de T-04 | Decidir antes del 2-nov |
| 3 | V-1: ¿conservar la etapa cuando el portal dice «Otro»? | Variante | Sí, si se acepta que la etapa pueda quedar desactualizada |
| 4 | Aviso: el primer resumen diario después de desplegar los cambios de etapa traerá correcciones | Despliegue | Desplegar después de la demo |

### Estacionamiento

Todo lo que aparezca en la sesión y sea **función nueva**, cambie el esquema, necesite fuentes nuevas o requiera una decisión grande va a una lista de estacionamiento con **quién lo propuso, por qué importa y qué costaría**. El backlog ya trae ideas descartadas y sus motivos (por ejemplo, poblar `numeroCruzado`, nuevos tipos de documento, actos legislativos del Senado, pantalla del resumen diario) **[V]**: no se reabren en la sesión salvo hecho nuevo.

---

## 9. Métricas ligeras

Se miden para aprender, no para evaluar personas.

| Métrica | Cómo | Para qué |
| --- | --- | --- |
| **Rendimiento por ronda** | Tareas hechas / tareas planeadas | Ver si el reparto fue realista |
| **Tiempo real frente a tamaño** | Minutos reales por tarea frente a S 30 / M 60 / L 90 | Afinar los tamaños de la próxima sesión |
| **Pruebas añadidas** | Pruebas nuevas por tarea y suite final (base: servidor 216, web 99) | Confianza en la beta |
| **Bloqueos** | Cuántos y cuánto duraron | Ver si las decisiones llegan a tiempo |
| **Retrabajo** | Tareas devueltas en revisión cruzada | Calidad del diff |
| **Salud de la beta (solo lectura)** | `/health`, `/v1/estado-datos`, pestaña de vulnerabilidades de hPanel (la mira el Product Lead) | Asegurar que nada se rompió |

---

## 10. Hackathon

**Fecha, duración y participantes [V] (29-oct):** hoy jueves 29-oct, de 5 p. m. a 12 a. m., con 5 personas (Juan Pablo López Mejía facilita y es el Product Lead (diseñó el producto; el dueño del producto está por confirmar); David Balcázar integra; 3 desarrolladores). La agenda y el reparto concretos están en [PLAN-HACKATHON-2026-10-29.md](PLAN-HACKATHON-2026-10-29.md). El diseño siguiente funciona con **medio día (≈ 4 h 30)** o **un día (≈ 7 h)**; solo cambia cuántas rondas caben. El hackathon usa **las mismas reglas de §1 a §9**: la diferencia es que hay **pistas temáticas**, **demo con criterios** y la posibilidad de **estudios exploratorios (spikes)** que no se integran antes de abrir.

### Objetivo del hackathon **[P]**

> Dejar la beta **más confiable de usar** (datos, accesibilidad, seguridad, operación) y **ganar claridad** sobre lo que viene después, **sin cambiar el alcance** que se abre el 2-nov.

### Pistas (cada pareja o equipo elige una; el Product Lead puede reasignar)

| Pista | De qué trata | Ejemplos concretos del backlog y de la lista de salida | Riesgo |
| --- | --- | --- | --- |
| **1. Confianza del dato** | Lo que ve el usuario dice la verdad y coincide con el portal | T-03, T-05, T-06; contrastar fixtures reales con la API | Verde/amarillo |
| **2. Blindaje de pruebas** | Que lo ya arreglado no vuelva a romperse | T-12 (fixtures reales a la API y al contrato), T-09, el fallo intermitente de `gaceta.test.mjs` (no reproducido) | Verde |
| **3. Accesibilidad y celular real** | La brecha de la lista de salida: lector de pantalla y dispositivos reales | Pasada con NVDA y VoiceOver sobre Buscar → Detalle → Seguir → Mi seguimiento; T-08 | Verde |
| **4. Seguridad cruzada** | Segunda mirada **humana** (la revisión del 26-oct la hizo un asistente y no sustituye la independiente que pide RNF-SEG-02) | Revisión de `servidor/` por alguien que no lo escribió, **solo en local** con `herramientas/seguridad/` (se niegan a correr contra otro host) | Verde |
| **5. Simulacro de operación** | Que el equipo sepa qué hacer cuando la corrida no ocurre | Ejercicio de mesa con `INFORME-CRON-CORRIDA-DIARIA-2026-10-27.md`: «¿qué miras si `estado-datos` no trae la corrida de hoy?» y «¿cómo se revierte un despliegue?» | Verde |
| **6. Exploración posterior (spikes)** | Reducir incertidumbre de la Ola 2 y de las fuentes | Viabilidad de la agenda del Senado (PDF, rama aparte), clasificador temático, normalizar `numeroCruzado`; **máx. 45 min cada uno** y solo un **informe corto** | Sin integración |

**Reglas de la pista 6:** rama aparte, **nada se integra a `main` antes del 2-nov**, el entregable es un informe de una página con **qué se probó, qué se vio, qué costaría y qué recomienda**. No cambia el alcance de la beta.

### Estructura de un día (7 h) y de medio día (4 h 30)

| Bloque | Un día | Medio día | Qué pasa |
| --- | --- | --- | --- |
| Preparación y lectura | 20 min antes | 20 min antes | Checklist de §13 |
| **Kickoff** | 30 | 20 | Objetivo, pistas, parejas, reglas de oro, semáforo de riesgo |
| **Sprint 1** | 90 | 90 | Trabajo con rotación cada 25 min y pulsos a los 30 y 60 min |
| Pausa | 15 | 10 | — |
| **Ventana de decisiones 1** | 10 | 10 | Preguntas al Product Lead |
| **Sprint 2** | 90 | 75 | Igual que el 1 |
| Almuerzo (solo un día) | 45 | — | — |
| **Sprint 3** | 75 | — | Estudios y cierre de lo pendiente |
| **Integración (solo con autorización)** | 20 | 15 | El integrador deja `main` verde |
| **Demos** | 30 | 20 | 3 min por pareja o equipo |
| **Retro** | 20 | 15 | Tres acuerdos |
| **Cierre escrito** | 15 | 15 | Plantilla de §11 |

### Cómo se evalúan las demos **[P]**

Una escala de 1 a 5, a cargo del Product Lead y del facilitador, con estos cinco criterios y el mismo peso:

1. **Valor para la beta:** ¿hace la beta más confiable o más clara?
2. **Evidencia:** ¿hay prueba roja → verde o un informe verificable?
3. **Seguridad y limpieza:** ¿sin secretos, sin producción, con diff limpio?
4. **Claridad:** ¿se entiende en 3 minutos y quedó escrito lo no verificado?
5. **Trabajo en equipo:** ¿hubo rotación, revisión cruzada y cierre ordenado?

El reconocimiento es del equipo; no hay penalización por tareas que se parquearon bien.

---

## 11. Cierre escrito y retro

### Plantilla de cierre (la llena el navegante de cada pareja y la consolida el facilitador)

```markdown
## Cierre — <fecha>, <sesión: pair / hackathon>
**Pareja:** <A/B/C> · **Tareas:** <T-xx …>
**Hecho** (con la prueba que falló primero): …
**A medias** (qué falta y dónde está la rama): …
**No se verificó** (y por qué): …
**Toca en producción al desplegar:** <nada / lo que cambia la API / escribe datos> — fuente: backlog §9
**Decisiones nuevas para el Product Lead:** …
**Estacionamiento:** <ideas nuevas, quién y por qué>
**Estado del repositorio:** `git status` limpio sí/no · rama(s) · suite servidor <N> · suite web <N>
```

El facilitador convierte los cierres en la sección «Después de la sesión» del **siguiente handoff** (el último está en `documentos/HANDOFF-OPERADOR-LEGISLATIVO-2026-10-26.md` y quedó desactualizado: no recoge el trabajo del 27 al 29-oct).

### Retro de 20 minutos (formato «empezar · parar · seguir»)

| Minutos | Qué |
| --- | --- |
| 0 a 5 | Cada persona anota en silencio una cosa que **seguiría**, una que **pararía** y una que **empezaría** |
| 5 a 12 | Se agrupan y se votan (tres votos cada una) |
| 12 a 18 | Se redactan **tres acuerdos** con responsable y fecha |
| 18 a 20 | Se anotan en el cierre; se revisan en el siguiente pulso o en la próxima sesión |

---

## 12. Tablero inicial (estado al 29-oct) **[V]**

Pegado desde el backlog y el estado posterior. Se actualiza en cada pulso.

| ID | Tarea | Tam. | Tipo | PL | Riesgo | Estado | Pareja |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T-01 | La regla de etapa nueva llega a proyectos ya cargados | M | datos | No | Amarillo | **Hecha** (`80d68fd`) | — |
| T-02 | Lo que sale de trámite se actualiza una última vez | M | datos | Sí | Rojo | **Hecha** (`80d68fd`) | — |
| T-03 | Senado: «Pendiente enviar a sanción» tiene etapa | S | datos | No | Verde | Lista | A |
| T-04 | Rutas con extensión inexistente responden 404 | S | servidor | No | Verde | Lista | B |
| T-05 | Documentos de la Cámara: título legible, sin entradas basura | M | servidor | No | Amarillo | Lista | B |
| T-06 | Autores sin punto final ni «Dr.» | M | servidor | No | Amarillo | Lista (después de T-05) | A |
| T-07 | Etiqueta accesible «del la Cámara» | S | web | No | Verde | **Hecha** (`68982d4`) | — |
| T-08 | Ficha a 375 px: nombres largos de documento | S | web | No | Verde | Lista | C |
| T-09 | Prueba: la ficha ante un 429 de `/documentos` | S | pruebas | No | Verde | Lista | C |
| T-10 | Textos de pantalla que ya no son ciertos | S | web | Sí | Amarillo | **Hecha** | — |
| T-11 | API pública sin jerga interna ni «Try it out» | M | docs | **Sí** (una frase) | Amarillo | **Por decidir** (la frase) | B |
| T-12 | Fixtures reales a la API y al contrato | L | pruebas | No | Verde | Lista (dividida en 12a y 12b) | A |
| T-13 | Captura por número: periodo y número con forma | M | servidor | Sí | Amarillo | **Hecha** | — |
| T-14 | Menú sin «Agenda» hasta que haya fuente | S | web | Sí | Verde | **Superada** (la Cámara ya tiene fuente) | — |
| — | Pasada de accesibilidad con lector de pantalla y celular real | M | web | No | Verde | Lista (propuesta) | C |

---

## 13. Checklists

### Preparación (cada persona, antes de empezar; guía de arranque)

- [ ] Git, Node 22.13+ o 24.x, y el repositorio clonado. **El repositorio ya trae `.gitattributes` con LF**, así que no hace falta clonar con `autocrlf=input` como decía la guía del 28-oct (la guía quedó escrita antes de ese cambio).
- [ ] `npm ci` y `npm test` en `servidor/`: **0 fallos**. `npm ci` y `npm test` en `web/`: **0 fallos**. Si la suite del servidor falla en bloque una vez (`gaceta.test.mjs`), se repite; si persiste, se anota el mensaje.
- [ ] Demo local con `OL_LIMITE_GENERAL=1000` y **sin ninguna variable `OL_MYSQL_*` en la terminal**.
- [ ] Roles, parejas y tablero acordados; temporizador de 25 minutos.
- [ ] El Product Lead respondió las decisiones de §8 o se sabe que quedan parqueadas.
- [ ] Nadie tiene hPanel, variables ni secretos de GitHub abiertos en pantalla compartida.

### Pulso de 5 minutos (cada 30 min)

- Cada pareja, en 60 segundos: **qué terminé · qué sigue · qué me bloquea · semáforo**.
- El facilitador mueve las tarjetas, anota bloqueos y decide: partir, parquear o ayudar.
- Pregunta fija: **¿alguien tocó algo de §7 sin querer?**

### Antes de entregar una rama

- [ ] Prueba roja → verde citada en el commit.
- [ ] `git diff --stat` limpio; sin `.env`, `.db`, `dist/`.
- [ ] Suite completa (servidor o web) en verde.
- [ ] Revisión cruzada firmada.
- [ ] La tarjeta dice qué toca en producción y qué no se verificó.

---

## 14. Calendario hasta la apertura **[V]** salvo lo marcado

| Día | Qué | Quién |
| --- | --- | --- |
| **Mié 28-oct, 18:00** | Congelamiento de despliegues y de alcance | Equipo |
| **Jue 29-oct** | Hackathon de 5 p. m. a 12 a. m. **[V]** (todo en ramas; nada a `deploy`) | Todos |
| **Jue 29, noche, o vie 30** | **Ventana de integración y de despliegue**: el integrador deja `main` verde; el Product Lead decide qué se despliega, con «`main` y `deploy`» explícito. **Fuera de 6:55 a 7:10 de Bogotá** y con `estado-datos` sin corrida en curso | Product Lead, integrador |
| **Vie 30-oct** | Último día hábil: verificación (`/health`, `estado-datos`, pestaña de vulnerabilidades de hPanel, workflow de las 8:00) | Product Lead |
| **Sáb 31 y dom 1** | Sin trabajo programado | — |
| **Lun 2-nov** | Festivo y apertura pública de la beta (reserva) | Product Lead |
| **Mar 3-nov** | Retro posterior a la apertura y planificación de la segunda entrega (Olas 2 y 3, sin fecha comprometida) | Equipo |

---

## 15. Riesgos de la sesión y cómo se manejan

| Riesgo | Probabilidad | Efecto | Qué se hace |
| --- | --- | --- | --- |
| Alguien despliega o toca producción por error | Baja | Alto | Regla de §7, nadie tiene permiso de push a `deploy`, el facilitador pregunta en cada pulso |
| Choque de ramas en los mismos archivos | Media | Medio | Matriz de §6 y orden de tareas acordado; el integrador resuelve |
| Llegar tarde a las decisiones del Product Lead | Alta | Medio | Parqueo automático y ventanas fijas de 10 minutos |
| El límite de 60 solicitudes por minuto agota el cupo de la oficina | Media | Bajo | Trabajo local con `OL_LIMITE_GENERAL=1000`; GET públicos espaciados |
| Una prueba falla en bloque sin causa (`gaceta.test.mjs`) | Baja | Bajo | Repetir; si persiste, anotar el mensaje; no se persigue en la sesión |
| Se cuela una función nueva | Media | Medio | Estacionamiento (§8) y la pregunta «¿cambia el alcance?» en el kickoff |
| Cansancio antes de la verificación del viernes | Media | Medio | Rotaciones, pausas y cierre puntual |
| Secretos en terminal o capturas | Baja | Alto | Guardián de seguridad por ronda; si se escapa uno, **se avisa de inmediato al Product Lead** (hay que rotarlo) |

---

## 16. Qué no sé y qué necesito confirmar

| # | Qué | Quién lo fija |
| --- | --- | --- |
| 1 | ~~Fecha, duración y participantes del hackathon~~ **Resuelto el 29-oct:** jueves 29-oct, 5 p. m. a 12 a. m., 5 personas; la sesión de pair del backlog se funde con el hackathon | Product Lead |
| 2 | ~~Facilitador e integrador~~ **Resuelto el 29-oct:** facilitador Juan Pablo López Mejía (que también es el Product Lead; el dueño del producto está por confirmar); integrador David Balcázar | Product Lead |
| 3 | Si habrá **dispositivos reales** y lector de pantalla (NVDA y VoiceOver) para la pasada de accesibilidad | Product Lead |
| 4 | La **frase de «Descargas»** de T-11 y la política de `robots.txt` | Product Lead |
| 5 | Si el tablero va en un **GitHub Project** o en un documento compartido | Product Lead |
| 6 | Qué pistas de §10 entran en el hackathon y si la pista 6 (estudios) se acepta con sus reglas | Product Lead |

**No verifiqué** que las tareas de §12 sigan sin tocar en el momento de empezar: el facilitador corre `git log --oneline -15` y compara con el tablero antes del kickoff. Los tiempos de §10 son una propuesta de diseño, no una medición.
