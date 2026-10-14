# Especificación de Requisitos de Software (SRS) — Operador Legislativo

**Versión 0.2 — BORRADOR para aprobación del Product Lead** · 7 de octubre de 2026 · No validado con usuarios.

Basado en: SRS v0.1, MALLA-CAMBIO-UTL v0.2, paquete de diseño (escenarios 1–4) y documentos del SDLC. Sustituye a la v0.1.


## Resumen ejecutivo

La versión 0.2 aplica las 46 respuestas de la malla de preguntas (MALLA-CAMBIO-UTL v0.2) y se alinea con el paquete de diseño del 5 de octubre (escenarios 1 a 4). Reúne **124 requisitos vigentes**: 86 funcionales (73 de funciones, 1 de ML y 12 de interfaces externas) y 38 no funcionales. La sección 3.6 lista los requisitos de la v0.1 que se retiraron o reformularon. Ninguno ha sido validado con usuarios: las entrevistas a miembros de UTL (US-02) están pendientes.

Estado de los requisitos: 🟢 **49** consistentes; 🟡 **69** incompletos o ambiguos; 🔴 **6** con contradicción, error o vacío que bloquea el diseño.

**Qué cambió respecto de la v0.1:**

- **Usuarios y negocio:** miembros de UTL y congresistas con cuenta individual y un solo rol; suscripción por usuario; beta pública gratuita hacia mediados de noviembre de 2026 y lanzamiento comercial en febrero de 2027. Sin relación institucional con Cámara y Senado.
- **Plataforma:** aplicación web que también sirve en celular; sin Electron, sin tiendas y sin push en la beta. Alertas por WhatsApp y correo.
- **Módulos:** consulta y analítica, tracker (línea de tiempo, resumen diario y agenda de sesiones), brief y ficha técnica en Word, monitoreo de medios y un módulo nuevo, el Anotador. Cubren proyectos de ley y actos legislativos.
- **ML:** solo la clasificación temática. Salen el sentimiento, la polaridad política, el scoring de viabilidad, NER, clustering y ARIMA, y con ellos las pruebas de sesgo político.
- **Cumplimiento:** PQRS fuera de alcance; reporte mensual y aceptación pasan a uso interno; datos legislativos abiertos sin login; el Anotador cifra por usuario y la auditoría guarda solo el evento.

**Lo que sigue abierto (detalle en las secciones 6 y 7):**

- **Infraestructura de la beta** (H-08, H-15, OQ-09): por decidir con el Backend Lead; puertos de base de datos expuestos y certificado imposible para un dominio .local.
- **Premisa de ingesta** (H-13): OL-102 aún no confirma que los portales sean extraíbles de forma confiable y no hay plan alterno.
- **Cifrado por usuario** (H-24, OQ-14): falta definir la recuperación de la clave y la exportación de notas; las copias probadas de respaldo quedan fuera de las condiciones de la beta.
- **Qué se cobra** (H-25, OQ-17): los datos legislativos son abiertos y sin login.
- **Alcance exacto de la beta** (OQ-21): el impacto, la malla de 35 preguntas y las constancias (OQ-15) no aparecen confirmados en PZ-03; el Product Lead decide.
- **Frentes jurídicos** (H-27, OQ-19, OQ-20): régimen de la beta gratuita para servidores públicos, documentos legales y umbral de 200 UVT.
- **Metas de operación inconsistentes** (H-06 a H-09) heredadas del SDLC.


## 1. Introducción


### 1.1 Propósito

Este documento especifica los requisitos funcionales y no funcionales del sistema Operador Legislativo (nombre provisional, LG-05). Sirve de base para el diseño, el backlog priorizado y las pruebas de aceptación de la beta.


### 1.2 Alcance

Operador Legislativo es una plataforma web, con API REST, que facilita a miembros de UTL y congresistas el seguimiento de proyectos de ley y de acto legislativo de la Cámara de Representantes y el Senado, usando solo fuentes públicas y machine learning clásico para clasificar temas. Tiene cinco módulos: Consulta y Analítica, Tracker Legislativo, Brief y Ficha Técnica, Monitoreo de Medios y Anotador; más alertas por WhatsApp y correo y los controles de cumplimiento.

**Fuera de alcance de la beta, según las respuestas del Product Lead y las fuentes:** aplicaciones Electron y publicación en tiendas, notificaciones push, pasarela de pagos y facturación electrónica (llegan con el lanzamiento comercial), módulo PQRS, análisis de sentimiento y polaridad política, scoring de viabilidad, NER, clustering, pronóstico ARIMA, Telegram (adaptador futuro), APIs formales de las Corporaciones, Kubernetes, GraphQL, bodega de datos, Kafka y LLM. La mitigación “blockchain de actos” de la matriz de riesgos no se incorpora hasta que alguien la apruebe.

El alcance de noviembre lo define el Product Lead, que comunicará los cambios; este documento no propone recortes.


### 1.3 Convenciones

- **Estado:** 🟢 consistente; 🟡 incompleto o ambiguo, requiere definición; 🔴 contradicción, error o vacío que bloquea.
- **Fuentes:** SDLC (SDLC-OPERADOR-LEGISLATIVO), DL-n (decisión n del DECISION-LOG), SET (SETUP-CONFIGURATION), GH (GITHUB-SETUP-COMMANDS), CHK (EXECUTION-CHECKLIST), DESC (descripción del proyecto), Diseño En (escenario n del paquete de diseño; E0 es la arquitectura general), Malla XX-nn (pregunta nn de la dimensión XX de MALLA-CAMBIO-UTL v0.2).
- **Prioridad:** las fuentes no asignan prioridad a los requisitos; el alcance de noviembre lo define el Product Lead, por lo que este borrador no incluye una columna de prioridad.
- **Estructura:** adaptada de ISO/IEC/IEEE 29148 por elección del redactor; puede cambiarse.
- **IDs:** los de la v0.1 se conservan; los requisitos retirados no se renumeran ni se reutilizan.


### 1.4 Referencias

- SRS-OPERADOR-LEGISLATIVO v0.1 y MALLA-CAMBIO-UTL v0.1 y v0.2 (7 de octubre de 2026).
- Paquete de diseño: diagramas 00 a 05, openapi.yaml (23 rutas), esquema_datos.sql (29 tablas), malla_preguntas.md y LEEME_indice.md.
- SDLC-OPERADOR-LEGISLATIVO.md, DECISION-LOG.md, SETUP-CONFIGURATION.md, GITHUB-SETUP-COMMANDS.md y EXECUTION-CHECKLIST.md.
- Normas citadas y verificadas en la sección 4.


## 2. Descripción general


### 2.1 Perspectiva del producto

| Componente | Función | Tecnología |
| --- | --- | --- |
| Scrapers + ETL | Extraen HTML de Senado, Cámara, Gaceta, altas cortes, órganos de control y medios; normalizan, validan y cargan a PostgreSQL. | Python, BeautifulSoup4, programador de tareas (Airflow o Celery beat) |
| Base de datos y caché | Proyectos, documentos, impacto, malla, hitos, sesiones, usuarios, suscripciones, noticias y ejecuciones de scraping. | PostgreSQL 15, Redis |
| API backend | Consulta, seguimiento, brief y ficha, medios, alertas y cumplimiento. | FastAPI, Python 3.11, SQLAlchemy, Alembic |
| Servicio de ML | Inferencia local del clasificador temático y reentrenamiento. | scikit-learn (SVM + TF-IDF), MLflow |
| Extracción y documentos | Extrae impacto y respuestas de la malla del texto radicado y genera brief y ficha en Word. | Por definir (sin LLM) |
| Alertas | Despachador asíncrono por WhatsApp y correo, con reintentos. | Celery, Redis, Twilio, proveedor de correo |
| Anotador | Notas privadas cifradas por usuario; búsqueda en el dispositivo. | Cifrado en el cliente (por definir) |
| Aplicación web | Cliente único para escritorio y celular. | React, TypeScript, TailwindCSS (por confirmar con el Frontend Lead) |
| Infraestructura | Despliegue y monitoreo. | VPS Hostinger 4 vCPU/8 GB/100 GB (contratado), Ubuntu 22.04, Docker Compose, GitHub Actions; resto por decidir (PZ-06) |


### 2.2 Funciones del producto

- **Consulta y Analítica (E1):** búsqueda con filtros, detalle, impacto fiscal y social extraído del texto, malla de preguntas y clasificación temática.
- **Tracker Legislativo (E2):** línea de tiempo por proyecto con hitos, estado y próximas sesiones; resumen diario; agenda de sesiones; priorizados y captura bajo demanda.
- **Brief y Ficha Técnica (E3):** brief y ficha técnica en Word con la marca de la plataforma.
- **Monitoreo de Medios (E4):** barrido de fuentes institucionales y medios, deduplicación, clasificación temática y relación con proyectos de ley; sin análisis de sentimiento.
- **Anotador:** notas privadas cifradas, ancladas a proyectos, actos legislativos, sesiones, debates y artículos.
- **Transversales:** autorregistro, alertas por WhatsApp y correo, auditoría de eventos, derechos del titular de datos y datos legislativos abiertos.


### 2.3 Partes interesadas y usuarios

| Parte | Rol | Fuente | Estado |
| --- | --- | --- | --- |
| Product Lead | Dueño del producto; define el alcance de noviembre y comunica los cambios; revisa los documentos legales. | Malla PZ-03; CHK | 🟢 |
| Miembros de UTL | Usuarios individuales con cuenta propia; pueden ser quienes paguen. Más de 8 disponibles para entrevistas. | Malla NG-01, US-02 | 🟢 |
| Congresistas | Usuarios individuales con cuenta propia; pueden ser quienes paguen. | Malla NG-01, NG-05 | 🟢 |
| Equipo de desarrollo (3): Backend, Frontend, Datos | Construcción, operación y guardia, con dedicación mixta. | DL-7; Malla PZ-02 | 🟡 |
| Futuros usuarios: bancadas, gremios, ONG, periodistas, academia, directivos de entidades públicas | Ampliación posterior. Los directivos de entidades públicas reabren la venta al Estado. | Malla NG-06 | 🟡 |
| Cámara de Representantes y Senado | Fuentes públicas de datos; sin relación institucional por ahora y sin firmar aceptaciones. | Malla NG-07 | 🟢 |
| Contador o DIAN | Confirma el umbral de 200 UVT para la facturación electrónica. | Malla NG-03 | 🟡 |
| Responsable de protección de datos | Designación o definición de la persona o área responsable, por decidir. | SDLC Matriz; RNF-PRIV-03 | 🟡 |

Hay un solo rol de usuario y la administración interna del equipo queda fuera del modelo de usuarios (NG-05).


### 2.4 Restricciones

