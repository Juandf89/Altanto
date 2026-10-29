# Hackathon de esta noche — dejar la beta lista para el GovTech Summit

**Jueves 29-oct-2026, 5:00 p. m. a 12:00 a. m.** · 5 personas · Operador Legislativo (congreso.datalexlab.com). Beta pública: **lunes 2-nov**. **GovTech Summit en Bogotá, primera semana de noviembre** (fecha exacta y formato **[?]**).

Método general: [METODOLOGIA-AGIL-HACKATHON-Y-PAIR-2026-10-29.md](METODOLOGIA-AGIL-HACKATHON-Y-PAIR-2026-10-29.md). Este plan es la versión corta para esta noche. **Marcas:** **[V]** confirmado; **[P]** propuesta; **[?]** falta el dato.

---

## 1. Para qué es la noche

> **Revisar las sugerencias del equipo y los pendientes de la beta, decidir qué se hace y dejarla lista para mostrarla en el GovTech Summit.**

**«Lista para el summit» significa tres cosas:**
1. **Se ve bien y dice la verdad:** ningún texto, dato o pantalla promete algo que no existe.
2. **Funciona sin sorpresas en una demo en vivo:** sin errores en los casos del guion y con un plan B si falla la conexión.
3. **Lo que falta está dicho:** los límites y pendientes están escritos, no escondidos.

**No es una noche de funciones nuevas:** el alcance sigue congelado.

---

## 2. Quiénes y qué hace cada uno **[V]**

| Quién | Qué hace |
| --- | --- |
| **Juan Pablo López Mejía** | Facilita y decide. **Product Lead: diseñó el producto pero no es su dueño**; por la regla vigente del proyecto autoriza push y deploy. El **dueño del producto [?]** es otra persona: lo que le corresponda se le consulta aparte |
| **David Balcázar** | **Integrador**: recibe lo que se arregle, corre las pruebas y deja `main` en orden; empuja solo con el «autorizado» de Juan Pablo |
| **Las otras 3 personas** | **No todas programan** **[V]**. Quien programa arregla pendientes de código; quien no, hace **revisión**: recorrer la beta como usuario, verificar datos contra el portal, leer textos, probar en celular real, escribir la guía de uso. **Cualquiera puede ser navegante de producto** de un programador |

Quién programa y quién no: **[?]**.

---

## 3. La dinámica en tres pasos

| Paso | Qué se hace | Quién |
| --- | --- | --- |
| **1. Revisar** | Cada persona **presenta sus sugerencias** (1 minuto cada una, §5F) y entre todos se lee la **lista de pendientes** (§5, A a E); se prueba en la beta lo que genere duda | Todos |
| **2. Decidir** | Cada punto recibe **una de cuatro etiquetas**: **Hoy** (lo hacemos esta noche) · **Antes del summit** (queda asignado, con fecha) · **Después** (queda anotado) · **No** (se descarta, con el motivo). Las decisiones de producto y legales las toma Juan Pablo **[V]** | Facilita Juan Pablo |
| **3. Hacer** | Se ejecutan los puntos «Hoy» en parejas o solos. Código: con **prueba primero**. Sin código: con **evidencia** (captura, tabla, lista) | Todos |

**Tablero:** tres columnas bastan: **Por hacer · En curso · Hecho**, más **Parqueado** para lo que espera una decisión. Un solo punto en curso por persona.

---

## 4. Agenda **[P]**

| Hora | Min. | Qué |
| --- | --- | --- |
| **5:00 – 5:30** | 30 | **Arranque:** objetivo, roles, qué es «listo para el summit», reglas (§6) |
| **5:30 – 6:30** | 60 | **Revisar y decidir:** sugerencias del equipo (§5F), luego la lista de pendientes; cada punto recibe su etiqueta |
| 6:30 – 7:15 | 45 | **Cena** (sin computador) |
| **7:15 – 9:15** | 120 | **Hacer, ronda 1** (pulso a las 8:00: 5 minutos, ¿cómo vamos?) |
| 9:15 – 9:30 | 15 | **Pausa** |
| **9:30 – 10:45** | 75 | **Hacer, ronda 2.** A las 10:15 no se empieza nada nuevo |
| **10:45 – 11:15** | 30 | **Integrar y comprobar:** David deja `main` en orden y verde |
| **11:15 – 11:45** | 30 | **Mostrar lo hecho** (3 minutos por persona) y **retro** de 10 minutos |
| **11:45 – 12:00** | 15 | **Cierre escrito:** la lista final con sus etiquetas |

