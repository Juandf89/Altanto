# Informe: qué falta de la beta — 29-oct-2026

Operador Legislativo / «Altanto» (congreso.datalexlab.com). Preparado el **jueves 29-oct-2026** para el hackathon de esta noche y para dejar la beta lista para el **GovTech Summit** de Bogotá (**martes 3 y miércoles 4 de noviembre de 2026** **[V]**; formato y audiencia **[?]**). Apertura pública de la beta: **lunes 2-nov** (festivo). Último día hábil: **viernes 30-oct**.

**Marcas:** **[V]** comprobado hoy en producción, en el repositorio o en GitHub · **[D]** tomado de un documento del proyecto, no re-verificado hoy · **[S]** suposición del redactor · **[?]** dato que falta. **Los puntajes y las etiquetas «Hoy / Antes del summit / Después» son propuestas:** el grupo las decide esta noche ([backlog de oportunidades](BACKLOG-OPORTUNIDADES-GOVTECH-2026-10-29.md)). Las decisiones de producto y legales las toma Juan Pablo López Mejía (Product Lead; diseñó el producto pero no es su dueño; el **dueño del producto es Dara** **[V]**; qué decisiones le corresponden **[?]**).

---

## 0. Resumen ejecutivo

**Veredicto: la beta está lista para abrir y para mostrarse, con límites que hay que decir en voz alta.** Producción responde bien, los datos se actualizan solos cada mañana y las pruebas pasan. Lo que falta **no es construir funciones**: el alcance está congelado. Falta **decidir, comprobar con personas, cerrar pendientes de datos y de operación y preparar el summit**.

| Qué | Dato |
| --- | --- |
| **Producción** | `congreso.datalexlab.com` responde (`/health` ok); 726 proyectos (309 del Senado, 417 de la Cámara), legislatura 2026-2027 **[V]** |
| **Actualización diaria** | El cron de las 7:00 funcionó el 28 y el 29-oct; el vigilante de GitHub de las 8:00 (3 ejecuciones, todas exitosas) **[V]** |
| **Pruebas** | Servidor 216 y web 99 pasan **[V]** |
| **Lo que ya existe** | Búsqueda, ficha, línea de tiempo, seguimiento local, resumen diario, agenda de la Cámara (9 sesiones hoy), medios (2 de 10 activos), exportación con atribución, `/docs`, textos legales v1.0, rediseño «Altanto» **[V]** |

**Los siete puntos que más pesan antes del summit:**

1. **Nombre «Altanto»:** está en producción pero **no está validado legal ni comercialmente** (SRS OQ-18), y los textos legales publicados siguen diciendo «Operador Legislativo». Hay que decidir el nombre y alinear ambos **[V]**.
2. **Probar con personas:** celular real y lector de pantalla **no se han probado**; solo hay herramientas automáticas **[D]**. **Ya hay un celular real [V]**: se puede cerrar esta noche (un iPhone trae VoiceOver y un Android, TalkBack).
3. **Límite de 60 consultas por minuto por IP:** en una sala o un stand todos comparten una IP; se agota en la demo **[D]**.
4. **Respuestas de Hostinger** (copias, logs, CDN, acuerdo de datos): sin respuesta; los textos legales dependen de ellas **[D]**.
5. **Calidad del dato visible:** 82 % de los proyectos en «primer debate», 46 sin comisión, documentos de la Cámara con nombres de archivo, jerga interna en `/docs` **[V]**.
6. **Seguridad:** Dependabot desactivado en GitHub, sin protección de rama y el token de las tareas expuesto en capturas y sin rotar **[V/D]**.
7. **El summit mismo:** es el **3 y 4 de noviembre** **[V]**; faltan formato y audiencia, el guion está pensado para otra audiencia y no hay plan B sin internet **[?]**. **El lunes 2 es festivo y no hay corrida**: los datos del summit son los de la corrida del martes 3 a las 7:00.

---

## 1. Dónde estamos (estado verificado hoy)

### 1.1 Producción y datos **[V]**

