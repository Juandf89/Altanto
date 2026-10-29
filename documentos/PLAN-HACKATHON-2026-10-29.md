# Plan del hackathon — jueves 29-oct-2026, de 5:00 p. m. a 12:00 a. m. (hora de Bogotá)

Operador Legislativo (congreso.datalexlab.com). Aplica la [metodología ágil](METODOLOGIA-AGIL-HACKATHON-Y-PAIR-2026-10-29.md) (que no se repite aquí) a **esta noche**: 7 horas, 5 personas. Parte del [backlog del pair](BACKLOG-PAIR-PROGRAMMING-2026-10-29.md) y de la [guía de arranque](GUIA-ARRANQUE-PAIR-PROGRAMMING-2026-10-29.md). Beta pública: lunes 2-nov. Alcance **congelado**: todo es corrección, calidad, pruebas, robustez o documentación; **nada es función nueva**.

**Marcas:** **[V]** confirmado por el Product Lead o verificado en el repositorio el 29-oct; **[P]** propuesta del redactor; **[?]** dato que falta.

---

## 1. Lo confirmado y lo que falta

| Dato | Valor |
| --- | --- |
| Fecha y horario | **Hoy jueves 29-oct-2026, 5:00 p. m. a 12:00 a. m.** **[V]** |
| Participantes | **5**: Juan Pablo López Mejía, David Balcázar y **3 desarrolladores** **[V]** |
| Facilitador | **Juan Pablo López Mejía**, que además es el **dueño del producto** y el único que autoriza push y deploy **[V]** |
| Integrador | **David Balcázar** **[V]** |
| Los 3 desarrolladores | Nombres **[?]**. Roles propuestos como en el plan: **Dev 1 servidor, Dev 2 datos, Dev 3 web** **[P]** (el Product Lead no los ha asignado en firme) |
| Estado del repositorio al arrancar | `main` = `deploy` = `e934d27` más la metodología (`9565820`); servidor 216 pruebas, web 99 **[V]** |

**El doble rol de Juan Pablo (facilitador y dueño del producto) es una ventaja y un riesgo.** Ventaja: las decisiones se toman en el momento. Riesgo: si está respondiendo una decisión, nadie lleva el tiempo. Por eso (§5): el **navegante de cada pareja lleva el temporizador de 25 minutos** y los bloques grandes los marca el reloj de la agenda, no una persona.

---

## 2. Agenda minuto a minuto **[P]**

| Hora | Min. | Bloque | Qué pasa |
| --- | --- | --- | --- |
| **5:00 – 5:20** | 20 | **Kickoff** | Objetivo de la noche, parejas, tablero, reglas de oro (§5) y semáforo de riesgo. Juan Pablo da las decisiones pendientes (§7) |
| **5:20 – 6:50** | 90 | **Sprint 1** | Pulsos a las 5:50 y 6:20 |
| 6:50 – 7:00 | 10 | **Decisiones 1** | Preguntas acumuladas a Juan Pablo |
| 7:00 – 7:45 | 45 | **Cena y descanso** | Sin computador. Nadie toca producción |
| **7:45 – 9:10** | 85 | **Sprint 2** | Pulsos a las 8:15 y 8:45 |
| 9:10 – 9:30 | 20 | **Pausa y decisiones 2** | 10 minutos de descanso y 10 de decisiones |
| **9:30 – 10:45** | 75 | **Sprint 3** | Pulso a las 10:00. **A las 10:15 no se empiezan tareas nuevas**: solo se cierra lo que está en curso |
| **10:45 – 11:15** | 30 | **Integración** | David integra y corre las suites (§6) |
| **11:15 – 11:35** | 20 | **Demos** | 3 minutos por pareja o persona más preguntas |
| **11:35 – 11:50** | 15 | **Retro** | Empezar, parar, seguir; tres acuerdos |
| **11:50 – 12:00** | 10 | **Cierre escrito** | Plantilla de la metodología §11; apagar todo y `git status` limpio |

Tiempo de trabajo efectivo: **250 minutos** (90 + 85 + 75). Es poco: el plan lo respeta y deja el sprint 3 como colchón.

---

## 3. Formación y reparto **[P]**

Con tres desarrolladores no hay tres parejas. La formación es:

