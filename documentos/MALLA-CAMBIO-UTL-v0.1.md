# Malla de preguntas del cambio — Operador Legislativo

**Pivote a miembros de UTL, salida en noviembre y Anotador · Versión 0.1 BORRADOR · 7 de octubre de 2026**

Origen: comentarios y texto insertado en SRS-OPERADOR-LEGISLATIVO-v0.1.docx. El SRS sigue en v0.1; estos cambios no se han aplicado hasta tu respuesta.


## 1. Qué cambió y cómo lo leí

Esta malla nace de los comentarios que dejaste en el archivo SRS-OPERADOR-LEGISLATIVO-v0.1.docx (2 comentarios y 1 texto insertado, todos del 7 de octubre de 2026). No hay otras modificaciones: comparé el contenido de tu archivo con el original y la única diferencia de texto es el párrafo del Anotador. **El SRS sigue en v0.1; no apliqué estos cambios.** Esta malla recoge lo que hay que decidir antes de reescribirlo.

| N.º | Tu cambio | Cómo lo interpreté | Qué falta confirmar |
| --- | --- | --- | --- |
| C-1 | Comentario en la tabla 2.3: “La relación no es BTG, el alcance de este proyecto inicialmente es para miembros de UTL, que cumplen roles en la operación legislativa, no para trabajo directo con el Congreso de Colombia.” | Leí “BTG” como B2G (venta al gobierno). Los usuarios iniciales son miembros de las Unidades de Trabajo Legislativo de los congresistas. Las Corporaciones dejan de ser cliente, interlocutor y firmante del UAT. | Quién paga, la unidad de cuenta y los roles (NG-01 a NG-05). |
| C-2 | Comentario en CON-13 (plazo de 6 meses): “vamos a trabajar con más intensidad, queremos pivotear en aproximadamente un mes y salir a mercado en noviembre.” | El plazo pasa de octubre 2026 – marzo 2027 a una salida en noviembre de 2026, con el mismo equipo trabajando más horas. El pivote hacia UTL se ejecutaría en cerca de un mes. | Fecha exacta, tipo de salida y equipo (PZ-01, PZ-02). |
| C-3 | Texto nuevo en 2.2: función “Anotador”, con vista de anotaciones por proyecto de ley o acto legislativo, complemento de la ficha técnica, de escritura libre por el operador legislativo, que no limita el flujo de los demás módulos. | Quinta función de producto. Corregí en mi lectura “artecfto” por “artefacto”. Amplía el objeto de trabajo a actos legislativos, que el SRS v0.1 no menciona. | Privacidad, formato, ancla y alcance sobre actos legislativos (AN-01 a AN-12). |


## 2. Ya respondido por tus comentarios

| ID | Pregunta | Respuesta según tus comentarios | Evidencia | Estado |
| --- | --- | --- | --- | --- |
| R-01 | ¿La relación comercial es con la Cámara y el Senado (B2G)? | No. | Comentario 0, tabla 2.3 | 🟢 |
| R-02 | ¿Quiénes son los usuarios iniciales? | Miembros de UTL que cumplen roles en la operación legislativa. | Comentario 0, tabla 2.3 | 🟢 |
| R-03 | ¿El producto se usa para trabajar directamente con el Congreso? | No; el alcance inicial es otro (“inicialmente”). | Comentario 0, tabla 2.3 | 🟢 |
| R-04 | ¿Cuándo sale al mercado? | En noviembre de 2026, con pivote en cerca de un mes. | Comentario 1, CON-13 | 🟢 |
| R-05 | ¿Qué objetos se anotan? | Proyectos de ley y actos legislativos, con vista por proyecto. | Texto nuevo, 2.2 | 🟢 |
| R-06 | ¿Quién escribe las anotaciones y cómo? | El operador legislativo, de forma libre. | Texto nuevo, 2.2 | 🟢 |
| R-07 | ¿El Anotador condiciona los demás módulos? | No. | Texto nuevo, 2.2 | 🟢 |


## 3. Base normativa verificada para esta malla