| Dato | Valor |
| --- | --- |
| `/health` | `{"status":"ok","db":true,"cache":true}` |
| Última corrida | 29-oct, 7:00 de Bogotá: Senado «completada» (309), Cámara «completada» (417) |
| Proyectos | **726** (309 Senado, 417 Cámara) |
| Etapa | `primer_debate` **594 (82 %)** · `radicado` 95 · `segundo_debate` 20 · `aprobado_primer_debate` 12 · `archivado` 2 · `retirado` 1 · sin etapa 2 |
| Sin comisión | **46 (6,3 %)** |
| Resumen diario del 29-oct | 9 cambios y 3 sesiones nuevas |
| Agenda | 9 sesiones (solo la Cámara) |
| Medios | 10 en la lista, **2 activos** (El Espectador y Semana) |
| Pruebas | Servidor **216**, web **99** |
| Jerga interna en `/openapi.yaml` | **25 coincidencias** (códigos `D1x`, `RF-…`, `OQ-…`, «palanca», «redactor») |
| `robots.txt` | `Allow: /`, con `Disallow: /v1/` y `/interno/` (la beta es indexable) |

### 1.2 Repositorio y GitHub **[V]**

- `main` = `ff68ef4` (hackathon); `deploy` = `e934d27` (rediseño «Altanto»). Las ramas difieren solo en documentos.
- Un workflow («Verificar corrida diaria») con 3 ejecuciones exitosas y un secret de repositorio (`OL_TOKEN_TAREAS`).
- **Dependabot desactivado; sin política de seguridad; sin protección de rama en `main`.** No se pudo revisar la lista de colaboradores (GitHub pidió un código de verificación).
- Quedan 3 worktrees locales de agentes y sus ramas locales (restos; no están en GitHub).

---

## 2. Lo que ya se hizo desde el 16-oct (para no repetirlo)

| Área | Hecho |
| --- | --- |
| **Fuentes y datos** | Lectores reales del Senado y la Cámara (OL-102), detalle solo si cambió, número de Gaceta, regla de etapa que llega a proyectos ya cargados, lo que sale de trámite se actualiza una última vez, **agenda de la Cámara** con retiro de sesiones fantasma |
| **Operación** | Cron de hPanel corregido y verificado (la causa era un token pegado a la URL), vigilante en GitHub, `estado-tareas`, rastro de la tarea en el log y en `registro_evento`, corridas huérfanas, tope de 2 h de `enCurso` |
| **Seguridad** | H-1 (límite evadible) cerrado; revisión de código con 0 altos, 3 medios y 7 bajos, con correcciones aplicadas; vulnerabilidades de hPanel en 0 (26-oct); `.gitattributes` con LF |
| **Producto** | Rediseño «Altanto», accesibilidad automática (0 violaciones de axe-core), textos veraces (votaciones, comisión «No informada por el portal», agenda), exportación con atribución, `/docs` y `/openapi.yaml` |
| **Legal** | Textos legales v1.0 publicados (hosting en Massachusetts), atribución CC BY-SA en los términos |
| **Documentos** | SRS v0.6, plan v0.3, handoffs, guion de la demo, QA de producción, informes de seguridad, fuentes y accesibilidad |

---

## 3. Lo que falta, por área

Cada fila trae la **etiqueta sugerida** (Hoy · Antes del summit · Después), quién decide o hace y la evidencia. El código de la oportunidad (**O-xx**) remite al backlog.

### 3.1 Decisiones que están en manos de Juan Pablo (y del dueño del producto)

