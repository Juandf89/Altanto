# Hackathon de esta noche — dejar la beta lista para el GovTech Summit

**Jueves 29-oct-2026, 5:00 p. m. a 12:00 a. m.** · 5 personas · Operador Legislativo (congreso.datalexlab.com). Beta pública: **lunes 2-nov**. **GovTech Summit en Bogotá, martes 3 y miércoles 4 de noviembre de 2026** **[V]** (formato y audiencia **[?]**).

Método: [METODOLOGIA-AGIL-HACKATHON-Y-PAIR-2026-10-29.md](METODOLOGIA-AGIL-HACKATHON-Y-PAIR-2026-10-29.md) (backlog de oportunidades). Backlog de esta noche: [BACKLOG-OPORTUNIDADES-GOVTECH-2026-10-29.md](BACKLOG-OPORTUNIDADES-GOVTECH-2026-10-29.md). **Marcas:** **[V]** confirmado; **[P]** propuesta; **[?]** falta el dato.

---

## 1. Para qué es la noche

> **Revisar las sugerencias del equipo y los pendientes de la beta, decidir qué se hace y dejarla lista para mostrarla en el GovTech Summit.**

**«Lista para el summit»:** (1) se ve bien y **dice la verdad**; (2) funciona **sin sorpresas en una demo en vivo**, con plan B; (3) **lo que falta está dicho**. **Alcance congelado: no hay funciones nuevas.**

---

## 2. Quiénes **[V]**

| Quién | Qué hace |
| --- | --- |
| **Juan Pablo López Mejía** | **Facilita, decide y programa** (en pareja con David). Product Lead: **diseñó el producto pero no es su dueño**; autoriza push y deploy por la regla vigente. **El dueño del producto es Dara** **[V]**: lo que le corresponda a Dara se le consulta aparte |
| **David Balcázar** | **Programa (pareja con Juan Pablo) e integra:** deja `main` en orden; empuja solo con el «autorizado» de Juan Pablo |
| **Las otras 3 personas** | **No programan** **[V]**. Hacen la **revisión de producto**: recorrer la beta como usuario, verificar datos contra el portal, leer textos, **probar en el celular real**, escribir la guía de uso y preparar el plan B del summit. Cada una puede ser **navegante de producto** de la pareja que programa |

---

## 3. Agenda **[P]**

| Hora | Min. | Qué |
| --- | --- | --- |
| **5:00 – 5:30** | 30 | **Arranque.** Objetivo, roles, reglas. Cada persona presenta sus **sugerencias** (1 minuto cada una; la tarea previa está en el backlog, §3) |
| **5:30 – 6:30** | 60 | **Puntuar y decidir:** formular, puntuar (I, C, E) y poner etiqueta **Hoy · Antes del summit · Después · No** |
| 6:30 – 7:15 | 45 | **Cena** (sin computador) |
| **7:15 – 9:15** | 120 | **Hacer, ronda 1** (pulso a las 8:00: 5 minutos) |
| 9:15 – 9:30 | 15 | **Pausa** |
| **9:30 – 10:45** | 75 | **Hacer, ronda 2.** A las 10:15 no se empieza nada nuevo |
| **10:45 – 11:15** | 30 | **Integrar y comprobar** (David) |
| **11:15 – 11:45** | 30 | **Mostrar** (3 minutos por persona) y **retro** de 10 minutos |
| **11:45 – 12:00** | 15 | **Cierre de una página** |

Tiempo para **hacer**: 195 minutos (120 + 75).

---

## 4. Qué hay en el backlog (resumen)

El backlog trae **24 oportunidades ya formuladas y puntuadas** **[P]**; el grupo las re-puntúa. Resumen:

| Decisión sugerida | Cuántas | De qué tratan |
| --- | --- | --- |
| **Hoy** | 12 | Etapas que no inducen a error, agenda clara, etapa en «Pendiente enviar a sanción», Dependabot, **recorrer la demo**, **celular real y lector de pantalla**, ficha a 375 px, `/docs` sin jerga, **verificar datos contra el portal**, títulos de documentos de la Cámara, prueba del 429, autores |
| **Antes del summit** | 9 | **Cupo de consultas con IP compartida**, riesgo del token, respuestas de Hostinger, **plan B sin internet**, **guion adaptado al summit**, página de mano con QR, guía de uso, medios internacionales, alerta de «la corrida no ocurrió» |
| **Después** | 3 | Más hitos de la Cámara, `test:mariadb`, revisión de seguridad independiente |

Más las **sugerencias del equipo**, que se agregan a la tabla de §3 del backlog durante el arranque.

---

## 4b. Con quién se hace qué esta noche **[P]**

Programan **dos personas**, así que la noche tiene **una pareja que programa** y **tres que revisan**.

