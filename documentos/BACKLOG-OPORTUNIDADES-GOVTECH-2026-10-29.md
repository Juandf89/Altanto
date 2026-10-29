# Backlog de oportunidades — beta lista para el GovTech Summit

Operador Legislativo (congreso.datalexlab.com) · hackathon del **jueves 29-oct-2026, 5 p. m. a 12 a. m.** · GovTech Summit en Bogotá, **martes 3 y miércoles 4 de noviembre de 2026** (formato y audiencia **[?]**). Cómo se usa: [METODOLOGIA-AGIL-HACKATHON-Y-PAIR-2026-10-29.md](METODOLOGIA-AGIL-HACKATHON-Y-PAIR-2026-10-29.md) y [PLAN-HACKATHON-2026-10-29.md](PLAN-HACKATHON-2026-10-29.md).

**Marcas:** **[P]** propuesta del redactor: el grupo la **re-puntúa y decide** en la sesión; **[?]** dato que falta. Las decisiones de producto y legales son de Juan Pablo López Mejía (Product Lead; diseñó el producto pero no es su dueño; **el dueño del producto es Dara**).

---

## 1. Cómo leer la tabla

Una **oportunidad** dice **quién necesita qué y por qué**, con **evidencia**. No es una tarea técnica: la tarea sale después, solo para las que se hacen hoy.

| Columna | Qué es |
| --- | --- |
| **I · Impacto** | 1 poco · 2 medio · 3 mucho, **para quien usa o presenta la beta en el summit** |
| **C · Confianza** | 1 es una corazonada · 2 hay algo de evidencia · 3 está documentado o se vio |
| **E · Esfuerzo** | 1 menos de 30 min · 2 hasta 1 h 30 · 3 más de 1 h 30 |
| **Puntaje** | **I × C ÷ E** (más alto, antes) |
| **Decisión** | **Hoy** · **Antes del summit** · **Después** · **No** |
| **Código** | **Sí** necesita código · **No** (revisión, redacción, prueba, trámite) |

**Regla del alcance congelado:** si una oportunidad exige una **función nueva**, su decisión es **Después**, sin discutir.

---

## 2. Backlog **[P]** (ordenado por puntaje dentro de cada decisión sugerida)

### Sugeridas para **hoy**

| ID | Oportunidad (quién necesita qué, porque…) | Evidencia | I | C | E | Puntaje | Código |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **O-02** | Quien lee una ficha necesita **entender la etapa** del proyecto, porque «radicado» y «primer debate» casi no distinguen y pueden inducir a error | Informe de accesibilidad §7; 83 % de los proyectos en `primer_debate` | 3 | 2 | 1 | **6,0** | No (decide Juan Pablo) |
| **O-03** | Quien abre **Agenda** necesita saber **qué cubre** (la Cámara sí, el Senado no), porque una pantalla vacía parece un error | Agenda: la Cámara tiene fuente, el Senado solo PDF | 2 | 3 | 1 | **6,0** | No (revisar el texto) |
| **O-08** | Quien consulta un proyecto del Senado en **«Pendiente enviar a sanción»** necesita ver su etapa, porque hoy no tiene (111/26) | Backlog **T-03** | 2 | 3 | 1 | **6,0** | Sí |
| **O-15** | El equipo necesita **enterarse de dependencias vulnerables**, porque Dependabot está desactivado en GitHub | Revisión de GitHub del 29-oct | 2 | 3 | 1 | **6,0** | No (autoriza Juan Pablo) |
| **O-01** | Quien presenta necesita que **los casos del guion funcionen sin sorpresas**, porque se ve en vivo | Guion de la demo | 3 | 3 | 2 | **4,5** | No |
| **O-11** | Quien usa **celular o lector de pantalla** necesita poder recorrer Buscar → Detalle → Seguir, porque nadie lo ha comprobado con dispositivos reales | Informe de accesibilidad §4 | 3 | 3 | 2 | **4,5** | No |
| **O-12** | Quien abre una ficha en el **celular (375 px)** necesita que los nombres largos de documento no rompan la pantalla | Backlog **T-08** | 2 | 2 | 1 | **4,0** | Sí |
| **O-05** | Quien consume la **API pública** necesita una descripción sin jerga interna y con una frase clara de «Descargas» | Backlog **T-11** | 2 | 3 | 2 | **3,0** | Parcial |
| **O-07** | Quien confía en un dato necesita que **coincida con el portal oficial**, porque ya hubo diferencias (073/26, 111/26) | Backlog H-04, H-05 | 3 | 2 | 2 | **3,0** | No |
| **O-09** | Quien abre los documentos de un proyecto de la Cámara necesita **títulos legibles** y sin entradas basura | Backlog **T-05** | 2 | 3 | 2 | **3,0** | Sí |
| **O-13** | El equipo necesita saber que la ficha **se comporta bien cuando llega un 429** de `/documentos` | Backlog **T-09** | 1 | 2 | 1 | **2,0** | Sí (prueba) |
| **O-10** | Quien lee los autores necesita nombres **sin punto final ni «Dr.»** | Backlog **T-06** | 1 | 3 | 2 | **1,5** | Sí |