| Quién | Cómo trabaja | Por qué |
| --- | --- | --- |
| **Dev 1 (servidor) + Dev 2 (datos)** | **Pareja**: conductor y navegante, rotan cada 25 minutos | Las tareas de servidor y de datos comparten archivos (`consultas.mjs`, `lectores.mjs`) y se ordenan mejor dentro de una sola pareja |
| **Dev 3 (web)** | **En solitario, con revisión cruzada continua** de David y de la pareja | La web no se solapa con el resto; en cada pulso alguien lee su diff |
| **David Balcázar** | **Integrador y revisor cruzado**; no es parte de una pareja. Hace **T-11** en el sprint 2 (docs, sin solapes) | Mantiene las manos libres para integrar a las 10:45 |
| **Juan Pablo López Mejía** | **Facilita, decide, evalúa las demos. No programa** | Las decisiones llegan sin demora |

**Una persona sola en la web no es pair programming.** Se compensa con tres cosas: el navegante «virtual» (David o la pareja) lee su diff en cada pulso, la prueba roja → verde es obligatoria y la pasada de accesibilidad se hace **entre dos** (Dev 3 y quien esté libre) en el sprint 2.

### Asignación por sprint

| Sprint | Pareja Dev 1 + Dev 2 | Dev 3 (web) | David |
| --- | --- | --- | --- |
| **1** (90 min) | **T-05** (M, 60): documentos de la Cámara con título legible, sin entradas basura → **T-03** (S, 30): Senado «Pendiente enviar a sanción» tiene etapa | **T-08** (S, 30): ficha a 375 px con nombres largos de documento → **T-09** (S, 30): prueba de la ficha ante un 429 → empieza la **pasada de accesibilidad** (30) | Prepara la integración (20): línea base de las suites, estado de las ramas, lista de verificación; luego **revisión cruzada** continua |
| **2** (85 min) | **T-06** (M, 60): autores sin punto final ni «Dr.» (después de T-05) → **T-04** (S, 25 de 30): rutas con extensión inexistente responden 404 | Termina la **pasada de accesibilidad** con lector de pantalla y celular real **[?]** (60) y deja el informe | **T-11** (M, 60): API pública sin jerga interna; **la frase de «Descargas» la da Juan Pablo**; sin ella, se hace todo menos esa frase |
| **3** (75 min) | **T-12a** (60): fixtures reales como guardas de las etapas, los documentos y las Gacetas; lo que sobre, **T-12b** | **T-12c** (60): pruebas de la web contra respuestas reales de la API | Revisión cruzada final y preparación de la integración |

**Tareas que NO entran esta noche:** T-01, T-02, T-07, T-10 y T-13 (ya hechas); T-14 (superada). Las ideas descartadas del backlog (§8) no se reabren.

### Prioridad si el reloj aprieta (regla de corte)

| Prioridad | Tareas | Qué pasa si no llegan |
| --- | --- | --- |
| **Imprescindibles** | T-05, T-03, T-08, T-09, informe de la pasada de accesibilidad | La beta abre con esos defectos, ya documentados |
| **Importantes** | T-06, T-04 | Pasan a «parqueadas» con su prueba escrita |
| **Si sobra tiempo** | T-11, T-12 (a, b, c) | Se dejan para el lunes 2 de noviembre o después de la apertura |

---

## 4. Tablero de esta noche **[P]**

Estados: **Lista · En curso · En revisión · Hecha · Parqueada · Por decidir**. Límite: **1 tarea en curso por persona o pareja**.

| ID | Tarea | Tam. | Riesgo | Quién | Sprint | Estado inicial |
| --- | --- | --- | --- | --- | --- | --- |
| T-05 | Documentos de la Cámara: título legible y sin basura | M | Amarillo | Dev 1 + Dev 2 | 1 | Lista |
| T-03 | Senado: «Pendiente enviar a sanción» tiene etapa | S | Verde | Dev 1 + Dev 2 | 1 | Lista |
| T-08 | Ficha a 375 px: nombres largos de documento | S | Verde | Dev 3 | 1 | Lista |
| T-09 | Prueba: la ficha ante un 429 de `/documentos` | S | Verde | Dev 3 | 1 | Lista |
| A11Y | Pasada de accesibilidad con lector de pantalla y celular real | M | Verde | Dev 3 (+ apoyo) | 1 y 2 | Lista (depende de tener dispositivos **[?]**) |
| T-06 | Autores sin punto final ni «Dr.» | M | Amarillo | Dev 1 + Dev 2 | 2 | Lista (después de T-05) |
| T-04 | Rutas con extensión inexistente responden 404 | S | Verde | Dev 1 + Dev 2 | 2 | Lista |
| T-11 | API pública sin jerga interna ni «Try it out» | M | Amarillo | David | 2 | **Por decidir** (la frase de «Descargas») |
| T-12a | Fixtures reales: etapas, documentos y Gacetas | M | Verde | Dev 1 + Dev 2 | 3 | Lista |
| T-12c | Pruebas de la web contra respuestas reales de la API | M | Verde | Dev 3 | 3 | Lista |