| Tema | Qué dice la norma | Fuente consultada |
| --- | --- | --- |
| UTL | Cada congresista cuenta con una Unidad de Trabajo Legislativo de no más de 10 empleados y/o contratistas, postulados por el congresista; los cargos son de libre nombramiento y remoción o se vinculan por contrato, y los asesores pueden ir por prestación de servicios (Ley 5/1992, art. 388, modificado por la Ley 186/1995). El texto consultado fija un tope de costo mensual de 50 SMMLV y señala que un aparte fue declarado inexequible sin identificarlo: **verificar la vigencia del artículo antes de citarlo en un documento formal.** | Ley 186 de 1995 (texto en DMS Jurídica); Concepto DAFP 182101 de 2021 |
| Naturaleza del vínculo | Según el concepto DAFP, que cita jurisprudencia del Consejo de Estado, el personal de las UTL apoya la labor del congresista, está subordinado a él y no ejerce autoridad civil, política ni administrativa. | Concepto DAFP 182101 de 2021 |
| Actos legislativos | Pueden presentarlos el Gobierno, diez congresistas, el 20 % de los concejales o diputados y ciudadanos en número equivalente al 5 % del censo electoral. El trámite se surte en dos períodos ordinarios y consecutivos (art. 375 CP). | Constitución Política, art. 375 |
| Períodos de sesiones | Primer período: 20 de julio a 16 de diciembre. Segundo período: 16 de febrero a 20 de junio (16 de marzo a 20 de junio en años de elecciones al Congreso). Art. 138 CP, modificado por el Acto Legislativo 02 de 2023. | Acto Legislativo 02 de 2023 |
| Datos personales | La orientación política es dato sensible (Ley 1581/2012, art. 5); la transmisión internacional tiene reglas propias (art. 26). Verificadas en la revisión anterior del SRS (sección 4). | SRS v0.1, sección 4 |

La Ley 1952 de 2019 (LG-04) se cita solo como punto de partida de una verificación jurídica; no revisé en línea su aplicación a empleados y contratistas de UTL.


## 4. Cómo leer la malla

| Estado | Criterio |
| --- | --- |
| 🟢 | Respondida por tus comentarios (sección 2). |
| 🟡 | Hay un indicio o una decisión previa, pero falta decidir o confirmar mi interpretación. |
| 🔴 | Sin respuesta; bloquea el diseño, la estimación o la salida. |

**Antes de:** Planear = antes de replanificar alcance y cronograma; Construir = antes de diseñar o desarrollar la función; Lanzar = antes de la salida a mercado. Las opciones entre paréntesis sirven para responder rápido; no son recomendaciones ni respuestas por defecto. Responde por número de pregunta.

**Total: 46 preguntas en 6 dimensiones** (🔴 26 y 🟡 20; las 7 ya respondidas están en la sección 2). Por momento: 17 para Planear, 22 para Construir y 7 para Lanzar.

**Si solo alcanza el tiempo para algunas, estas 10 desbloquean el replanteo:** NG-01, NG-02, US-02, US-03, PZ-01, PZ-02, PZ-03, PZ-05, AN-02, LG-02.


## 5. Preguntas por dimensión


### A. Cliente y modelo de negocio