| # | Decisión | Por qué importa | Etiqueta |
| --- | --- | --- | --- |
| D-1 | **Nombre «Altanto»**: ¿se queda o se vuelve a «Operador Legislativo»? Alinear la web, los textos legales y la marca. Hoy el nombre visible y los textos no coinciden **[V]** | Un nombre sin validar en una vitrina pública; el texto legal habla de otro nombre | **Antes del summit** |
| D-2 | **El dueño del producto es Dara** **[V]**: ¿qué decisiones le corresponden a Dara (nombre «Altanto», textos legales, despliegue)? **[?]** | El proyecto asume que Juan Pablo decide y autoriza; hay que confirmar qué se lleva a Dara y cuándo | **Hoy** |
| D-3 | **Redacción de las etapas** («radicado», «primer debate»): 82 % en la misma etapa | Puede inducir a error | **Hoy** (O-02) |
| D-4 | **Frase de «Descargas»** de la API y quitar la jerga de `/docs` | La documentación pública habla en clave interna | **Hoy** (O-05) |
| D-5 | **Cupo de consultas en el summit:** subir `OL_LIMITE_GENERAL` y `OL_LIMITE_COSTOSO` solo ese día (variables de hPanel; requiere reiniciar) | Una sala comparte una IP | **Antes del summit** (O-14) |
| D-6 | **Lista de medios** (internacionales útiles en español) y encender El Tiempo, BBC y NYT si el abogado lo permite | Medios muestra contenido ajeno al Congreso y 77 % sin tema **[D]** | **Antes del summit** (O-06) |
| D-7 | **Riesgo asumido de las fuentes:** el raspado diario de la Cámara está en tensión con sus términos de uso; la exportación está habilitada por decisión del 26-oct | Ninguna fuente es «claramente permitida» **[D]** | Recordar; carta de confirmación opcional |
| D-8 | **Token de las tareas:** rotar o aceptar el riesgo de la exposición | Visible en dos capturas | **Antes del summit** (O-16) |
| D-9 | **Indexación:** hoy `robots.txt` permite indexar. ¿Se quiere en la beta? | Decidido por defecto, no por elección | **Antes del summit** |
| D-10 | **Formato y audiencia del summit** (la fecha es el 3 y 4 de noviembre **[V]**) | Define el guion y el plan B | **Hoy** |

### 3.2 Producto y contenido

| Punto | Estado | Etiqueta |
| --- | --- | --- |
| **Guion de la demo** adaptado al summit: el actual es para una reunión con un operador legislativo; trae 4 casos y un checklist **[D]** | Falta adaptarlo a la audiencia | **Antes del summit** (O-20) |
| **Plan B sin internet:** capturas o video de los casos del guion **[S]** | No existe | **Antes del summit** (O-19) |
| **Guía de uso de una página** (qué es cada etapa, «capturado el…», qué pasa con un 429) | No existe | **Antes del summit** (O-04) |
| **Agenda:** la Cámara sí, el Senado **no tiene fuente fiable** (solo PDF con `pdfjs-dist`, sin probar en el hosting) **[D]**; la pantalla ya lo dice | Decir en voz alta que cubre solo la Cámara; el lector del Senado queda para después | **Hoy** (revisar texto, O-03) |
| **Medios:** 2 de 10 activos; 193 de 252 titulares sin tema; contenido ajeno al Congreso **[D]** | Mejor no navegar la lista en la demo | **Antes del summit** |
| **Votaciones:** no se extraen («Todavía no mostramos votaciones.») **[V/D]** | Límite declarado | **Después** |
| **Búsqueda:** solo títulos (la caja dice «Palabras del título») **[V/D]** | Declarado | **Después** (texto completo es función nueva) |
| **Sin cuentas ni avisos:** «Seguir» vive en el navegador **[D]** | Declarado en la demo | **Después** |
| **Modo oscuro:** no se hizo **[D]** | Alcance | **Después** |
| **Segunda entrega** (clasificador temático, impacto, brief y ficha, otras fuentes): Olas 2 y 3, sin fecha **[D]** | Decir que viene después | **Después** |

### 3.3 Calidad del dato