---

## 5. Reglas especiales de esta noche

1. **Nada se despliega durante el hackathon.** Todo vive en ramas; solo Juan Pablo autoriza push y deploy **[V]**.
2. **Una rama por tarea**, con el nombre `tarea/T-05-documentos-camara` **[P]**, y el commit cita la prueba que falló primero.
3. **Nadie hace push a `main`**; David lo hace **solo** tras el «autorizado» de Juan Pablo escrito en el chat **[P]** (la guía de arranque permite que el Product Lead designe quien empuje, por escrito y en el momento).
4. **Cronómetro:** el navegante de cada pareja lleva el temporizador de 25 minutos. Los bloques grandes los marca la agenda de §2.
5. **A las 10:15 p. m. no se empieza nada nuevo.** Lo que no esté en revisión pasa a «parqueada».
6. **Hora tardía = más errores.** Regla extra: **dos personas ven cada diff antes de la integración** (autor y revisor cruzado), y nadie fusiona su propia rama.
7. **Lo prohibido de siempre** (metodología §7): tocar hPanel o `/interno/*`, usar MariaDB real, imprimir tokens o variables, cambiar el esquema, los textos legales o el límite por IP, `npm run format`, `npm audit fix`.
8. **Si se escapa un secreto**, se avisa de inmediato a Juan Pablo: hay que rotarlo. La terminal compartida es legible por todos y por los asistentes de IA.
9. **Límite de GET públicos a producción:** máximo ~30 por minuto en toda la sala; la oficina comparte una IP y el límite es de 60 por minuto.

---

## 6. Integración (10:45 – 11:15 p. m.), a cargo de David

Orden de fusión, para minimizar conflictos (matriz del backlog **[V]**):

| Orden | Rama | Cuidado |
| --- | --- | --- |
| 1 | T-05 | Abre `consultas.mjs` |
| 2 | T-06 | Después de T-05, mismo archivo |
| 3 | T-03 | Solo `senado.yaml`; sola no corrige proyectos ya cargados, pero T-01 ya está hecha |
| 4 | T-04 | `crear_app.mjs` |
| 5 | T-08 y T-09 | `DetallePage.tsx` y un archivo de prueba nuevo |
| 6 | T-12a y T-12c | Solo pruebas |
| 7 | T-11 | `documentos/openapi.yaml` y `servidor/documentacion/` |

Después de **cada** fusión: suite del servidor (`npm test` en `servidor/`) y, si cambió la web, `npm run lint && npm run typecheck && npm test && npm run build` en `web/`. Si una suite falla, se devuelve esa rama a su pareja y se sigue con la siguiente.

**Antes de pedir el push:** `git status`, `git diff --stat`, y si hubo cambios en la web, `node herramientas/copiar_web.mjs --dist web/dist` y `node herramientas/publicar_openapi.mjs --comprobar`.

### Push y deploy

| Paso | Quién | Cuándo |
| --- | --- | --- |
| Push a **`main`** | David, con el «autorizado» escrito de Juan Pablo | 11:15 p. m., si las suites están en verde |
| **Deploy** (`git push origin main:deploy`) | David, con «main y deploy» explícito de Juan Pablo | **Recomiendo el viernes 30-oct por la mañana, después de la corrida de las 7:00** (ventana segura: ~7:15 en adelante, con `estado-datos` sin corrida en curso y nunca entre 6:55 y 7:10) **[P]** |

**Por qué no desplegar de madrugada:** el equipo estará cansado, el deploy reinicia la app y el viernes 30 es el último día hábil para verificar. Si Juan Pablo prefiere desplegar esta noche, se hace antes de las 11:45 p. m. y con la comprobación posterior completa. La decisión es suya.