---

## 5. La lista de la noche **[P]**

**Las sugerencias del equipo van primero (F, abajo):** son lo que cada persona vio al usar la beta. El resto sale de los documentos del proyecto: la lista de salida del plan v0.3, el backlog del pair, los informes de accesibilidad, seguridad, fuentes y operación, y los pendientes de los handoffs. **La etiqueta es una sugerencia; la decide el grupo y, en lo de producto o legal, Juan Pablo.**

### A. Lo que se ve y se dice (producto)

| Punto | Origen | Sugerida | Sin código |
| --- | --- | --- | --- |
| Recorrer los casos del guion de la demo y anotar lo que confunde o miente | Guion de la demo | **Hoy** | Sí |
| Redacción de las **etapas** («radicado», «primer debate»): hoy casi no distinguen y pueden inducir a error | Informe de accesibilidad, §7 | **Hoy** (decide Juan Pablo) | Sí |
| **Agenda de sesiones:** la Cámara tiene fuente; el Senado no (solo PDF). Que la pantalla lo diga con claridad | Agenda | **Hoy** (revisar el texto) | Sí |
| **Guía de uso** de una página para quien llega al summit | Propuesta | **Antes del summit** | Sí |
| Frase de **«Descargas»** y limpieza de **jerga en `/docs`** (T-11) | Backlog, T-11 | **Hoy** (la frase la da Juan Pablo) | Parcial |
| **Lista de medios internacionales** (Yahoo Japón y Globo no sirven en español) y encender El Tiempo, BBC y NYT tras el abogado | Handoff del 20-oct | **Antes del summit** (decide Juan Pablo) | Sí |

### B. Calidad del dato

| Punto | Origen | Sugerida | Sin código |
| --- | --- | --- | --- |
| **Verificar 15 proyectos contra el portal** oficial (estado, comisión, fechas, autores) | Propuesta | **Hoy** | Sí |
| **T-03** Senado: «Pendiente enviar a sanción» sin etapa | Backlog | **Hoy** | No |
| **T-05** Documentos de la Cámara: título legible y sin entradas basura | Backlog | **Hoy** | No |
| **T-06** Autores con punto final o «Dr.» | Backlog | **Hoy** si sobra | No |
| Hitos de la Cámara (uno solo), comisión vacía en la Cámara, `numeroCruzado` vacío | Backlog, §8 | **Después** (límites de la fuente o función nueva) | — |

### C. Experiencia y accesibilidad

| Punto | Origen | Sugerida | Sin código |
| --- | --- | --- | --- |
| **Probar en un celular real** y, si hay, con lector de pantalla (NVDA o VoiceOver) | Informe de accesibilidad | **Hoy** | Sí |
| **T-08** Ficha a 375 px con nombres largos | Backlog | **Hoy** | No |
| **T-09** Prueba: la ficha ante un 429 | Backlog | **Hoy** | No |

### D. Seguridad y operación

| Punto | Origen | Sugerida | Sin código |
| --- | --- | --- | --- |
| **Límite de 60 solicitudes por minuto por IP:** en el summit todo el stand comparte una IP; ¿se sube el límite para ese día? | Guion de la demo, G-17 | **Antes del summit** (decide Juan Pablo; es una variable de hPanel) | Sí |
| **Dependabot desactivado** en GitHub: activarlo | Revisión de GitHub del 29-oct | **Hoy** (autoriza Juan Pablo) | Sí |
| El **token de las tareas** quedó visible en capturas y no se rotó: riesgo conocido | Informe del cron | **Antes del summit** (decide Juan Pablo) | Sí |
| **Alerta «la corrida no ocurrió»**: monitor externo sobre `/v1/estado-datos` | Informe de calidad | **Antes del summit** (decide Juan Pablo) | Sí |
| Respuestas de **Hostinger** (copias, logs, CDN, acuerdo de datos) | Textos legales | **Antes del summit** | Sí |
| Revisión de seguridad **independiente y humana** del código | Revisión de seguridad | **Después** | — |
| `npm run test:mariadb` con las pruebas nuevas | Informe de calidad | **Después** (lo hace quien tiene las credenciales) | — |