| ID | Pregunta | Afecta en el SRS | Responde | Antes de | Estado |
| --- | --- | --- | --- | --- | --- |
| NG-01 | ¿Quién paga? (a) el miembro de la UTL a título personal; (b) el congresista con recursos propios; (c) un partido, bancada, fundación o gremio que contrata licencias para varios usuarios; (d) la Corporación con recursos públicos (sería de nuevo una venta al Estado y entraría el estatuto de contratación); (e) nadie al inicio (piloto gratuito). | H-02, OQ-01, RF-AUT-05, RNF-PRIV-01 | Product Lead | Planear | 🔴 |
| NG-02 | ¿Qué se vende y cuál es el gancho de la salida? Hoy el miembro de la UTL hace seguimiento con gacetas, portales y mensajes; ¿qué tarea concreta le quita el producto en noviembre: seguimiento con alertas, ficha técnica, búsqueda, Anotador u otra? | Sección 2.2 (4 módulos), PZ-03 | Product Lead | Planear | 🔴 |
| NG-03 | ¿Cuál es el modelo de ingresos? (a) suscripción por usuario; (b) por UTL o congresista; (c) por organización; (d) módulo gratuito y módulos de pago; (e) sin cobro en la primera salida. Si hay cobro: ¿pasarela de pagos y facturación electrónica desde el primer día? | Sin requisito en el SRS (nuevo) | Product Lead | Construir | 🔴 |
| NG-04 | ¿Cuál es la unidad de cuenta (tenencia)? (a) el usuario; (b) la UTL, es decir, el equipo de un congresista; (c) el congresista; (d) una organización. De esto depende quién ve los 5 proyectos priorizados, las alertas y las anotaciones. Hoy el esquema modela la priorización por usuario y la tabla `usuario` no tiene organización ni rol. | RF-TRK-01, RF-ALT-03, RF-AUT-05, esquema_datos.sql | Product Lead | Construir | 🟡 |
| NG-05 | ¿Qué roles habrá dentro de una cuenta? (p. ej., administrador de la cuenta, redactor, lector). ¿El congresista también es usuario o solo recibe lo que produce su UTL? | RF-AUT-05, OQ-11 | Product Lead | Construir | 🔴 |
| NG-06 | Dijiste que el alcance es “inicialmente” para miembros de UTL. ¿Con qué orden se amplía después (otras bancadas, gremios, periodistas, ONG, litigantes)? ¿Se arranca con una cámara o con ambas? | Sección 2.3, roadmap | Product Lead | Planear | 🟡 |
| NG-07 | ¿Se descarta cualquier relación institucional con la Cámara y el Senado (convenio, autorización de uso de datos, APIs formales, que hoy figuran para v2.0)? ¿Se avisará a las áreas administrativas de las Corporaciones de que la herramienta existe? | CON-04, H-13, DL-4 | Product Lead | Planear | 🟡 |
| NG-08 | Si entran UTL de congresistas de bancadas contrarias, ¿cómo se garantiza que ninguna cuenta vea la actividad de otra (priorizaciones, alertas, anotaciones)? ¿Es una promesa comercial que debe constar como requisito? | RNF-SEG, Anotador (AN-03, AN-04) | Product Lead y Backend | Construir | 🔴 |
| NG-09 | ¿Qué resultado mide el éxito de noviembre? (p. ej., número de UTL activas, pilotos firmados, ingresos). Sin cliente institucional, ¿a quién se reporta el indicador mensual que hoy se enviaba a Cámara y Senado? | RNF-OPS-05, KPI | Product Lead | Planear | 🔴 |


### B. Usuarios y usabilidad

| ID | Pregunta | Afecta en el SRS | Responde | Antes de | Estado |
| --- | --- | --- | --- | --- | --- |
| US-01 | ¿Cuáles son las 3 a 5 tareas que un miembro de UTL repite cada semana y cuáles resuelve el producto? Hipótesis para validar, no hechos: preparar ponencias y proposiciones, seguir comisiones y plenarias, responder solicitudes del congresista, preparar debates de control político. | Casos de uso de OL-101 | Product Lead con usuarios | Planear | 🔴 |
| US-02 | La reunión de OL-101 con Cámara y Senado (prevista el 15 de octubre) pierde sentido. ¿La reemplazan entrevistas a miembros de UTL? ¿Con cuántos y con quiénes puedes contar antes del pivote? | OL-101, OQ-04, OQ-12 | Product Lead | Planear | 🔴 |
| US-03 | ¿Desde qué dispositivo y en qué contexto trabajan (escritorio en la oficina, celular en comisión, sesiones con mala conectividad)? Con salida en noviembre, ¿qué plataforma sale primero: desktop (Electron), móvil o una aplicación web sin instalación? ¿Hay restricciones para instalar software en los equipos del Congreso? | RNF-PLT-01/02, H-10, OQ-07 | Product Lead con usuarios | Planear | 🔴 |
| US-04 | ¿Qué canal de alerta prefieren? DL-3 fija WhatsApp por Twilio y el índice de la carpeta lo deja por decidir (correo, WhatsApp o Telegram). Con usuarios individuales, ¿se pide el número personal y el consentimiento al registrarse? | RF-ALT-01, RF-ALT-07, CON-12 | Product Lead | Construir | 🟡 |
| US-05 | ¿Qué eventos merecen alerta (cambio de estado, ponencia radicada, citación o orden del día, votación, nueva versión del texto)? ¿Con qué frecuencia máxima y con horario de silencio? | RF-ALT-03, OQ-03 | Product Lead con usuarios | Construir | 🟡 |
| US-06 | ¿Quién lee el resultado final? El miembro de la UTL produce material para el congresista. ¿Qué salidas necesita (PDF, Word, mensaje listo para reenviar) y deben llevar la identidad del congresista o de la UTL? | RF-BRF-01/02, OQ-05 | Product Lead | Construir | 🔴 |
| US-07 | ¿Cómo se registra un usuario y cómo se comprueba que es miembro de una UTL (invitación, correo institucional, resolución de nombramiento, ninguna verificación)? ¿Qué pasa cuando deja de serlo? | RF-AUT-01/05, NG-01 | Product Lead | Construir | 🔴 |