**Avisos para después de desplegar:**
- T-03 cambia la etapa del Senado 111/26 de `null` a `aprobado_plenaria`, y el **resumen diario del día siguiente la anunciará** como cambio de etapa: es una corrección, no un fallo.
- T-05 y T-06 cambian lo que la API devuelve en `titulo` y en `participantes[].nombre`; quien consuma la API verá textos distintos.
- Después del deploy: `/health`, `/v1/estado-datos` y la pestaña de vulnerabilidades de hPanel (la mira Juan Pablo).

---

## 7. Preparación (hoy, antes de las 5:00 p. m.)

| Quién | Qué |
| --- | --- |
| **Todos** | Clonar el repositorio (ya trae `.gitattributes` con LF), `npm ci` y `npm test` en `servidor/` y en `web/`: **0 fallos** (guía, pasos 1 a 6). Demo local con `OL_LIMITE_GENERAL=1000` y **sin ninguna variable `OL_MYSQL_*` en la terminal** |
| **Juan Pablo** | Tener respondidas o decididas como «se parquea»: (1) la **frase de «Descargas»** de T-11 (alineada con Términos §5); (2) qué debe decir `robots.txt` (indexar o no la beta), que no bloquea T-04; (3) si habrá **dispositivos reales y lector de pantalla** para la pasada de accesibilidad |
| **David** | Entregarle a Juan Pablo el orden de integración (§6) y confirmar cómo recibe las ramas (remoto de GitHub o local) **[?]** |
| **Facilitación** | Crear el tablero (un GitHub Project o la tabla de §4 en un documento compartido); el Product Lead crea el Project porque es configuración del repositorio |

---

## 8. Demos y criterios (11:15 – 11:35 p. m.)

Cada pareja o persona muestra **en 3 minutos**: qué cambió, **la prueba que fallaba y ahora pasa** y qué no se verificó. Escala de 1 a 5 de Juan Pablo y David, con cinco criterios iguales **[P]**:

1. **Valor para la beta**
2. **Evidencia** (prueba roja → verde o informe verificable)
3. **Seguridad y limpieza** (sin secretos, sin producción, diff limpio)
4. **Claridad** (se entiende y deja escrito lo no verificado)
5. **Trabajo en equipo** (rotación, revisión cruzada, cierre ordenado)

---

## 9. Plan B

| Si pasa… | Entonces… |
| --- | --- |
| Falta el dispositivo real para la pasada de accesibilidad | Dev 3 la hace con el navegador (teclado, foco, 375 px) y deja **«sin lector de pantalla ni celular real»** como límite en el informe |
| La pareja termina T-05 y T-03 antes de las 6:50 | Adelantan T-06 |
| Un diff llega sucio (finales de línea, `dist/`) | David lo devuelve; no se arregla en la integración |
| La suite del servidor falla en bloque por `gaceta.test.mjs` (fallo intermitente conocido) | Repetir una vez; si persiste, anotar el mensaje y devolver la rama solo si el fallo es suyo |
| Una tarea pasa del doble de su tamaño | Juan Pablo decide: partir, parquear o ayudar (metodología §3) |
| Juan Pablo debe ausentarse | Se parquean las decisiones; **nadie decide por él** |

---

## 10. Lo que sigue sin confirmar

| # | Qué | Quién lo fija |
| --- | --- | --- |
| 1 | Nombres de los 3 desarrolladores y su rol (servidor, datos, web) | Juan Pablo |
| 2 | La **frase de «Descargas»** de T-11 | Juan Pablo |
| 3 | Dispositivos reales y lector de pantalla para la pasada de accesibilidad | Juan Pablo |
| 4 | Cómo recibe David las ramas (GitHub o local) y si habrá un GitHub Project | Juan Pablo, David |
| 5 | Si el **deploy** se hace esta noche o el viernes por la mañana (recomiendo el viernes) | Juan Pablo |
| 6 | Si el hackathon incluye alguna **pista exploratoria** (metodología §10, pista 6); por la falta de tiempo propongo **no** incluirla esta noche | Juan Pablo |

**No verifiqué** que las tareas de §4 sigan sin tocar en este momento: el facilitador corre `git log --oneline -15` y compara con el tablero antes del kickoff. Los tiempos son una propuesta, no una medición.