| ID | Restricción | Fuente | Nota |
| --- | --- | --- | --- |
| CON-01 | Solo machine learning clásico; sin LLM. El único modelo es el clasificador temático. | DL-1; Malla DT-02 | La descripción del proyecto aún menciona “deep learning”; actualizarla (H-11). |
| CON-02 | Infraestructura: VPS Hostinger de 4 núcleos, 8 GB RAM y 100 GB SSD con Ubuntu 22.04, ya contratado; Docker Compose, sin Kubernetes. | DL-2; Malla PZ-06 | La infraestructura de la beta y su dimensionamiento quedan por decidir con el Backend Lead (H-08, H-15). |
| CON-03 | Canales de alerta: WhatsApp vía Twilio y correo; Telegram queda como adaptador futuro. | DL-3; Malla US-04 |  |
| CON-04 | Ingesta por scraping HTML de fuentes públicas; no hay APIs públicas ni relación institucional. | DL-4; Malla NG-07 | Hipótesis hasta cerrar OL-102 (H-13). |
| CON-05 | Cliente web con TypeScript; sin Electron, sin app instalable y sin tiendas durante la beta. | Malla US-03, PZ-03 | Reemplaza a React Native y Electron de DL-5. |
| CON-06 | Base de datos PostgreSQL 15 con Redis; ORM SQLAlchemy y migraciones Alembic. | DL-6 |  |
| CON-07 | Equipo de 3 desarrolladores en dedicación mixta y Product Lead; sprints de 2 semanas. | DL-7; Malla PZ-02 | Cantidad de sprints inconsistente (H-14). |
| CON-08 | Cumplimiento normativo con auditoría de eventos y retención diferenciada; PQRS fuera de alcance. | DL-8; Malla LG-02 | Citas normativas con errores (sección 4). |
| CON-09 | Versionado del modelo con MLflow. | DL-9 |  |
| CON-10 | Disponibilidad objetivo 99.5 %. | DL-10 | Ver RNF-DIS-01. |
| CON-11 | GitFlow, GitHub Actions y revisión obligatoria. | DL-11 |  |
| CON-12 | Política de la plataforma WhatsApp (restricción externa): los mensajes iniciados por la empresa fuera de la ventana de 24 h requieren plantillas aprobadas y el usuario debe haber dado su consentimiento. | Política WhatsApp/Twilio | No figura en las fuentes; incorporada como restricción externa. |
| CON-13 | Plazo: beta pública hacia mediados de noviembre de 2026 y lanzamiento comercial en febrero de 2027. Períodos legislativos: 20 jul–16 dic y 16 feb–20 jun. | Malla PZ-01, PZ-08; CP art. 138 | El período actual termina el 16 de diciembre; el siguiente empieza el 16 de febrero. |
| CON-14 | El alcance de noviembre lo define el Product Lead, que comunicará los cambios; este SRS no asume recortes ni ampliaciones. | Malla PZ-03 |  |
| CON-15 | Modelo de ingresos: suscripción por usuario. La beta es gratuita y sin pasarela de pagos; la pasarela llega con el lanzamiento comercial. La facturación electrónica no se activa al inicio por el umbral de 200 UVT. | Malla NG-03, PZ-03 | El umbral de 200 UVT no está verificado (OQ-20). |
| CON-16 | Solo fuentes públicas; sin relación institucional con la Cámara ni el Senado. | Malla NG-07 |  |


### 2.5 Supuestos y dependencias

- Los portales públicos son extraíbles de forma confiable y su HTML cambia con poca frecuencia: es una premisa del Product Lead sin verificar hasta ejecutar OL-102 (PZ-05).
- Las entrevistas a miembros de UTL, de los que hay más de 8 disponibles, reemplazan la reunión de OL-101 con las Corporaciones (US-02).
- La cuenta de Twilio y el número de WhatsApp están disponibles (CHK, prerrequisitos).
- La relatoría de la Cámara y del Senado permite probar con datos reales; los datos de entrenamiento no existen hoy (PZ-04).
- El servidor de Hostinger ya está contratado (PZ-06).
- Los mockups de Figma de OL-203 deben rehacerse para la línea de tiempo, el Anotador y la web adaptada.


## 3. Requisitos específicos


### 3.1 Requisitos funcionales


#### 3.1.1 Autenticación y acceso

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-AUT-01 | Autenticar usuarios mediante OAuth2 con tokens JWT. | SDLC OL-201; GH .env | 🟢 | Vigencia de tokens (60 min acceso / 30 días refresh) solo aparece en .env.example; confirmar como requisito. El openapi.yaml del diseño no define aún las rutas de autenticación. |
| RF-AUT-02 | Limitar a 100 solicitudes por minuto por usuario autenticado. | SDLC OL-201 | 🟡 | Falta fijar el límite para accesos anónimos a la API pública (RF-AUT-04; Malla LG-02). |
| RF-AUT-03 | Ofrecer pantalla de inicio de sesión y de registro en la aplicación web, también en celular. | SDLC OL-203; Malla US-03 | 🟢 |  |
| RF-AUT-04 | Exponer sin autenticación todos los datos legislativos públicos por API, en formatos abiertos. | Malla LG-02; Ley 1712/2014 | 🟡 | Reemplaza la cita de la Ley 2191/2022 (H-03). Faltan: lista de endpoints públicos, límite anónimo y qué parte del valor se cobra (H-25, OQ-17). |
| RF-AUT-05 | Manejar un único rol de usuario (miembro de UTL o congresista), una cuenta individual por persona, sin organización; nada se comparte por defecto. | Malla NG-01, NG-04, NG-05 | 🟢 | La administración interna del equipo queda fuera del modelo de usuarios. La tabla `usuario` del diseño ya no trae organización ni rol. |
| RF-AUT-06 | Permitir el autorregistro sin verificar que la persona pertenezca a una UTL. | Malla US-07 | 🟢 | Consistente con ampliar a otros públicos (NG-06). Sin verificación, el correo es el único dato de identidad. |


#### 3.1.2 Módulo 1 — Consulta y Analítica

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-CON-01 | Búsqueda avanzada de proyectos de ley y de acto legislativo con filtros por comisión, número de proyecto, palabra y fecha de radicación (GET /proyectos). | Diseño E1; openapi.yaml; Malla AN-02 | 🟢 | Filtros según el escenario 1. La estructura real de los portales se confirma en OL-102 (H-13). |
| RF-CON-02 | Búsqueda de texto completo (parámetro q). | SDLC OL-202; Diseño E1 | 🟡 | El esquema indexa el texto extraído de los documentos (`documento.busqueda`); falta definir si la búsqueda cubre el articulado completo o secciones. |
| RF-CON-03 | Detalle de un proyecto (GET /proyectos/{proyectoId}) con estado, hitos, votaciones, documentos, brief y ficha técnica. | openapi.yaml; Diseño E1, E3 | 🟢 | Se retiraron las predicciones de la v0.1. |
| RF-CON-04 | Histórico del proyecto: historial de estados y de versiones del texto. | SDLC OL-201; Malla AN-06 | 🟡 | El esquema tiene hitos pero no versiones del texto por artículo; el Anotador (RF-ANO-03) lo necesita. |
| RF-CON-05 | Consulta del estado actual de un proyecto (GET /proyectos/{id}/estado). | SDLC Matriz | 🟡 | Ya no responde a la Ley 1755 (PQRS fuera de alcance). Se solapa con RF-CON-03 y RF-TRK-02: consolidar o justificar. |
| RF-CON-06 | Descargar los documentos originales del proyecto almacenados en el repositorio propio (GET /proyectos/{id}/documentos). | Diseño E1; openapi.yaml; Malla DT-01 | 🟡 | El esquema guarda copia, hash y texto extraído. Los derechos de reutilización y las condiciones de uso de los portales se revisan antes de la beta (DT-01). |
| RF-CON-07 | Exportación masiva de datos públicos en JSON, CSV y XML (GET /proyectos/export?formato=json&ano=2026). | SDLC Matriz; Malla LG-02 | 🟡 | Más parámetros que formato y año no están definidos. No figura en el openapi.yaml del diseño. |
| RF-CON-08 | Clasificar automáticamente el tema de cada proyecto (Modelo 1). | SDLC OL-204; Malla AN-02 | 🟡 | Taxonomía de categorías no definida (solo ejemplos: Tributaria, Laboral, Salud). Ver RF-ML-01. |
| RF-CON-10 | Extraer del texto radicado (exposición de motivos, ponencias y conceptos) el impacto fiscal, el impacto social y las fuentes de financiación, y mostrarlos con su evidencia; cuando no consten, declararlo “no reportado” o “no extraíble” sin estimarlo. | Diseño E1; esquema_datos.sql | 🟡 | Reemplaza el “análisis de impacto con ML” de la descripción (🔴 en v0.1): es extracción, no predicción. El método de extracción no tiene modelo asignado. El Product Lead confirma si entra en la beta (OQ-21). |
| RF-CON-14 | Mostrar barras comparativas fiscal frente a social, normalizadas por percentil, doble eje o valor absoluto. | Diseño E1 (LEEME) | 🟡 | El diseño deja pendiente el modo de comparación; propone percentil (decisión 4 del LEEME). |
| RF-CON-15 | Responder por proyecto la malla de 35 preguntas en 8 dimensiones, con semáforo según la evidencia y confianza de extracción; con confianza menor a 0,70 queda “pendiente de revisión humana”. | Diseño E1; malla_preguntas.md | 🟡 | No se define quién hace la revisión humana ni cómo se extrae la respuesta. El Product Lead confirma si entra en la beta (OQ-21). |
| RF-CON-16 | Cubrir los proyectos de acto legislativo en búsqueda, seguimiento y alertas, ficha y brief, y clasificación temática desde la primera salida. | Malla AN-02; CP art. 375 | 🟡 | Trámite propio (art. 375 CP). El ML de scoring que se había marcado para estos proyectos sale del alcance. OL-102 aún no confirma la estructura de los portales. |


#### 3.1.3 Módulo 2 — Tracker Legislativo