| Punto | Evidencia | Etiqueta |
| --- | --- | --- |
| **T-03:** Senado «Pendiente enviar a sanción» sin etapa (111/26) | Backlog | **Hoy** (O-08) |
| **T-05:** documentos de la Cámara: título = nombre del archivo, tipo `texto_radicado` en todos, entradas basura («index.xhtml», «Publicación») | QA H-07 **[D]** | **Hoy** (O-09) |
| **T-06:** autores con punto final o «Dr.» | QA H-15 | **Hoy si sobra** (O-10) |
| **Verificar datos contra el portal** con una muestra de 15 proyectos | Ya hubo diferencias (073/26, 111/26) | **Hoy** (O-07) |
| **46 proyectos sin comisión** (6,3 %); en la Cámara 29 estaban en «primer debate» sin comisión; no sabemos si el portal no la da o el lector no la lee **[S]** | Hoy 46; el handoff del 26-oct decía 19 | **Hoy** (verificar) |
| **Hitos de la Cámara:** un solo hito por proyecto (el portal no los publica) **[D]** | Límite de la fuente | **Después** (O-22) |
| **Títulos en MAYÚSCULAS** (Senado) y con ruido o errores del portal **[D]** | No se corrigen: inventaría texto de una fuente oficial | **No** |
| **`numeroCruzado`** vacío; **actos legislativos del Senado**: 0 de 22 en la base **[D]** | Función nueva / fuente nueva | **Después** |
| **`gacetaFecha`** vacía y Gaceta de la Cámara sin número **[D]** | Requiere la Imprenta Nacional como fuente | **Después** |
| **Enlaces genéricos**: «ver en el portal oficial» del Senado va a la portada; las Gacetas a la página general de la Imprenta **[D]** | Límite de la fuente | Decirlo |

### 3.4 Experiencia y accesibilidad

| Punto | Estado | Etiqueta |
| --- | --- | --- |
| **Celular real y lector de pantalla (VoiceOver o TalkBack, y NVDA si hay computador):** nunca probados **[D]**; solo axe-core (0 violaciones en 10 a 14 rutas). **Hay celular real [V]** | La brecha de la lista de salida; **no la puede cerrar una herramienta**; la cierra una persona del equipo esta noche | **Hoy** (O-11) |
| **T-08:** ficha de la Cámara a 375 px con nombres largos de documento (desborde de 45 px en QA) **[D]** | Posiblemente ya mitigado por el rediseño; comprobar | **Hoy** (O-12) |
| **T-09:** prueba de la ficha ante un 429 de `/documentos` **[D]** | Falta la prueba | **Hoy** (O-13) |
| **Landmark de búsqueda en `/`** (informe de accesibilidad) **[D]** | Rediseño; mejor después | **Después** |
| **Declaración de accesibilidad** en los textos legales: no existe **[D]** | Si se quiere declarar un nivel, hay que decidirlo con el texto en la mano | **Después** |

### 3.5 Legal y cumplimiento

| Punto | Estado | Etiqueta |
| --- | --- | --- |
| **Revisión del abogado del 28-oct** (textos legales y condiciones de uso de los medios): **no tengo el resultado** **[?]** | Confirmar que el texto publicado quedó aprobado | **Hoy** |
| **Respuestas de Hostinger:** país del centro de datos (confirmado: Massachusetts), **CDN**, **retención de copias y logs**, **acuerdo de tratamiento de datos** **[D]** | Siguen abiertas; el texto legal las dice en términos generales | **Antes del summit** (O-18) |
| **Alineación del nombre** entre la web («Altanto») y los textos legales («Operador Legislativo») **[V]** | Ver D-1 | **Antes del summit** |
| **Atribución dentro del JSON de exportación** (hoy solo en la cabecera `X-Atribucion`) **[D]** | Lo ve el abogado | **Después** |
| **Plazos de la Ley 1581** (10 y 15 días hábiles) citados de memoria; **lista de la SIC** no citada por falta de verificación **[D]** | Confirmar con el texto oficial | **Antes del summit** |
| **Retención de `registro_evento`** (RS-07) y **anonimización de IP** no comprobable en producción antes del 15-nov **[D]** | Decisión con el abogado | **Después** |
| **Derechos de autor** de ponencias y documentos de la Gaceta: no analizado **[D]** | No se guardan copias; solo enlaces | **Después** |

### 3.6 Seguridad

