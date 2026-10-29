# Metodología simple del hackathon — backlog de oportunidades

Operador Legislativo (congreso.datalexlab.com). Sirve para el **hackathon del 29-oct** y para las próximas sesiones de trabajo del equipo. **Versión simple del 29-oct-2026**, que sustituye a la versión larga con Scrum-lite, parejas y tablero de seis columnas. Plan de esta noche: [PLAN-HACKATHON-2026-10-29.md](PLAN-HACKATHON-2026-10-29.md). Backlog: [BACKLOG-OPORTUNIDADES-GOVTECH-2026-10-29.md](BACKLOG-OPORTUNIDADES-GOVTECH-2026-10-29.md).

---

## 1. La idea en cuatro líneas

1. **Trabajamos con oportunidades, no con tareas.** Una oportunidad dice *quién necesita qué y por qué*, con evidencia.
2. **Entre todos las puntuamos** por impacto, confianza y esfuerzo y decidimos: **Hoy · Antes del summit · Después · No**.
3. **Solo lo de «Hoy» se hace**, de la forma más pequeña que lo resuelva y con evidencia de que quedó.
4. **Lo que no se hace queda escrito**, con su motivo.

Sirve igual para quien programa y para quien no: **cada oportunidad se resuelve con código, con una revisión, con un texto o con una decisión.**

---

## 2. Los seis pasos

| Paso | Qué se hace | Quién | Tiempo en esta noche |
| --- | --- | --- | --- |
| **1. Recolectar** | Cada persona trae **1 a 3 sugerencias** de lo que vio al usar la beta; se suman a los pendientes que ya están en el backlog | Todos | Antes de las 5:00 y 30 min |
| **2. Formular** | Cada punto se escribe como oportunidad: *«[Quién] necesita [qué], porque [evidencia]»* | Todos | (incluido arriba) |
| **3. Puntuar** | En grupo, rápido: **I** impacto, **C** confianza y **E** esfuerzo, de 1 a 3. **Puntaje = I × C ÷ E** | Todos | 30 min |
| **4. Decidir** | **Hoy · Antes del summit · Después · No.** Lo de producto y lo legal lo decide Juan Pablo | Facilita Juan Pablo | 30 min |
| **5. Hacer** | Se resuelven los de «Hoy», de arriba hacia abajo por puntaje | Parejas o solos | 3 h 15 min |
| **6. Mostrar y cerrar** | 3 minutos por persona: qué se hizo y cómo se comprobó; lista final y cierre | Todos | 45 min |

---

## 3. Puntuar sin discutir mucho

| | 1 | 2 | 3 |
| --- | --- | --- | --- |
| **Impacto** (para quien usa o presenta la beta) | Poco | Medio | Mucho |
| **Confianza** | Una corazonada | Hay algo de evidencia | Está documentado o se vio |
| **Esfuerzo** | Menos de 30 min | Hasta 1 h 30 | Más de 1 h 30 |

**Regla de oro:** si dos personas puntúan distinto, se queda **la nota de quien tiene más evidencia**; si no hay evidencia, la de **menor confianza**. No se debate más de un minuto por punto.

**Regla del alcance congelado:** una oportunidad que exija una **función nueva** es **«Después»**, sin discusión. Esta fase es de corrección, calidad, pruebas, robustez y documentación.

---

## 4. Cómo se sabe que algo está «hecho»

| Tipo | Está hecho cuando… |
| --- | --- |
| **Con código** | La **prueba que fallaba ahora pasa**; las pruebas del servidor y de la web siguen en verde; el `git diff` está limpio; no hay secretos; y una segunda persona lo leyó |
| **Sin código** | Existe el **entregable** (documento, tabla o lista), con **evidencia** (captura sin datos de personas, el dato del portal junto al de la plataforma, o los pasos para repetirlo); **lo que no se pudo comprobar está escrito**; y una segunda persona lo leyó |
| **Decisión** | Quedó **escrita** (qué se decidió, quién y por qué) en el backlog |

---

## 5. Roles (solo tres)

| Rol | Quién esta noche | Qué hace |
| --- | --- | --- |
| **Facilita, decide y programa** | Juan Pablo López Mejía (Product Lead; **diseñó el producto pero no es su dueño**) | Modera la puntuación y decide lo de producto y lo legal; **programa en pareja con David**. **Autoriza cada push y deploy** por la regla vigente del proyecto |
| **Programa e integra** | David Balcázar | Programa en pareja con Juan Pablo, corre las pruebas y deja `main` en orden. **Empuja solo con el «autorizado» de Juan Pablo**. Quien escribe código no fusiona su propia rama sin que el otro la haya leído |
| **Revisan** | Las otras 3 personas (no programan) | Resuelven las oportunidades **sin código**: recorrido como usuario, verificación de datos, pruebas en el celular real, textos, guía de uso y plan B. Cada una puede ser **navegante de producto** de la pareja que programa |

El **dueño del producto es Dara** **[V]**: lo que le corresponda a Dara se le consulta aparte; qué decisiones le corresponden **[?]**. El equipo no decide por Dara.

---

## 6. Reglas de oro

1. **Nada se despliega durante la sesión.** Cambios en ramas; solo Juan Pablo autoriza push y deploy.
2. **Prueba primero** cuando hay código; **evidencia primero** cuando no lo hay.
3. **Nada de secretos** en pantalla, chat o commits. Si se escapa uno, se avisa de inmediato.
4. **No se toca producción:** ni `/interno/*`, ni hPanel, ni la base real. Los GET públicos, pocos y espaciados.
5. **Lo que no cabe se anota, no se arrastra:** cada punto termina con una etiqueta y, si es «Después» o «No», con su motivo.
6. **Se dice lo que no se verificó.**

---

## 7. Cierre de una página

Al terminar, se llena esto y alimenta el siguiente handoff:

```markdown
## Cierre — <fecha>
**Hecho** (con su evidencia): …
**A medias** (qué falta y dónde está): …
**Antes del summit** (quién y cuándo): …
**Después / No** (con el motivo): …
**No se verificó** (y por qué): …
**Decisiones de Juan Pablo que quedaron escritas:** …
```

---

## 8. Reuso en otras sesiones

El mismo método sirve para las sesiones de pair programming (la guía de arranque y el backlog técnico del 28-oct siguen vigentes para quien programa: [GUIA-ARRANQUE-PAIR-PROGRAMMING-2026-10-29.md](GUIA-ARRANQUE-PAIR-PROGRAMMING-2026-10-29.md) y [BACKLOG-PAIR-PROGRAMMING-2026-10-29.md](BACKLOG-PAIR-PROGRAMMING-2026-10-29.md)) y para la planificación de la segunda entrega de la beta: se recolecta, se formula, se puntúa, se decide y se muestra.