| Quién | Qué hace | Ejemplos del backlog |
| --- | --- | --- |
| **Juan Pablo + David** (pareja; uno conduce y el otro navega, se cambian cada 25 minutos) | Resuelven las oportunidades **con código**, de mayor a menor puntaje, y se revisan **entre sí** | O-08 (T-03), O-12 (T-08), O-09 (T-05), O-13 (T-09), O-05 (T-11); O-10 (T-06) si sobra. **Capacidad: 195 minutos**, es decir, unas 5 tareas pequeñas o medianas |
| **Las otras 3 personas** (tareas sin código, cada una con su entregable) | **Persona 1:** recorrer los casos del guion (O-01) y **verificar 15 proyectos contra el portal** (O-07). **Persona 2:** **probar en el celular real** (O-11) y, con VoiceOver o TalkBack, el recorrido Buscar → Detalle → Seguir → Mi seguimiento. **Persona 3:** revisar los textos de pantalla (O-02, O-03), escribir la **guía de uso** (O-04) y preparar el **plan B sin internet** (O-19) y la página de mano con QR (O-21) | Son las oportunidades «Sin código» del backlog |

**La pareja que programa también integra:** como Juan Pablo y David son los dos que escriben código, **ninguno fusiona su propia rama sin que el otro la haya leído**, y **las 3 personas de revisión comprueban en pantalla** que lo cambiado se ve bien y dice la verdad antes de pedir el push. Juan Pablo sigue autorizando cada push y deploy; David empuja cuando él lo autoriza por escrito.

**Qué hace Juan Pablo con tres sombreros** (facilita, decide, programa): las decisiones de producto se juntan en las **dos ventanas de 10 minutos** de las 6:50 y las 9:15, no durante la programación; el **cronómetro de 25 minutos** lo lleva el navegante de la pareja.

---

## 4c. Calendario hasta el summit **[V]** salvo lo marcado

| Día | Qué |
| --- | --- |
| **Jue 29-oct** | Hackathon (5 p. m. a 12 a. m.). Nada se despliega |
| **Vie 30-oct** | Último día hábil. Integración y, si Juan Pablo lo autoriza, **deploy por la mañana después de la corrida de las 7:00**. Comprobación: `/health`, `/v1/estado-datos` y la pestaña de vulnerabilidades |
| **Sáb 31 y dom 1** | Sin trabajo. **Congelamiento total del despliegue desde el domingo** **[P]** |
| **Lun 2-nov** | Festivo y apertura pública de la beta. **No hay corrida diaria** (la app se salta los festivos) |
| **Mar 3-nov** | **Summit, día 1.** La corrida de las **7:00** carga los datos que se verán ese día; se mira `estado-datos` antes de salir al evento (la comprobación del vigilante de GitHub es a las 8:00) |
| **Mié 4-nov** | **Summit, día 2.** Otra corrida a las 7:00 |

**Dos cosas que importan del calendario:** (1) la **última actualización antes del summit** es la del viernes 30 a las 7:00 **o**, si la del martes 3 funciona, la del martes 3; si la del martes fallara, los datos que se muestran son los del viernes. (2) El **cupo de consultas** (O-14) se sube **solo el 3 y 4 de noviembre** y se baja después.

---

## 5. Reglas de la noche

1. **No se despliega nada esta noche.** David puede empujar a `main` con el «autorizado» de Juan Pablo. El deploy lo decide Juan Pablo; recomiendo hacerlo el **viernes por la mañana, después de la corrida de las 7:00** **[P]**.
2. **Con código:** la prueba que falla primero, una rama por punto, `git diff` limpio. **Sin código:** el entregable con evidencia.
3. **Nada de secretos.** Si se escapa uno, se avisa de inmediato.
4. **No se toca producción:** ni `/interno/*`, ni hPanel, ni la base real. GET públicos, pocos (~30 por minuto en toda la sala).
5. **Función nueva = «Después».** Lo legal y la redacción de textos de producto los decide Juan Pablo.

---

## 6. Qué queda al terminar

- El **backlog con la etiqueta, quién y cuándo** de cada oportunidad.
- Lo arreglado, en ramas listas para integrar.
- El **cierre de una página** (modelo en la metodología, §7).

---

## 7. Lo que falta confirmar

| # | Qué | Quién |
| --- | --- | --- |
| 1 | ~~Quién programa~~ **Resuelto el 29-oct:** programan **Juan Pablo y David**, en pareja; las otras 3 personas no programan | — |
| 2 | ~~Dueño del producto~~ **Resuelto:** es **Dara**. Falta saber **qué decisiones le corresponden** a Dara (nombre «Altanto», textos legales, despliegue) **[?]** | Juan Pablo |
| 3 | ~~Fecha del summit~~ **Resuelto:** **3 y 4 de noviembre**. Faltan **formato y audiencia** (¿stand, escenario, panel?) **[?]** | Juan Pablo |
| 4 | ~~Celular real~~ **Resuelto:** **hay celular real**. Falta saber el modelo: un iPhone trae **VoiceOver** y un Android trae **TalkBack**, ambos lectores de pantalla listos para probar **[?]** | Juan Pablo |
| 5 | La frase de «Descargas» (O-05) y si el deploy es el viernes por la mañana | Juan Pablo |
| 6 | Si el tablero va en un **GitHub Project** (ya creado, sin cargar) o en el backlog | Juan Pablo |