El módulo 2 es seguimiento y alertas: no usa ML, ni análisis de sentimiento, ni predicción de fechas.

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-TRK-01 | Mostrar una línea de tiempo interactiva del proyecto de interés, priorizado o no, con hitos, estado y próximas sesiones. | Diseño E2; Malla | 🟡 | Reemplaza el dashboard de 5 widgets de la v0.1: hay que rehacer los mockups de OL-203. |
| RF-TRK-02 | Registrar y mostrar los hitos del trámite (radicación, ponencias, aprobación en comisión y plenaria, conciliación, sanción, archivo), votaciones y cambios de estado. | Diseño E2; esquema_datos.sql | 🟡 | El esquema ya trae tipos de hito; falta el catálogo completo de estados (P-01). |
| RF-TRK-03 | Actualizar el seguimiento una vez al día y bajo demanda; no en tiempo real. | Diseño E2 | 🟢 | Resuelve H-01 y OQ-03. Cambia la palabra “tiempo real” del SDLC. Los datos pueden tener hasta 24 h (P-07). |
| RF-TRK-04 | Detectar cambios de estado, de hitos y nuevas sesiones comparando cada captura con la anterior, y generar un evento de alerta. | Diseño E2; SDLC §2.5 | 🟢 | El diseño especifica la comparación contra la última captura. |
| RF-TRK-05 | Permitir suscribirse a un proyecto o a los priorizados, con consentimiento del titular del dato de contacto (POST /alertas/suscripciones). | Diseño E2; Ley 1581 | 🟢 | El esquema guarda `consentimiento_at` y el destino cifrado. |
| RF-TRK-06 | Scrapear de forma dirigida y recurrente los proyectos priorizados (máximo 5 por usuario) y capturar cualquier otro proyecto bajo demanda por su número. | Diseño E2, E3; Malla | 🟢 | Resuelve la cobertura indefinida de la v0.1 (🔴). Sigue abierto si la lista de 5 es por usuario (hoy en el esquema) o global (OQ-04). |
| RF-TRK-07 | Generar un resumen diario del avance cuando haya cambios o sesiones nuevas y registrar “sin novedad” cuando no los haya. | Diseño E2 | 🟡 | Función nueva, sin ML. El SDLC listaba el “resumen diario por correo” como cambio futuro: confirmar el canal. |
| RF-TRK-08 | Mantener la agenda de sesiones de comisión y plenarias y programar alertas por suscripción (GET /agenda/sesiones). | Diseño E2; openapi.yaml | 🟡 | Función nueva. Depende de que los portales publiquen la agenda (OL-102). |


#### 3.1.4 Módulo 3 — Brief y Ficha Técnica

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-BRF-01 | Generar el brief de cada proyecto con el objeto, el resumen de la exposición de motivos y la intención, y los ponentes. | Diseño E3 | 🟡 | Sin LLM (DL-1): definir si el resumen es extractivo o por plantilla (OQ-05, H-05). |
| RF-BRF-02 | Generar la ficha técnica mapeando los datos a los campos del formato preestablecido y validando los campos obligatorios. | Diseño E3; esquema_datos.sql | 🟡 | Faltan el formato (plantilla) y sus campos obligatorios; el esquema tiene `ficha_plantilla` por tipo y versión. |
| RF-BRF-03 | Mostrar el brief y la ficha en la aplicación web, en escritorio y celular. | Diseño E3; SDLC F4 | 🟢 | Reemplaza la BriefPage de Electron. |
| RF-BRF-04 | Entregar la ficha y el brief en Word (.docx) con la marca de la plataforma; las notas del Anotador nunca se incluyen. | Malla US-06, AN-07 | 🟢 | Sin PDF ni mensaje para reenviar. La marca depende del nombre comercial (OQ-18). |
| RF-BRF-05 | Generar brief y ficha de los priorizados con actualización periódica y de cualquier otro proyecto bajo demanda. | Diseño E3 | 🟢 |  |


#### 3.1.5 Módulo 4 — Monitoreo de Medios

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-MED-01 | Barrer fuentes institucionales (Corte Suprema, Corte Constitucional, Consejo de Estado, Fiscalía, Contraloría, Procuraduría) y una lista de medios de comunicación. | Diseño E4; Malla DT-03 | 🟡 | DT-03: lista fija que define el Product Lead, con origen y metodología. El diseño habla de medios seleccionados por el usuario y del Top 10 (H-28). |
| RF-MED-05 | Normalizar cada noticia (fuente, fecha, titular, enlace) y eliminar duplicados. | Diseño E4 | 🟢 | Guardar solo estos campos reduce el riesgo de derechos de autor (H-18); falta decidir si se guarda texto completo para clasificar. |
| RF-MED-06 | Clasificar temáticamente cada noticia y relacionarla con proyectos de ley (Modelo 1). | Diseño E4; Malla | 🟡 | Mismo clasificador de RF-ML-01; faltan taxonomía y datos etiquetados de noticias (PZ-04). |
| RF-MED-07 | Consultar noticias filtrando por fuente, fecha, tema y proyecto relacionado (GET /noticias). | Diseño E4; openapi.yaml | 🟢 |  |
| RF-MED-08 | Mostrar el resumen de noticias y el Top 10 de medios más leídos del país, con origen y metodología registrados. | Diseño E4; LEEME | 🟡 | La fuente del ranking sigue pendiente (decisión 3 del LEEME; OQ-06). US-01 pide informes de noticias priorizadas. |


#### 3.1.6 Módulo 5 — Anotador

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-ANO-01 | Permitir al usuario crear notas privadas, visibles solo para quien las escribe; no existe función de compartir. | Malla AN-03 | 🟢 |  |
| RF-ANO-02 | Anclar la nota a un proyecto de ley, un acto legislativo, una sesión, un debate de control político o dejarla como nota libre sin proyecto. | Malla AN-01 | 🟢 | Sesiones y debates de control político son objetos nuevos en el modelo de datos. |
| RF-ANO-03 | Anclar la nota además a una versión del texto y a un artículo o hito. | Malla AN-06 | 🟡 | Exige separar el articulado y versionar el texto (H-26). Dependencia técnica relevante para el plazo. |
| RF-ANO-04 | Guardar la nota en texto plano, sin adjuntos, con etiquetas, vista global y búsqueda de texto completo. | Malla AN-05 | 🟢 | Con cifrado por usuario la búsqueda opera en el dispositivo (RF-ANO-05). |
| RF-ANO-05 | Cifrar las notas por usuario de modo que la plataforma y el equipo no puedan leerlas. | Malla AN-04 | 🟡 | Falta definir la recuperación de la clave; si el usuario la pierde, pierde sus notas (H-24, OQ-14). |
| RF-ANO-06 | Conservar el historial de ediciones de cada nota y permitir su borrado definitivo. | Malla AN-08 | 🟢 | La auditoría registra solo el evento con el proyecto, nunca el texto (RF-CMP-01). |
| RF-ANO-07 | Exigir conexión para usar el Anotador; ante ediciones simultáneas gana la última y la anterior queda en el historial. | Malla AN-09 | 🟢 |  |
| RF-ANO-08 | Prohibir el uso de las notas para entrenar modelos, mostrarlas a otros usuarios o incluirlas en la ficha. | Malla AN-07, AN-12 | 🟢 |  |
| RF-ANO-09 | Borrar las notas sin exportarlas al cerrar la cuenta; las notas son del usuario que las escribe. | Malla AN-10 | 🟡 | Conviene permitir exportarlas mientras la cuenta esté activa por el derecho de acceso (Ley 1581/2012): por definir (OQ-14). |


#### 3.1.7 Alertas y notificaciones

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-ALT-01 | Enviar alertas por WhatsApp (Twilio) y por correo, según el canal que elija cada usuario, mediante un despachador con adaptadores de canal. | Malla US-04; Diseño E2; DL-3 | 🟡 | Falta el proveedor de correo (IE-11). Telegram queda como adaptador futuro. |
| RF-ALT-02 | Enviar de forma asíncrona (Celery + Redis), con registro de cada envío y reintentos con backoff exponencial. | DL-3; Diseño E2 | 🟢 | El esquema tiene `notificacion` con estado e intentos. |
| RF-ALT-03 | Permitir configurar los eventos, la frecuencia (a elección del usuario) y un horario de silencio. | Malla US-05 | 🟢 | Reemplaza la pantalla de alertas por WhatsApp de la v0.1. |
| RF-ALT-04 | Alertar por cambio de estado, ponencia radicada, citación u orden del día, votación, sanción presidencial, control automático de constitucionalidad y citación de control político al ejecutivo. | Malla US-05 | 🟡 | El esquema solo tiene sesiones, cambio de estado, hito y resumen. La Corte Constitucional ya es fuente del escenario 4; las citaciones de control político requieren una fuente nueva (IE-12, OQ-16). |
| RF-ALT-06 | Alertar internamente si el scraper falla dos días seguidos. | DL-4 | 🟢 | Canal de destino de la alerta interna no definido. |
| RF-ALT-07 | Usar mensajes con plantilla aprobada fuera de la ventana de 24 h de WhatsApp y exigir autorización expresa del titular. | DL-3; CON-12; Malla LG-03 | 🟡 | El flujo de aprobación de plantillas y la autorización de WhatsApp están por redactar. |


#### 3.1.8 Ingesta de datos

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-ING-01 | Extraer datos con BeautifulSoup4 de los portales del Senado y de la Cámara (relatorías), la Gaceta del Congreso, las altas cortes y órganos de control, y los medios. | Diseño E0–E4; SDLC OL-102 | 🟡 | OL-102 aún no se ejecuta; que los portales sean extraíbles de forma confiable es una premisa sin verificar y sin plan alterno (PZ-05, H-13). |
| RF-ING-02 | Mantener los selectores CSS en YAML versionados, con alternativas de respaldo. | SDLC F3; DL-4 | 🟢 |  |
| RF-ING-03 | Ejecutar el scraping a diario (hora de Bogotá, por configurar) mediante un programador de tareas. | DL-4; Diseño E2 | 🟡 | El SDLC propone 7:00 a. m. y Airflow, que no está en el compose (H-16); la tabla `programacion` del diseño permite configurarlo. |
| RF-ING-04 | Normalizar y validar la calidad de los datos extraídos antes de cargarlos. | SDLC F3; Diseño E0 | 🟡 | Reglas de validación no definidas. |
| RF-ING-05 | Reintentar ante errores 503 del portal. | SDLC Release Notes (ejemplo) | 🟡 | Política de reintentos sin definir. |
| RF-ING-06 | Detectar cambios en la estructura HTML y registrarlos en un changelog. | SDLC OL-102; DL-4 | 🟢 |  |
| RF-ING-07 | Cargar el histórico disponible en la relatoría de la Cámara y del Senado para pruebas y para entrenar el clasificador. | Malla PZ-04 | 🟡 | Los datos de entrenamiento no existen hoy; la relatoría aportaría proyectos y votaciones, no necesariamente ejemplos etiquetados (H-29). |
| RF-ING-08 | Extraer como mínimo título, autor, comisión, estado y votación de cada proyecto. | SDLC OL-102, OL-202 | 🟢 |  |
| RF-ING-09 | Respetar robots.txt y los términos de uso de cada fuente, identificar el User-Agent y limitar la frecuencia; registrar las condiciones de uso por fuente. | Malla DT-01; P-03 de v0.1 | 🟡 | La revisión jurídica de condiciones y reutilización (Ley 1712/2014) está a cargo del Product Lead y debe hacerse antes de la beta. |
| RF-ING-10 | Capturar un proyecto bajo demanda por su número (POST /proyectos/captura). | Diseño E2, E3; openapi.yaml | 🟢 |  |