| Punto | Estado | Etiqueta |
| --- | --- | --- |
| **Dependabot desactivado** en GitHub **[V]** | Un clic en Settings → Security; lo autoriza Juan Pablo | **Hoy** (O-15) |
| **Sin protección de rama en `main` y sin `SECURITY.md`** **[V]** | Con un equipo de 5, conviene al menos exigir pruebas verdes | **Después** (o antes si entra un pair) |
| **Token de las tareas expuesto** en dos capturas; decisión del 27-oct de no rotarlo **[D]** | Debe ser idéntico en hPanel, en el cron y en el secret de GitHub | **Antes del summit** (O-16) |
| **Revisión de seguridad independiente y humana** (RNF-SEG-02): la de la semana la hicieron asistentes **[D]** | No sustituye a la independiente | **Después** |
| **Vulnerabilidades de hPanel tras el último deploy:** no re-verificado hoy **[?]** | La última lectura (26-oct) fue 0 | **Hoy** (mirar) |
| **RS pendientes:** IPv6 por /64, 4xx de Express, exportación con memoria alta si crece, `redirect: "manual"` **[D]** | Riesgo bajo en la beta | **Después** |
| **Colaboradores y accesos de GitHub:** no revisados (pidió código) **[?]** | Los revisa Juan Pablo | **Antes del summit** |

### 3.7 Operación

| Punto | Estado | Etiqueta |
| --- | --- | --- |
| **Monitor externo** sobre `/v1/estado-datos` (alerta si no hay corrida en ~26 h) **[D]** | No existe; el vigilante de GitHub cubre el día hábil | **Antes del summit** (O-17) |
| **Canal de la alerta interna** (`OL_ALERTA_WEBHOOK_URL`) y deduplicación **[D]** | Sin definir; hoy solo va al log | **Antes del summit** |
| **Copias de seguridad:** solo las del plan, con retención y restauración sin verificar **[D]** | Depende de Hostinger | **Antes del summit** |
| **`npm run test:mariadb`** con las pruebas nuevas **[D]** | Parcialmente validado el 28-oct (commit `8dd301a`); falta una corrida completa de la base de prueba | **Después** |
| **Dominio:** la app sirve `congreso.datalexlab.com` y su dominio temporal; la migración a un sitio de datalexlab se descartó el 28-oct **[D]** | Segundo origen público con su propio cupo | **Aceptado** |
| **Despliegue:** manual con `git push origin main:deploy`; no hay CI que corra las pruebas **[D]** | Riesgo de error humano | **Después** |
| **Congelamiento antes del summit** y comprobación el día anterior (`/health`, `estado-datos`, vulnerabilidades, la corrida de las 7:00) **[S]** | Falta fijar la fecha | **Antes del summit** |

### 3.8 Documentación y gestión

| Punto | Estado | Etiqueta |
| --- | --- | --- |
| **SRS v0.6 y plan v0.3:** no reestiman horas y capacidad (H-14); el Anexo C y la trazabilidad siguen como en la v0.5 **[D]** | Declarado en los documentos | **Después** |
| **`LEEME_indice.md`, `web/README.md` y `web/CLAUDE.md`:** desactualizados (VPS, Python, Caddy) **[D]** | Confunden a quien llega nuevo | **Antes del summit** si entra gente nueva |
| **Handoff del 29-oct:** el último handoff del 26-oct no recoge el trabajo del 27 al 29 **[V]** | Falta escribirlo | **Hoy** (al cierre) |
| **Worktrees y ramas locales de agentes** **[V]** | Limpiarlas | **Después** |

### 3.9 Específico del GovTech Summit

| Punto | Estado | Etiqueta |
| --- | --- | --- |
| **Formato y audiencia** (¿stand, escenario, panel?) | **[?]**; la fecha es el **3 y 4 de noviembre** **[V]** | **Hoy** |
| **Conexión en el lugar:** Wi-Fi inestable; plan B con capturas o video | No existe | **Antes del summit** |
| **Un solo presentador** y datos públicos solo de lectura; **no capturar números nuevos en vivo** (hace solicitudes reales a los portales) **[D]** | Regla de la demo | Regla |
| **Material de mano:** dirección y QR | No existe | **Antes del summit** (O-21) |
| **Mensajes clave** (una página) **[D]** | Están en el guion; falta adaptarlos | **Antes del summit** |
| **Preguntas probables** (cobertura, licencias, actualización, seguridad) **[D]** | Están en el guion §6; revisar con el nombre y la audiencia | **Antes del summit** |

---