### C. Anotador

| ID | Pregunta | Afecta en el SRS | Responde | Antes de | Estado |
| --- | --- | --- | --- | --- | --- |
| AN-01 | Las anotaciones cuelgan de un proyecto de ley o de un acto legislativo. ¿También de otros objetos: una proposición, un debate de control político, una sesión, o un tema sin proyecto asociado? | Sección 2.2 (nueva función) | Product Lead | Construir | 🟡 |
| AN-02 | El SRS v0.1 solo habla de proyectos de ley; el paquete de diseño ya modela `proyecto_acto_legislativo` y una plantilla de ficha para actos legislativos. ¿Búsqueda, tracker, ficha, brief y modelos de ML cubren actos legislativos desde la primera salida? Su trámite es distinto (dos períodos ordinarios y consecutivos, art. 375 CP) y OL-102 aún no confirmó que los portales los publiquen con la misma estructura. | RF-ING, RF-TRK-02, P-01, RF-CON, esquema_datos.sql | Product Lead y Datos | Planear | 🔴 |
| AN-03 | ¿Quién ve una nota? (a) solo quien la escribe; (b) toda la UTL; (c) el congresista. ¿Se puede cambiar nota por nota? ¿Cuál es el valor por defecto? | RNF-PRIV, NG-04 | Product Lead | Construir | 🔴 |
| AN-04 | ¿Puede el personal de la plataforma (soporte, desarrollo) leer las notas? (a) sí, con registro de auditoría; (b) no: cifrado por usuario, aunque eso impide buscar o procesar las notas en el servidor. El SRS solo exige AES-256 en reposo, que no impide que la plataforma las lea. | RNF-SEG, RNF-PRIV-02 | Product Lead y Backend | Construir | 🔴 |
| AN-05 | “Escritura libre”: ¿texto plano o enriquecido (negrita, listas)? ¿Adjuntos (imágenes, archivos)? ¿Etiquetas? ¿Tamaño máximo? ¿Hay búsqueda de texto completo y una vista global de todas las notas, o solo la vista por proyecto? | Nuevos RF-ANO | Product Lead | Construir | 🟡 |
| AN-06 | ¿La nota se ancla al proyecto completo o también a un artículo, una ponencia, una versión del texto o un hito del trámite? Si el texto cambia, ¿la nota sigue ligada a la versión que se comentó? | RF-CMP-02, RF-CON-06 | Product Lead | Construir | 🟡 |
| AN-07 | Es “complemento de la ficha técnica”: ¿las notas salen dentro de la ficha o del brief al exportarlos? ¿Solo si el usuario lo decide? ¿La ficha puede mostrar un resumen de las notas? | RF-BRF-01/02 | Product Lead | Construir | 🟡 |
| AN-08 | ¿Se guarda historial de ediciones? ¿Hay borrado definitivo? El SRS exige auditoría inmutable (RF-CMP-01) y derecho de supresión (RF-CMP-04): ¿el log registra solo que hubo una edición y no su contenido? | RF-CMP-01, RF-CMP-04, H-20 | Product Lead y Jurídico | Construir | 🔴 |
| AN-09 | ¿Las notas están disponibles sin conexión en desktop (SQLite) y móvil? Si se edita la misma nota en dos dispositivos, ¿cómo se resuelve el conflicto? | SDLC F4.1 y F4.2, RNF-PLT | Backend y Frontend | Construir | 🟡 |
| AN-10 | Si el miembro de la UTL sale o cambia el congresista: ¿quién conserva las notas (él, la UTL, el congresista)? ¿Puede exportarlas al retirarse? ¿Qué se borra cuando cierra la cuenta? | RF-CMP-04, RF-CMP-06 | Product Lead y Jurídico | Lanzar | 🔴 |
| AN-11 | “No limita el flujo de trabajo de los demás módulos”: ¿cómo se comprueba? Propuesta de redacción para decidir: ningún campo del Anotador es obligatorio para usar otro módulo, y una falla del Anotador no interrumpe las demás funciones. ¿Lo conviertes en criterio de aceptación? | Nuevo RNF, OQ-12 | Product Lead | Construir | 🟡 |
| AN-12 | ¿Se prohíbe usar las notas para entrenar o ajustar modelos, o para mostrar contenido a otros usuarios? Pueden revelar la estrategia o la postura política de un congresista, y la orientación política es dato sensible (Ley 1581/2012, art. 5). | RF-CMP-05, RF-ML, RNF-PRIV | Product Lead y Datos | Construir | 🔴 |