#### 3.1.9 Cumplimiento y auditoría

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-CMP-01 | Registrar en un audit log los eventos de uso (usuario, acción, objeto, fecha-hora, IP, resultado); para el Anotador se guarda solo el evento con el proyecto, nunca el texto de la nota. | SDLC OL-202; Malla AN-08 | 🟡 | “Inmutable” sin mecanismo técnico. El registro revela qué proyectos anota cada usuario y conserva ID e IP tras cerrar la cuenta (H-20). El esquema del diseño no tiene tabla de auditoría. |
| RF-CMP-02 | Versionar los documentos legislativos y su texto. | SDLC Matriz; Malla AN-06 | 🟡 | Depende de RF-CON-04 y RF-ANO-03. |
| RF-CMP-04 | Ofrecer los derechos del titular (conocer, actualizar, rectificar, suprimir y revocar): GET/PUT/DELETE /mi-datos, PUT /mi-preferencias y exportación de notas mientras la cuenta esté activa. | SDLC Matriz (Ley 1581); Malla AN-10 | 🟡 | Alinear con los derechos de la Ley 1581, no con la sigla ARCO. Rutas ausentes del openapi.yaml del diseño. |
| RF-CMP-05 | Capturar la autorización del titular para el tratamiento de sus datos y para el envío por WhatsApp o correo. | SDLC Matriz; Malla LG-03 | 🟡 | Las notas privadas podrían contener datos sensibles aunque el sistema no los trate: la autorización debe contemplarlo. |
| RF-CMP-06 | Aplicar retención diferenciada: datos de cuenta mientras esté activa, notas hasta su borrado, actos legislativos permanentes. | SDLC Matriz | 🟡 | El plazo de 3 años de la v0.1 no tiene origen documentado y no se aplica a datos sensibles que el sistema no trata. |
| RF-CMP-09 | Publicar los datos legislativos en formatos abiertos, sin paywall ni restricciones comerciales para el dato público. | Malla LG-02; Ley 1712/2014 | 🟡 | Convive con una suscripción solo si se define qué se cobra (H-25). |
| RF-CMP-10 | Antes de abrir la beta, contar con política de tratamiento y autorización, aviso de privacidad, términos y condiciones (con cláusula sobre servidores públicos y contratistas del Estado y aclaración de beta de validación sin contraprestación) y una prueba de seguridad. | Malla PZ-07, LG-03, LG-04 | 🟡 | Borradores a cargo de Claude y revisión del Product Lead. Falta verificar el régimen de beta gratuita para servidores públicos (H-27). |
| RF-CMP-11 | Usar los datos de uso solo para operar el servicio, sin analítica de producto. | Malla DT-04 | 🟢 | La autorización debe decirlo. |
| RF-CMP-12 | No perfilar personas: ningún dato ni modelo clasifica a congresistas, autores ni usuarios; el sistema solo clasifica proyectos y noticias. | Malla DT-02 | 🟢 | Sustituye a las pruebas de sesgo político y a la polaridad política del SDLC. |


#### 3.1.10 Operación del modelo (MLOps)

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-MLO-01 | Reentrenar el clasificador temático periódicamente con un pipeline automatizado. | SDLC OL-204; DL-9 | 🟡 | La frecuencia mensual de la v0.1 se pensó para 6 modelos; aquí hay uno y sin datos de entrenamiento (PZ-04). |
| RF-MLO-02 | Versionar el modelo en MLflow y permitir rollback; exponer /models/clasificador_temas/versions. | DL-9 | 🟡 | Endpoint ausente del openapi.yaml del diseño. |
| RF-MLO-03 | Detectar deriva de datos con la prueba de Kolmogorov–Smirnov. | DL-9 | 🟡 | Umbral y frecuencia no definidos. |


### 3.2 Interfaces externas

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| IE-01 | Portal del Senado y relatoría (HTML público). | SDLC OL-102; Diseño E1 | 🟡 | Estructura por analizar en OL-102. |
| IE-02 | Portal de la Cámara de Representantes y relatoría (HTML público). | SDLC OL-102; Diseño E1 | 🟡 | El SDLC dice “Congreso.gov.co”; confirmar dominio y estructura en OL-102. |
| IE-03 | Twilio WhatsApp API (SID, token y número en variables de entorno). | DL-3; GH .env | 🟢 |  |
| IE-05 | Fuentes de barrido: altas cortes, órganos de control y medios (lista fija del Product Lead). | Diseño E4; Malla DT-03 | 🟡 | El escenario 4 no incluye redes sociales ni X/Twitter, que sí figuraban en OL-204 (OQ-06). |
| IE-06 | MLflow (registro del modelo). | DL-9 | 🟢 |  |
| IE-07 | Almacenamiento S3 para respaldos. | SDLC F6; DL-2 | 🟡 | DL-2 dice respaldo manual; F6 dice diario (H-07). PZ-07 deja las copias probadas fuera de las condiciones para abrir la beta. |
| IE-08 | GitHub (repos, Actions, Secrets) y DockerHub (registro de imágenes). | SDLC F6; GH | 🟢 |  |
| IE-09 | PagerDuty para escalamiento de alertas de operación. | SDLC F7; DL-10 | 🟡 | DL-10 lo marca como opcional. |
| IE-10 | Pantallas web, con vista adaptada a celular: inicio de sesión y registro, búsqueda y consulta, detalle (impacto, malla, ficha y brief), línea de tiempo y seguimiento, monitoreo de medios, configuración de alertas y Anotador. | Diseño E1–E4; Malla | 🟡 | Reemplaza las 7 pantallas de OL-203 (se retira sentimiento). Los mockups hay que rehacerlos. |
| IE-11 | Proveedor de correo para alertas. | Malla US-04 | 🟡 | Sin proveedor elegido. |
| IE-12 | Fuente de citaciones de control político al ejecutivo y de decisiones de control automático de constitucionalidad. | Malla US-05 | 🟡 | La Corte Constitucional ya es fuente del escenario 4; las citaciones de control político son una fuente nueva (OQ-16). |
| IE-13 | Gaceta del Congreso e informes legislativos del Senado. | Diseño E1 | 🟡 | Pendiente de OL-102. |


### 3.3 Datos

Las entidades siguen el esquema_datos.sql del paquete de diseño (29 tablas). La última fila lista lo que el esquema aún no contiene.

| Tablas | Contenido | Observaciones |
| --- | --- | --- |
| proyecto, comision, participante, proyecto_participante | Proyectos de ley y de acto legislativo (tipo_proyecto), comisiones y participantes (autores, ponentes). | Participantes son personas de la vida pública que figuran como autores o ponentes; RF-CMP-12 prohíbe perfilarlas. |
| documento, evidencia | Documentos con URL de origen, copia propia, hash SHA-256, texto extraído y búsqueda; evidencia de extracción (extracto de hasta 300 caracteres). | Sin versión del texto por artículo (RF-ANO-03). |
| impacto_proyecto, impacto_financiacion | Impacto fiscal y social y fuentes de financiación, con `estado_dato` (reportado, no_reportado, no_extraible). | Escenario 1. |
| malla_pregunta, malla_respuesta, malla_respuesta_evidencia | Malla de 35 preguntas y sus respuestas con semáforo, confianza y evidencia. | Escenario 1. |
| hito, sesion, sesion_proyecto, resumen_diario | Hitos del trámite, agenda de sesiones, relación sesión–proyecto y resumen diario. | Escenario 2. No incluye debates de control político (RF-ANO-02). |
| usuario, proyecto_priorizado | Usuario (id, nombre, correo, creado_at) y hasta 5 proyectos priorizados por usuario. | Pendiente de definir si la lista es por usuario o global (OQ-04). Sin teléfono: el destino va cifrado en la suscripción. |
| suscripcion_alerta, notificacion | Suscripción por evento y canal (correo, whatsapp, telegram) con destino cifrado y `consentimiento_at`; notificaciones con estado e intentos. | Los tipos de evento del esquema son sesión de comisión, sesión plenaria, cambio de estado, nuevo hito y resumen diario; faltan los de US-05 (RF-ALT-04). |
| brief, ficha_plantilla, ficha_tecnica | Brief, plantilla por tipo y versión, y ficha poblada. | Escenario 3. |
| fuente_noticia, noticia, noticia_proyecto, seleccion_medio_usuario, ranking_medios | Fuentes, noticias, relación noticia–proyecto, medios elegidos por usuario y ranking de medios. | Escenario 4. Tensión con la lista fija de DT-03 (H-28). |
| programacion, ejecucion_scraping | Programación y ejecuciones del scraping por objetivo. | Soporta captura bajo demanda y alerta por fallo. |
| Entidades que el esquema del diseño no contiene | — | Notas, etiquetas e historial de ediciones; claves de cifrado por usuario; audit log; autorizaciones y consentimientos distintos de la suscripción; versiones del texto por artículo; debates de control político; constancias; cierre de cuenta. |

**Datos de entrenamiento:** no existen hoy; se probarían con la relatoría (PZ-04). **Retención:** ver RF-CMP-06; los logs operativos se conservan 30 días (SDLC F7) y son distintos del audit log.


### 3.4 Requisitos de machine learning

Restricción común: ML clásico, inferencia local y sin LLM (DL-1). El único modelo del sistema es el clasificador temático; no se perfila a personas (RF-CMP-12).

| ID | Modelo | Entrada, algoritmo y salida | Meta | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RF-ML-01 | Modelo 1 — Clasificador de temas | Entrada: título y texto de proyectos de ley y de acto legislativo, y noticias. Algoritmo: SVM + TF-IDF. Salida: categoría + confianza. Es el único modelo de ML del sistema. | Exactitud > 90 % | 🟡 | Taxonomía y datos etiquetados no definidos (PZ-04). El código de ejemplo del SDLC devuelve confianza fija 0.92 y SVM no entrega probabilidades sin calibración (P-06). La relación con proyectos de ley (RF-MED-06) usa este modelo. |


### 3.5 Requisitos no funcionales


#### 3.5.1 Disponibilidad y continuidad

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-DIS-01 | Disponibilidad mensual del 99.5 %. | ≤ 3.6 h de indisponibilidad por mes de 30 días. Prometheus + Grafana. | DL-10; SDLC SLA | 🔴 | Las fuentes dicen “2.4 h/mes”, que corresponde a ~99.67 % (H-06). Con beta gratuita, definir si la meta rige en noviembre. |
| RNF-DIS-02 | RTO < 4 h y RPO < 1 h. | Prueba de restauración trimestral. | DL-10; SDLC F6 | 🔴 | Con respaldo diario el RPO real es hasta 24 h (H-07). PZ-07 deja las copias probadas fuera de la beta aunque las notas cifradas se pierden si no hay respaldo (H-24). |
| RNF-DIS-03 | Respaldo diario a S3 (más respaldo automático diario del VPS). | Validación de restauración. | SDLC F6; SET 1.1; DL-2 | 🟡 | DL-2: respaldo manual a S3 con automatización futura. |
| RNF-DIS-04 | Severidades P1/P2/P3 con tiempos de respuesta y resolución. | P1 15 min / 1 h; P2 30 min / 4 h; P3 2 h / 24 h. | SDLC F7 | 🟡 | Con 3 desarrolladores en dedicación mixta (PZ-02), definir la cobertura real de guardia. |
| RNF-DIS-05 | Postmortem de incidentes en 48 h (5 Porqués). | Documento por incidente. | SDLC F7 | 🟢 |  |