### E. Específico del summit **[P]** (a confirmar)

| Punto | Sugerida | Sin código |
| --- | --- | --- |
| **Fecha, formato y audiencia** del GovTech Summit (¿stand, demo en escenario, panel?) **[?]** | **Hoy** (Juan Pablo) | Sí |
| **Guion de la demo adaptado** a esa audiencia (hoy está pensado para una reunión con un operador legislativo) | **Antes del summit** | Sí |
| **Plan B sin internet:** capturas o video de los casos del guion | **Antes del summit** | Sí |
| **Congelar el despliegue** unos días antes del evento y comprobar el día anterior: `/health`, `/v1/estado-datos`, la corrida de las 7:00 | **Antes del summit** | Sí |
| **No capturar números nuevos en vivo** (hace solicitudes reales a los portales) | Regla de la demo | — |
| Material de mano (una página con la dirección y un QR) | **Antes del summit** | Sí |

### F. Sugerencias del equipo (se llenan en la sesión)

**Tarea previa, 5 minutos por persona, antes de las 5:00 p. m.:** abre la beta (`congreso.datalexlab.com`), búscate un proyecto que te interese, síguelo y mira «Estado de los datos». Anota **1 a 3 sugerencias**: algo que te confundió, que echaste de menos o que cambiarías. **No hace falta ser programador.**

| Quién | Sugerencia | Por qué importa (para el summit o para la UTL) | Etiqueta (se decide en la sesión) |
| --- | --- | --- | --- |
| | | | |
| | | | |
| | | | |
| | | | |
| | | | |

**Cómo se tratan:** cada sugerencia se lee en voz alta, se pregunta «¿cambia el alcance?» (si sí, va a «Después») y se le pone una de las cuatro etiquetas. Lo de producto o legal lo decide Juan Pablo.

---

## 6. Reglas de la noche

1. **No se despliega nada esta noche.** David puede empujar a `main` con el «autorizado» de Juan Pablo; el deploy lo decide Juan Pablo, y recomiendo hacerlo el viernes por la mañana, **después de la corrida de las 7:00** **[P]**.
2. **Código:** la prueba que falla primero; una rama por punto; `git diff` limpio. **Sin código:** el entregable con evidencia (captura sin datos de personas, tabla o lista).
3. **Nada de secretos** en pantalla, chat o commits; si se escapa uno, se avisa de inmediato.
4. **No se toca producción:** ni `/interno/*`, ni hPanel, ni la base real; los GET públicos, pocos y espaciados (~30 por minuto en toda la sala).
5. **Si algo es función nueva**, va a «Después». **Lo legal y la redacción de textos de producto** los decide Juan Pablo.

---

## 7. Qué queda al terminar

- La **lista de la noche** con su etiqueta, quién y cuándo (Hoy · Antes del summit · Después · No).
- Lo arreglado, en ramas listas para integrar.
- Un **cierre de una página**: qué quedó hecho, qué quedó a medias y qué no se verificó. Alimenta el siguiente handoff.

---

## 8. Lo que falta confirmar

| # | Qué | Quién |
| --- | --- | --- |
| 1 | Quién programa y quién no entre las otras 3 personas, y que **cada persona traiga sus sugerencias** (tarea previa de §5F) | Juan Pablo |
| 2 | **Dueño del producto:** quién es y qué decisiones le corresponden | Juan Pablo |
| 3 | **Fecha, formato y audiencia del GovTech Summit** | Juan Pablo |
| 4 | Si hay un **celular real** y un lector de pantalla para probar | Juan Pablo |
| 5 | La frase de «Descargas» (T-11) | Juan Pablo |
| 6 | Si el deploy es el viernes por la mañana o antes | Juan Pablo |