### D. Plazo y salida a mercado en noviembre

| ID | Pregunta | Afecta en el SRS | Responde | Antes de | Estado |
| --- | --- | --- | --- | --- | --- |
| PZ-01 | “Pivotear en aproximadamente un mes y salir a mercado en noviembre”: ¿el pivote (foco en UTL) queda cerrado hacia el 7 de noviembre y la salida es esa misma fecha, o la salida es el 30 de noviembre? ¿Qué tipo de salida es: piloto cerrado con pocos usuarios, lanzamiento comercial o beta pública? | CON-13, H-14 | Product Lead | Planear | 🟡 |
| PZ-02 | “Más intensidad”: ¿el mismo equipo de 3 con más horas, o entran más personas? ¿Con qué dedicación semanal? Entre hoy y el 1 de noviembre hay 3,6 semanas, y hasta el 30 de noviembre 7,7; las fases del SDLC suman 27. | CON-07, H-14 | Product Lead | Planear | 🔴 |
| PZ-03 | ¿Qué debe existir el día de la salida? De los 107 requisitos del SRS no caben todos. Necesito que marques el corte (módulos, funciones y plataformas) para poder reescribir el alcance; no lo asumo. | Todo el SRS | Product Lead | Planear | 🔴 |
| PZ-04 | Los 6 modelos de ML necesitan 2000+ proyectos históricos, 3000+ votaciones y 1000+ artículos etiquetados (OL-204) y hoy no se sabe de dónde salen (OQ-10). ¿Existen esos datos? Si no, ¿se sale sin scoring ni clasificación y se agregan después? | RF-ML, OQ-10, H-12 | Datos y Product Lead | Planear | 🔴 |
| PZ-05 | Sin ingesta no hay producto: OL-102 (análisis del HTML de los portales) aún no se ejecuta y CON-04 es una hipótesis. ¿Quién lo hace y en cuántos días? ¿Qué plan existe si los portales no son extraíbles? | RF-ING-01, CON-04, H-13 | Datos y Backend | Planear | 🔴 |
| PZ-06 | El VPS de Hostinger aún no figura como contratado y su dimensionamiento tiene reparos (H-08, H-15). ¿Se contrata ya con el tamaño revisado o se usa otra opción para noviembre? | CON-02, H-08, H-15, OQ-09, OQ-13 | Backend | Planear | 🟡 |
| PZ-07 | El checklist de cumplimiento previo al lanzamiento (PIA, DPA, DPO, prueba de penetración, SLA 99,5 %, recuperación ante desastres) estaba pensado para marzo. ¿Cuáles son condición para salir en noviembre y cuáles se cumplen después? Como mínimo hay que tener política de tratamiento y autorización del titular antes de captar datos de usuarios. | RNF-PRIV-01, RNF-OPS, sección 4 | Product Lead y Jurídico | Lanzar | 🔴 |
| PZ-08 | Calendario legislativo: el primer período de sesiones cierra el 16 de diciembre y el segundo empieza el 16 de febrero (art. 138 CP, modificado por el Acto Legislativo 02 de 2023). Una salida en noviembre cae en las últimas semanas del período, seguida de receso. ¿Se busca aprovechar el cierre o quedar listo para febrero? | CON-13, PZ-01 | Product Lead | Planear | 🟡 |