#### 3.5.2 Rendimiento

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-RND-01 | Latencia de la API. | P95 < 2 s. | SDLC SLA | 🟡 | Convive con metas más estrictas (H-09). |
| RNF-RND-02 | Latencia de búsqueda. | < 500 ms. | SDLC SLA | 🟡 | Percentil no indicado. |
| RNF-RND-03 | Latencia de inferencia del clasificador. | < 100 ms. | SDLC SLA; DL-1 | 🟡 | Percentil no indicado. Aplica solo al Modelo 1. |
| RNF-RND-04 | Tiempo de respuesta de la API. | < 100 ms. | SDLC F5 | 🔴 | Contradice RNF-RND-01/02 (H-09). |
| RNF-RND-05 | Throughput mínimo. | ≥ 1000 req/s. | SDLC SLA | 🔴 | No es coherente con la prueba de carga (100 usuarios) ni con el VPS de 4 núcleos/8 GB (H-08, PZ-06). |
| RNF-RND-06 | Prueba de carga previa a producción. | 100 usuarios concurrentes con Artillery. | SDLC F5 | 🟢 |  |


#### 3.5.3 Seguridad

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-SEG-01 | Cifrado en tránsito TLS 1.3 y en reposo AES-256. | Inspección de configuración. | SDLC Matriz | 🟡 | El mecanismo de cifrado en reposo no está definido (P-05). El destino de las alertas se cifra a nivel de aplicación en el esquema. |
| RNF-SEG-02 | Pruebas de seguridad: OWASP Top 10, SQL injection, XSS, CSRF, rate limiting; al menos una prueba de seguridad antes de abrir la beta. | Informe previo a la beta. | SDLC F5; Malla PZ-07 | 🟡 | El alcance de la prueba previa a la beta (frente a pruebas de penetración completas) está por definir. |
| RNF-SEG-03 | Secretos fuera del repositorio (.env, GitHub Secrets), acceso SSH por llave y 2FA obligatorio en GitHub. | Revisión de CI/CD y de accesos. | SET; GH; CHK | 🟢 |  |
| RNF-SEG-04 | PostgreSQL y Redis no accesibles desde Internet. | Escaneo de puertos externo. | CHK 1.4 (vs SET 1.3) | 🔴 | SET abre 5432/tcp al público y el compose publica 5432 y 6379 (H-15). |
| RNF-SEG-05 | Certificado TLS válido (Let's Encrypt) para un dominio público de la plataforma. | Navegador y escaneo TLS. | SET 4.3; SDLC F6 | 🔴 | SET usa dominio .local, para el que Let's Encrypt no emite certificados. El dominio depende del nombre comercial (LG-05, OQ-13). |
| RNF-SEG-06 | Branch protection en main: 2 aprobaciones y CI verde. | Configuración del repositorio. | SET 2.3; DL-11 | 🟢 |  |
| RNF-SEG-07 | Aislamiento total entre cuentas: ningún usuario puede ver ni inferir datos de otro; se prueba antes de lanzar. | Prueba de aislamiento como criterio de aceptación de la beta. | Malla NG-08 | 🟢 | Aplica a notas, suscripciones, priorizados y selección de medios. |


#### 3.5.4 Privacidad

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-PRIV-01 | Antes de abrir la beta: política de tratamiento y autorización, aviso de privacidad y términos y condiciones. | Documentos publicados y aceptados en el registro. | Malla PZ-07, LG-03 | 🟡 | Reemplaza el DPA con Cámara/Senado del SDLC, que ya no aplica (sin relación institucional, NG-07). |
| RNF-PRIV-02 | Registrar en el audit log los accesos a datos personales. | Revisión del log. | SDLC Matriz | 🟢 |  |
| RNF-PRIV-03 | Evaluación de impacto de privacidad (PIA) y persona o área responsable de datos personales. | Documento y designación. | SDLC Matriz (checklist) | 🟡 | El SDLC los exigía; PZ-07 no los incluye entre las condiciones para abrir la beta: decidir. Lo exigido por la ley se verifica con el decreto reglamentario. |
| RNF-PRIV-04 | Definir el rol de la plataforma frente a los datos: responsable del tratamiento de los datos de cuenta y proveedor de almacenamiento del contenido cifrado de las notas. | Política de tratamiento. | Malla LG-01 | 🟡 | Cifrar no saca necesariamente de la figura de encargado: revisar al redactar la política. |
| RNF-PRIV-05 | Evaluar la transmisión internacional de datos de los proveedores (Twilio, S3 y el centro de datos de Hostinger). | Contrato y evaluación por proveedor. | Malla DT-05; Ley 1581 art. 26 | 🟡 | Falta confirmar el país del centro de datos (H-17). |


#### 3.5.5 Usabilidad

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-USA-01 | Accesibilidad WCAG 2.1 AA. | Auditoría de accesibilidad. | SDLC OL-203 | 🟢 |  |
| RNF-USA-02 | Diseño responsivo para escritorio (1920×1080) y celular (375 px). | Revisión sobre mockups y build. | SDLC OL-203; Malla US-03 | 🟢 |  |
| RNF-USA-03 | Sin modo sin conexión: la aplicación web y el Anotador requieren conexión. | Comportamiento sin red documentado. | Malla AN-09, US-03 | 🟡 | La v0.1 pedía caché SQLite sin conexión. AN-09 lo fija para el Anotador; para el resto, confirmar. |
| RNF-USA-04 | El Anotador no limita los demás módulos: ningún campo suyo es obligatorio para usar otro módulo y una falla suya no interrumpe las demás funciones. | Dos pruebas de aceptación. | Malla AN-11 | 🟢 |  |


#### 3.5.6 Plataformas

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-PLT-01 | Aplicación web responsiva que funcione en navegador de escritorio y de celular, sin instalación. | Pruebas en navegadores soportados. | Malla US-03, PZ-03 | 🟢 | La instalación está restringida en los equipos del Congreso. Navegadores soportados por definir. |
| RNF-PLT-02 | Sin aplicaciones nativas ni publicación en tiendas durante la beta; el celular usa la web adaptada. | Alcance de la beta. | Malla PZ-03 | 🟢 | Las tiendas se aplazan; no hay fecha. |


#### 3.5.7 Mantenibilidad y calidad

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-MNT-01 | Cobertura de pruebas > 80 % (pytest, Jest), linting (Black, Flake8, ESLint) y tipado estricto (mypy, TypeScript). | Reporte de cobertura en CI. | SDLC SLA | 🟢 |  |
| RNF-MNT-02 | Revisión de código con 2 aprobaciones; GitFlow; CI verde para fusionar. | Reglas de repositorio. | DL-11; SET | 🟢 |  |
| RNF-MNT-03 | API documentada en OpenAPI con Swagger UI en /docs; migraciones Alembic versionadas. | Swagger accesible; alembic upgrade head. | SDLC OL-201, OL-202; openapi.yaml | 🟢 | El diseño ya trae openapi.yaml (OpenAPI 3.1, 23 rutas). |


#### 3.5.8 Operación, despliegue y aceptación

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-OPS-01 | Monitoreo con Prometheus y Grafana (latencia p50/p95/p99, errores, conexiones BD, hit ratio Redis, uptime) y logs en ELK con retención de 30 días. | Dashboards operativos. | SDLC F6, F7 | 🟡 | ELK, Prometheus, Grafana, Airflow y Celery sobre un mismo VPS de 4 núcleos/8 GB (H-08). La infraestructura de la beta está por decidir con el Backend Lead (PZ-06). |
| RNF-OPS-02 | Alertas: uptime < 99.5 %, error > 1 %, P95 > 2 s, disco PostgreSQL > 80 %, hacia PagerDuty. | Reglas en Prometheus. | SDLC F7 | 🟡 | DL-10 lo marca como opcional. |
| RNF-OPS-03 | Staging automático en cada commit a develop; producción manual con aprobación y guardia lista. | Historial de despliegues. | SDLC SLA; GH CI | 🟢 | La frecuencia semanal de releases se revisa con el plazo de la beta (H-14). |
| RNF-OPS-04 | Rollback inmediato si error > 5 %, P95 > 5 s, fallos de BD o fallos de autenticación > 10 %. | Imagen previa en el registro. | SDLC F6 | 🟢 |  |
| RNF-OPS-05 | Reporte mensual interno con usuarios registrados, usuarios de pago, uptime, latencia, búsquedas por día, alertas enviadas e incidentes. | Reporte mensual. | Malla NG-09, LG-02 | 🟡 | Reformulado: ya no se reporta a Cámara/Senado. Con beta gratuita, “usuarios de pago” no se mide en noviembre. Los datos de uso son solo operativos (RF-CMP-11). |
| RNF-OPS-06 | Aceptación interna antes de abrir la beta, validada con entrevistas a miembros de UTL, que incluya la prueba de aislamiento entre cuentas y las reglas del Anotador. | Criterios de aceptación escritos por el Product Lead. | Malla US-02, NG-08, AN-11, LG-02 | 🟡 | Reformulado: ya no hay firmantes institucionales. Los criterios de aceptación siguen sin definir (OQ-12). |


### 3.6 Requisitos de la v0.1 retirados o reformulados

La tabla resume 23 cambios entre retiros y reformulaciones. Los IDs no se reutilizan.

| ID v0.1 | Tratamiento | Qué pasó | Respuesta o fuente |
| --- | --- | --- | --- |
| RF-CON-09 | Retirado | Probabilidad de aprobación (Modelo 2, scoring de viabilidad). | DT-02; sección 3 de la malla |
| RF-CON-11 | Retirado | PL relacionados por clustering (Modelo 5). | Malla sección 3 |
| RF-CON-12 | Retirado | Estimación de fecha de aprobación (Modelo 6, ARIMA). | Malla sección 3 |
| RF-CON-13 | Retirado | Extracción de entidades (Modelo 4, NER). | Malla sección 3 |
| RF-CON-10 | Reformulado | Pasa de “análisis de impacto con ML” a extracción de impacto fiscal, social y financiación del texto (Escenario 1). | Diseño E1 |
| RF-MED-02 | Retirado | Sentimiento de cada texto (Modelo 3). | DT-02 |
| RF-MED-03 | Retirado | GET /medios/{id}/sentimiento. | DT-02 |
| RF-MED-04 | Retirado | Pantalla de análisis de sentimiento. | DT-02 |
| RF-ALT-05 | Retirado | Notificaciones push (Firebase FCM): sin app nativa. | US-03, PZ-03 |
| RF-ALT-04 | Reformulado | Pasa de “vencimiento de plazos” (PQRS) a los eventos alertables de US-05. | US-05 |
| IE-04 | Retirado | Firebase Cloud Messaging. | US-03, PZ-03 |
| RF-ML-02 a RF-ML-06 | Retirados | Modelos 2 (scoring), 3 (sentimiento), 4 (NER), 5 (clustering) y 6 (ARIMA). El Modelo 1 queda. | DT-02; malla sección 3 |
| RF-CMP-03 | Retirado | Módulo PQRS: la plataforma no es sujeto obligado. | LG-02 |
| RF-CMP-07 | Retirado | Pruebas de sesgo político: no hay polaridad política. | DT-02 |
| RF-CMP-08 | Retirado | Explicabilidad SHAP: ligada al scoring retirado. | DT-02 |
| RNF-PLT-01 | Reformulado | Instaladores .exe y .dmg (Electron) por aplicación web responsiva. | US-03 |
| RNF-PLT-02 | Reformulado | Tiendas de apps por web adaptada; tiendas aplazadas. | PZ-03 |
| RNF-PRIV-01 | Reformulado | DPA con Cámara/Senado por política de tratamiento y autorización; la PIA y la persona responsable pasan a RNF-PRIV-03. | NG-07, PZ-07 |
| RNF-OPS-05 | Reformulado | Reporte mensual a Cámara/Senado por reporte interno. | LG-02, NG-09 |
| RNF-OPS-06 | Reformulado | Aceptación firmada por directores por aceptación interna con entrevistas. | LG-02, US-02 |
| RF-TRK-01 | Reformulado | Dashboard de 5 widgets por línea de tiempo por proyecto. | Diseño E2 |
| RF-TRK-03 | Reformulado | “Tiempo real” por actualización diaria y bajo demanda. | Diseño E2 |
| RF-TRK-06 | Reformulado | Cobertura definida: 5 priorizados recurrentes y cualquier proyecto bajo demanda. | Diseño E2 |


## 4. Cumplimiento normativo: verificación de citas y normas nuevas

Las normas del SDLC se contrastaron con fuentes en línea (títulos y estructura de las leyes 2191/2022, 1712/2014, 1755/2015 y 5/1992) y, para las nuevas, se verificaron el art. 375 y el art. 138 de la Constitución (con el Acto Legislativo 02 de 2023) y el art. 388 de la Ley 5/1992. La numeración de artículos del CPACA y de los decretos reglamentarios debe revisarse contra el texto vigente antes de citarla en un documento final.

| Norma | Cita en el SDLC | Verificación | Est. | Acción |
| --- | --- | --- | --- | --- |
| Ley 5 de 1992 | “Código de Procedimiento Administrativo (CPA)”; cita arts. 3, 4, 7 y 8 como debido proceso, motivación, publicidad y oportunidad. | Es el Reglamento del Congreso (Senado y Cámara). El procedimiento administrativo general es el CPACA (Ley 1437/2011). El art. 388, modificado por la Ley 186/1995, regula las UTL. Los artículos citados en el SDLC no se verificaron. | 🔴 | Corregir nombre y rehacer el mapeo con su articulado y el trámite de las leyes de la Constitución. Verificar la vigencia de la Ley 186/1995 (el texto consultado señala un aparte inexequible sin identificarlo). |
| Ley 1437 de 2011 (CPACA) | Principios en “arts. 3–12”; imparcialidad en “art. 8”; cumplimiento de plazos en “art. 4”. | Los principios están en el art. 3. El CPACA rige a autoridades en función administrativa; el trámite legislativo se rige por la Constitución y la Ley 5/1992. La plataforma no es autoridad. | 🟡 | v0.2 no deriva requisitos del CPACA salvo la lectura de la información pública. |
| CPACA arts. 79–86 | “Cada PL es un acto administrativo”. | Un proyecto de ley no es acto administrativo: la ley es acto de la función legislativa. | 🔴 | Premisa eliminada del SRS; sin requisitos derivados. |
| CPACA art. 14 / Ley 1755 de 2015 | Peticiones: “máximo 10 días hábiles”; “arts. 2, 6 y 9” de la Ley 1755. | Art. 14 sustituido por la Ley 1755/2015: 15 días por regla general. La Ley 1755 tiene 2 artículos; los citados son del CPACA (Título II, arts. 13–33). | 🔴 | RF-CMP-03 (PQRS) retirado por LG-02: la plataforma no es sujeto obligado. |
| Ley 1581 de 2012 | Art. 8 derechos del titular (“ARCO”); retención, cifrado, DPA. | Art. 8 correcto. La ley habla de conocer, actualizar, rectificar, suprimir y revocar. La orientación política es dato sensible (art. 5): el sistema no la trata (DT-02). Transmisión internacional: art. 26. Reglamentación: Decreto 1377/2013, compilado en el Decreto 1074/2015. | 🟢 | Ajustar vocabulario; redactar política de tratamiento y autorización (RF-CMP-10); evaluar transmisión internacional (RNF-PRIV-05). |
| Ley 2191 de 2022 | “Transparencia y Acceso a Información Pública”; arts. 2, 3, 9 y 10. | La Ley 2191/2022 es la ley de desconexión laboral. La transparencia es la Ley 1712 de 2014. | 🔴 | RF-AUT-04 y RF-CMP-09 se basan en la Ley 1712/2014; revisar artículo por artículo. |
| Constitución art. 375 y art. 138; Ley 5/1992 art. 388 | No citados en el SDLC. | Verificados en línea: art. 375 (trámite de actos legislativos), art. 138 con el Acto Legislativo 02 de 2023 (períodos 20 jul–16 dic y 16 feb–20 jun) y art. 388 (UTL). | 🟢 | Sustentan RF-CON-16, CON-13 y la definición de usuario. |
| Ley 1952 de 2019 (régimen disciplinario) | No citada en el SDLC. | Posible régimen aplicable a una beta gratuita ofrecida a servidores públicos y contratistas (LG-04). No verificado. | 🟡 | Verificación jurídica pendiente; los términos incluyen cláusula específica (RF-CMP-10). |
| Ley 819 de 2003 art. 7 y Ley 5/1992 (exposición de motivos) | No citadas en el SDLC; el LEEME del diseño las propone como base del impacto fiscal. | Tomadas del paquete de diseño; no verificadas. | 🟡 | Verificar el artículo exacto antes de citar (RF-CON-10). |
| No incluidas en la matriz | — | (a) Transmisión internacional de datos: Twilio, S3 y el centro de datos de Hostinger (Ley 1581 art. 26). (b) Derechos de autor y condiciones de uso de los medios y portales. (c) Constitución art. 162: un proyecto de ley continúa en la siguiente legislatura si tuvo primer debate, máximo dos; afecta el modelo de estados. (d) Ley 134 de 1994, que figura en el alcance del proyecto. (e) Estatuto del Consumidor (Ley 1480/2011) para los términos de la suscripción: por evaluar al activar el cobro. (f) Umbral de 200 UVT para facturación electrónica. | 🟡 | Decidir cuáles se incorporan (OQ-02, OQ-06, OQ-20). |

Fuentes de la verificación: Ley 2191/2022 (desconexión laboral), Ley 1712/2014 (título y art. 5), Ley 1755/2015 (art. 14 sustituido), Ley 5/1992 (Reglamento del Congreso), Constitución arts. 138 y 375, consultadas en línea (normograma de la CRA, Salud Capital, Función Pública y sitio del Senado).


## 5. Trazabilidad


### 5.1 Por grupo de requisitos

| Grupo | Requisitos | Diseño | Construcción | Verificación |
| --- | --- | --- | --- | --- |
| Autenticación y acceso | RF-AUT, RNF-SEG | openapi.yaml; OL-201 | F3 Sprint 6–7; F4 | Pruebas de API, seguridad, aislamiento (RNF-SEG-07) |
| Módulo 1 — Consulta y analítica | RF-CON, RF-ML-01 | Escenario 1; esquema_datos.sql | F3 Sprint 8–9, 12 | Unitarias e integración; entrevistas |
| Módulo 2 — Tracker | RF-TRK, RF-ALT | Escenario 2 | F3 Sprint 8–9; F4 | E2E; entrevistas |
| Módulo 3 — Brief y ficha | RF-BRF | Escenario 3; ficha_plantilla | F3 Sprint 8–9 | Revisión de la ficha contra el formato; entrevistas |
| Módulo 4 — Medios | RF-MED, RF-ML-01 | Escenario 4 | F3 Sprint 8–9, 12 | Pruebas del clasificador; entrevistas |
| Módulo 5 — Anotador | RF-ANO, RNF-USA-04 | Sin diseño en el paquete | Por planear | Reglas de aceptación AN-11; pruebas de cifrado y aislamiento |
| Ingesta | RF-ING | OL-102; Escenarios 1–4 | F3 Sprint 10–11 | Pruebas de scrapers; monitoreo |
| Cumplimiento | RF-CMP, RNF-PRIV | Matriz corregida (sección 4) | F3; condiciones para abrir la beta | Revisión jurídica; pruebas |
| MLOps | RF-MLO | OL-204 (Modelo 1) | F3 Sprint 12 | Pipeline CI/CD |
| Rendimiento y disponibilidad | RNF-RND, RNF-DIS | OL-201 | F6 | Prueba de carga; Prometheus |
| Operación | RNF-OPS | — | F6, F7 | Reporte mensual interno; aceptación interna |


### 5.2 A cada respuesta de la malla

Las 46 preguntas de MALLA-CAMBIO-UTL v0.2 y los requisitos o hallazgos que cada una cambió.

| Malla | Respuesta | Requisitos y hallazgos afectados |
| --- | --- | --- |
| NG-01 | Paga un miembro de la UTL o el congresista. | CON-15; partes interesadas |
| NG-02 | Gancho: seguimiento con alertas, búsqueda y consulta, ficha y brief. | Módulos 1–3 (sin requisito propio) |
| NG-03 | Suscripción por usuario; pasarela sí; facturación electrónica no al inicio (200 UVT). | CON-15; OQ-20 |
| NG-04 | La unidad de cuenta es el usuario; nada se comparte por defecto. | RF-AUT-05; RNF-SEG-07 |
| NG-05 | Un solo rol; el congresista también es usuario. | RF-AUT-05 |
| NG-06 | Ambas cámaras; ampliación posterior a otros públicos. | Partes interesadas |
| NG-07 | Sin relación con las Corporaciones. | CON-04, CON-16; RNF-PRIV-01; RNF-OPS-05/06 |
| NG-08 | Aislamiento entre cuentas, con prueba antes de lanzar. | RNF-SEG-07; RNF-OPS-06 |
| NG-09 | Éxito: usuarios registrados y de pago; reporte interno. | RNF-OPS-05 |
| US-01 | Tareas: ponencias, seguimiento, solicitudes, informes de noticias y constancias. | RF-MED-08; OQ-15 |
| US-02 | Entrevistas a miembros de UTL (más de 8). | RNF-OPS-06; sección 2.5 |
| US-03 | Web y móvil; instalación restringida. | RNF-PLT-01/02; CON-05; RNF-USA-03 |
| US-04 | Alertas por WhatsApp y correo. | RF-ALT-01; CON-03; IE-11 |
| US-05 | Eventos, frecuencia y horario de silencio. | RF-ALT-03, RF-ALT-04; IE-12; OQ-16 |
| US-06 | Salida en Word con la marca; sin PDF. | RF-BRF-04 |
| US-07 | Autorregistro sin verificar. | RF-AUT-06 |
| AN-01 | Objetos anotables. | RF-ANO-02 |
| AN-02 | Actos legislativos en todo el sistema. | RF-CON-16 |
| AN-03 | Notas visibles solo para el autor. | RF-ANO-01 |
| AN-04 | Cifrado por usuario. | RF-ANO-05; H-24; OQ-14 |
| AN-05 | Texto plano, etiquetas, vista global y búsqueda. | RF-ANO-04 |
| AN-06 | Ancla a proyecto, versión y artículo o hito. | RF-ANO-03; RF-CON-04; H-26 |
| AN-07 | Las notas nunca van en la ficha. | RF-BRF-04; RF-ANO-08 |
| AN-08 | Historial, borrado y auditoría de solo el evento. | RF-ANO-06; RF-CMP-01; H-20 |
| AN-09 | Requiere conexión; gana la última edición. | RF-ANO-07; RNF-USA-03 |
| AN-10 | Borrado al cerrar la cuenta; exportación por revisar. | RF-ANO-09; RF-CMP-04; OQ-14 |
| AN-11 | El Anotador no limita otros módulos. | RNF-USA-04 |
| AN-12 | Las notas no alimentan al ML. | RF-ANO-08 |
| PZ-01 | Beta pública hacia mediados de noviembre. | CON-13 |
| PZ-02 | Mismos 3 desarrolladores, dedicación mixta. | CON-07; RNF-DIS-04; H-14 |
| PZ-03 | Alcance de la beta; sin pasarela ni tiendas. | CON-14, CON-05; sección 3.6 |
| PZ-04 | Datos de entrenamiento desde la relatoría. | RF-ING-07; RF-ML-01; H-29 |
| PZ-05 | Ingesta: portales extraíbles de forma confiable. | RF-ING-01; H-13 |
| PZ-06 | Infraestructura por decidir con el Backend Lead. | CON-02; RNF-OPS-01; H-08, H-15; OQ-09 |
| PZ-07 | Política, términos y prueba de seguridad antes de abrir. | RF-CMP-10; RNF-PRIV-01; RNF-SEG-02; RNF-DIS-02/03 |
| PZ-08 | Beta en noviembre; comercial en febrero. | CON-13 |
| DT-01 | Scraping con uso comercial respetando robots.txt y términos. | RF-ING-09; RF-CON-06; H-18 |
| DT-02 | No se perfilan personas; sin sentimiento ni polaridad. | RF-CMP-12; sección 3.6 |
| DT-03 | Lista fija de medios definida por el Product Lead. | RF-MED-01; H-28 |
| DT-04 | Datos de uso solo para operar. | RF-CMP-11 |
| DT-05 | Servidor en Hostinger; país por confirmar. | RNF-PRIV-05; H-17; OQ-13 |
| LG-01 | Responsable de datos de cuenta; proveedor de almacenamiento de notas. | RNF-PRIV-04 |
| LG-02 | Se retira PQRS; se reformulan reporte y aceptación; datos abiertos se mantienen. | Sección 3.6; RF-AUT-04; RF-CMP-09; RNF-OPS-05/06 |
| LG-03 | Borradores legales a cargo de Claude; revisión del Product Lead. | RF-CMP-10; RNF-PRIV-01 |
| LG-04 | La beta gratuita es iteración de producto. | RF-CMP-10; H-27 |
| LG-05 | Nuevo nombre comercial y registro de marca. | RF-BRF-04; RNF-SEG-05; OQ-18 |


## 6. Hallazgos y contradicciones

Severidad: 🔴 bloquea o puede causar un error de fondo; 🟡 requiere una decisión; 🟢 menor o resuelto. H-01 a H-21 vienen de la v0.1 y se actualizaron; H-22 a H-29 son nuevos.

| ID | Sev. | Hallazgo | Fuentes | Decisión o acción |
| --- | --- | --- | --- | --- |
| H-01 | 🟢 | “Tiempo real” frente a ingesta diaria. **Resuelto:** el diseño actualiza una vez al día y bajo demanda (RF-TRK-03). | SDLC OL-203, F3; DL-4, DL-10 | Mostrar la fecha de la última captura (P-07). |
| H-02 | 🟢 | No estaba definido para quién se construye. **Resuelto:** usuarios individuales (miembros de UTL y congresistas), sin relación institucional (NG-01, NG-07, RF-AUT-05). | SDLC F5, Matriz; DL-4 | Actualizar el SDLC, que aún habla de UAT firmado por las Corporaciones. |
| H-03 | 🟡 | Errores en la matriz de cumplimiento: Ley 5/1992 mal descrita; Ley 2191/2022 es desconexión laboral (la de transparencia es la Ley 1712/2014); plazo de peticiones y artículos de la Ley 1755 mal citados; “cada PL es acto administrativo”. | SDLC Matriz; DL-8 | Corregidos en la sección 4 de este SRS; falta corregir el SDLC y el DECISION-LOG. |
| H-04 | 🟢 | PQRS y transparencia sin sujeto obligado claro. **Resuelto:** PQRS fuera de alcance (LG-02); la transparencia se cumple publicando datos abiertos (RF-AUT-04). | SDLC Matriz |  |
| H-05 | 🟡 | Brief y ficha técnica sin mecanismo: DL-1 descarta LLM. El diseño (E3) propone extracción y plantillas; falta definir si el resumen de la exposición de motivos es extractivo. | DESC; DL-1; Diseño E3 | OQ-05. |
| H-06 | 🔴 | Aritmética de disponibilidad: 99.5 % de 720 h equivale a 3.6 h/mes de caída, no 2.4 h. | DL-10; SDLC SLA | Fijar la meta correcta (99.5 % o 2.4 h ≈ 99.67 %). |
| H-07 | 🔴 | RPO < 1 h es incompatible con respaldo diario; además DL-2 dice respaldo manual a S3. | DL-2, DL-10; SDLC F6 | Cambiar la meta o añadir archivado continuo (P-04). |
| H-08 | 🔴 | Capacidad: 1000 req/s, ELK, Prometheus, Grafana, Airflow, Celery, PostgreSQL y Redis en un VPS de 4 núcleos y 8 GB. La infraestructura de la beta está por decidir con el Backend Lead (PZ-06). | SDLC SLA, F6; DL-2 | OQ-09: carga esperada real; revisar dimensionamiento. |
| H-09 | 🟡 | Metas de latencia incompatibles: P95 < 2 s, búsqueda < 500 ms, ML < 100 ms, API < 100 ms. | SDLC SLA, F5, F6 | Unificar con percentil, endpoint y condiciones de carga. |
| H-10 | 🟢 | App móvil en tiendas y push. **Resuelto:** web adaptada, sin tiendas ni push en la beta (US-03, PZ-03). | DL-3, DL-5; SDLC F4.2 | Actualizar DL-5. |
| H-11 | 🟢 | “Machine learning y deep learning” en la descripción frente a DL-1. **Resuelto en la práctica:** el único modelo es SVM + TF-IDF (RF-ML-01). | DESC; DL-1 | Actualizar la descripción del proyecto. |
| H-12 | 🟡 | Defectos de especificación ML: persiste la confianza fija en el ejemplo y la falta de calibración del SVM. Los demás defectos (NER, ARIMA, polaridad y votos) desaparecen con los modelos retirados. | SDLC OL-204, §2.4 | P-06. |
| H-13 | 🟡 | La viabilidad del scraping se da por resuelta, pero OL-102 aún no se ejecuta y no hay plan alterno (PZ-05). | DL-4; SDLC OL-102 | Tratar CON-04 como hipótesis hasta ejecutar OL-102. |
| H-14 | 🟡 | Cronograma: la beta se fija hacia mediados de noviembre (unas 5,6 semanas desde el 7 de octubre) con dedicación mixta; los plazos del SDLC (27 semanas, 18 sprints) ya no rigen. | SDLC; DL-7; Malla PZ-01, PZ-02 | Replanificar con el alcance que defina el Product Lead. |
| H-15 | 🔴 | Seguridad de infraestructura: SET abre el puerto 5432 al público; el compose publica 5432 y 6379; Redis sin contraseña; certificado Let's Encrypt sobre dominio .local. | SET 1.3, 4.3; CHK 1.4; SDLC compose | Corregir antes de OL-103 (PZ-06, OQ-13). |
| H-16 | 🟡 | Airflow, Prometheus, Grafana y ELK se exigen pero no figuran en el docker-compose.yml. | SDLC F3, F6 | Decidir si Airflow es necesario o basta Celery beat. |
| H-17 | 🟡 | Datos personales y proveedores fuera del país: Twilio y S3; falta el país del centro de datos de Hostinger (DT-05). | DL-2, DL-3 | Contrato de transmisión y evaluación (RNF-PRIV-05). |
| H-18 | 🟡 | Medios: derechos de autor y condiciones de uso. El diseño normaliza solo fuente, fecha, titular y enlace; la revisión jurídica de reutilización queda a cargo del Product Lead (DT-01). | Diseño E4; Malla DT-01 | OQ-06. |
| H-19 | 🟢 | Paridad de pantallas entre desktop y móvil. **Resuelto:** una sola aplicación web adaptada (IE-10). | SDLC OL-203, F4 |  |
| H-20 | 🟡 | Auditoría y supresión: el registro conserva ID e IP tras cerrar la cuenta y revela qué proyectos anota cada usuario (AN-08). La mitigación “blockchain de actos” no está en el stack ni tiene responsable. | SDLC Matriz; Malla AN-08 | Definir retención del log y retirar o justificar blockchain. |
| H-21 | 🟢 | Menores: el standup del “lunes 9 de octubre de 2026” no existe (el 9 es viernes y el lunes 12 es festivo). requirements.txt no incluía librerías para FastText/Word2Vec ni ARIMA, que salieron del alcance. “Hostinguer” es Hostinger. | CHK; SET; GH | Corregir en los documentos. |
| H-22 | 🟡 | El SDLC es más amplio que el paquete de diseño: 6 modelos de ML, sentimiento y polaridad política frente a un único clasificador. El SRS v0.2 se alinea con el diseño; OL-204, la Fase 4 y la Matriz del SDLC quedan desactualizados. | SDLC; Diseño | Actualizar el SDLC y el DECISION-LOG. |
| H-23 | 🟡 | Resumen diario: DL lista el “resumen diario por correo” como cambio futuro, pero el escenario 2 lo incluye. | DL; Diseño E2 | Confirmar el canal (RF-TRK-07). |
| H-24 | 🔴 | Cifrado por usuario: si el usuario pierde su clave pierde sus notas, la búsqueda solo funciona en su dispositivo y las copias de seguridad probadas quedan fuera de las condiciones de la beta (PZ-07). | Malla AN-04, PZ-07 | OQ-14: recuperación de clave y exportación. |
| H-25 | 🟡 | Datos abiertos sin login y suscripción conviven mal si no se define qué se cobra: el valor cobrable queda en alertas, ficha y brief, y Anotador. | Malla LG-02, NG-03 | OQ-17 antes del lanzamiento de febrero. |
| H-26 | 🟡 | Anclar notas a versión y artículo exige separar el articulado y versionar el texto; el esquema del diseño no lo contempla. | Malla AN-06 | Dependencia técnica; el alcance lo decide el Product Lead. |
| H-27 | 🟡 | Beta gratuita para servidores públicos y contratistas: régimen aplicable por verificar (Ley 1952/2019 u otro). | Malla LG-04 | Verificación jurídica a pedido. |
| H-28 | 🟡 | Lista de medios: el diseño habla de medios elegidos por el usuario y del Top 10; DT-03 fija una lista definida por el Product Lead. | Diseño E4; Malla DT-03 | Decidir qué tablas y pantallas rigen (OQ-06). |
| H-29 | 🟡 | No existen datos de entrenamiento; la relatoría aporta proyectos y votaciones, pero pueden faltar ejemplos etiquetados de proyectos y de noticias. | Malla PZ-04 | Definir las etiquetas que necesita la clasificación temática. |


## 7. Preguntas abiertas

OQ-01 a OQ-13 vienen de la v0.1; OQ-14 a OQ-21 son nuevas.

| ID | Pregunta | Bloquea | Quién decide | Estado |
| --- | --- | --- | --- | --- |
| OQ-01 | ¿Quién es el cliente y quiénes son los usuarios? | RF-AUT-05 | — | Cerrada: miembros de UTL y congresistas (NG-01, NG-05, US-07) |
| OQ-02 | ¿Qué rol tiene el equipo frente a los datos y quién es sujeto obligado de PQRS y transparencia? | RNF-PRIV-04 | Product Lead con asesoría jurídica | Parcial: responsable de los datos de cuenta; PQRS fuera (LG-01, LG-02). Falta revisar la figura de encargado. |
| OQ-03 | ¿Qué significa “tiempo real” y cada cuánto se actualiza un proyecto? | RF-TRK-03 | — | Cerrada: diaria y bajo demanda (Diseño E2) |
| OQ-04 | ¿Cuáles son los 5 proyectos priorizados, quién los define y son por usuario o globales? | RF-TRK-06 | Product Lead | Parcial: 5 recurrentes más cualquier otro bajo demanda; falta decidir si la lista es por usuario o global |
| OQ-05 | ¿Qué contienen el brief y la ficha y bastan plantillas y extracción sin LLM? | RF-BRF-01/02 | Product Lead | Parcial: contenido definido en el diseño y salida en Word; falta el formato y si el resumen es extractivo |
| OQ-06 | ¿Qué medios se rastrean, con qué acceso y cuál es la fuente del Top 10? | RF-MED-01, RF-MED-08 | Product Lead | Parcial: lista fija del Product Lead (DT-03); falta la lista y la fuente del ranking |
| OQ-07 | ¿La app móvil y el push van en v1.0 o v2.0? | RNF-PLT-02 | — | Cerrada: web adaptada, sin tiendas ni push en la beta |
| OQ-08 | ¿Cuál es la taxonomía de temas y qué significa “impacto”? ¿Se permite deep learning que no sea LLM? | RF-ML-01, RF-CON-10 | Datos y Product Lead | Parcial: impacto = extracción (E1) y sin scoring; falta la taxonomía |
| OQ-09 | ¿Cuántos usuarios y qué carga se esperan? ¿Qué disponibilidad y RPO justifican el costo? | RNF-DIS, RNF-RND | Product Lead y Backend | Abierta (PZ-06) |
| OQ-10 | ¿De dónde se obtiene el histórico? | RF-ING-07 | Datos | Parcial: relatoría de la Cámara y del Senado (PZ-04) |
| OQ-11 | ¿Qué roles y permisos existen y qué datos son públicos sin sesión? | RF-AUT-04/05 | Product Lead | Parcial: un solo rol; datos legislativos públicos sin login; falta el límite anónimo |
| OQ-12 | ¿Cuáles son los criterios de aceptación? | RNF-OPS-06 | Product Lead | Abierta: la aceptación es interna |
| OQ-13 | ¿Qué dominio público se usará y en qué país está el centro de datos? | RNF-SEG-05, RNF-PRIV-05 | Backend | Abierta: el dominio depende del nombre comercial |
| OQ-14 | ¿Cómo se recupera la clave de cifrado de las notas y se pueden exportar mientras la cuenta esté activa? | RF-ANO-05, RF-ANO-09 | Product Lead, Backend y jurídico | Abierta (AN-04, AN-10) |
| OQ-15 | ¿Qué son las constancias y entran en la beta? | — | Product Lead | Abierta (US-01) |
| OQ-16 | ¿Cuál es la fuente de las citaciones de control político y cómo consume el tracker las decisiones de la Corte Constitucional? | RF-ALT-04, IE-12 | Product Lead y Datos | Abierta (US-05) |
| OQ-17 | ¿Qué es gratuito y qué se cobra, dado que los datos legislativos son abiertos? | RF-AUT-04, RF-CMP-09 | Product Lead | Abierta antes de febrero |
| OQ-18 | ¿Cuál es el nombre comercial y se registra la marca? | RF-BRF-04 | Product Lead | Abierta (LG-05) |
| OQ-19 | ¿Qué régimen aplica a una beta gratuita para servidores públicos y contratistas? | RF-CMP-10 | Verificación jurídica | Abierta (LG-04) |
| OQ-20 | ¿Se confirma el umbral de 200 UVT para no facturar electrónicamente? | CON-15 | Contador o DIAN | Abierta (NG-03) |
| OQ-21 | ¿El impacto (RF-CON-10) y la malla de 35 preguntas (RF-CON-15) entran en la beta? | RF-CON-10, RF-CON-15 | Product Lead | Abierta: PZ-03 solo menciona “búsqueda y consulta” |


## 8. Propuestas del redactor (no son requisitos)

Ideas que no figuran en las fuentes. No se incorporaron a los requisitos, salvo P-03; quedan a decisión del Product Lead.

| ID | Propuesta |
| --- | --- |
| P-01 | Modelar los estados del proyecto según el trámite de la Constitución y la Ley 5/1992 (radicación, ponencia, debates, plenarias, conciliación, sanción, archivo) para cubrir RF-TRK-02. |
| P-02 | Retirada: proponía sustituir ARIMA por análisis de supervivencia; el Modelo 6 sale del alcance. |
| P-03 | Incorporada como RF-ING-09 (robots.txt, User-Agent, frecuencia y registro de condiciones de uso). |
| P-04 | Para un RPO < 1 h, archivar continuamente el WAL de PostgreSQL hacia S3 y probar la restauración. |
| P-05 | Registrar un dominio público real y cifrar el volumen de datos del VPS. |
| P-06 | Usar probabilidades calibradas en el clasificador y exponer la confianza real. |
| P-07 | Mostrar en cada proyecto la fecha y hora de la última captura, porque los datos pueden tener hasta 24 h. |
| P-08 | Resolver la pérdida de clave con una clave de recuperación que el usuario guarda y la plataforma no conoce (OQ-14). |


## Anexo A. Glosario

| Término | Definición |
| --- | --- |
| PL | Proyecto de ley. |
| Acto legislativo | Reforma constitucional con trámite propio (art. 375 de la Constitución). |
| UTL | Unidad de Trabajo Legislativo: equipo de apoyo de cada congresista (Ley 5/1992, art. 388, modificado por la Ley 186/1995). |
| Operador legislativo | Término del proyecto; el usuario concreto es un miembro de UTL o un congresista (NG-01). |
| Anotador | Módulo de notas privadas cifradas por usuario. |
| Beta | Salida pública gratuita hacia mediados de noviembre de 2026. |
| Escenario (E1–E4) | Cada uno de los cuatro flujos del paquete de diseño. |
| Malla de preguntas | Dos cosas: las 35 preguntas por proyecto del escenario 1 (RF-CON-15) y el documento MALLA-CAMBIO-UTL de este proyecto (fuente “Malla”). |
| SRS | Especificación de Requisitos de Software. |
| PQRS | Peticiones, quejas, reclamos y sugerencias (fuera de alcance). |
| RTO / RPO | Tiempo máximo de recuperación / pérdida máxima de datos aceptada. |
| DPA / PIA | Acuerdo de tratamiento de datos / evaluación de impacto de privacidad. |
| UVT | Unidad de Valor Tributario. |
| OL-xxx | Códigos de ticket del SDLC (OL-101 a OL-204). |


## Anexo B. Alcance de la verificación

- Verificado en línea: nombre de las leyes 2191/2022, 1712/2014 y 5/1992; estructura de la Ley 1755/2015 y plazos del art. 14 del CPACA sustituido; sujetos obligados del art. 5 de la Ley 1712/2014; art. 375 y art. 138 de la Constitución (Acto Legislativo 02 de 2023); art. 388 de la Ley 5/1992 modificado por la Ley 186/1995.
- No verificado: vigencia de la Ley 186/1995 (el texto señala un aparte inexequible sin identificarlo), Ley 1952/2019 aplicada a la beta gratuita, Ley 819/2003 art. 7, Ley 1480/2011, umbral de 200 UVT, numeración exacta de los arts. 3, 4 y 8 del CPACA, art. 162 de la Constitución y arts. 5 y 26 de la Ley 1581 con su decreto reglamentario; se citan de memoria y deben contrastarse.
- Estimaciones sin prueba: dimensionamiento del VPS (H-08) y aritmética de disponibilidad (H-06, calculada).
- No validado con usuarios: ningún requisito se ha contrastado con miembros de UTL ni congresistas.

