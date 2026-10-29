# Hackathon de esta noche — dejar la beta lista para el GovTech Summit

**Jueves 29-oct-2026, 5:00 p. m. a 12:00 a. m.** · 5 personas · Operador Legislativo (congreso.datalexlab.com). Beta pública: **lunes 2-nov**. **GovTech Summit en Bogotá, primera semana de noviembre** (fecha exacta y formato **[?]**).

Método: [METODOLOGIA-AGIL-HACKATHON-Y-PAIR-2026-10-29.md](METODOLOGIA-AGIL-HACKATHON-Y-PAIR-2026-10-29.md) (backlog de oportunidades). Backlog de esta noche: [BACKLOG-OPORTUNIDADES-GOVTECH-2026-10-29.md](BACKLOG-OPORTUNIDADES-GOVTECH-2026-10-29.md). **Marcas:** **[V]** confirmado; **[P]** propuesta; **[?]** falta el dato.

---

## 1. Para qué es la noche

> **Revisar las sugerencias del equipo y los pendientes de la beta, decidir qué se hace y dejarla lista para mostrarla en el GovTech Summit.**

**«Lista para el summit»:** (1) se ve bien y **dice la verdad**; (2) funciona **sin sorpresas en una demo en vivo**, con plan B; (3) **lo que falta está dicho**. **Alcance congelado: no hay funciones nuevas.**

---

## 2. Quiénes **[V]**

| Quién | Qué hace |
| --- | --- |
| **Juan Pablo López Mejía** | **Facilita y decide.** Product Lead: **diseñó el producto pero no es su dueño**; autoriza push y deploy por la regla vigente. El dueño del producto **[?]** es otra persona |
| **David Balcázar** | **Integra:** deja `main` en orden; empuja solo con el «autorizado» de Juan Pablo |
| **Las otras 3 personas** | **No todas programan.** Resuelven oportunidades; quien no programa hace revisión, redacción, pruebas en pantalla o trámites y puede ser navegante de producto de un programador. Quién programa: **[?]** |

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
| 1 | Quién programa y quién no entre las otras 3 personas | Juan Pablo |
| 2 | Quién es el **dueño del producto** y qué decisiones le corresponden | Juan Pablo |
| 3 | **Fecha, formato y audiencia del GovTech Summit** | Juan Pablo |
| 4 | Si hay **celular real** y lector de pantalla | Juan Pablo |
| 5 | La frase de «Descargas» (O-05) y si el deploy es el viernes por la mañana | Juan Pablo |
| 6 | Si el tablero va en un **GitHub Project** (ya creado, sin cargar) o en el backlog | Juan Pablo |