### E. Datos y fuentes tras el pivote

| ID | Pregunta | Afecta en el SRS | Responde | Antes de | Estado |
| --- | --- | --- | --- | --- | --- |
| DT-01 | Con uso comercial y sin vínculo con las Corporaciones, ¿se mantiene el scraping de los portales del Senado y la Cámara? ¿Se revisaron sus condiciones de uso y su `robots.txt` (P-03) y las reglas de reutilización de información pública (Ley 1712/2014)? | RF-ING-01, P-03, CON-04 | Datos y Jurídico | Construir | 🔴 |
| DT-02 | Textos, votaciones y medios contienen datos de congresistas, ponentes y funcionarios. ¿El producto perfila personas (“polaridad política”, sentimiento por congresista) o solo proyectos? Es la decisión que más expone al producto en lo ético y en lo jurídico. | Modelo 2 y 3 de OL-204, RF-CMP-07, H-12 | Product Lead y Jurídico | Construir | 🔴 |
| DT-03 | El barrido de medios (módulo 4): ¿sigue en la primera salida? ¿Qué medios, quién fija el ranking de los 10 más leídos y con qué metodología (decisión pendiente del índice)? | RF-MED, OQ-06, H-18 | Product Lead | Construir | 🟡 |
| DT-04 | Los datos que generen los usuarios (proyectos priorizados, búsquedas, clics) ¿se usarán para mejorar el producto o para estadísticas agregadas? La autorización del titular debe decir la finalidad desde el registro. | RF-CMP-05, RNF-PRIV | Product Lead y Jurídico | Lanzar | 🟡 |
| DT-05 | Los datos de cuenta de los usuarios irán a un VPS y a proveedores fuera del país (Twilio, S3, Firebase). ¿En qué país está el centro de datos y qué se hace respecto de la transmisión internacional de datos (Ley 1581/2012, art. 26)? | H-17, OQ-13, RNF-SEG-05 | Backend y Jurídico | Lanzar | 🟡 |


### F. Cumplimiento normativo tras el pivote