### Sugeridas para **antes del summit**

| ID | Oportunidad | Evidencia | I | C | E | Puntaje | Código |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **O-14** | Quien presenta en el summit necesita que **no se agote el cupo** de 60 consultas por minuto, porque todo el stand comparte una IP | Guion de la demo, G-17 | 3 | 3 | 1 | **9,0** | No (variable de hPanel; decide Juan Pablo) |
| **O-16** | El proyecto necesita **cerrar el riesgo del token** de las tareas, que quedó visible en capturas y no se rotó | Informe del cron | 2 | 3 | 1 | **6,0** | No (decide Juan Pablo) |
| **O-18** | Los textos legales necesitan las **respuestas de Hostinger** (copias, logs, CDN, acuerdo de datos) | Handoffs del 26-oct | 2 | 3 | 1 | **6,0** | No |
| **O-19** | Quien presenta necesita un **plan B sin internet** (capturas o video de los casos del guion) | Propuesta | 3 | 3 | 2 | **4,5** | No |
| **O-20** | Quien presenta necesita un **guion adaptado a la audiencia del summit** (el actual es para una reunión con un operador legislativo) | Guion de la demo | 3 | 3 | 2 | **4,5** | No |
| **O-21** | Quien visita el stand necesita una **página de mano con la dirección y un QR** | Propuesta | 1 | 3 | 1 | **3,0** | No |
| **O-04** | Quien llega a la beta por primera vez necesita una **guía de una página** (qué es cada etapa, qué es «capturado el…», qué pasa con un 429) | Propuesta | 2 | 2 | 2 | **2,0** | No |
| **O-06** | Quien mira **Medios** necesita una lista de medios internacionales útil en español (Yahoo Japón y Globo no sirven) y que El Tiempo, BBC y NYT se enciendan tras el abogado | Handoff del 20-oct | 1 | 2 | 1 | **2,0** | No (decide Juan Pablo) |
| **O-17** | El equipo necesita **enterarse si la corrida diaria no ocurre** (monitor externo sobre `/v1/estado-datos`) | Informe de calidad del 26-oct | 2 | 2 | 2 | **2,0** | No |

### Sugeridas para **después**

| ID | Oportunidad | Por qué después | I | C | E | Puntaje |
| --- | --- | --- | --- | --- | --- | --- |
| **O-22** | Más hitos de la Cámara, comisión de la Cámara y `numeroCruzado` | Límite de la fuente o función nueva (backlog §8) | 2 | 3 | 3 | **2,0** |
| **O-24** | Correr `npm run test:mariadb` con las pruebas nuevas | Exige credenciales de la base de prueba | 1 | 3 | 2 | **1,5** |
| **O-23** | Revisión de seguridad **independiente y humana** del código | Necesita otra persona y más tiempo | 2 | 2 | 3 | **1,3** |

---

## 3. Sugerencias del equipo (se llenan en la sesión)

**Tarea previa de 5 minutos por persona, antes de las 5:00 p. m.:** abre la beta, busca un proyecto que te interese, síguelo y mira «Estado de los datos». Escribe **1 a 3 oportunidades** con la forma *«[Quién] necesita [qué], porque [evidencia]»*. **No hace falta ser programador.**

| ID | Oportunidad (quién necesita qué, porque…) | Quién la trajo | I | C | E | Puntaje | Decisión |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S-01 | | | | | | | |
| S-02 | | | | | | | |
| S-03 | | | | | | | |
| S-04 | | | | | | | |
| S-05 | | | | | | | |
| S-06 | | | | | | | |

---

## 4. Para cada oportunidad que se hace «hoy»

Antes de empezar se escribe **una línea**, no una tarea larga:

| Campo | Ejemplo (O-08) |
| --- | --- |
| **Lo más pequeño que resuelve la oportunidad** | Una regla en `senado.yaml` para «Pendiente enviar a sanción» |
| **Cómo sabremos que quedó** | Una prueba que falla hoy y pasa después; 111/26 muestra `aprobado_plenaria` |
| **Quién y con quién** | Programador + navegante de producto |
| **Qué toca en producción** | Solo cambia al desplegar; el resumen diario anunciará el cambio de etapa como corrección |

---

## 5. Lo que falta confirmar **[?]**

| # | Qué | Quién |
| --- | --- | --- |
| 1 | **Formato y audiencia** del GovTech Summit (la fecha ya está: **3 y 4 de noviembre**) | Juan Pablo |
| 2 | ~~Quién programa~~ **Resuelto:** Juan Pablo y David; las otras 3 personas hacen las oportunidades «Sin código» | — |
| 3 | **Qué decisiones le corresponden a Dara**, dueño del producto (nombre «Altanto», textos legales, despliegue) | Juan Pablo |
| 4 | ~~Celular real~~ **Resuelto:** hay. Falta el modelo (VoiceOver en iPhone, TalkBack en Android) para O-11 | Juan Pablo |
| 5 | Si el tablero va en GitHub Project o en este documento | Juan Pablo |