## 4. Calendario propuesto **[S]**

| Día | Qué |
| --- | --- |
| **Jue 29-oct, 5 p. m. – 12 a. m.** | Hackathon: puntuar y decidir el backlog; hacer los de «Hoy». Nada se despliega |
| **Vie 30-oct** | Último día hábil. Integración (David) y, si Juan Pablo lo autoriza, **deploy por la mañana después de la corrida de las 7:00**; comprobación de `/health`, `estado-datos` y vulnerabilidades |
| **Sáb 31 – dom 1** | Sin trabajo programado |
| **Lun 2-nov** | Festivo; apertura pública de la beta |
| **Mar 3 y mié 4-nov** | **GovTech Summit [V].** Congelamiento total del despliegue desde el domingo 1; la corrida de las 7:00 de cada día carga los datos que se muestran; el lunes 2 (festivo) no hay corrida; se mira `estado-datos` antes de salir al evento; plan B listo |
| **Después del summit** | Retro; planificar la segunda entrega con el mismo backlog de oportunidades |

---

## 5. Riesgos principales

| Riesgo | Prob. | Efecto | Mitigación |
| --- | --- | --- | --- |
| Se agota el cupo de 60 consultas por minuto en la sala | Alta | Alto en la demo | D-5 (subir el límite ese día) y un solo presentador |
| Falla la conexión del lugar | Media | Alto | Plan B con capturas y video |
| El nombre «Altanto» se rechaza o choca con otro (legal o comercial) | Media | Alto | D-1 antes del evento |
| Un dato visible está mal y alguien lo nota | Media | Medio | Verificación contra el portal (O-07); casos del guion revisados el día anterior |
| Un fallo de la corrida diaria pasa desapercibido | Baja | Medio | Vigilante de GitHub y monitor externo |
| Quien presenta es preguntado por licencias o por qué no hay cuentas | Alta | Medio | «Lo que es y lo que no es» del guion (§4) y las preguntas probables (§6) |
| Un despliegue de último momento rompe algo | Baja | Alto | Congelamiento y comprobación el día anterior |
| La Cámara reclama por el raspado | Baja | Medio | Riesgo asumido y documentado; carta de confirmación opcional |

---

## 6. Lo que NO se hace antes del summit

Para no prometer ni distraerse: funciones nuevas (cuentas, alertas, texto completo, votaciones, clasificador, impacto, brief), agenda del Senado por PDF, normalización de `numeroCruzado`, cambio del esquema, reescritura de títulos del portal, modo oscuro, y la revisión de seguridad independiente humana (salvo que Juan Pablo la priorice).

---

## 7. Qué no verifiqué

- El **resultado de la revisión del abogado** (28-oct), las **respuestas de Hostinger** y la **lista de colaboradores** de GitHub.
- La pestaña de **vulnerabilidades de hPanel** tras el último despliegue (la última lectura fue 0 el 26-oct).
- Cómo se ve la beta en **dispositivos reales** y con lector de pantalla.
- La **fecha, el formato y la audiencia** del summit.
- Los puntajes de oportunidad son una propuesta: dependen de la sesión de esta noche.

**Fuentes de este informe:** estado de producción y GitHub del 29-oct; `PLAN-DESARROLLO-BETA-OPERADOR-LEGISLATIVO-v0.3.md`; `QA-BETA-PRODUCCION-2026-10-27.md`; `GUION-DEMO-BETA-2026-10-29.md`; `BACKLOG-PAIR-PROGRAMMING-2026-10-29.md`; `BACKLOG-OPORTUNIDADES-GOVTECH-2026-10-29.md`; `REVISION-ACCESIBILIDAD`, `REVISION-SEGURIDAD-CODIGO` y `FUENTES-CONDICIONES-DE-USO` del 26-oct; `DISENO-ALTANTO-2026-10-28.md`; `AGENDA-FUENTE-CAMARA` y `AGENDA-FUENTE-SENADO` del 28-oct; `INFORME-CRON-CORRIDA-DIARIA-2026-10-27.md`; `HANDOFF-OPERADOR-LEGISLATIVO-2026-10-26.md`.