| ID | Pregunta | Afecta en el SRS | Responde | Antes de | Estado |
| --- | --- | --- | --- | --- | --- |
| LG-01 | Lectura del redactor, por confirmar: frente a los datos de cuenta de sus usuarios la plataforma sería responsable del tratamiento; frente a lo que una organización cliente cargue (por ejemplo, notas de su UTL) sería encargada. ¿Confirmas ese reparto de roles? | OQ-02, RNF-PRIV-01, RF-CMP-04 | Product Lead y Jurídico | Construir | 🟡 |
| LG-02 | Sin vínculo institucional, la plataforma no es sujeto obligado de PQRS ni de transparencia (H-04 ya lo anticipaba). ¿Apruebas sacar del alcance o diferir: RF-CMP-03 (PQRS), RF-CMP-09 y RF-AUT-04 (datos abiertos sin login), RNF-OPS-05 (reporte mensual a las Corporaciones) y RNF-OPS-06 (UAT firmado por los directores)? ¿O mantienes alguno por decisión comercial? | RF-CMP-03/09, RF-AUT-04, RNF-OPS-05/06, RNF-PRIV-01 (DPA) | Product Lead | Planear | 🟡 |
| LG-03 | ¿Quién redacta y cuándo estarán los términos y condiciones, la política de tratamiento de datos, el aviso de privacidad y la autorización de WhatsApp? ¿Incluyen una cláusula sobre uso por empleados públicos y contratistas del Estado? | RNF-PRIV-01, RF-CMP-05, CON-12 | Jurídico | Lanzar | 🔴 |
| LG-04 | Los miembros de UTL son empleados públicos de libre nombramiento o contratistas del Congreso (Ley 5/1992, art. 388, modificado por la Ley 186/1995). Ofrecerles acceso gratuito o con descuento ¿puede generar un problema de regalos o conflicto de intereses, o de uso de información reservada del cargo? Hay que verificar el régimen disciplinario aplicable (por ejemplo, Ley 1952/2019) antes de abrir un piloto gratuito. | NG-01 (opción e), US-07 | Jurídico | Lanzar | 🔴 |
| LG-05 | “Operador Legislativo” describe un rol más que una marca. ¿Se busca registro marcario y otra denominación comercial? Además, ¿qué se hace para no sugerir un vínculo oficial con el Congreso (nombres, escudos, dominio)? | Marca, dominio (OQ-13) | Product Lead y Jurídico | Lanzar | 🟡 |


## 6. Efecto propuesto en el SRS v0.1 (no aplicado)

Lo que tocaría el cambio si lo apruebas. Los estados propuestos son míos y dependen de las respuestas indicadas; hoy el SRS conserva su estado original.

| Elemento del SRS | Efecto del cambio | Hoy → propuesto | Lo decide |
| --- | --- | --- | --- |
| Resumen ejecutivo, 1.2 Alcance, 2.1 Perspectiva | El producto deja de ser una plataforma para la operación de las Corporaciones y pasa a ser una herramienta para miembros de UTL. | Reescribir | NG-01, NG-02 |
| 2.3 Partes interesadas | Cámara, Senado y Dirección de Comunicaciones dejan de ser interlocutores y firmantes. “Operador legislativo” se concreta como miembro de UTL; faltan clientes pagadores y roles. | 🔴 → 🟡 | NG-01, NG-05 |
| H-02 (para quién se construye), OQ-01 | Respondidas en parte: usuarios = UTL. Falta el pagador y la unidad de cuenta. | 🔴 → 🟡 | NG-01, NG-04 |
| H-04, RF-CMP-03 (PQRS), RF-CMP-09, RF-AUT-04 | Sin vínculo institucional la plataforma no es sujeto obligado; lo previsto en H-04 se cumple y estos requisitos salen del alcance o se difieren. | 🔴 → por decidir | LG-02 |
| RNF-OPS-05 (reporte mensual), RNF-OPS-06 (UAT de los directores), RNF-PRIV-01 (DPA con Cámara y Senado) | Pierden destinatario, firmantes o contraparte. Se reemplazan por indicadores propios, criterios de aceptación propios y política de tratamiento con los usuarios. | 🟡 → reemplazar | NG-09, LG-02, LG-03 |
| OL-101, OQ-04 (5 PL priorizados), OQ-11, OQ-12 | La reunión con las Corporaciones se sustituye por entrevistas a UTL; los 5 proyectos los fija cada cuenta, no las Corporaciones. | Reescribir | US-02, NG-04 |
| CON-13, H-14 (cronograma), CON-07 | Plazo de 6 meses pasa a una salida en noviembre. Las fases del SDLC (27 semanas) deben comprimirse a 3,6–7,7 semanas. | 🟡 → 🔴 | PZ-01 a PZ-05 |
| H-10, OQ-07 (móvil y push), RNF-PLT | Se reabre qué plataforma sale primero según cómo trabajan los usuarios. | 🔴 → por decidir | US-03 |
| H-08, H-15, CON-02 (infraestructura) | La contratación del servidor se adelanta; el dimensionamiento revisado debe decidirse antes de comprar. | 🔴 (se mantiene) | PZ-06 |
| 2.2 Funciones, RF nuevos del Anotador | Se añade la quinta función y sus requisitos (RF-ANO) una vez respondidas AN-01 a AN-12. El paquete de diseño (`esquema_datos.sql`, `openapi.yaml`) no tiene tabla ni rutas de anotaciones. | Nuevo | AN-01 a AN-12 |
| RF-ING, RF-TRK-02, P-01, RF-CON, modelos ML | Extender a actos legislativos si AN-02 lo confirma; el paquete de diseño ya los contempla y el SRS no. | Nuevo | AN-02 |
| RF-CMP-01, RF-CMP-02, RF-CMP-04, RF-CMP-06, H-20 | Las notas chocan con auditoría inmutable, versionado y supresión. | 🟡 → 🔴 | AN-08, AN-10 |
| Requisitos que hoy no existen | Suscripción, cobro y facturación; registro y verificación de miembro de UTL; aislamiento entre cuentas; términos y condiciones y autorización de datos. | Nuevo | NG-03, NG-08, US-07, LG-03 |


## 7. Lectura del redactor

- **El pagador define casi todo lo demás.** Sin saber si cobra al miembro de la UTL, al congresista, a una organización o a nadie, no se puede fijar precio, unidad de cuenta, roles ni el papel del equipo frente a los datos personales. Es la primera pregunta y la que más cambia el SRS.
- **Los 107 requisitos no caben en noviembre.** Con el SRS actual hay 24 requisitos en rojo, la ingesta por scraping no se ha verificado (OL-102), los datos de entrenamiento no tienen origen definido y el servidor no está contratado. Una salida en noviembre solo es creíble con un recorte explícito del alcance; la decisión de qué se corta es tuya (PZ-03) y la malla la pide antes de reescribir.
- **El Anotador es la función que menos depende de lo incierto.** Necesita que los proyectos estén cargados, pero no del ML, del brief ni de los medios. Eso lo hace candidato natural para la primera salida; es una observación de dependencias, no una decisión de producto.
- **El Anotador abre el riesgo de privacidad más serio del cambio.** Las notas de una UTL pueden contener posturas y estrategia de un congresista. Las decisiones sobre quién las ve, si la plataforma puede leerlas y si alimentan el ML (AN-03, AN-04, AN-12) deben quedar cerradas antes de escribir una línea de código del módulo.
- **Un piloto gratuito para empleados y contratistas del Estado exige verificación jurídica previa** (LG-04), por regalos, conflicto de intereses y uso de información reservada.
- **El calendario legislativo juega en contra de un lanzamiento tardío en noviembre**: el período cierra el 16 de diciembre y el siguiente empieza el 16 de febrero (PZ-08).


## 8. Siguiente paso

Cuando respondas (basta con el número de pregunta y la opción o una frase), emito el SRS v0.2 aplicando los cambios con trazabilidad a cada respuesta, reabro o cierro los hallazgos y preguntas abiertas afectados, y actualizo las decisiones pendientes del índice de la carpeta. Si prefieres avanzar por partes, empieza por las 10 preguntas prioritarias de la sección 4.


## Fuentes

- [Ley 186 de 1995, texto consultado, DMS Jurídica](https://www.dmsjuridica.com/buscador_20179478954/legislacion/leyes/2020/11/24/ley-186-de-1995/?print=pdf)
- [Concepto DAFP 182101 de 2021, Ámbito Jurídico](https://ambitojuridico.com/sites/default/files/2021-08/Cpto-182101-21.pdf)
- [Constitución Política, art. 375](https://www.constitucioncolombia.com/titulo-13/capitulo-0/articulo-375)
- [Acto Legislativo 02 de 2023, que modifica el art. 138 de la Constitución, Ámbito Jurídico](https://ambitojuridico.com/sites/default/files/2023-07/AL-02-23%20%28PERIODO-LEGISLATIVO%29.pdf)
- Documentos propios del proyecto: SRS-OPERADOR-LEGISLATIVO-v0.1 (con tus comentarios), `documentos/esquema_datos.sql`, `documentos/openapi.yaml` y `LEEME_indice.md`.

