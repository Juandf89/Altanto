# Especificación de Requisitos de Software (SRS) — Operador Legislativo
Versión 0.6 — BORRADOR para aprobación del Product Lead · 26 de octubre de 2026 · No validado con usuarios.
Basado en: SRS v0.5 (13 de octubre), DISENO-NODE-HOSTINGER v0.1 (14 de octubre), los handoffs del 14 al 26 de octubre, OL-102 (evidencia de los portales, 16 de octubre), la prueba de seguridad del 21 de octubre y las decisiones del Product Lead de esos días. Sustituye a la v0.5. **Esta versión corrige la infraestructura; no cambia el alcance funcional de la beta salvo lo indicado en la sección 3.12.** El plan de desarrollo (PLAN-DESARROLLO-BETA v0.3) acompaña a esta versión.
## Resumen ejecutivo
**Cambios de la v0.6 (detalle en la sección 3.12).** El 14 de octubre el Product Lead descartó el VPS (su plan Business de Hostinger no lo incluye) y decidió alojar la beta como aplicación Node.js del hosting compartido. La v0.5 describía un VPS en Massachusetts con Ubuntu, MySQL 8.0, Redis, FastAPI, SQLAlchemy y Alembic, Prometheus y Grafana: nada de eso existe. Hoy la beta es **una aplicación Node.js 22 (Express) en el hosting compartido de Hostinger**, con **MariaDB 11.8** del plan, **caché y límite de solicitudes en la memoria del proceso**, despliegue automático desde la rama `deploy` de GitHub y la corrida diaria lanzada por un **Cron Job de hPanel** que llama a un endpoint protegido. Está en producción en `https://congreso.datalexlab.com` desde el 16 de octubre, con datos reales de la Cámara y del Senado (los lectores de OL-102 se verificaron desde el hosting). El monitoreo de medios (módulo 4) se adelantó y también está en producción (20 de octubre). La API tiene documentación en `/docs` y `/openapi.yaml` (21 de octubre). La prueba de seguridad del 21 de octubre encontró un hallazgo alto, el límite por IP evadible, ya corregido y verificado el 26 de octubre (H-46). El único requisito en 🔴 de la v0.5 (RNF-SEG-04) deja de serlo; los demás conteos de estado no se recalcularon en esta versión. **Los números de horas y de capacidad (H-14) son los de la v0.5 y no se actualizaron.** Lo que no está verificado sigue marcado como tal (sección 6, H-47 a H-51).
Cambios de la v0.5 (detalle en la sección 3.10). Al revisar la v0.4 se decidieron dos hallazgos de severidad alta. D13-12: la captura bajo demanda se guarda en la base de datos, en las mismas tablas que la tarea programada y marcada con su origen; Redis solo limita solicitudes y evita capturas simultáneas del mismo proyecto. D13-13: la apertura del 2 de noviembre de 2026 es la Ola 1 del plan de desarrollo con sus cinco palancas de reducción; las Olas 2 y 3 (clasificación temática, impacto fiscal y social, brief y ficha, y monitoreo de medios) van después y se listan en la sección 3.11. Con horas netas (unas 199) la Ola 1 con palancas solo cabe si la estimación resulta optimista y las palancas ahorran casi lo máximo; el Product Lead eligió ese escenario conociendo el riesgo (H-14). Con los hallazgos de severidad media se decidió además: (D13-14) las Olas 2 y 3 son una segunda entrega de la misma beta; (D13-15) a los 30 días se anonimiza la IP y se conserva el resto del registro de eventos; (D13-16) los datos abiertos quedan sujetos a las condiciones de reutilización de cada fuente; (D13-17) las rutas /admin no se publican en la beta; (D13-18) se confirman las palancas L2 y L3; (D13-19) se confirma que la tarea programada no corre en festivos; y (D13-20) la votación guarda solo el resultado del debate. Después se decidió la plataforma y los datos: (D13-21) MySQL 8.0 en el VPS de Hostinger, sin Docker y con Redis como servicio del sistema, en lugar de PostgreSQL y Docker Compose; (D13-22) el subdominio es congreso.datalexlab.com; (D13-23) los valores de estado_dato y el contenido del JSON diario quedan definidos en el esquema de datos; (D13-24) la lista de medios son los 5 más leídos del país y los 5 más leídos a nivel internacional. El nuevo Anexo C lista las brechas entre el paquete de diseño (openapi.yaml y esquema_datos.sql) y este SRS.
La versión 0.4 aplica las decisiones del Product Lead del 13 de octubre de 2026 (sección 5.4, D13-1 a D13-11) sobre la v0.3. La beta sigue sin cuentas, sin Anotador y sin alertas. Además: una tarea programada actualiza de lunes a viernes todos los proyectos de los portales y la captura bajo demanda queda habilitada, anónima y guardada en la base con su origen (D13-12; en la v0.4 se decía «en caché»); se extrae el impacto fiscal y social del texto radicado, pero no se responde la malla de 35 preguntas; no se versiona el texto por artículo ni se emiten constancias; y cada día hábil se genera un resumen en JSON, sin pantalla, para servicios que se construirán después de la beta. El plazo es el 2 de noviembre de 2026, festivo, con tres desarrolladores de 6 horas diarias.
El SRS vigente para la beta reúne 99 requisitos: 63 funcionales (53 de funciones, 1 de ML y 9 de interfaces externas) y 36 no funcionales. Otros 27 requisitos salen de la beta y se conservan, con su ID, en la sección 3.7; no se retiran del producto y su fecha de entrada no se asume. De los 99, 19 se construyen en las Olas 2 y 3, después del 2 de noviembre (sección 3.11). Ninguno ha sido validado con usuarios: las entrevistas a miembros de UTL (US-02) siguen pendientes.
Estado de los requisitos de la beta (conteos de la v0.5; en la v0.6 solo RNF-SEG-04 cambia de 🔴 a 🟡): 🟢 33 consistentes; 🟡 65 incompletos o ambiguos; 🔴 1 en la v0.5 (RNF-SEG-04), ahora 0.
Alcance posterior del resumen diario en JSON (D13-11, sección 2.7). En la beta el resumen diario es solo una estructura JSON, con todos los proyectos que cambiaron, disponible por API para el consumo de servicios, sin visualización. Los servicios que lo consuman (por ejemplo, alertas por WhatsApp y correo y un resumen en pantalla; lectura del redactor, por confirmar en OQ-25) se construyen después de la beta y se registran como RF-TRK-10, sin fecha ni estimación.
Capacidad frente a plazo (H-14, 🟡 riesgo aceptado). Del 14 al 30 de octubre hay 13 días hábiles: 234 horas brutas y unas 199 netas (descontando 15 % de reuniones y coordinación, suposición del redactor). La estimación del redactor, sin datos de velocidad del equipo, es de 390 a 632 horas para el alcance completo y de 250 a 392 horas solo para la Ola 1 (núcleo), con el ajuste de D13-12. El Product Lead eligió la Ola 1 con las cinco palancas del plan para el 2 de noviembre (D13-13, OQ-28 cerrada).
Qué cambió respecto de la v0.3 (detalle en la sección 3.9):
Entra: extracción de impacto fiscal y social (RF-CON-10), con los casos “no genera impacto fiscal” y “en solicitud al Ministerio de Hacienda y Crédito Público”.
Sale: la malla de 35 preguntas (RF-CON-15), el versionado del texto (RF-CMP-02) y las constancias (OQ-15).
Actualización: tarea de lunes a viernes sobre todos los proyectos de los portales; se cierra OQ-04 y proyecto_priorizado queda sin uso.
Captura bajo demanda anónima: H-31 pasa a riesgo aceptado.
Reformulaciones confirmadas: RF-CMP-01, 04, 05, 06 y RF-TRK-04 pasan a 🟢; RF-TRK-07 pasa a JSON diario.
Infraestructura: subdominio de un dominio existente del Product Lead, con Let’s Encrypt; desde la v0.5 es congreso.datalexlab.com (D13-22).
Metas de operación: se miden con la beta; no son criterio de aceptación.
Lo que sigue abierto (detalle en las secciones 6 y 7):
Capacidad (H-14): riesgo aceptado con la Ola 1; fecha de la segunda entrega de la beta con las Olas 2 y 3 (D13-14).
Modo de comparación de las barras fiscal–social (OQ-24) y servicios que consumirán el JSON diario (OQ-25).
Comparación de cambios cuando hay capturas bajo demanda intermedias (H-35).
Seguridad de infraestructura (RNF-SEG-04, H-15): el riesgo ya no son los puertos de un VPS; la base MariaDB del hosting solo acepta conexiones locales de la aplicación (acceso remoto apagado salvo pruebas puntuales).
Ubicación del centro de datos del hosting y base legal de la transmisión (H-17, H-48, OQ-13): sin verificar; se pregunta a Hostinger.
Metas de operación inconsistentes (H-07 a H-09): falta decidir si se fija un valor o una línea base a medir (OQ-09).
Borradores legales (política, aviso y términos) para revisión del Product Lead, y la evidencia de OL-102 (H-13).
## 1. Introducción
### 1.1 Propósito
Este documento especifica los requisitos funcionales y no funcionales del sistema Operador Legislativo (nombre provisional, LG-05). Sirve de base para el diseño, el backlog priorizado y las pruebas de aceptación de la beta.
### 1.2 Alcance
Operador Legislativo es una plataforma web, con API REST, que facilita a miembros de UTL y congresistas el seguimiento de proyectos de ley y de acto legislativo de la Cámara de Representantes y el Senado, usando solo fuentes públicas y machine learning clásico para clasificar temas. La beta tiene cuatro módulos: Consulta y Analítica (con extracción de impacto, sin malla de preguntas), Tracker Legislativo (con un resumen diario en JSON sin pantalla), Brief y Ficha Técnica, y Monitoreo de Medios; más los controles de cumplimiento y la limitación de solicitudes anónimas. No tiene cuentas, autenticación, Anotador ni alertas.
Fuera de alcance de la beta, según las decisiones del Product Lead y las fuentes: autenticación y cuentas de usuario, pasarela de pagos y facturación electrónica (llegan con el lanzamiento comercial), Anotador, alertas por WhatsApp y correo (y con ellas Twilio y el proveedor de correo), aplicaciones Electron y publicación en tiendas, notificaciones push, módulo PQRS, análisis de sentimiento y polaridad política, scoring de viabilidad, NER, clustering, pronóstico ARIMA, Telegram (adaptador futuro), APIs formales de las Corporaciones, Kubernetes, GraphQL, bodega de datos, Kafka y LLM. Fuera de la beta quedan también la malla de 35 preguntas, el versionado del texto por artículo y las constancias (D13-2, D13-7, D13-8). Los requisitos que salen de la beta se listan en la sección 3.7; este SRS no fija cuándo entran. El alcance posterior del resumen diario en JSON está en la sección 2.7. La mitigación “blockchain de actos” de la matriz de riesgos no se incorpora hasta que alguien la apruebe.
El alcance de la beta lo define el Product Lead, que comunicará los cambios. Con la decisión D13-13, la apertura del 2 de noviembre de 2026 contiene la Ola 1 del plan de desarrollo: del módulo 1, búsqueda, detalle e histórico; del módulo 2, el tracker completo con su resumen diario en JSON; y los controles de cumplimiento. Los demás elementos descritos arriba (clasificación temática, impacto fiscal y social, brief y ficha, y monitoreo de medios) forman la segunda entrega de la beta (D13-14, sección 3.11) y su fecha no se asume.
### 1.3 Convenciones
Estado: 🟢 consistente; 🟡 incompleto o ambiguo, requiere definición; 🔴 contradicción, error o vacío que bloquea.
Fuentes: SDLC (SDLC-OPERADOR-LEGISLATIVO), DL-n (decisión n del DECISION-LOG), SET (SETUP-CONFIGURATION), GH (GITHUB-SETUP-COMMANDS), CHK (EXECUTION-CHECKLIST), DESC (descripción del proyecto), Diseño En (escenario n del paquete de diseño; E0 es la arquitectura general), Malla XX-nn (pregunta nn de la dimensión XX de MALLA-CAMBIO-UTL v0.2), D8-n (decisión n del Product Lead del 8 de octubre de 2026, sección 5.3), D13-n (decisión n del Product Lead del 13 de octubre de 2026, sección 5.4), OQ-n (pregunta abierta), H-n (hallazgo), P-n (propuesta del redactor).
Prioridad: las fuentes no asignan prioridad a los requisitos; el alcance de la beta lo define el Product Lead, por lo que este borrador no incluye una columna de prioridad. El orden de construcción por olas está en el plan de desarrollo.
Estructura: adaptada de ISO/IEC/IEEE 29148 por elección del redactor; puede cambiarse.
IDs: los de las versiones anteriores se conservan; los requisitos retirados o diferidos no se renumeran ni se reutilizan.
Beta y fuera de la beta: las secciones 3.1 a 3.5 contienen solo lo que la beta debe cumplir. Lo que sale de la beta está en la sección 3.7 con su ID original.
### 1.4 Referencias
SRS-OPERADOR-LEGISLATIVO v0.1 y v0.2, y MALLA-CAMBIO-UTL v0.1 y v0.2.
Paquete de diseño: diagramas 00 a 05, openapi.yaml (v0.2.0: 16 rutas; la v0.1 tenía 23), esquema_datos.sql (v0.2: 23 tablas; la v0.1 tenía 29), malla_preguntas.md y LEEME_indice.md.
SDLC-OPERADOR-LEGISLATIVO.md, DECISION-LOG.md, SETUP-CONFIGURATION.md, GITHUB-SETUP-COMMANDS.md y EXECUTION-CHECKLIST.md.
HANDOFF-OPERADOR-LEGISLATIVO-2026-10-07.md y -2026-10-08.md, y las respuestas del Product Lead del 8 y del 13 de octubre de 2026.
PLAN-DESARROLLO-BETA v0.1 (capacidad, paquetes de trabajo, escenarios y riesgos).
Normas citadas y verificadas en la sección 4.
## 2. Descripción general
### 2.1 Perspectiva del producto
| Componente | Función | Tecnología |
| --- | --- | --- |
| Scrapers + ETL | Leen los portales del Senado y de la Cámara por sus endpoints propios (JSON y HTML, OL-102), normalizan, validan y cargan a MariaDB; los medios se leen por RSS. La corrida de lunes a viernes la dispara un Cron Job de hPanel que llama a `/interno/tareas/programada`; la captura bajo demanda corre dentro del mismo proceso web. | Node.js 22 (ESM), cheerio, robots-parser, yaml; sin BeautifulSoup ni Celery ni Airflow |
| Base de datos y caché | Proyectos, documentos (URL, hash y texto; no el archivo: el disco del hosting no es persistente), hitos, sesiones, noticias, ejecuciones de scraping y resumen diario. Las capturas bajo demanda se guardan en las mismas tablas, con su origen (programada o demanda), sin pisar lo cargado por la tarea programada (RF-ING-10, D13-12). **La caché y el límite de solicitudes viven en la memoria del proceso** (un solo proceso; se pierden al reiniciar). En la beta no guarda usuarios ni suscripciones. | MariaDB 11.8 del plan de hosting (mysql2); SQLite solo para las pruebas |
| API backend | Consulta, seguimiento, resumen diario en JSON, medios y cumplimiento. Toda la API de la beta es anónima y limita las solicitudes por IP. Sirve también la web compilada (un solo origen) y su documentación (`/docs`, `/openapi.yaml`). | Express 4 sobre Node.js 22 (`lsnode`), mysql2 |
| Servicio de ML | Inferencia local del clasificador temático y reentrenamiento. | scikit-learn (SVM + TF-IDF), MLflow |
| Extracción y documentos | Extrae el impacto fiscal y social del texto radicado y genera brief y ficha en Word. | Por definir (sin LLM) |
| Aplicación web | Cliente único para escritorio y celular. Guarda en el navegador los proyectos que el visitante sigue. | React, TypeScript, TailwindCSS (por confirmar con el Frontend Lead) |
| Infraestructura | Despliegue y operación. | **Hosting compartido Hostinger (plan Business, sin VPS)**: aplicación Node.js (Web App) con despliegue automático desde la rama `deploy` de GitHub (carpeta raíz `servidor`), subdominio `congreso.datalexlab.com` con TLS del proveedor, Cron Jobs de hPanel, copias diarias del plan, logs de ejecución en hPanel (Runtime logs); GitHub (código y despliegue). Centro de datos y retención de copias y logs: sin verificar (H-48). Sin Docker, Redis, Prometheus, Grafana, ELK ni PagerDuty. |
| Fuera de la beta | Autenticación y cuentas; alertas por WhatsApp y correo (despachador, Twilio, proveedor de correo); servicios que consumen el JSON diario; Anotador con cifrado por usuario; malla de 35 preguntas; pasarela de pagos. | Ver sección 3.7 |

### 2.2 Funciones del producto
Consulta y Analítica (E1): búsqueda con filtros, detalle, impacto fiscal y social extraído del texto (sin malla de preguntas) y clasificación temática.
Tracker Legislativo (E2): línea de tiempo por proyecto con hitos, estado y próximas sesiones; actualización de todos los proyectos de los portales de lunes a viernes; resumen diario como JSON para servicios, sin pantalla; agenda de sesiones; seguimiento local de los proyectos que elige cada visitante y captura bajo demanda, anónima y guardada en la base con su origen.
Brief y Ficha Técnica (E3): brief y ficha técnica en Word con la marca de la plataforma.
Monitoreo de Medios (E4): barrido de fuentes institucionales y medios, deduplicación, clasificación temática y relación con proyectos de ley; sin análisis de sentimiento.
Transversales: limitación de solicitudes anónimas, registro de eventos de operación, aviso de privacidad y términos, y datos legislativos abiertos sin login.
### 2.3 Partes interesadas y usuarios
| Parte | Rol | Fuente | Estado |
| --- | --- | --- | --- |
| Product Lead | Dueño del producto; define el alcance de la beta y comunica los cambios; revisa los documentos legales; crea los repositorios de GitHub. | Malla PZ-03; CHK | 🟢 |
| Miembros de UTL | Visitantes de la beta, sin cuenta. Pueden ser quienes paguen en el lanzamiento comercial. Más de 8 disponibles para entrevistas. | Malla NG-01, US-02; D8-1 | 🟢 |
| Congresistas | Visitantes de la beta, sin cuenta. Pueden ser quienes paguen en el lanzamiento comercial. | Malla NG-01, NG-05; D8-1 | 🟢 |
| Equipo de desarrollo (3): Backend, Frontend, Datos | Construcción, operación y guardia: 3 desarrolladores de 6 horas diarias cada uno. Los roles son los del SDLC; el Product Lead no los ha asignado. | DL-7; Malla PZ-02; D13-10 | 🟡 |
| Futuros usuarios: bancadas, gremios, ONG, periodistas, academia, directivos de entidades públicas | Ampliación posterior. Los directivos de entidades públicas reabren la venta al Estado. | Malla NG-06 | 🟡 |
| Cámara de Representantes y Senado | Fuentes públicas de datos; sin relación institucional por ahora y sin firmar aceptaciones. | Malla NG-07 | 🟢 |
| Contador | Confirma las condiciones de la facturación electrónica al activar el cobro (umbral de 3.500 UVT; ver CON-15). | Malla NG-03; D8-7 | 🟡 |
| Responsable de protección de datos | Designación o definición de la persona o área responsable, por decidir. | SDLC Matriz; RNF-PRIV-03 | 🟡 |

En la beta no hay roles porque no hay cuentas. El modelo de un solo rol por cuenta individual (NG-04, NG-05) queda para cuando entren las cuentas (RF-AUT-05, sección 3.7).
### 2.4 Restricciones
| ID | Restricción | Fuente | Nota |
| --- | --- | --- | --- |
| CON-01 | Solo machine learning clásico; sin LLM. El único modelo es el clasificador temático. | DL-1; Malla DT-02 | La descripción del proyecto aún menciona “deep learning”; actualizarla (H-11). |
| CON-02 | Infraestructura: la beta se aloja como aplicación Node.js en el hosting compartido de Hostinger (plan Business, que no incluye VPS; decisión del 14 de octubre, DN-1), con base MariaDB 11.8 del plan, sin acceso root, sin Docker, sin Redis propio, con un solo proceso y con disco no persistente. El acceso público usa el subdominio congreso.datalexlab.com (D13-22), con certificado TLS que gestiona el proveedor. | DISENO-NODE-HOSTINGER v0.1; D13-22; DN-1 | Sustituye el VPS de 4 núcleos y 8 GB (D13-21). Sigue abierto el dimensionamiento medido (H-08): límites de memoria y de tiempo por solicitud sin medir (H-51). |
| CON-03 | Canales de alerta: WhatsApp vía Twilio y correo; Telegram queda como adaptador futuro. No aplica a la beta (D8-3). | DL-3; Malla US-04 | Diferida (sección 3.7). |
| CON-04 | Ingesta de fuentes públicas por los endpoints que usan los propios portales: la Cámara por `admin-ajax` de WordPress (JSON, más la ficha HTML) y el Senado por `api/*.php` (JSON y fragmentos HTML). No hay APIs públicas documentadas ni relación institucional. | DL-4; Malla NG-07; OL-102 | Evidencia en OL-102-EVIDENCIA-2026-10-16.md; lectores verificados desde el hosting el 16 de octubre. Son endpoints internos que pueden cambiar sin aviso (H-49). |
| CON-05 | Cliente web con TypeScript; sin Electron, sin app instalable y sin tiendas durante la beta. | Malla US-03, PZ-03 | Reemplaza a React Native y Electron de DL-5. |
| CON-06 | Base de datos MariaDB 11.8 del plan de hosting, accedida con mysql2; sin Redis, sin ORM y sin Alembic: el esquema se aplica al arrancar con `CREATE TABLE IF NOT EXISTS` (`esquema/ola1.mariadb.sql`) y las pruebas usan SQLite (`node:sqlite`). | DL-6; DN-1 | Sustituye MySQL 8.0 con Redis, SQLAlchemy y Alembic (D13-21). La MariaDB del plan se verificó con la versión `11.8.9-MariaDB-log` (14 de octubre). Las pruebas contra MariaDB real se corren aparte y no todas se han corrido (H-47). |
| CON-07 | Equipo de 3 desarrolladores que dedican 6 horas diarias cada uno, y Product Lead. La beta se planifica por días hábiles (14 a 30 de octubre: 13 días, 234 horas brutas), sin sprints de 2 semanas. | DL-7; Malla PZ-02; D13-10 | El alcance completo no cabe en la capacidad; el Product Lead eligió la Ola 1 con palancas (D13-13, H-14). Con horas netas (unas 199) el margen es mínimo. Los roles Backend, Frontend y Datos son una suposición del redactor. |
| CON-08 | Cumplimiento normativo con registro de eventos y retención diferenciada; PQRS fuera de alcance. | DL-8; Malla LG-02 | Citas normativas con errores (sección 4). |
| CON-09 | Versionado del modelo con MLflow. | DL-9 |  |
| CON-10 | Disponibilidad objetivo 99.5 %. | DL-10 | Ver RNF-DIS-01. |
| CON-11 | GitFlow, GitHub Actions y revisión obligatoria. | DL-11 |  |
| CON-12 | Política de la plataforma WhatsApp (restricción externa): mensajes iniciados por la empresa fuera de la ventana de 24 h con plantillas aprobadas y consentimiento del usuario. No aplica a la beta (D8-3). | Política WhatsApp/Twilio | Diferida (sección 3.7). |
| CON-13 | Plazo: beta pública el 2 de noviembre de 2026, que es lunes festivo (Día de los Santos); el último día hábil es el viernes 30 de octubre. Lanzamiento comercial en febrero de 2027. Períodos legislativos: 20 jul–16 dic y 16 feb–20 jun. | Malla PZ-01, PZ-08; CP art. 138; D13-10 | Reemplaza “mediados de noviembre”. Festivos verificados en línea (sección Anexo B). El período actual termina el 16 de diciembre; el siguiente empieza el 16 de febrero. |
| CON-14 | El alcance de la beta lo define el Product Lead, que comunicará los cambios; este SRS no aplica recortes ni ampliaciones. La versión 0.4 recoge sus decisiones del 13 de octubre. | Malla PZ-03; D8-1 a D8-6; D13-1 a D13-11 |  |
| CON-15 | Modelo de ingresos: suscripción por usuario. La beta es gratuita, sin cuentas y sin pasarela de pagos; la pasarela y la autenticación llegan con el lanzamiento comercial. Facturación electrónica: el umbral es de 3.500 UVT (art. 437, par. 3, del Estatuto Tributario). Con UVT 2026 de $52.374 (Res. DIAN 000238 de 2025) equivale a $183.309.000. | Malla NG-03, PZ-03; D8-7 | Corrige el “umbral de 200 UVT” de la v0.2 y la cita del art. 615. Ver sección 4 y OQ-20. |
| CON-16 | Solo fuentes públicas; sin relación institucional con la Cámara ni el Senado. | Malla NG-07 |  |

### 2.5 Supuestos y dependencias
Los portales públicos son extraíbles de forma confiable y su HTML cambia con poca frecuencia: el Product Lead ejecutó un script en Python y confirmó que la extracción funciona como plantea el SRS (OL-102, D8-7). La evidencia no está adjunta.
Las entrevistas a miembros de UTL, de los que hay más de 8 disponibles, reemplazan la reunión de OL-101 con las Corporaciones (US-02).
Los datos de entrenamiento no existen hoy; la relatoría de la Cámara y del Senado permite probar con datos reales (PZ-04).
El servidor de Hostinger ya está contratado (PZ-06). Los repositorios de GitHub no existen todavía: el Product Lead los crea al terminar la sesión del 13 de octubre (D13-10).
La fecha de la beta (2 de noviembre) es festivo; el trabajo se planifica hasta el viernes 30 de octubre y el 2 de noviembre queda como reserva.
Los mockups de Figma de OL-203 deben rehacerse para la línea de tiempo y la web adaptada, sin inicio de sesión, registro, configuración de alertas, Anotador ni malla de preguntas.
El navegador del visitante conserva los datos locales (RF-TRK-09); si los borra, pierde su lista de proyectos.
### 2.6 Criterio de éxito de la beta
Definido por el Product Lead el 8 de octubre de 2026 (D8-6), con sus palabras: “la facilidad de la disponibilización de los datos en vivo y look and feel del beta, la experiencia UX/UI lista para disponibilizar por el usuario”. Reemplaza al criterio de la v0.2 (usuarios registrados y de pago, NG-09), que no se puede medir sin registro.
| Eje | Qué mide | Requisito | Estado |
| --- | --- | --- | --- |
| Disponibilización de datos en vivo | Qué tan fácil es poner a disposición del usuario los datos del Congreso actualizados. | RNF-OPS-05; RF-TRK-03; RF-ING | 🟡 |
| Look and feel y UX/UI | Que la experiencia de la beta esté lista para que el usuario la use. | RNF-OPS-05; RNF-USA-01, 02 | 🟡 |

Ambos ejes están en 🟡 porque faltan los indicadores y las cifras que los vuelvan medibles (OQ-22), y porque “en vivo” se atiende con una actualización de lunes a viernes y la captura bajo demanda (H-30, D13-3). Las metas de operación (disponibilidad, recuperación y latencia) se prueban con la beta: se miden y no son criterio de aceptación (D13-5). La propuesta P-09 sugiere indicadores; no son requisitos.
### 2.7 Resumen diario en JSON: alcance en la beta y después de la beta
Anotado por decisión del Product Lead (D13-1, D13-9 opción 9.6 B y D13-11) para que el alcance quede claro desde el principio. En la beta el resumen diario es solo una estructura JSON disponible por API para el consumo de servicios, sin visualización. Los servicios que lo consumen se construyen después de la beta.
| Etapa | Qué incluye | Qué no incluye | Requisitos |
| --- | --- | --- | --- |
| En la beta | Generar un JSON por día hábil con todos los proyectos que cambiaron y las sesiones nuevas, o la marca “sin novedad”; guardarlo; exponerlo por API; mantener su estructura estable y versionada (schema_version). Se alimenta de la detección de cambios de cada corrida de la tarea programada. | Pantalla o visualización; alertas; envío por correo o WhatsApp; resumen por visitante; cuentas. | RF-TRK-04, RF-TRK-07; RF-ING-03; RNF-MNT-03 |
| Después de la beta | Servicios que consumen el JSON: alertas por WhatsApp y correo, y resumen en pantalla. Es una lectura del redactor, por confirmar (OQ-25). Sin fecha y sin estimación. | — | RF-TRK-10 (sección 3.7); RF-ALT-01 a 04 y 07; RF-TRK-05 |

Consecuencias para el diseño de la beta:
El JSON es un contrato: toda ampliación posterior debe poder leerse sin cambiar la estructura de la beta; un cambio incompatible sube schema_version.
No se arma por visitante. Contiene todos los proyectos que cambiaron; cualquier filtro por los proyectos que sigue cada visitante queda a cargo de quien lo consuma.
Se alimenta solo de las corridas de la tarea programada (origen = programada). La detección de cambios compara contra el estado que dejó la corrida programada anterior, de modo que una captura bajo demanda intermedia no oculte un cambio ni lo duplique (D13-12, H-35).
## 3. Requisitos específicos
Las secciones 3.1 a 3.6 describen lo que debe cumplir la beta. La sección 3.7 conserva los requisitos que salen de la beta; la 3.8 resume los cambios de la v0.2 a la v0.3 y la 3.9 los de la v0.3 a la v0.4, la 3.10 los de la v0.4 a la v0.5 y la 3.11 los requisitos que se construyen después del 2 de noviembre.
### 3.1 Requisitos funcionales
#### 3.1.1 Acceso y limitación de solicitudes
| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-AUT-02 | Limitar las solicitudes anónimas a la API por dirección IP y responder con HTTP 429 al superar el límite. | SDLC OL-201; Hand-off; D8-5 | 🟡 | Antes: 100 solicitudes por minuto por usuario autenticado. Ahora es requisito de la beta y no hay usuarios. El valor del límite lo fija el Backend (commit en el backlog al montar el repositorio). Detrás de un proxy debe tomar la IP real del visitante. Ver H-31 para los endpoints costosos. El openapi.yaml no define la respuesta 429 (con Retry-After): hay que agregarla (Anexo C). |
| RF-AUT-04 | Exponer sin autenticación todos los datos legislativos públicos por API, en formatos abiertos. En la beta toda la API es anónima. | Malla LG-02; Ley 1712/2014; D8-1 | 🟡 | Reemplaza la cita de la Ley 2191/2022 (H-03). Los endpoints públicos de la beta son los de la Ola 1 del Anexo C; las rutas /admin no se publican (D13-17). El openapi.yaml exige JWT en todas las rutas (security: bearerAuth) y hay que quitarlo (H-41). Falta qué parte del valor se cobra después (H-25, OQ-17). |

Los requisitos RF-AUT-01 (OAuth2/JWT), RF-AUT-03 (inicio de sesión y registro), RF-AUT-05 (un rol, cuenta individual) y RF-AUT-06 (autorregistro) salen de la beta; ver sección 3.7.
#### 3.1.2 Módulo 1 — Consulta y Analítica
| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-CON-01 | Búsqueda avanzada de proyectos de ley y de acto legislativo con filtros por comisión, número de proyecto, palabra y fecha de radicación (GET /proyectos). | Diseño E1; openapi.yaml; Malla AN-02 | 🟢 | Filtros según el escenario 1. La estructura real de los portales se confirma con la evidencia de OL-102 (H-13). |
| RF-CON-02 | Búsqueda de texto completo (parámetro q). | SDLC OL-202; Diseño E1 | 🟡 | El esquema indexa el texto extraído de los documentos (índice FULLTEXT ft_documento_texto en MySQL); falta definir si la búsqueda cubre el articulado completo o secciones. Palanca L5 (D13-13): se usan los índices FULLTEXT de MySQL y se conservan los filtros de RF-CON-01 sin agregar otros (lectura del redactor de “sin filtros adicionales”, por confirmar). |
| RF-CON-03 | Detalle de un proyecto (GET /proyectos/{proyectoId}) con estado, hitos, votaciones, documentos, brief y ficha técnica. | openapi.yaml; Diseño E1, E3 | 🟢 | Se retiraron las predicciones de la v0.1. |
| RF-CON-04 | Histórico del proyecto: historial de estados (hitos y cambios de estado). No versiona el texto por artículo. | SDLC OL-201; Malla AN-06; D13-8 | 🟢 | Sin el Anotador no hace falta versionar el texto por artículo (D13-8). El versionado pasa a la sección 3.7 con RF-CMP-02. Cierra H-26. |
| RF-CON-05 | Consulta del estado actual de un proyecto (GET /proyectos/{id}/estado). | SDLC Matriz | 🟡 | Ya no responde a la Ley 1755 (PQRS fuera de alcance). Se solapa con RF-CON-03 y RF-TRK-02: consolidar o justificar. |
| RF-CON-06 | Descargar los documentos originales del proyecto almacenados en el repositorio propio (GET /proyectos/{id}/documentos). | Diseño E1; openapi.yaml; Malla DT-01 | 🟡 | El esquema guarda copia, hash y texto extraído. La reutilización de datos públicos se verificó contra la Ley 1712/2014 (D8-7); las condiciones de uso de cada portal siguen en RF-ING-09. D13-16: la descarga de los documentos de una fuente se habilita cuando sus condiciones de uso queden registradas. |
| RF-CON-07 | Exportación masiva de datos públicos en JSON, CSV y XML (GET /proyectos/export?formato=json&ano=2026). | SDLC Matriz; Malla LG-02 | 🟡 | Más parámetros que formato y año no están definidos. No figura en el openapi.yaml del diseño. Palanca L5 (D13-13): en la beta solo JSON; CSV y XML quedan para después. D13-16: la exportación de una fuente se habilita cuando sus condiciones de uso queden registradas (RF-ING-09). |
| RF-CON-08 | Clasificar automáticamente el tema de cada proyecto (Modelo 1). | SDLC OL-204; Malla AN-02 | 🟡 | Taxonomía de categorías no definida (solo ejemplos: Tributaria, Laboral, Salud). Ver RF-ML-01. |
| RF-CON-10 | Extraer del texto radicado (exposición de motivos, ponencias y conceptos) el impacto fiscal, el impacto social y las fuentes de financiación, y mostrarlos con su evidencia. Si la etiqueta existe pero dice que el proyecto no genera impacto fiscal, o que está en solicitud al Ministerio de Hacienda y Crédito Público, registrar esa declaración tal cual; si no consta, declararlo “no reportado” o “no extraíble” sin estimarlo. | Diseño E1; esquema_datos.sql; D13-2 | 🟡 | Entra en la beta (D13-2). Por regla general la etiqueta está en la exposición de motivos. Los dos casos del Product Lead tienen valores propios en estado_dato: declarado_sin_impacto y en_tramite_ministerio (D13-23). Es extracción, no predicción; el método no tiene modelo asignado (P-11 propone reglas). Base legal del impacto fiscal sin verificar (sección 4). |
| RF-CON-14 | Mostrar barras comparativas fiscal frente a social, normalizadas por percentil, doble eje o valor absoluto. | Diseño E1 (LEEME) | 🟡 | El diseño deja pendiente el modo de comparación; propone percentil (decisión 4 del LEEME). Depende de que RF-CON-10 entregue valores numéricos: si el impacto queda como texto o declaración, la barra no aplica. Confirmar si entra en la beta (OQ-24). |
| RF-CON-16 | Cubrir los proyectos de acto legislativo en búsqueda, seguimiento, ficha y brief, y clasificación temática desde la primera salida. | Malla AN-02; CP art. 375 | 🟡 | Trámite propio (art. 375 CP). El scoring de viabilidad que se había marcado para estos proyectos sale del alcance. Depende de la evidencia de OL-102. |

#### 3.1.3 Módulo 2 — Tracker Legislativo
El módulo 2 es seguimiento: no usa ML, ni análisis de sentimiento, ni predicción de fechas. En la beta no envía alertas (D8-3) y el resumen diario es solo un JSON para servicios, sin pantalla (D13-1, sección 2.7).
| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-TRK-01 | Mostrar una línea de tiempo interactiva del proyecto de interés, esté o no entre los que sigue el visitante, con hitos, estado y próximas sesiones. | Diseño E2; Malla | 🟡 | Reemplaza el dashboard de 5 widgets de la v0.1: hay que rehacer los mockups de OL-203. |
| RF-TRK-02 | Registrar y mostrar los hitos del trámite (radicación, ponencias, aprobación en comisión y plenaria, conciliación, sanción, archivo), votaciones y cambios de estado. | Diseño E2; esquema_datos.sql | 🟡 | El esquema ya trae tipos de hito; falta el catálogo completo de estados (P-01). |
| RF-TRK-03 | Mantener el seguimiento de los proyectos actualizado cada día hábil, no en tiempo real, mediante la tarea programada (RF-ING-03) y, además, la captura bajo demanda (RF-ING-10). | Diseño E2; D13-3 | 🟡 | Resuelve H-01 y OQ-03. Reformulación del redactor sin cambio de alcance (R-9): la v0.4 repetía aquí el mecanismo de RF-ING-03 y la cobertura de RF-TRK-06; este requisito queda como la frescura que ve el visitante. Sábados, domingos y festivos no hay corrida programada: los datos pueden tener más de 24 h tras un fin de semana (P-07: mostrar la fecha de la última captura). La métrica de éxito habla de datos “en vivo” (H-30, OQ-22). |
| RF-TRK-04 | Detectar cambios de estado, de hitos y nuevas sesiones comparando cada captura con la anterior, y registrarlos en el histórico del proyecto; no genera eventos de alerta. | Diseño E2; SDLC §2.5; D8-3; D13-9 (9.5 A) | 🟢 | Confirmado por el Product Lead (D13-9, opción A). Alimenta el JSON diario (RF-TRK-07). Aclaración v0.5 (D13-12), por confirmar: la comparación que alimenta el JSON es contra el estado que dejó la corrida programada anterior, no contra una captura bajo demanda intermedia (H-35). |
| RF-TRK-06 | Cubrir con el seguimiento todos los proyectos en trámite de los portales (los que actualiza la tarea de RF-ING-03) y permitir capturar bajo demanda cualquier proyecto por su número (RF-ING-10). | Diseño E2, E3; Malla; D13-3 | 🟡 | Reformulación del redactor sin cambio de alcance (R-9): este requisito queda como la cobertura. Cierra OQ-04: sin lista priorizada, la tabla proyecto_priorizado no se usa. Con la palanca L1 (D13-13), “todos” son los proyectos en trámite, sin archivados ni histórico (OQ-26 cerrada). “En trámite” se entiende sin importar el año de radicación, porque un proyecto puede continuar en la legislatura siguiente (Constitución art. 162, sin verificar); lectura del redactor, por confirmar. La lista que elige cada visitante vive en su dispositivo (RF-TRK-09) y no condiciona al servidor. |
| RF-TRK-07 | Generar cada día hábil un JSON con todos los proyectos que cambiaron y las sesiones nuevas, registrar “sin novedad” cuando no los haya y exponerlo por API para el consumo de servicios; sin pantalla en la beta. | Diseño E2; D13-1; D13-9 (9.6 B); D13-11 | 🟡 | Contenido definido en el esquema de datos y en ResumenDiarioDia de openapi.yaml (D13-23): fecha, schema_version, lista de cambios (id y número del proyecto, tipo de cambio, valor anterior y nuevo, fecha, enlace de la fuente), sesiones nuevas e indicador “sin novedad”. La ruta de la API se define en el openapi.yaml. La estructura debe ser estable porque la consumirán servicios posteriores a la beta (RF-TRK-10, sección 2.7). Resuelve H-23. Es por día hábil, con el calendario de festivos de RF-ING-03, y cubre los cambios desde el último JSON generado (D13-19). |
| RF-TRK-08 | Mantener la agenda de sesiones de comisión y plenarias y mostrarla en la aplicación (GET /agenda/sesiones). | Diseño E2; openapi.yaml | 🟡 | Función nueva. Depende de que los portales publiquen la agenda. La programación de alertas por suscripción salió de la beta. |
| RF-TRK-09 | Permitir que cada visitante elija los proyectos que sigue y guardarlos en su propio dispositivo, sin cuenta ni registro en el servidor. | D8-4 | 🟡 | Requisito nuevo. Los datos viven en el navegador: no se sincronizan entre dispositivos y se pierden si el visitante borra los datos del sitio. Falta definir si hay tope de proyectos y si la lista se exporta o importa. |

RF-TRK-05 (suscripción a un proyecto) sale de la beta; ver sección 3.7. RF-TRK-10 (consumo del JSON diario por servicios) es posterior a la beta y está en la sección 3.7.
#### 3.1.4 Módulo 3 — Brief y Ficha Técnica
| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-BRF-01 | Generar el brief de cada proyecto con el objeto, el resumen de la exposición de motivos y la intención, y los ponentes. | Diseño E3 | 🟡 | Sin LLM (DL-1): definir si el resumen es extractivo o por plantilla (OQ-05, H-05). |
| RF-BRF-02 | Generar la ficha técnica mapeando los datos a los campos del formato preestablecido y validando los campos obligatorios. | Diseño E3; esquema_datos.sql | 🟡 | Faltan el formato (plantilla) y sus campos obligatorios; el esquema tiene ficha_plantilla por tipo y versión. |
| RF-BRF-03 | Mostrar el brief y la ficha en la aplicación web, en escritorio y celular. | Diseño E3; SDLC F4 | 🟢 | Reemplaza la BriefPage de Electron. |
| RF-BRF-04 | Entregar la ficha y el brief en Word (.docx) con la marca de la plataforma. | Malla US-06 | 🟢 | Sin PDF ni mensaje para reenviar. La marca depende del nombre comercial (OQ-18). La regla de que las notas nunca van en la ficha (AN-07) salió con el Anotador. |
| RF-BRF-05 | Generar brief y ficha de los proyectos recurrentes con actualización periódica y de cualquier otro proyecto bajo demanda. | Diseño E3 | 🟢 |  |

#### 3.1.5 Módulo 4 — Monitoreo de Medios
| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-MED-01 | Barrer fuentes institucionales (Corte Suprema, Corte Constitucional, Consejo de Estado, Fiscalía, Contraloría, Procuraduría) y los medios de comunicación de la lista fija: los 5 más leídos del país y los 5 más leídos a nivel internacional (D13-24). | Diseño E4; Malla DT-03 | 🟡 | DT-03: lista fija que define el Product Lead, con origen y metodología. Rige la lista fija de DT-03 (H-28): los 5 medios más leídos del país y los 5 más leídos a nivel internacional (D13-24); falta la fuente y la metodología del ranking (OQ-06). |
| RF-MED-05 | Normalizar cada noticia (fuente, fecha, titular, enlace) y eliminar duplicados. | Diseño E4 | 🟢 | Guardar solo estos campos reduce el riesgo de derechos de autor (H-18); falta decidir si se guarda texto completo para clasificar. |
| RF-MED-06 | Clasificar temáticamente cada noticia y relacionarla con proyectos de ley (Modelo 1). | Diseño E4; Malla | 🟡 | Mismo clasificador de RF-ML-01; faltan taxonomía y datos etiquetados de noticias (PZ-04). |
| RF-MED-07 | Consultar noticias filtrando por fuente, fecha, tema y proyecto relacionado (GET /noticias). | Diseño E4; openapi.yaml | 🟢 |  |
| RF-MED-08 | Mostrar el resumen de noticias y los medios más leídos: los 5 del país y los 5 internacionales, con origen y metodología registrados (D13-24). | Diseño E4; LEEME | 🟡 | La fuente del ranking sigue pendiente (decisión 3 del LEEME; OQ-06). US-01 pide informes de noticias priorizadas. |

#### 3.1.6 Alertas internas de operación
En la beta no hay alertas a usuarios. Solo se conserva la alerta interna del equipo. Los requisitos RF-ALT-01, 02, 03, 04 y 07 salen de la beta (sección 3.7).
| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-ALT-06 | Alertar internamente si el scraper falla dos días seguidos. | DL-4 | 🟡 | Canal de destino de la alerta interna no definido; ya no puede ser WhatsApp ni correo de usuarios (D8-3). |

#### 3.1.7 Ingesta de datos
| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-ING-01 | Extraer datos de los portales del Senado y de la Cámara por sus endpoints propios (listado en JSON y detalle en HTML) y de los medios por RSS; la Gaceta, las altas cortes y los órganos de control quedan para las Olas 2 y 3. | Diseño E0–E4; SDLC OL-102; D8-7 | 🟢 | Evidencia de OL-102 del 16 de octubre; lectores probados desde el hosting. Sustituye a BeautifulSoup4. Riesgos de los endpoints internos en H-49. |
| RF-ING-02 | Mantener por fuente un archivo de configuración YAML versionado (`raspador/config/*.yaml`) con el catálogo de estados del portal y su etapa, y marcar cada fuente como verificada o no; en producción solo corren las verificadas. | SDLC F3; DL-4 | 🟢 | Ya no hay selectores CSS: los portales entregan JSON. El lector genérico por selectores CSS se conserva solo para las pruebas. |
| RF-ING-03 | Ejecutar el scraping de lunes a viernes mediante un Cron Job de hPanel que llama con `curl` y un token a `POST /interno/tareas/programada` (hora de Bogotá; el cron del hosting corre en UTC: 7:00 de Bogotá = `0 12 * * 1-5`), que actualiza los proyectos de los portales. La tarea se salta sola los festivos nacionales (D13-19) y tiene un tope de 10 minutos por fuente; lo que no alcanza lo recogen las corridas siguientes. | DL-4; Diseño E2; D13-3; DN-5 | 🟡 | Sustituye al cron del sistema, Celery beat y Airflow. La corrida solo pide el detalle de los proyectos nuevos o cuyo estado o comisión cambió (`detalle_solo_si_cambia`). Zona horaria del cron y registro de la corrida por verificar el 27 de octubre (H-47). Calendario de festivos de la v0.5 sin cambio. |
| RF-ING-04 | Normalizar y validar la calidad de los datos extraídos antes de cargarlos. | SDLC F3; Diseño E0 | 🟡 | Reglas de validación no definidas. |
| RF-ING-05 | Reintentar con espera exponencial ante 429, 502, 503 y 504; no esquivar bloqueos (si un portal responde 403 se deja de pedirle) y respetar la pausa entre solicitudes. | SDLC Release Notes (ejemplo) | 🟢 | Implementado en `raspador/fetcher.mjs` (User-Agent propio, robots.txt, pausa de 2 s, tres reintentos). |
| RF-ING-06 | Detectar cambios en la estructura de las respuestas de los portales y registrarlos en la ejecución: si falta un campo esperado, la página se reporta como problema de estructura y la corrida lo muestra. | SDLC OL-102; DL-4 | 🟢 | Sustituye al changelog de HTML. |
| RF-ING-07 | Cargar el histórico disponible en la relatoría de la Cámara y del Senado para pruebas y para entrenar el clasificador. | Malla PZ-04 | 🟡 | Los datos de entrenamiento no existen hoy; la relatoría aportaría proyectos y votaciones, no necesariamente ejemplos etiquetados (H-29). |
| RF-ING-08 | Extraer como mínimo título, autor, comisión, estado y votación de cada proyecto. | SDLC OL-102, OL-202; D13-20 | 🟢 | D13-20: la votación es el resultado del debate (aprobado, negado u otro), con el conteo de votos a favor y en contra si el portal lo trae; no se guarda el voto de cada congresista. |
| RF-ING-09 | Respetar robots.txt y los términos de uso de cada fuente, identificar el User-Agent y limitar la frecuencia; registrar las condiciones de uso por fuente. | Malla DT-01; P-03 de v0.1 | 🟡 | La reutilización de información pública está respaldada por la Ley 1712/2014 (D8-7), pero esto no sustituye revisar el robots.txt y los términos de cada portal antes de la beta. D13-16: es la condición para habilitar, fuente por fuente, la exportación masiva (RF-CON-07) y la descarga de documentos (RF-CON-06). |
| RF-ING-10 | Capturar un proyecto bajo demanda por su número (POST /v1/proyectos/captura), de forma anónima. El resultado se guarda en la base de datos, en las mismas tablas que la tarea programada, marcado con su origen (demanda) y la fecha de captura. Si el proyecto ya tiene una captura dentro del umbral de vigencia (24 horas por defecto), se devuelve lo guardado sin volver a extraerlo, y una captura nunca reemplaza datos cargados por la tarea programada. La captura corre dentro del proceso web, con un tope de capturas simultáneas y un candado en memoria por proyecto; la consulta de su estado es pública (GET /v1/proyectos/captura/{ejecucionId}). | Diseño E2, E3; openapi.yaml; D13-1; D13-4; D13-12; D13-17 | 🟢 | Probada en producción el 16 de octubre (Senado 298/26 en 2 s, Cámara 435/2026C en 5 s). Si el hosting reinicia el proceso a mitad de una captura, queda «interrumpida» y hay que pedirla de nuevo (H-51). El límite por IP de RF-AUT-02 sigue aplicando (H-31, riesgo aceptado). |

#### 3.1.8 Cumplimiento y registro de eventos
| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-CMP-01 | Registrar eventos de operación (acción, objeto, fecha-hora, IP y resultado) sin identificar usuarios, porque la beta no tiene cuentas. | SDLC OL-202; D8-1; D13-9 (9.1 a) | 🟢 | Confirmado como está (D13-9, opción a). La IP puede ser dato personal (RNF-PRIV-04) y se anonimiza a los 30 días (RF-CMP-06, D13-15). “Inmutable” no es requisito de la beta. El esquema del diseño no tiene tabla de auditoría: se agrega (WP1). |
| RF-CMP-04 | Atender los derechos del titular de datos personales (conocer, actualizar, rectificar, suprimir y revocar) por el canal de contacto que indique la política de tratamiento. | SDLC Matriz (Ley 1581); D8-1; D13-9 (9.2 A) | 🟢 | Sin cuentas no hay rutas /mi-datos. El correo de contacto lo define el Product Lead al redactar la política (RF-CMP-10). |
| RF-CMP-05 | Dar a conocer el tratamiento de datos personales con un aviso de privacidad visible en la aplicación y enlazado a la política de tratamiento, sin casilla de aceptación. | SDLC Matriz; Malla LG-03; D8-1; D13-9 (9.3 A) | 🟢 | Sin registro no hay momento de aceptación. Al redactar la política, revisar si la IP exige autorización previa (Ley 1581, art. 9: de memoria, sin verificar). |
| RF-CMP-06 | A los 30 días de su captura, anonimizar la IP de cada registro de eventos (borrarla) y conservar el resto del registro (acción, objeto, fecha-hora y resultado); los contadores del límite de solicitudes viven en la memoria del proceso y expiran en un minuto. Los datos legislativos públicos (proyectos y actos legislativos) se conservan de forma permanente. | SDLC Matriz; D13-9 (9.4 A); D13-15 | 🟢 | Implementado: la aplicación anonimiza al arrancar, cada 6 horas y al final de cada corrida programada (desplegado el 26 de octubre). Antes de ese cambio no existía ninguna tarea que lo ejecutara (hallazgo del 16 de octubre). Las copias del plan de hosting y los registros de acceso del proveedor pueden conservar la IP por su cuenta: retención sin verificar (H-48). |
| RF-CMP-09 | Publicar los datos legislativos en formatos abiertos y sin paywall propio, conforme a las condiciones de reutilización de cada fuente (RF-ING-09). | Malla LG-02; Ley 1712/2014; D13-16 | 🟡 | La v0.4 decía “sin restricciones comerciales para el dato público”; D13-16 lo acota porque los términos y el robots.txt de los portales no se han revisado. Convive con una suscripción posterior solo si se define qué se cobra (H-25). |
| RF-CMP-10 | Antes de abrir la beta, contar con política de tratamiento de datos, aviso de privacidad, términos y condiciones (con cláusula sobre servidores públicos y contratistas del Estado y aclaración de beta de validación sin contraprestación) y una prueba de seguridad. | Malla PZ-07, LG-03, LG-04; D8-7 | 🟡 | Borradores a cargo de Claude y revisión del Product Lead. El régimen de la beta gratuita para servidores públicos es la Ley 1952/2019 (H-27 cerrado). El alcance de los textos se reduce: sin cuentas ni WhatsApp. |
| RF-CMP-11 | Usar los datos de uso solo para operar el servicio, sin analítica de producto. | Malla DT-04 | 🟢 | El aviso de privacidad debe decirlo. |
| RF-CMP-12 | No perfilar personas: ningún dato ni modelo clasifica a congresistas, autores ni visitantes; el sistema solo clasifica proyectos y noticias. | Malla DT-02 | 🟢 | Sustituye a las pruebas de sesgo político y a la polaridad política del SDLC. |

#### 3.1.9 Operación del modelo (MLOps)
| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-MLO-01 | Reentrenar el clasificador temático periódicamente con un pipeline automatizado. | SDLC OL-204; DL-9 | 🟡 | La frecuencia mensual de la v0.1 se pensó para 6 modelos; aquí hay uno y sin datos de entrenamiento (PZ-04). |
| RF-MLO-02 | Versionar el modelo en MLflow y permitir rollback; exponer /models/clasificador_temas/versions. | DL-9 | 🟡 | Endpoint ausente del openapi.yaml del diseño. |
| RF-MLO-03 | Detectar deriva de datos con la prueba de Kolmogorov–Smirnov. | DL-9 | 🟡 | Umbral y frecuencia no definidos. |

### 3.2 Interfaces externas
| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| IE-01 | Portal del Senado (`leyes.senado.gov.co`, API de búsqueda `search_pdly.php` y detalle `get_detalle_pdly.php`). | SDLC OL-102; Diseño E1 | 🟢 | Contrato y capturas en OL-102-EVIDENCIA-2026-10-16.md. `robots.txt` del Senado: no existe (404). Términos de uso sin revisar. |
| IE-02 | Portal de la Cámara de Representantes (`www.camara.gov.co`: `admin-ajax.php` con `get_proyectos_ley_page` y ficha HTML del proyecto). | SDLC OL-102; Diseño E1 | 🟢 | Contrato y capturas en OL-102-EVIDENCIA-2026-10-16.md. `robots.txt` permite `admin-ajax.php`. El dominio es camara.gov.co, no «Congreso.gov.co». Términos de uso sin revisar. |
| IE-05 | Fuentes de barrido: altas cortes, órganos de control y medios (lista fija del Product Lead: los 5 más leídos del país y los 5 más leídos a nivel internacional, D13-24). | Diseño E4; Malla DT-03 | 🟡 | El escenario 4 no incluye redes sociales ni X/Twitter, que sí figuraban en OL-204 (OQ-06). |
| IE-06 | MLflow (registro del modelo). | DL-9 | 🟢 |  |
| IE-07 | Copias de seguridad: las diarias del plan de hosting de Hostinger (el esquema se recrea al arrancar y los datos legislativos públicos pueden volver a extraerse). Sin S3 ni copia propia. | SDLC F6; DL-2; DN-1 | 🟡 | Sustituye al almacenamiento S3. La retención y la restauración de las copias del plan no se han verificado (H-48). Es un proveedor con posible transmisión internacional (RNF-PRIV-05). |
| IE-08 | GitHub (repos, Actions, Secrets). Sin DockerHub: no se usa Docker (D13-21). | SDLC F6; GH | 🟢 |  |
| IE-09 | PagerDuty para escalamiento de alertas de operación. | SDLC F7; DL-10 | 🟡 | DL-10 lo marca como opcional. |
| IE-10 | Pantallas web, con vista adaptada a celular: búsqueda y consulta, detalle (impacto, ficha y brief), línea de tiempo y seguimiento local, monitoreo de medios. | Diseño E1–E4; Malla; D8-1 a D8-4 | 🟡 | Antes incluía inicio de sesión y registro, configuración de alertas, Anotador y malla de preguntas, que salieron de la beta. El resumen diario en JSON no tiene pantalla (D13-1). Los mockups hay que rehacerlos. |
| IE-13 | Gaceta del Congreso e informes legislativos del Senado. | Diseño E1 | 🟡 | De la Gaceta solo se guardan los enlaces y el número que traen las fichas. **Actualizado el 28-oct-2026:** para el Senado `gacetaNumero` se guarda como «número/año» (p. ej. `1302/2026`; el año de 2 dígitos se normaliza). **Límite declarado de la beta (decisión del Product Lead, 28-oct):** `gacetaFecha` queda vacía (el portal del Senado solo da el año) y los documentos de la Cámara no traen número de Gaceta (su título es el nombre del archivo y no se extrae). La lectura de la Gaceta queda para las Olas 2 y 3. |

IE-03 (Twilio WhatsApp), IE-11 (proveedor de correo) e IE-12 (fuente de citaciones de control político) salen de la beta; ver sección 3.7.
### 3.3 Datos
Las entidades siguen el esquema de la Ola 1 que se aplica al arrancar (`servidor/esquema/ola1.mariadb.sql`, derivado de esquema_datos.sql v0.3 y probado en MariaDB 11.8; sin columnas generadas: los valores derivados los escribe la aplicación). La tabla siguiente conserva el inventario de la v0.1. La beta no guarda datos de usuarios. Hay además tablas del rastreador de medios (`fuente_noticia`, `noticia`, `ranking_medios`) y de reparaciones al arrancar. La última fila lista lo que el esquema aún no contiene.
| Tablas | Contenido | Observaciones |
| --- | --- | --- |
| proyecto, comision, participante, proyecto_participante | Proyectos de ley y de acto legislativo (tipo_proyecto), comisiones y participantes (autores, ponentes). | Participantes son personas de la vida pública que figuran como autores o ponentes; RF-CMP-12 prohíbe perfilarlas. |
| documento, evidencia | Documentos con URL de origen, copia propia, hash SHA-256, texto extraído y búsqueda; evidencia de extracción (extracto de hasta 300 caracteres). | Sin versión del texto por artículo (D13-8). |
| impacto_proyecto, impacto_financiacion | Impacto fiscal y social y fuentes de financiación, con estado_dato (reportado, no_reportado, no_extraible, declarado_sin_impacto, en_tramite_ministerio). | Escenario 1. Los valores para “no genera impacto fiscal” y “en solicitud al Ministerio de Hacienda y Crédito Público” quedaron definidos en el esquema (D13-23). |
| hito, sesion, sesion_proyecto, resumen_diario | Hitos del trámite, agenda de sesiones, relación sesión–proyecto y resumen diario. | Escenario 2. El resumen diario pasa a ser un JSON por día hábil (RF-TRK-07, sección 2.7): resumen_diario guarda un documento por día, con el contenido definido en el esquema (D13-23). |
| brief, ficha_plantilla, ficha_tecnica | Brief, plantilla por tipo y versión, y ficha poblada. | Escenario 3. |
| fuente_noticia, noticia, noticia_proyecto, ranking_medios | Fuentes, noticias, relación noticia–proyecto y ranking de medios. | Escenario 4. ranking_medios guarda dos listas por fecha de corte: 5 nacionales y 5 internacionales (D13-24). |
| programacion, ejecucion_scraping | Programación y ejecuciones del scraping por objetivo. | Soporta la corrida de lunes a viernes, la captura bajo demanda y la alerta por fallo. |
| Caché y límite de solicitudes (memoria del proceso) | Contadores del límite de solicitudes por IP (ventana de 60 s) y candado que evita capturas simultáneas del mismo proyecto. | Se pierden al reiniciar la aplicación. Las IP de los contadores también son datos personales (RNF-PRIV-04). Ya no hay Redis. |
| proyecto_priorizado (sin uso) | Hasta 5 proyectos priorizados por usuario. | Con la actualización de todos los proyectos (D13-3) no se usa en la beta. |
| seleccion_medio_usuario (sin uso) | Medios elegidos por usuario. | Sin usuarios no puede guardarse en el servidor, y la beta usa la lista fija de DT-03 (RF-MED-01). Si más adelante cada visitante elige medios, la selección iría en su dispositivo, como en RF-TRK-09. Cierra la parte de H-28 sobre tablas y pantallas. |
| usuario, suscripcion_alerta, notificacion, malla_pregunta, malla_respuesta, malla_respuesta_evidencia | Usuario, suscripción por evento y canal con destino cifrado, notificaciones con estado e intentos, y la malla de 35 preguntas con sus respuestas. | No se usan en la beta (sección 3.7). |
| Entidades que el esquema del diseño no contiene | — | Registro de eventos de operación (RF-CMP-01) y el JSON diario si se conserva como documento (RF-TRK-07). El esquema ya trae ultima_captura_at en proyecto y disparador (programado, demanda, manual) en ejecucion_scraping; por D13-12 falta registrar el origen de la última captura de cada proyecto, vincular cada ejecución con el proyecto que captura y conservar el estado que dejó la última corrida programada para comparar cambios (H-35). Las demás brechas del esquema están en el Anexo C. Las notas, claves de cifrado, autorizaciones de alertas, debates de control político, cierre de cuenta, versiones del texto por artículo y constancias dejaron de ser necesarias para la beta. |

Datos de entrenamiento: no existen hoy; se probarían con la relatoría (PZ-04). Datos en el dispositivo del visitante: la lista de proyectos que sigue (RF-TRK-09). Retención: 30 días para los registros con IP (RF-CMP-06); los logs operativos se conservan 30 días (SDLC F7) y son distintos del registro de eventos.
### 3.4 Requisitos de machine learning
Restricción común: ML clásico, inferencia local y sin LLM (DL-1). El único modelo del sistema es el clasificador temático; no se perfila a personas (RF-CMP-12).
| ID | Modelo | Entrada, algoritmo y salida | Meta | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RF-ML-01 | Modelo 1 — Clasificador de temas | Entrada: título y texto de proyectos de ley y de acto legislativo, y noticias. Algoritmo: SVM + TF-IDF. Salida: categoría + confianza. Es el único modelo de ML del sistema. | Exactitud > 90 % | 🟡 | Taxonomía y datos etiquetados no definidos (PZ-04). El código de ejemplo del SDLC devuelve confianza fija 0.92 y SVM no entrega probabilidades sin calibración (P-06). La relación con proyectos de ley (RF-MED-06) usa este modelo. |

### 3.5 Requisitos no funcionales
#### 3.5.1 Disponibilidad y continuidad
Meta medida, no criterio de aceptación (D13-5). El Product Lead prueba estas metas con la beta: se miden y se reportan, y no condicionan abrirla. Las contradicciones numéricas de las fuentes siguen sin resolver (H-07 a H-09; H-06 se resolvió); falta decidir si se fija un valor único o se deja una línea base a medir (OQ-09).
| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-DIS-01 | Disponibilidad mensual del 99.5 %. | ≤ 3.6 h de indisponibilidad por mes de 30 días. Prometheus + Grafana. | DL-10; SDLC SLA | 🟡 | Las fuentes dicen “2.4 h/mes”, que corresponde a ~99.67 % (H-06). Se mide en la beta; no es criterio de aceptación (D13-5). v0.5 (R-10): pasa de 🔴 a 🟡 porque ya no bloquea: las metas de operación se miden y no son criterio de aceptación (D13-5). La aritmética queda resuelta con 99.5 % = 3.6 h al mes (H-06); falta decidir un valor único o una línea base (OQ-09). |
| RNF-DIS-02 | RTO < 4 h y RPO < 1 h. | Prueba de restauración trimestral. | DL-10; SDLC F6 | 🟡 | Con respaldo diario el RPO real es hasta 24 h (H-07). PZ-07 deja las copias probadas fuera de la beta. Sin notas cifradas, la pérdida de datos de la beta se limita a datos públicos que pueden volver a extraerse. v0.5 (R-10): pasa de 🔴 a 🟡 porque ya no bloquea: las metas de operación se miden y no son criterio de aceptación (D13-5). La contradicción entre RPO < 1 h y respaldo diario sigue en H-07. |
| RNF-DIS-03 | Copias de seguridad diarias del plan de hosting; los datos legislativos públicos pueden volver a extraerse. | Validación de restauración. | SDLC F6; SET 1.1; DL-2; DN-1 | 🟡 | Sustituye al respaldo a S3 y al del VPS. Retención y restauración sin verificar (H-48). |
| RNF-DIS-04 | Severidades P1/P2/P3 con tiempos de respuesta y resolución. | P1 15 min / 1 h; P2 30 min / 4 h; P3 2 h / 24 h. | SDLC F7 | 🟡 | Con 3 desarrolladores en dedicación mixta (PZ-02), definir la cobertura real de guardia. |
| RNF-DIS-05 | Postmortem de incidentes en 48 h (5 Porqués). | Documento por incidente. | SDLC F7 | 🟢 |  |

#### 3.5.2 Rendimiento
Meta medida, no criterio de aceptación (D13-5). El Product Lead prueba estas metas con la beta: se miden y se reportan, y no condicionan abrirla. Las contradicciones numéricas de las fuentes siguen sin resolver (H-07 a H-09; H-06 se resolvió); falta decidir si se fija un valor único o se deja una línea base a medir (OQ-09).
| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-RND-01 | Latencia de la API. | P95 < 2 s. | SDLC SLA | 🟡 | Convive con metas más estrictas (H-09). |
| RNF-RND-02 | Latencia de búsqueda. | < 500 ms. | SDLC SLA | 🟡 | Percentil no indicado. |
| RNF-RND-03 | Latencia de inferencia del clasificador. | < 100 ms. | SDLC SLA; DL-1 | 🟡 | Percentil no indicado. Aplica solo al Modelo 1. |
| RNF-RND-04 | Tiempo de respuesta de la API. | < 100 ms. | SDLC F5 | 🟡 | Contradice RNF-RND-01/02 (H-09). v0.5 (R-10): pasa de 🔴 a 🟡 porque ya no bloquea: las metas de operación se miden y no son criterio de aceptación (D13-5). La contradicción con RNF-RND-01 y 02 sigue en H-09. |
| RNF-RND-05 | Throughput mínimo. | ≥ 1000 req/s. | SDLC SLA | 🟡 | No es coherente con un hosting compartido de un solo proceso ni con el límite de 60 solicitudes por minuto por IP; con RNF-RND-06 se mide con una prueba de humo (H-08). v0.6: sin cambio de estado; metas medidas, no criterios de aceptación (D13-5). |
| RNF-RND-06 | Prueba de carga previa a producción. | 100 usuarios concurrentes con Artillery. | SDLC F5 | 🟢 | Sin cuentas, los 100 usuarios son visitantes anónimos que comparten IP de prueba: configurar el límite de RF-AUT-02 para la prueba. Palanca L3 (D13-13): con el plazo de 13 días hábiles la beta lleva una prueba de humo de 100 usuarios durante pocos minutos. |

#### 3.5.3 Seguridad
| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-SEG-01 | Cifrado en tránsito TLS 1.3 y en reposo AES-256. | Inspección de configuración. | SDLC Matriz | 🟡 | El mecanismo de cifrado en reposo no está definido (P-05). El cifrado del destino de las alertas del esquema dejó de aplicar en la beta. |
| RNF-SEG-02 | Pruebas de seguridad: OWASP Top 10, SQL injection, XSS, CSRF, rate limiting; al menos una prueba de seguridad antes de abrir la beta. | Informe previo a la beta. | SDLC F5; Malla PZ-07 | 🟡 | El alcance de la prueba previa a la beta (frente a pruebas de penetración completas) está por definir. La prueba de límite de solicitudes cubre RF-AUT-02. Palanca L3 (D13-13): la prueba previa es una revisión OWASP guiada; el Product Lead confirmó que satisface PZ-07 y RF-CMP-10 (D13-18). |
| RNF-SEG-03 | Secretos fuera del repositorio (variables de entorno del hosting, nunca en el código ni en el chat), 2FA obligatorio en GitHub y acceso administrativo restringido al Product Lead. | Revisión de CI/CD y de accesos. | SET; GH; CHK | 🟢 | Los tokens y claves los escribe solo el Product Lead en hPanel. El token de las tareas se rotó el 16 y el 26 de octubre tras quedar visible en una terminal. |
| RNF-SEG-04 | La base de datos no accesible desde Internet: MariaDB solo acepta conexiones de la aplicación del hosting (acceso remoto apagado salvo pruebas puntuales con la IP del desarrollador autorizada y retirada después). | Revisión de la configuración de Remote MySQL en hPanel. | CHK 1.4 (vs SET 1.3); D13-21; DN-1 | 🟡 | Sustituye el escaneo de los puertos 3306 y 6379 de un VPS: ya no hay servidor propio ni Redis. Pasa de 🔴 a 🟡; falta documentar la revisión de Remote MySQL (H-15). |
| RNF-SEG-05 | Certificado TLS válido para congreso.datalexlab.com (D13-22), gestionado por el hosting. | Navegador y escaneo TLS. | SET 4.3; SDLC F6; D13-6 | 🟢 | Subdominio creado, registro DNS hacia el hosting y HTTPS funcionando desde el 16 de octubre (el DNS del dominio está en Namecheap). Resuelve la nota de la v0.5 sobre el registro DNS. |
| RNF-SEG-06 | Branch protection en main: CI verde y 1 aprobación durante la beta (la v0.4 pedía 2). | Configuración del repositorio. | SET 2.3; DL-11; D13-13 (L2) | 🟢 | Cambio por la palanca L2. DL-11 pedía revisión obligatoria con 2 aprobaciones; el Product Lead confirmó el cambio (D13-18). |

RNF-SEG-07 (aislamiento entre cuentas) sale de la beta; ver sección 3.7.
#### 3.5.4 Privacidad
| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-PRIV-01 | Antes de abrir la beta: política de tratamiento de datos, aviso de privacidad y términos y condiciones. | Documentos publicados y enlazados en la aplicación. | Malla PZ-07, LG-03; D8-1; D13-9 | 🟡 | Reemplaza el DPA con Cámara/Senado del SDLC. El aviso se muestra con enlace a la política y sin casilla de aceptación (RF-CMP-05, D13-9). Cómo se acredita la aceptación de los términos sin registro está por decidir. |
| RNF-PRIV-02 | Registrar los accesos a datos personales. | Revisión del log. | SDLC Matriz | 🟡 | En la beta el único dato posible es la IP (RNF-PRIV-04); definir qué significa “acceso” sin cuentas. |
| RNF-PRIV-03 | Evaluación de impacto de privacidad (PIA) y persona o área responsable de datos personales. | Documento y designación. | SDLC Matriz (checklist) | 🟡 | El SDLC los exigía; PZ-07 no los incluye entre las condiciones para abrir la beta: decidir. Lo exigido por la ley se verifica con el decreto reglamentario. |
| RNF-PRIV-04 | Definir el rol de la plataforma frente a los datos personales que trate en la beta, que se reducen a la IP de acceso usada para limitar solicitudes. | Política de tratamiento. | Malla LG-01; D8-1, D8-5 | 🟡 | Una IP puede ser dato personal. Antes: responsable de los datos de cuenta y proveedor de almacenamiento de las notas, que salieron de la beta. |
| RNF-PRIV-05 | Evaluar la transmisión internacional de datos de los proveedores que quedan en la beta: el hosting compartido de Hostinger (centro de datos por confirmar) y, si pasa por una, su red de distribución. | Contrato y evaluación por proveedor. | Malla DT-05; Ley 1581 art. 26; D8-7 | 🟡 | El Product Lead confirmó que aplica el art. 26. Ya no es Massachusetts ni S3: del hosting compartido no se conoce la ubicación (H-17, H-48). hPanel muestra una CDN activa para el sitio y la medición del 21 de octubre no ve una CDN intermedia: sin resolver. |

#### 3.5.5 Usabilidad
| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-USA-01 | Accesibilidad WCAG 2.1 AA. | Auditoría de accesibilidad. | SDLC OL-203 | 🟢 | Hace parte del eje UX/UI de la métrica de éxito (sección 2.6). |
| RNF-USA-02 | Diseño responsivo para escritorio (1920×1080) y celular (375 px). | Revisión sobre mockups y build. | SDLC OL-203; Malla US-03 | 🟢 | Hace parte del eje UX/UI de la métrica de éxito (sección 2.6). |
| RNF-USA-03 | Sin modo sin conexión: la aplicación web requiere conexión. | Comportamiento sin red documentado. | Malla US-03 | 🟡 | La v0.1 pedía caché SQLite sin conexión. AN-09 lo fijaba para el Anotador, que salió; para el resto, confirmar. La lista local de proyectos (RF-TRK-09) sí está en el dispositivo. |

RNF-USA-04 (el Anotador no limita otros módulos) sale de la beta; ver sección 3.7.
#### 3.5.6 Plataformas
| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-PLT-01 | Aplicación web responsiva que funcione en navegador de escritorio y de celular, sin instalación. | Pruebas en navegadores soportados. | Malla US-03, PZ-03 | 🟢 | La instalación está restringida en los equipos del Congreso. Navegadores soportados por definir. |
| RNF-PLT-02 | Sin aplicaciones nativas ni publicación en tiendas durante la beta; el celular usa la web adaptada. | Alcance de la beta. | Malla PZ-03 | 🟢 | Las tiendas se aplazan; no hay fecha. |

#### 3.5.7 Mantenibilidad y calidad
| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-MNT-01 | Pruebas automáticas con `node:test` (servidor: 126 pruebas contra SQLite y las suyas contra MariaDB; web: Vitest) en las rutas críticas durante la beta, linting y tipado estricto de la web (ESLint, TypeScript). | Reporte de las pruebas en CI. | SDLC SLA; D13-13 (L2) | 🟡 | Sustituye a pytest, Black, Flake8 y mypy. El porcentaje de cobertura no se mide. La última corrida completa contra MariaDB real fue el 15 de octubre; `reparaciones`, `medios` y `documentacion` no se han corrido allá (H-47). |
| RNF-MNT-02 | Revisión de código con 1 aprobación durante la beta; GitFlow; CI verde para fusionar. | Reglas de repositorio. | DL-11; SET; D13-13 (L2) | 🟢 | Cambio por la palanca L2: la v0.4 pedía 2 aprobaciones; el Product Lead confirmó el cambio (D13-18). |
| RNF-MNT-03 | API documentada en OpenAPI con Swagger UI en /docs y el contrato en /openapi.yaml; el esquema se aplica al arrancar (sin Alembic). | Swagger accesible; `npm test` valida el contrato. | SDLC OL-201, OL-202; openapi.yaml | 🟢 | Publicado el 21 de octubre (Swagger UI 5.34.0 con archivos locales; 15 operaciones construidas). La genera `herramientas/publicar_openapi.mjs` desde `documentos/openapi.yaml`. |

#### 3.5.8 Operación, despliegue y aceptación
| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-OPS-01 | Observabilidad mínima: logs de ejecución en hPanel (Runtime logs) y `GET /v1/estado-datos` con la última ejecución, el estado y los proyectos en base por fuente; la tarea programada registra en el log si se salta, cuándo inicia y su resultado. | Revisión de los logs y de `estado-datos` tras cada corrida. | SDLC F6, F7 | 🟡 | Sustituye a Prometheus, Grafana y ELK, que no caben en el hosting compartido ni en el plazo (H-33). Faltan métricas de latencia y de disponibilidad (RNF-DIS-01, RNF-RND-01). |
| RNF-OPS-02 | Alerta interna cuando una fuente no tiene corrida exitosa dos días hábiles seguidos (RF-ALT-06); el escalamiento a PagerDuty queda fuera de la beta. | Prueba de la alerta. | SDLC F7 | 🟡 | La alerta por webhook existe en el código y no se ha verificado en producción. Sin uptime ni P95 automáticos. |
| RNF-OPS-03 | Staging automático en cada commit a develop; producción manual con aprobación y guardia lista. | Historial de despliegues. | SDLC SLA; GH CI | 🟢 | La frecuencia semanal de releases se revisa con el plazo de la beta (H-14). |
| RNF-OPS-04 | Reversar el despliegue empujando a la rama `deploy` el commit anterior; no desplegar mientras una corrida esté en curso (`estado-datos`: `en_curso`), porque el reinicio la interrumpe. | Historial de despliegues de hPanel. | SDLC F6 | 🟢 | Sustituye el rollback por métricas (error > 5 %, P95 > 5 s), que no se miden. El despliegue es manual (`git push origin main:deploy`) y lo autoriza el Product Lead cada vez. |
| RNF-OPS-05 | Evaluar la beta con el criterio de éxito del Product Lead (sección 2.6): (a) facilidad de disponibilizar los datos en vivo y (b) look and feel y experiencia UX/UI listos para ponerse a disposición del usuario; más un reporte mensual interno de uptime, latencia, búsquedas por día e incidentes. | Reporte mensual y criterios medibles por definir (OQ-22). | D8-6; Malla LG-02 | 🟡 | Reemplaza usuarios registrados, usuarios de pago y alertas enviadas, que no existen en la beta. Los datos de uso son solo operativos (RF-CMP-11). Faltan indicadores y umbrales (P-09) y el sentido de “en vivo” (H-30). Las metas de operación se miden con la beta y no son criterio de aceptación (D13-5). |
| RNF-OPS-06 | Aceptación interna antes de abrir la beta, validada con entrevistas a miembros de UTL. | Criterios de aceptación escritos por el Product Lead. | Malla US-02, LG-02; D8-6 | 🟡 | Ya no incluye la prueba de aislamiento entre cuentas ni las reglas del Anotador. Los criterios siguen sin definir (OQ-12) y deberían alinearse con RNF-OPS-05. |

### 3.6 Requisitos de la v0.1 retirados o reformulados
La tabla resume los 23 cambios entre retiros y reformulaciones de la v0.1 a la v0.2. Los IDs no se reutilizan. Los cambios de la v0.2 a la v0.3 están en la sección 3.8 y los de la v0.3 a la v0.4 en la 3.9.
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

### 3.7 Requisitos fuera de la beta
Estos requisitos se conservan con su ID y su texto de la v0.2. Salen de la beta por decisión del Product Lead (D8-1 a D8-3, D13-2, D13-8 y D13-11); no se retiran del producto. Este SRS no fija cuándo entran, ni asume que sea en el lanzamiento de febrero: lo decide el Product Lead (OQ-23). Su estado no se evalúa en esta versión. RF-TRK-10 es nuevo en la v0.4.
| ID | Requisito original (el sistema deberá…) | Fuente | Decisión |
| --- | --- | --- | --- |
| RF-AUT-01 | Autenticar usuarios mediante OAuth2 con tokens JWT. | SDLC OL-201; GH .env | D8-1: sin autenticación en la beta. Al volver, confirmar la vigencia de tokens (60 min acceso / 30 días refresh, solo en .env.example). |
| RF-AUT-03 | Ofrecer pantalla de inicio de sesión y de registro en la aplicación web, también en celular. | SDLC OL-203; Malla US-03 | D8-1. |
| RF-AUT-05 | Manejar un único rol de usuario (miembro de UTL o congresista), una cuenta individual por persona, sin organización; nada se comparte por defecto. | Malla NG-01, NG-04, NG-05 | D8-1. |
| RF-AUT-06 | Permitir el autorregistro sin verificar que la persona pertenezca a una UTL. | Malla US-07 | D8-1. |
| RF-TRK-05 | Permitir suscribirse a un proyecto o a los priorizados, con consentimiento del titular del dato de contacto (POST /alertas/suscripciones). | Diseño E2; Ley 1581 | D8-3: sin alertas. Lo reemplaza el seguimiento local (RF-TRK-09). |
| RF-ALT-01 | Enviar alertas por WhatsApp (Twilio) y por correo, según el canal que elija cada usuario, mediante un despachador con adaptadores de canal. | Malla US-04; Diseño E2; DL-3 | D8-3. Faltaba el proveedor de correo (IE-11). Telegram queda como adaptador futuro. |
| RF-ALT-02 | Enviar de forma asíncrona (Celery + Redis), con registro de cada envío y reintentos con backoff exponencial. | DL-3; Diseño E2 | D8-3. |
| RF-ALT-03 | Permitir configurar los eventos, la frecuencia (a elección del usuario) y un horario de silencio. | Malla US-05 | D8-3. |
| RF-ALT-04 | Alertar por cambio de estado, ponencia radicada, citación u orden del día, votación, sanción presidencial, control automático de constitucionalidad y citación de control político al ejecutivo. | Malla US-05 | D8-3. Faltaba la fuente de citaciones de control político (OQ-16). |
| RF-ALT-07 | Usar mensajes con plantilla aprobada fuera de la ventana de 24 h de WhatsApp y exigir autorización expresa del titular. | DL-3; CON-12; Malla LG-03 | D8-3. |
| RF-ANO-01 | Permitir al usuario crear notas privadas, visibles solo para quien las escribe; no existe función de compartir. | Malla AN-03 | D8-2: el Anotador sale de la beta. |
| RF-ANO-02 | Anclar la nota a un proyecto de ley, un acto legislativo, una sesión, un debate de control político o dejarla como nota libre sin proyecto. | Malla AN-01 | D8-2. |
| RF-ANO-03 | Anclar la nota además a una versión del texto y a un artículo o hito. | Malla AN-06 | D8-2. Exigía versionar el texto (H-26). |
| RF-ANO-04 | Guardar la nota en texto plano, sin adjuntos, con etiquetas, vista global y búsqueda de texto completo. | Malla AN-05 | D8-2. |
| RF-ANO-05 | Cifrar las notas por usuario de modo que la plataforma y el equipo no puedan leerlas. | Malla AN-04 | D8-2. Queda abierta la recuperación de la clave (OQ-14, en el backlog). |
| RF-ANO-06 | Conservar el historial de ediciones de cada nota y permitir su borrado definitivo. | Malla AN-08 | D8-2. |
| RF-ANO-07 | Exigir conexión para usar el Anotador; ante ediciones simultáneas gana la última y la anterior queda en el historial. | Malla AN-09 | D8-2. |
| RF-ANO-08 | Prohibir el uso de las notas para entrenar modelos, mostrarlas a otros usuarios o incluirlas en la ficha. | Malla AN-07, AN-12 | D8-2. |
| RF-ANO-09 | Borrar las notas sin exportarlas al cerrar la cuenta; las notas son del usuario que las escribe. | Malla AN-10 | D8-2. La exportación mientras la cuenta esté activa está en el backlog (OQ-14). |
| IE-03 | Twilio WhatsApp API (SID, token y número en variables de entorno). | DL-3; GH .env | D8-3. |
| IE-11 | Proveedor de correo para alertas. | Malla US-04 | D8-3. |
| IE-12 | Fuente de citaciones de control político al ejecutivo y de decisiones de control automático de constitucionalidad. | Malla US-05 | D8-3. La Corte Constitucional sigue como fuente de barrido del escenario 4 (IE-05). |
| RNF-SEG-07 | Aislamiento total entre cuentas: ningún usuario puede ver ni inferir datos de otro; se prueba antes de lanzar. | Malla NG-08 | D8-1: sin cuentas no hay objeto. Vuelve con ellas. |
| RNF-USA-04 | El Anotador no limita los demás módulos: ningún campo suyo es obligatorio para usar otro módulo y una falla suya no interrumpe las demás funciones. | Malla AN-11 | D8-2. |
| RF-CON-15 | Responder por proyecto la malla de 35 preguntas en 8 dimensiones, con semáforo según la evidencia y confianza de extracción; con confianza menor a 0,70 queda “pendiente de revisión humana”. | Diseño E1; malla_preguntas.md | D13-2: la malla complica la beta y no entra. Faltaba definir quién hace la revisión humana y cómo se extrae la respuesta. Las tres tablas de la malla salen de la beta. |
| RF-CMP-02 | Versionar los documentos legislativos y su texto. | SDLC Matriz; Malla AN-06 | D13-8: sin Anotador no hace falta versionar el texto por artículo. RF-CON-04 conserva solo el historial de estados. |
| RF-TRK-10 | Consumir el JSON diario (RF-TRK-07) desde servicios posteriores a la beta, sin cambiar su estructura: alertas por WhatsApp y correo y resumen en pantalla. | D13-9 (9.6 B); D13-11 | D13-11: alcance posterior a la beta, anotado para que quede claro desde el principio (sección 2.7). La lectura de qué servicios lo consumen es del redactor, por confirmar (OQ-25). Sin fecha y sin estimación. |

Restricciones aplazadas: CON-03 (canales de alerta) y CON-12 (política de WhatsApp), en la sección 2.4. Además, el modelo de ingresos por suscripción, la pasarela de pagos y la facturación electrónica llegan con el lanzamiento comercial (CON-15).
### 3.8 Cambios de la v0.2 a la v0.3
| ID | Cambio | Decisión |
| --- | --- | --- |
| RF-AUT-01, 03, 05, 06 | Pasan a la sección 3.7. | D8-1 |
| RF-AUT-02 | Pasa de “100 solicitudes por minuto por usuario autenticado” a límite anónimo por IP con HTTP 429; requisito de la beta. | D8-5 |
| RF-AUT-04 | Toda la API de la beta es anónima. | D8-1 |
| RF-ANO-01 a 09, RNF-USA-04 | Pasan a la sección 3.7; el módulo 5 sale de la beta. | D8-2 |
| RF-ALT-01, 02, 03, 04, 07; RF-TRK-05; IE-03, IE-11, IE-12; CON-03, CON-12 | Pasan a la sección 3.7 o se marcan como no aplicables a la beta. | D8-3 |
| RF-ALT-06 | Se conserva como alerta interna. | D8-3 |
| RF-TRK-04 | Detecta y registra cambios; ya no genera eventos de alerta. Reformulación del redactor. | D8-3 |
| RF-TRK-06 | Ya no es “máximo 5 por usuario”. | D8-1 |
| RF-TRK-07, 08 | El resumen diario se muestra en la aplicación; la agenda no programa alertas. | D8-3 |
| RF-TRK-09 | Nuevo: seguimiento local en el dispositivo. | D8-4 |
| RF-BRF-04 | Se quita la regla de que las notas no van en la ficha. | D8-2 |
| RF-CMP-01, 04, 05, 06 | Se reformulan sin usuario, sin cuenta y sin notas. Reformulaciones del redactor, por confirmar. | D8-1, D8-2 |
| RF-CMP-10 | Se reduce el alcance de los documentos legales; el régimen de la beta gratuita es la Ley 1952/2019. | D8-1, D8-7 |
| RNF-SEG-07 | Pasa a la sección 3.7. | D8-1 |
| RNF-PRIV-01, 02, 04, 05 | Se ajustan a la beta sin cuentas: el único dato posible es la IP; Twilio sale de la evaluación de transmisión; se agrega la base legal del centro de datos en EE. UU. | D8-1, D8-3, D8-7 |
| RNF-OPS-04 | Se quita el criterio de rollback por fallos de autenticación. | D8-1 |
| RNF-OPS-05 | Pasa de usuarios registrados y de pago a la métrica de éxito del Product Lead. | D8-6 |
| RNF-OPS-06 | Se quitan la prueba de aislamiento y las reglas del Anotador. | D8-1, D8-2 |
| IE-10 | Se quitan inicio de sesión y registro, alertas y Anotador de las pantallas. | D8-1 a D8-3 |
| CON-02 | Se registra Hostinger como proveedor de la beta y Massachusetts como centro de datos. | D8-7 |
| CON-15 | El umbral de “200 UVT” pasa a 3.500 UVT (art. 437, par. 3, ET). | D8-7 |
| Sección 3.3 | Las tablas de usuarios y alertas salen; dos tablas quedan en revisión. | D8-1, D8-3 |

### 3.9 Cambios de la v0.3 a la v0.4
| ID | Cambio | Decisión |
| --- | --- | --- |
| RF-TRK-07 | El resumen diario pasa de pantalla en la aplicación a un JSON por día hábil con todos los proyectos que cambiaron, expuesto por API y sin pantalla. | D13-1; D13-9 (9.6 B) |
| RF-TRK-10 | Nuevo, posterior a la beta: servicios que consumen el JSON diario (sección 3.7 y 2.7). | D13-9 (9.6 B); D13-11 |
| RF-ING-10 | La captura bajo demanda es anónima y se guarda en la caché sin pisar los datos de la tarea programada. | D13-1; D13-4 |
| RF-CON-10 | Entra en la beta, con los casos de “no genera impacto fiscal” y “en solicitud al Ministerio de Hacienda y Crédito Público”. | D13-2 |
| RF-CON-15 | Pasa a la sección 3.7: la malla de 35 preguntas no entra. Salen sus tres tablas. | D13-2 |
| RF-ING-03; RF-TRK-03, 06 | Tarea programada de lunes a viernes que actualiza todos los proyectos de los portales, más captura bajo demanda. Se cierra OQ-04 y proyecto_priorizado queda sin uso. | D13-3 |
| H-31 (riesgo) | Pasa a riesgo aceptado. | D13-4 |
| Sección 3.5.1 y 3.5.2 | Las metas de operación se miden con la beta; no son criterio de aceptación. | D13-5 |
| RNF-SEG-05; CON-02 | Subdominio de un dominio existente del Product Lead, con Let’s Encrypt. Falta el nombre. | D13-6 |
| OQ-15 (constancias) | Las constancias no entran en la beta. | D13-7 |
| RF-CON-04 | Solo historial de estados. | D13-8 |
| RF-CMP-02 | Pasa a la sección 3.7. | D13-8 |
| RF-CMP-01, 04, 05, 06; RF-TRK-04 | Reformulaciones confirmadas: pasan a 🟢. | D13-9 |
| CON-07; CON-13; sección 2.5 | Equipo de 3 desarrolladores de 6 h diarias; plazo del 2 de noviembre de 2026 (festivo; último día hábil 30 de octubre); repositorios por crear. | D13-10 |
| H-14 (capacidad) | Pasa a 🔴: el alcance no cabe en 234 horas brutas. Se agrega el plan de desarrollo con escenarios. | D13-10 |
| Sección 2.7 | Nueva: alcance del resumen diario en JSON, en la beta y después. | D13-11 |

### 3.10 Cambios de la v0.4 a la v0.5
| ID | Cambio | Decisión |
| --- | --- | --- |
| RF-ING-10; §2.1; §2.2; §3.3; Anexo A | La captura bajo demanda se guarda en la base de datos con su origen; Redis solo limita solicitudes y evita capturas simultáneas. | D13-12 |
| §2.7; RF-TRK-04 | El JSON diario se alimenta solo de las corridas programadas; la detección de cambios compara contra la corrida programada anterior (por confirmar). | D13-12 |
| CON-07; H-14; OQ-28 | La apertura del 2 de noviembre es la Ola 1 con las cinco palancas; H-14 pasa de 🔴 a 🟡 (riesgo aceptado). | D13-13 |
| RF-TRK-06; OQ-26 | “Todos los proyectos” son los proyectos en trámite, sin archivados ni histórico (L1). | D13-13 |
| RF-CON-02; RF-CON-07 | Búsqueda de texto completo y exportación solo en JSON (L5); desde D13-21 la búsqueda usa FULLTEXT de MySQL. | D13-13 |
| RNF-SEG-02; RNF-SEG-06; RNF-MNT-01, 02; RNF-RND-06 | Una aprobación, cobertura en rutas críticas, revisión OWASP guiada y prueba de humo de carga (L2 y L3). L4 (reutilizar el paquete de diseño) no cambia requisitos. | D13-13 |
| §3.11 | Nueva: requisitos de las Olas 2 y 3, después del 2 de noviembre. | D13-13 |
| H-34 a H-37; OQ-29, OQ-30 | Nuevos. | D13-12, D13-13 |
| RF-CMP-01; RF-CMP-06 | A los 30 días se anonimiza la IP y se conserva el resto del registro; los contadores de Redis expiran en horas. | D13-15 |
| RF-CMP-09; RF-CON-06; RF-CON-07; RF-ING-09 | Datos abiertos conforme a las condiciones de cada fuente; exportación y descarga se habilitan por fuente. | D13-16 |
| RF-AUT-02; RF-AUT-04; RF-ING-10; RNF-MNT-03; Anexo C | Rutas /admin fuera de la API pública; ruta pública de estado de la captura; 429 y API anónima en el contrato. | D13-17 |
| RF-ING-03; RF-TRK-07 | Calendario de festivos: la tarea no corre en festivos y el JSON siguiente cubre desde el último generado (lectura del redactor, por confirmar). | OQ-31 |
| H-37 a H-41; OQ-29 a OQ-31 | H-37 pasa a resuelto y OQ-29 se cierra; H-38 a H-41 y OQ-31 son nuevos. | D13-14 a D13-17 |
| RF-TRK-03; RF-TRK-06; RF-ING-03 | Se separan las responsabilidades que las tres repetían: RF-ING-03 es la tarea programada, RF-TRK-03 la frescura (cada día hábil, no en tiempo real) y RF-TRK-06 la cobertura. Sin cambio de alcance. | Revisión del 13 de octubre (R-9) |
| RNF-DIS-01, 02; RNF-RND-04, 05; H-06 a H-08 | Pasan de 🔴 a 🟡 porque las metas se miden y no son criterio de aceptación; H-06 pasa a 🟢 (99.5 % = 3.6 h). Queda un solo requisito 🔴: RNF-SEG-04. | D13-5 (R-10) |
| §3.3; RF-MED-01; H-28 | seleccion_medio_usuario pasa de “en revisión” a “sin uso”; H-28 queda resuelto: rige la lista fija de DT-03. | DT-03; D8-1 (R-8) |
| Anexo C; openapi.yaml; esquema_datos.sql | Aplicado: openapi.yaml v0.2.0 (16 rutas) y esquema_datos.sql v0.2 (23 tablas); versiones anteriores conservadas. H-42 y OQ-32 son nuevos. | Pedido del Product Lead (13 de octubre) |
| RNF-SEG-02, 06; RNF-MNT-01, 02; RF-ING-03; RF-TRK-07; RF-ING-08 | Se confirman las palancas L2 y L3 y el criterio de festivos; la votación guarda solo el resultado del debate. H-36 y H-39 pasan a resueltos; OQ-30, OQ-31 y OQ-32 se cierran. | D13-18 a D13-20 |
| CON-02; CON-06; §2.1; IE-08; RNF-SEG-04, 05; RNF-OPS-02, 04; esquema_datos.sql | MySQL 8.0 en el VPS de Hostinger, sin Docker y con Redis como servicio del sistema; el esquema se reescribió para MySQL (v0.3). | D13-21 |
| RNF-SEG-05; CON-02; OQ-13; openapi.yaml (servers) | El subdominio es congreso.datalexlab.com. | D13-22 |
| RF-CON-10; RF-TRK-07; OQ-24; OQ-25 | Los valores de estado_dato y el contenido del JSON diario quedan definidos en el esquema. | D13-23 |
| RF-MED-01, 08; IE-05; ranking_medios; /medios/mas-leidos; OQ-06 | Los medios son los 5 más leídos del país y los 5 más leídos a nivel internacional. | D13-24 |
| H-43 a H-45 | Nuevos. | D13-21, D13-24 |

### 3.11 Requisitos de las Olas 2 y 3 (después del 2 de noviembre)
Por D13-13 la apertura del 2 de noviembre contiene la Ola 1 del plan de desarrollo. Los requisitos siguientes siguen en las secciones 3.1 a 3.5 con su ID y su estado, pero no estarán el 2 de noviembre. Las olas se tomaron de los paquetes de trabajo del plan (v0.2), que estima su construcción sin compromiso de fecha. Forman parte de la beta como segunda entrega (D13-14, OQ-29 cerrada); la fecha de esa entrega no está fijada.
| Ola | Paquete | Requisitos | Depende de |
| --- | --- | --- | --- |
| 2 | WP6 | RF-ML-01; RF-CON-08; RF-MLO-01, 02, 03 | Taxonomía y datos etiquetados (H-29) |
| 2 | WP7 | RF-CON-10; RF-CON-14 | Modo de comparación de las barras (OQ-24) |
| 2 | WP8 | RF-BRF-01, 02, 04, 05 | Formato de la ficha (OQ-05) y nombre comercial (OQ-18) |
| 2 | WP9b | RF-BRF-03 (y las pantallas de tema, impacto, brief y ficha de RF-CON-03, 08 y 10) | WP6 a WP8 |
| 3 | WP3 | RF-MED-01; IE-05; IE-13 (y las fuentes distintas del Senado y la Cámara de RF-ING-01) | Lista de medios (OQ-06) |
| 3 | WP10 | RF-MED-05, 06, 07, 08 | Fuente del ranking de más leídos (OQ-06) |

Son 19 requisitos completos (12 de la Ola 2 y 7 de la Ola 3) y 3 parciales: RF-ING-01 (solo Senado y Cámara el 2 de noviembre), RF-CON-03 (sin brief ni ficha) y RF-CON-16 (sin clasificación temática). Por deducción del redactor, porque el plan no los lista, RNF-RND-03 (latencia de inferencia) e IE-06 (MLflow) dependen de RF-ML-01 y también quedan para después. El 2 de noviembre quedan 80 de los 99 requisitos vigentes (78 con esos dos).

### 3.12 Cambios de la v0.5 a la v0.6
| ID | Cambio | Decisión o evidencia |
| --- | --- | --- |
| Resumen; §2.1; CON-02; CON-06; IE-07 | De VPS, MySQL 8.0, Redis, FastAPI y S3 a hosting compartido, Node.js 22 (Express), MariaDB 11.8, memoria del proceso y copias del plan. | DN-1; DISENO-NODE-HOSTINGER v0.1 |
| RF-ING-01 a 03, 05, 06, 10; CON-04; IE-01, 02, 13 | Los lectores usan los endpoints propios de los portales (OL-102) y la corrida diaria la dispara un Cron Job de hPanel. | OL-102; DN-5 |
| RF-CMP-06 | La anonimización de la IP corre dentro de la aplicación (antes no existía quién la ejecutara). | Hallazgo del 16 de octubre; desplegado el 26 |
| RNF-SEG-03, 04, 05; RNF-PRIV-05 | Secretos solo por el Product Lead; la base no es accesible desde Internet (de 🔴 a 🟡); TLS del hosting; ubicación del centro de datos por confirmar. | H-15; H-17; H-48 |
| RNF-DIS-03; RNF-RND-05; RNF-MNT-01, 03; RNF-OPS-01, 02, 04 | Copias del plan, pruebas con `node:test`, documentación en `/docs`, observabilidad mínima, alerta interna y rollback por la rama `deploy`. | H-33; RNF-MNT-03 (21 de octubre) |
| §3.1.5; §3.11 | El monitoreo de medios (módulo 4) se adelantó y corre en producción: lista de medios sacada de una investigación (agente), solo RSS públicos, relación con proyectos por la comisión cuyo asunto toca la noticia (no por mención), activos solo Semana y El Espectador; El Tiempo, BBC y The New York Times apagados hasta la revisión del abogado (28 de octubre). La sección 3.11 de la v0.5 queda desactualizada para el módulo 4. | Decisiones del Product Lead del 20 de octubre (DM-1 a DM-4); INVESTIGACION-MEDIOS-2026-10-20.md |
| H-15; H-17; H-33; H-44; H-45 | Ajustados a la infraestructura real. | — |
| H-46 a H-51 | Nuevos. | 16 al 26 de octubre |

**No se actualizó en la v0.6:** las horas y la capacidad (H-14), los requisitos funcionales de brief, ficha, impacto y clasificación (Olas 2 y 3), el Anexo C (rutas y esquema) y las secciones 5.1 y 5.2 de trazabilidad. Siguen como en la v0.5 y hay que revisarlos antes de congelar el SRS.

## 4. Cumplimiento normativo: verificación de citas y normas nuevas
Las normas del SDLC se contrastaron con fuentes en línea (títulos y estructura de las leyes 2191/2022, 1712/2014, 1755/2015 y 5/1992) y, para las nuevas, se verificaron el art. 375 y el art. 138 de la Constitución (con el Acto Legislativo 02 de 2023) y el art. 388 de la Ley 5/1992. Las normas tributarias y de reutilización de datos públicos se contrastaron el 8 de octubre de 2026. La numeración de artículos del CPACA y de los decretos reglamentarios debe revisarse contra el texto vigente antes de citarla en un documento final.
| Norma | Cita en el SDLC | Verificación | Est. | Acción |
| --- | --- | --- | --- | --- |
| Ley 5 de 1992 | “Código de Procedimiento Administrativo (CPA)”; cita arts. 3, 4, 7 y 8 como debido proceso, motivación, publicidad y oportunidad. | Es el Reglamento del Congreso (Senado y Cámara). El procedimiento administrativo general es el CPACA (Ley 1437/2011). El art. 388, modificado por la Ley 186/1995, regula las UTL. Los artículos citados en el SDLC no se verificaron. | 🔴 | Corregir nombre y rehacer el mapeo con su articulado y el trámite de las leyes de la Constitución. Verificar la vigencia de la Ley 186/1995 (el texto consultado señala un aparte inexequible sin identificarlo). |
| Ley 1437 de 2011 (CPACA) | Principios en “arts. 3–12”; imparcialidad en “art. 8”; cumplimiento de plazos en “art. 4”. | Los principios están en el art. 3. El CPACA rige a autoridades en función administrativa; el trámite legislativo se rige por la Constitución y la Ley 5/1992. La plataforma no es autoridad. | 🟡 | El SRS no deriva requisitos del CPACA salvo la lectura de la información pública. |
| CPACA arts. 79–86 | “Cada PL es un acto administrativo”. | Un proyecto de ley no es acto administrativo: la ley es acto de la función legislativa. | 🔴 | Premisa eliminada del SRS; sin requisitos derivados. |
| CPACA art. 14 / Ley 1755 de 2015 | Peticiones: “máximo 10 días hábiles”; “arts. 2, 6 y 9” de la Ley 1755. | Art. 14 sustituido por la Ley 1755/2015: 15 días por regla general. La Ley 1755 tiene 2 artículos; los citados son del CPACA (Título II, arts. 13–33). | 🔴 | RF-CMP-03 (PQRS) retirado por LG-02: la plataforma no es sujeto obligado. |
| Ley 1581 de 2012 | Art. 8 derechos del titular (“ARCO”); retención, cifrado, DPA. | Art. 8 correcto. La ley habla de conocer, actualizar, rectificar, suprimir y revocar. La orientación política es dato sensible (art. 5): el sistema no la trata (DT-02). Transmisión internacional: art. 26 (el Product Lead confirmó que aplica). Reglamentación: Decreto 1377/2013, compilado en el Decreto 1074/2015. Sin cuentas, el único dato personal posible en la beta es la IP de acceso usada para limitar solicitudes. | 🟢 | Ajustar vocabulario; redactar política de tratamiento y aviso de privacidad (RF-CMP-10); evaluar transmisión internacional (RNF-PRIV-05). |
| Transmisión internacional (Ley 1581 art. 26; SIC) | No citada en el SDLC. | Circular Externa 005/2017 de la SIC, numeral 3.2: la lista de países con nivel adecuado incluye EE. UU., Francia y Lituania; la inclusión de EE. UU. se vinculó al esquema Safe Harbor/Privacy Shield, invalidado en 2020 (de memoria). Hay una petición para excluirlo. La Circular Externa 003/2025 (5 de enero de 2026) aprueba cláusulas contractuales tipo de la RIPD, y un estudio de la SIC (junio de 2026) recomienda sumar Brasil, Ecuador, Kenia, Panamá y Sudáfrica. Un VPS suele ser una transmisión a un encargado (Decreto 1377/2013, numeración de memoria). Hostinger ofrece VPS en Francia, Lituania, India, EE. UU. y Brasil; el sitio se fija al crear el VPS. | 🟡 | Contrastar el texto vigente de la circular, y pedir a Hostinger su acuerdo de tratamiento de datos o aplicar las cláusulas tipo (H-17, OQ-13). |
| Ley 1712 de 2014 | No citada en el SDLC (el SDLC cita la Ley 2191/2022). | Art. 5, literal a: obliga a toda entidad pública de todas las ramas del poder público; el Congreso es la rama legislativa. Art. 6, literal j: define datos abiertos (datos primarios en formatos estándar e interoperables, sin restricciones de uso, para su reutilización). El Congreso no tiene una declaración de datos abiertos como la de Minciencias: la reutilización descansa en la presunción de publicidad. | 🟢 | Sustenta RF-AUT-04, RF-CMP-09 y la reutilización de RF-CON-06. No dispensa de revisar robots.txt y términos de cada portal (RF-ING-09). |
| Ley 2191 de 2022 | “Transparencia y Acceso a Información Pública”; arts. 2, 3, 9 y 10. | La Ley 2191/2022 es la ley de desconexión laboral. La transparencia es la Ley 1712 de 2014. | 🔴 | RF-AUT-04 y RF-CMP-09 se basan en la Ley 1712/2014. |
| Constitución art. 375 y art. 138; Ley 5/1992 art. 388 | No citados en el SDLC. | Verificados en línea: art. 375 (trámite de actos legislativos), art. 138 con el Acto Legislativo 02 de 2023 (períodos 20 jul–16 dic y 16 feb–20 jun) y art. 388 (UTL). | 🟢 | Sustentan RF-CON-16, CON-13 y la definición de usuario. |
| Ley 1952 de 2019 (régimen disciplinario) | No citada en el SDLC. | El Product Lead confirmó que es el régimen aplicable al servidor público que use la beta gratuita. El art. 39 prohíbe al servidor “solicitar” dádivas, agasajos, regalos, favores o cualquier beneficio; un proyecto de 2019 proponía agregar “aceptar” y no se verificó si se aprobó. | 🟢 | Los términos mantienen la cláusula sobre servidores públicos y contratistas del Estado (RF-CMP-10). Contrastar el texto vigente del art. 39 al redactarla. |
| Estatuto Tributario: art. 437 par. 3 y 5, art. 616-2; Decreto 1625 de 2016 art. 1.6.1.4.3 | “Umbral de 200 UVT” y “art. 615” (v0.2 y hand-off). | El umbral de 3.500 UVT está en el art. 437, par. 3, ET, no en el art. 615. La exención de facturar está en el art. 616-2 ET y en el art. 1.6.1.4.3 del Decreto 1625/2016 para personas naturales que cumplan todas las condiciones del par. 3. Quien esté en el régimen SIMPLE siempre factura. El par. 5 sube el límite a 4.000 UVT para quien contrata con el Estado. UVT 2026 = $52.374 (Res. DIAN 000238 de 2025): 3.500 UVT = $183.309.000 y 4.000 UVT = $209.496.000. | 🟢 | CON-15 corregido. Un contador confirma si la persona que cobra cumple todas las condiciones. |
| Ley 819 de 2003 art. 7 y Ley 5/1992 (exposición de motivos) | No citadas en el SDLC; el LEEME del diseño las propone como base del impacto fiscal. | Tomadas del paquete de diseño; no verificadas. | 🟡 | Verificar el artículo exacto antes de citar (RF-CON-10, que entra en la beta). |
| No incluidas en la matriz | — | (a) Derechos de autor y condiciones de uso de los medios y portales. (b) Constitución art. 162: un proyecto de ley continúa en la siguiente legislatura si tuvo primer debate, máximo dos; afecta el modelo de estados. (c) Ley 134 de 1994, que figura en el alcance del proyecto. (d) Estatuto del Consumidor (Ley 1480/2011) para los términos de la suscripción: por evaluar al activar el cobro. | 🟡 | Decidir cuáles se incorporan (OQ-02, OQ-06). |

Fuentes de la verificación: Ley 2191/2022 (desconexión laboral), Ley 1712/2014 (título, arts. 5 y 6), Ley 1755/2015 (art. 14 sustituido), Ley 5/1992 (Reglamento del Congreso), Constitución arts. 138 y 375, Estatuto Tributario y Resolución DIAN 000238 de 2025, consultadas en línea.
## 5. Trazabilidad
### 5.1 Por grupo de requisitos
La columna Construcción remite a los paquetes de trabajo (WP) y a las olas del plan de desarrollo de la beta (PLAN-DESARROLLO-BETA v0.1).
| Grupo | Requisitos | Diseño | Construcción | Verificación |
| --- | --- | --- | --- | --- |
| Acceso y límite de solicitudes | RF-AUT-02, 04; RNF-SEG | openapi.yaml; OL-201 | WP5, WP0 (Ola 1) | Pruebas de API, de seguridad y de límite de solicitudes |
| Módulo 1 — Consulta y analítica | RF-CON, RF-ML-01 | Escenario 1; esquema_datos.sql | WP5, WP9a (Ola 1); WP6, WP7, WP9b (Ola 2) | Unitarias e integración; entrevistas |
| Módulo 2 — Tracker | RF-TRK | Escenario 2 | WP4, WP5, WP9a (Ola 1) | E2E; entrevistas |
| Módulo 3 — Brief y ficha | RF-BRF | Escenario 3; ficha_plantilla | WP8, WP9b (Ola 2) | Revisión de la ficha contra el formato; entrevistas |
| Módulo 4 — Medios | RF-MED, RF-ML-01 | Escenario 4 | WP3, WP10 (Ola 3) | Pruebas del clasificador; entrevistas |
| Ingesta | RF-ING | OL-102; Escenarios 1–4 | WP2, WP4 (Ola 1); WP3 (Ola 3) | Pruebas de scrapers; monitoreo |
| Cumplimiento | RF-CMP, RNF-PRIV | Matriz corregida (sección 4) | WP11 (Ola 1) | Revisión jurídica; pruebas |
| MLOps | RF-MLO | OL-204 (Modelo 1) | WP6 (Ola 2) | Pipeline CI/CD |
| Rendimiento y disponibilidad | RNF-RND, RNF-DIS | OL-201 | WP0, WP12 (Ola 1) | Prueba de carga; Prometheus |
| Operación y éxito de la beta | RNF-OPS, RNF-USA | Sección 2.6 | WP12, WP13 (Ola 1) | Indicadores de la métrica (OQ-22); aceptación interna |
| Fuera de la beta | Sección 3.7 | Escenario 2 (alertas); sin diseño para el Anotador | Después de la beta | — |

### 5.2 A cada respuesta de la malla
Las 46 preguntas de MALLA-CAMBIO-UTL v0.2 y los requisitos o hallazgos que cada una cambió. Las respuestas que la beta no aplica se marcan como diferidas.
| Malla | Respuesta | Requisitos y hallazgos afectados |
| --- | --- | --- |
| NG-01 | Paga un miembro de la UTL o el congresista. | CON-15; partes interesadas |
| NG-02 | Gancho: seguimiento con alertas, búsqueda y consulta, ficha y brief. | Módulos 1–3. Sin alertas en la beta, el gancho completo no se prueba (H-32). |
| NG-03 | Suscripción por usuario; pasarela sí; facturación electrónica no al inicio (200 UVT, corregido a 3.500 UVT). | CON-15; OQ-20 |
| NG-04 | La unidad de cuenta es el usuario; nada se comparte por defecto. | Diferida: RF-AUT-05 (3.7) |
| NG-05 | Un solo rol; el congresista también es usuario. | Diferida: RF-AUT-05 (3.7) |
| NG-06 | Ambas cámaras; ampliación posterior a otros públicos. | Partes interesadas |
| NG-07 | Sin relación con las Corporaciones. | CON-04, CON-16; RNF-PRIV-01; RNF-OPS-05/06 |
| NG-08 | Aislamiento entre cuentas, con prueba antes de lanzar. | Diferida: RNF-SEG-07 (3.7) |
| NG-09 | Éxito: usuarios registrados y de pago. Reemplazada por el criterio del Product Lead del 8 de octubre. | Sección 2.6; RNF-OPS-05; OQ-22 |
| US-01 | Tareas: ponencias, seguimiento, solicitudes, informes de noticias y constancias. | RF-MED-08; OQ-15 (diferida, D13-7) |
| US-02 | Entrevistas a miembros de UTL (más de 8). | RNF-OPS-06; sección 2.5 |
| US-03 | Web y móvil; instalación restringida. | RNF-PLT-01/02; CON-05; RNF-USA-03 |
| US-04 | Alertas por WhatsApp y correo. | Diferida: RF-ALT-01; CON-03; IE-11 (3.7) |
| US-05 | Eventos, frecuencia y horario de silencio. | Diferida: RF-ALT-03, RF-ALT-04; IE-12; OQ-16 (3.7) |
| US-06 | Salida en Word con la marca; sin PDF. | RF-BRF-04 |
| US-07 | Autorregistro sin verificar. | Diferida: RF-AUT-06 (3.7) |
| AN-01 a AN-12 | Reglas del Anotador (objetos anotables, privacidad, cifrado, texto plano, ancla a versión, no van en la ficha, historial, conexión, borrado, independencia, sin ML). | Diferidas: RF-ANO-01 a 09, RNF-USA-04 (3.7). AN-02 (actos legislativos en todo el sistema) sigue vigente en RF-CON-16. |
| PZ-01 | Beta pública hacia mediados de noviembre. Reemplazada el 13 de octubre por el 2 de noviembre de 2026 (D13-10). | CON-13 |
| PZ-02 | Mismos 3 desarrolladores; desde el 13 de octubre, 6 horas diarias cada uno (D13-10). | CON-07; RNF-DIS-04; H-14 |
| PZ-03 | Alcance de la beta; sin pasarela ni tiendas. | CON-14, CON-05; sección 3.6 |
| PZ-04 | Datos de entrenamiento desde la relatoría. | RF-ING-07; RF-ML-01; H-29 |
| PZ-05 | Ingesta: portales extraíbles de forma confiable. | RF-ING-01; H-13 |
| PZ-06 | Infraestructura por decidir con el Backend Lead. | CON-02; RNF-OPS-01; H-08, H-15; OQ-09 |
| PZ-07 | Política, términos y prueba de seguridad antes de abrir. | RF-CMP-10; RNF-PRIV-01; RNF-SEG-02; RNF-DIS-02/03 |
| PZ-08 | Beta el 2 de noviembre (D13-10); comercial en febrero. | CON-13 |
| DT-01 | Scraping con uso comercial respetando robots.txt y términos. | RF-ING-09; RF-CON-06; H-18 |
| DT-02 | No se perfilan personas; sin sentimiento ni polaridad. | RF-CMP-12; sección 3.6 |
| DT-03 | Lista fija de medios definida por el Product Lead. | RF-MED-01; H-28 |
| DT-04 | Datos de uso solo para operar. | RF-CMP-11 |
| DT-05 | Servidor en Hostinger; país: Massachusetts, EE. UU. | RNF-PRIV-05; H-17; OQ-13 (v0.6: ya no aplica; el hosting compartido tiene ubicación por confirmar, H-48) |
| LG-01 | Responsable de datos de cuenta; proveedor de almacenamiento de notas. | RNF-PRIV-04 (reducido a la IP de acceso) |
| LG-02 | Se retira PQRS; se reformulan reporte y aceptación; datos abiertos se mantienen. | Sección 3.6; RF-AUT-04; RF-CMP-09; RNF-OPS-05/06 |
| LG-03 | Borradores legales a cargo de Claude; revisión del Product Lead. | RF-CMP-10; RNF-PRIV-01 |
| LG-04 | La beta gratuita es iteración de producto; régimen: Ley 1952/2019. | RF-CMP-10; H-27 (cerrado) |
| LG-05 | Nuevo nombre comercial y registro de marca. | RF-BRF-04; RNF-SEG-05; OQ-18 |

### 5.3 Decisiones del Product Lead (8 de octubre de 2026)
| ID | Decisión | Efecto en el SRS |
| --- | --- | --- |
| D8-1 | Iterar el SRS sin las funciones de autenticación en la beta. | RF-AUT-01, 03, 05, 06 y RNF-SEG-07 a la sección 3.7; RF-AUT-04 y RF-CMP reformulados. |
| D8-2 | El Anotador sale de la beta. | RF-ANO-01 a 09 y RNF-USA-04 a la sección 3.7. |
| D8-3 | Sin alertas en la beta. | RF-ALT-01, 02, 03, 04, 07; RF-TRK-05; IE-03, IE-11, IE-12 a la sección 3.7. |
| D8-4 | Cada visitante elige los proyectos que sigue, guardados en su dispositivo. | RF-TRK-09. |
| D8-5 | La limitación de solicitudes anónimas (RF-AUT-02) es requisito de la beta. | RF-AUT-02. |
| D8-6 | Éxito de la beta: facilidad de disponibilizar los datos en vivo y look and feel y experiencia UX/UI listos para el usuario. | Sección 2.6; RNF-OPS-05, RNF-OPS-06; OQ-22. |
| D8-7 | Respuestas a los pendientes del hand-off: umbral de facturación de 3.500 UVT; la beta se aloja en Hostinger y expone cuatro interfaces sin autenticación ni pasarela; OL-102 probado con un script en Python; Ley 1712/2014 permite la reutilización; aplica el art. 26 de la Ley 1581; el centro de datos está en Massachusetts, EE. UU.; el régimen es la Ley 1952/2019. | CON-02, CON-04, CON-15; RF-ING-01; RNF-PRIV-05; secciones 4 y 6. |

Pendientes de la lista del hand-off que no se cerraron: borradores legales (a cargo del Product Lead para su revisión), recuperación de clave y exportación de notas (en el backlog, ligados al Anotador), constancias (OQ-15, diferidas el 13 de octubre) y nombre comercial y marca (OQ-18). El límite de solicitudes anónimas es un commit del backlog del Backend.
### 5.4 Decisiones del Product Lead (13 de octubre de 2026)
Numeradas D13-1 a D13-13 por el redactor a partir de las respuestas del Product Lead; D13-12 a D13-24 son posteriores a la v0.4. Donde la decisión admite más de una lectura se indica y se registra la pregunta abierta.
| ID | Decisión | Efecto en el SRS |
| --- | --- | --- |
| D13-1 | La actualización diaria va al esquema de datos del proyecto y se expone solo como estructura JSON para el consumo de servicios, sin visualización. La búsqueda bajo demanda queda en caché y no puede entrar en conflicto con los proyectos priorizados por el operador legislativo. | RF-TRK-07; RF-ING-10; sección 2.7; OQ-25, OQ-27. La segunda frase admite más de una lectura (OQ-27); la aclara D13-12: la captura se guarda en la base con su origen y no pisa la corrida programada. |
| D13-2 | El impacto fiscal y social (RF-CON-10) entra en la beta; la etiqueta suele estar en la exposición de motivos pero puede declarar que no hay impacto fiscal o que está en solicitud al Ministerio de Hacienda y Crédito Público. La malla de 35 preguntas dificulta la beta y no entra. | RF-CON-10; RF-CON-15 a la sección 3.7; tablas de la malla fuera; OQ-21 cerrada; OQ-24. |
| D13-3 | Una tarea programada (cron) actualiza de lunes a viernes todos los proyectos de los portales, y la búsqueda bajo demanda queda habilitada. | RF-ING-03; RF-TRK-03, 06; OQ-04 cerrada; H-16; OQ-26. |
| D13-4 | La captura bajo demanda es anónima. | RF-ING-10; H-31 como riesgo aceptado. |
| D13-5 | Las metas de operación se prueban con la beta. | Secciones 3.5.1 y 3.5.2; RNF-OPS-05; OQ-09. |
| D13-6 | La beta usa un subdominio de un dominio existente del Product Lead, con certificado Let’s Encrypt válido. | RNF-SEG-05; CON-02; H-15; OQ-13. |
| D13-7 | Las constancias no entran en la beta. | OQ-15 diferida. |
| D13-8 | Sin Anotador no hace falta versionar el texto por artículo. | RF-CON-04; RF-CMP-02 a la sección 3.7; H-26 cerrado. |
| D13-9 | Reformulaciones: 9.1 a, RF-CMP-01 se mantiene; 9.2 A, RF-CMP-04 por el canal de contacto de la política; 9.3 A, RF-CMP-05 aviso visible con enlace y sin casilla; 9.4 A, RF-CMP-06 con 30 días de retención; 9.5 A, RF-TRK-04 detecta y registra sin eventos de alerta; 9.6 B, RF-TRK-07 un JSON por día hábil con todos los proyectos que cambiaron, por API y sin pantalla. | RF-CMP-01, 04, 05, 06; RF-TRK-04, 07. |
| D13-10 | Tres desarrolladores de 6 horas diarias; plazo del 2 de noviembre de 2026; el VPS ya está contratado; el Product Lead crea los repositorios al terminar la sesión. | CON-07, CON-13; sección 2.5; H-14; OQ-28; plan de desarrollo. |
| D13-11 | El JSON diario tiene el alcance sugerido después de la beta; se anota en el SRS y en el plan de desarrollo para que quede claro desde el principio. | Sección 2.7; RF-TRK-10; OQ-25; plan de desarrollo. |
| D13-12 | La captura bajo demanda se guarda en la base de datos, en las mismas tablas, marcada con su origen; Redis solo limita solicitudes y evita capturas simultáneas (opción A del hallazgo R-1 de la revisión del 13 de octubre). | RF-ING-10; RF-TRK-04; secciones 2.1, 2.2, 2.7 y 3.3; H-34, H-35; OQ-27 cerrada. |
| D13-13 | La apertura del 2 de noviembre de 2026 es la Ola 1 del plan de desarrollo con sus cinco palancas de reducción (L1 a L5); las Olas 2 y 3 van después. Decidido con las cifras en horas netas (unas 199 h). | CON-07; H-14; OQ-26 y OQ-28 cerradas; RF-TRK-06; RF-CON-02, 07; RNF-SEG-02, 06; RNF-MNT-01, 02; RNF-RND-06; sección 3.11; H-36, H-37; OQ-29, OQ-30. |
| D13-14 | Las Olas 2 y 3 (clasificación temática, impacto fiscal y social, brief y ficha, y medios) son una segunda entrega de la misma beta. | OQ-29 cerrada; H-37; sección 3.11; D13-2 se mantiene con fecha posterior. |
| D13-15 | A los 30 días se anonimiza la IP del registro de eventos y se conserva el resto del registro. | RF-CMP-01, RF-CMP-06; plan (WP11). |
| D13-16 | Los datos abiertos quedan sujetos a las condiciones de reutilización de cada fuente; la exportación y la descarga de una fuente se habilitan cuando sus condiciones queden registradas. | RF-CMP-09, RF-CON-06, RF-CON-07, RF-ING-09. |
| D13-17 | Las rutas /admin no se publican en la beta: las programaciones se editan en la configuración del servidor y las ejecuciones manuales se lanzan por línea de comandos. | H-38; RF-ING-10; Anexo C; plan (WP5). |
| D13-18 | Las palancas L2 y L3 son suficientes: una aprobación por solicitud de cambios, cobertura solo en rutas críticas, revisión OWASP guiada y prueba de humo de carga. | RNF-SEG-02, 06; RNF-MNT-01, 02; RNF-RND-06; H-36 y OQ-30 cerradas. |
| D13-19 | La tarea programada no corre en festivos nacionales (calendario en la configuración) y el JSON del siguiente día hábil cubre lo ocurrido desde el último generado. | RF-ING-03; RF-TRK-07; H-39 y OQ-31 cerradas. |
| D13-20 | La votación guarda solo el resultado del debate (aprobado, negado u otro), con el conteo de votos si el portal lo trae, como parte del hito. | RF-ING-08; RF-TRK-02; RF-CON-03; H-42 (parte de votaciones) y OQ-32 cerradas; hito en el esquema y la API. |
| D13-21 | La plataforma usa MySQL 8.0 en el VPS contratado de Hostinger, sin Docker, con Redis como servicio del sistema; reemplaza a PostgreSQL 15 y Docker Compose. | CON-02, CON-06; secciones 2.1 y 3.3; IE-08; RNF-SEG-04; RNF-OPS-02, 04; P-04; H-15, H-16, H-44; esquema_datos.sql v0.3; Anexo C.5. |
| D13-22 | El subdominio de la beta es congreso.datalexlab.com. | RNF-SEG-05; CON-02; OQ-13 (parte del dominio); openapi.yaml (servers). |
| D13-23 | Los valores de estado_dato para “no genera impacto fiscal” y “en solicitud al Ministerio de Hacienda” (declarado_sin_impacto y en_tramite_ministerio) y el contenido del JSON diario (ResumenDiarioDia) quedan definidos en el esquema de datos. | RF-CON-10; RF-TRK-07; OQ-24 (valores) y OQ-25 (contenido). |
| D13-24 | La lista de medios son los 5 más leídos a nivel nacional y los 5 más leídos a nivel internacional. | RF-MED-01, 08; IE-05; ranking_medios; /medios/mas-leidos; OQ-06; H-43. |

### 5.5 Decisiones del Product Lead (14 al 20 de octubre de 2026)
Numeración provisional: las decisiones DN-n son las cinco de DISENO-NODE-HOSTINGER v0.1 §4 (confirmadas el 14 de octubre) y las DM-n son las del rastreador de medios del 20 de octubre (HANDOFF del 20 de octubre, §2). El redactor no tenía una numeración oficial; el Product Lead puede renumerarlas.
| ID | Decisión | Afecta a |
| --- | --- | --- |
| DN-1 | Alojar la beta como aplicación Node.js del hosting compartido (no hay VPS); el backend Python pasa a ser la especificación de la que se portó a Node. Sustituye a D13-21 y a la decisión de Python en el VPS. | CON-02; CON-06; §2.1 |
| DN-2 | Documentos: guardar solo URL de origen, hash y texto extraído, no el archivo (disco no persistente). Coherente con D13-16. | §3.3; RF-CON-06 |
| DN-3 | Un solo despliegue: una app Node en congreso.datalexlab.com que sirve la API (`/v1`) y la web compilada (`public/`). | §2.1; RNF-PLT-01 |
| DN-4 | El hosting despliega desde una rama aparte `deploy`, para no publicar por accidente. | RNF-OPS-04 |
| DN-5 | La corrida diaria la dispara un Cron Job Custom de hPanel con `curl` a `/interno/tareas/programada`. | RF-ING-03 |
| DM-1 | La lista de medios sale de una investigación (agente) y se guarda en un catálogo versionado. | RF-MED-01; IE-05; D13-24 |
| DM-2 | Solo se recolectan RSS o feeds públicos; se guarda solo fuente, fecha, titular y enlace, 90 días. | RF-MED-05 |
| DM-3 | La noticia se relaciona con los proyectos por el tema de la comisión (Ley 754 de 2002), no por mención. | RF-MED-06 |
| DM-4 | Activos solo Semana y El Espectador; El Tiempo, BBC y The New York Times apagados hasta la revisión del abogado del 28 de octubre. | RF-MED-01; RF-CMP-09 |


## 6. Hallazgos y contradicciones
Severidad: 🔴 bloquea o puede causar un error de fondo; 🟡 requiere una decisión; 🟢 menor o resuelto. H-01 a H-29 vienen de versiones anteriores; H-30 a H-32 son de la v0.3, H-33 es de la v0.4 y H-34 a H-45 son nuevos en la v0.5. Todos se actualizaron con las decisiones del 13 de octubre.
| ID | Sev. | Hallazgo | Fuentes | Decisión o acción |
| --- | --- | --- | --- | --- |
| H-01 | 🟢 | “Tiempo real” frente a ingesta diaria. Resuelto: el diseño actualiza de lunes a viernes y bajo demanda (RF-TRK-03, D13-3). La métrica de éxito vuelve a hablar de datos “en vivo” (H-30). | SDLC OL-203, F3; DL-4, DL-10 | Mostrar la fecha de la última captura (P-07). |
| H-02 | 🟢 | No estaba definido para quién se construye. Resuelto: miembros de UTL y congresistas, sin relación institucional (NG-01, NG-07); en la beta como visitantes sin cuenta (D8-1). | SDLC F5, Matriz; DL-4 | Actualizar el SDLC, que aún habla de UAT firmado por las Corporaciones. |
| H-03 | 🟡 | Errores en la matriz de cumplimiento: Ley 5/1992 mal descrita; Ley 2191/2022 es desconexión laboral (la de transparencia es la Ley 1712/2014); plazo de peticiones y artículos de la Ley 1755 mal citados; “cada PL es acto administrativo”. | SDLC Matriz; DL-8 | Corregidos en la sección 4 de este SRS; falta corregir el SDLC y el DECISION-LOG. |
| H-04 | 🟢 | PQRS y transparencia sin sujeto obligado claro. Resuelto: PQRS fuera de alcance (LG-02); la transparencia se cumple publicando datos abiertos (RF-AUT-04). | SDLC Matriz |  |
| H-05 | 🟡 | Brief y ficha técnica sin mecanismo: DL-1 descarta LLM. El diseño (E3) propone extracción y plantillas; falta definir si el resumen de la exposición de motivos es extractivo. | DESC; DL-1; Diseño E3 | OQ-05. |
| H-06 | 🟢 | Aritmética de disponibilidad: 99.5 % de 720 h equivale a 3.6 h/mes de caída, no 2.4 h. | DL-10; SDLC SLA | Resuelto en el SRS: la meta es 99.5 % (3.6 h al mes), como dice CON-10; las 2.4 h eran un error aritmético de las fuentes. Falta corregir el SDLC y DL-10 (R-10). |
| H-07 | 🟡 | RPO < 1 h es incompatible con respaldo diario; además DL-2 dice respaldo manual a S3. | DL-2, DL-10; SDLC F6 | Cambiar la meta o añadir archivado continuo (P-04). Pasa de 🔴 a 🟡: ya no bloquea porque las metas se miden y no son criterio de aceptación (D13-5) (R-10). |
| H-08 | 🟡 | Capacidad: 1000 req/s, ELK, Prometheus, Grafana, Airflow, Celery, MySQL y Redis en un VPS de 4 núcleos y 8 GB. Resuelto el proveedor y el alcance (Hostinger, cuatro interfaces); el dimensionamiento sigue abierto. | SDLC SLA, F6; DL-2; D8-7 | OQ-09: carga esperada real; revisar dimensionamiento. Pasa de 🔴 a 🟡: ya no bloquea porque las metas se miden y no son criterio de aceptación (D13-5) (R-10). (v0.6: el VPS ya no existe; la capacidad es la de un hosting compartido de un solo proceso, H-51) |
| H-09 | 🟡 | Metas de latencia incompatibles: P95 < 2 s, búsqueda < 500 ms, ML < 100 ms, API < 100 ms. | SDLC SLA, F5, F6 | Unificar con percentil, endpoint y condiciones de carga. |
| H-10 | 🟢 | App móvil en tiendas y push. Resuelto: web adaptada, sin tiendas ni push en la beta (US-03, PZ-03). | DL-3, DL-5; SDLC F4.2 | Actualizar DL-5. |
| H-11 | 🟢 | “Machine learning y deep learning” en la descripción frente a DL-1. Resuelto en la práctica: el único modelo es SVM + TF-IDF (RF-ML-01). | DESC; DL-1 | Actualizar la descripción del proyecto. |
| H-12 | 🟡 | Defectos de especificación ML: persiste la confianza fija en el ejemplo y la falta de calibración del SVM. Los demás defectos desaparecen con los modelos retirados. | SDLC OL-204, §2.4 | P-06. |
| H-13 | 🟡 | La viabilidad del scraping tiene ahora una prueba: el Product Lead ejecutó un script en Python y confirmó que funciona como plantea el SRS (D8-7). No hay evidencia adjunta (fuentes, campos frente al SRS, tasa de éxito, días de ejecución) ni plan alterno (PZ-05). | DL-4; SDLC OL-102 | Adjuntar la evidencia al cerrar OL-102; mantener CON-04 como hipótesis hasta entonces. |
| H-14 | 🟡 | Capacidad frente a plazo (riesgo aceptado por D13-13): la beta se fija para el 2 de noviembre de 2026 (festivo; último día hábil: 30 de octubre) con 3 desarrolladores de 6 h diarias, es decir 13 días hábiles desde el 14 de octubre y 234 h brutas. La estimación del redactor para el alcance de esta versión, sin datos de velocidad del equipo, es de 386 a 624 h; solo la Ola 1 (núcleo) pide de 246 a 384 h. Los plazos del SDLC (27 semanas, 18 sprints) ya no rigen. | SDLC; DL-7; Malla PZ-01, PZ-02; D13-10 | El Product Lead eligió la Ola 1 con las cinco palancas (D13-13, OQ-28 cerrada). Con horas netas (unas 199) la Ola 1 con palancas (214–324 h) solo cabe si la estimación resulta optimista y el ahorro de las palancas es alto; la red de seguridad es el orden de recorte del plan (revisión el 21 y congelamiento el 28 de octubre). |
| H-15 | 🟡 | (v0.6) Seguridad de infraestructura: con el hosting compartido ya no hay puertos de PostgreSQL, MySQL ni Redis de un VPS que cerrar; queda comprobar y documentar que Remote MySQL de hPanel está apagado salvo pruebas puntuales. Antes 🔴. | CHK; SET; DN-1 | Documentar la revisión de Remote MySQL y dejarla en la lista de salida. |
| H-16 | 🟡 | Airflow, Prometheus, Grafana y ELK se exigen pero no figuraban en el docker-compose.yml del SDLC; sin Docker (D13-21) ese archivo ya no aplica. | SDLC F3, F6 | Decidir si Airflow es necesario o basta Celery beat. Con una tarea de lunes a viernes (D13-3) bastan el cron del sistema o Celery beat. |
| H-17 | 🟡 | (v0.6) Datos personales fuera del país: la ubicación del centro de datos del hosting compartido no se conoce (ya no es el VPS de Massachusetts) y S3 ya no se usa. Si está fuera de Colombia, aplica el art. 26 de la Ley 1581; la vigencia de la lista de la SIC (Circular Externa 005/2017) sin confirmar. | Ley 1581 art. 26; DN-1 | Preguntar a Hostinger el país del hosting y de la base (H-48). |
| H-18 | 🟡 | Medios: derechos de autor y condiciones de uso. El diseño normaliza solo fuente, fecha, titular y enlace; la revisión jurídica de reutilización quedó resuelta para los datos públicos del Congreso (Ley 1712), no para los medios. | Diseño E4; Malla DT-01 | OQ-06. |
| H-19 | 🟢 | Paridad de pantallas entre desktop y móvil. Resuelto: una sola aplicación web adaptada (IE-10). | SDLC OL-203, F4 |  |
| H-20 | 🟡 | Registro de eventos: conserva la IP, que puede ser dato personal; ya no hay usuarios ni notas. La mitigación “blockchain de actos” no está en el stack ni tiene responsable. | SDLC Matriz; RF-CMP-01 | Retención de 30 días decidida (RF-CMP-06); falta retirar o justificar blockchain. |
| H-21 | 🟢 | Menores: el standup del “lunes 9 de octubre de 2026” no existe (el 9 es viernes y el lunes 12 es festivo). requirements.txt no incluía librerías para FastText/Word2Vec ni ARIMA, que salieron del alcance. “Hostinguer” es Hostinger. | CHK; SET; GH | Corregir en los documentos. |
| H-22 | 🟡 | El SDLC es más amplio que el paquete de diseño y que la beta: 6 modelos de ML, sentimiento, polaridad política, autenticación OAuth2/JWT, WhatsApp y app móvil. OL-201, OL-204, la Fase 4, la Matriz y el cronograma del SDLC quedan desactualizados. | SDLC; Diseño | Actualizar el SDLC y el DECISION-LOG. |
| H-23 | 🟢 | Resumen diario: DL lo lista como “resumen diario por correo” futuro y el escenario 2 lo incluye. Resuelto: en la beta es un JSON por día hábil para servicios, sin pantalla ni canal de usuario (D13-1, D13-9). El contenido exacto sigue en OQ-25. | DL; Diseño E2; D13-1 | Definir el esquema del JSON (RF-TRK-07, OQ-25). |
| H-24 | 🟢 | Cifrado por usuario y pérdida de clave. Sale de la beta con el Anotador (D8-2); la recuperación de clave queda en el backlog (OQ-14). | Malla AN-04, PZ-07 | Retomar al volver el Anotador. |
| H-25 | 🟡 | Datos abiertos sin login y suscripción conviven mal si no se define qué se cobra. Con las alertas, el Anotador y las cuentas fuera de la beta, toda la beta es gratuita y pública; la pregunta queda para el cobro. | Malla LG-02, NG-03 | OQ-17 antes del lanzamiento comercial. |
| H-26 | 🟢 | Anclar notas a versión y artículo exigía versionar el texto. Resuelto: sin Anotador no hace falta versionar el texto por artículo (D13-8). RF-CON-04 conserva solo el historial de estados y RF-CMP-02 pasa a la sección 3.7. | Malla AN-06; D13-8 | Retomar al volver el Anotador. |
| H-27 | 🟢 | Beta gratuita para servidores públicos y contratistas. Resuelto: el régimen es la Ley 1952/2019, confirmado por el Product Lead (sección 4). | Malla LG-04; D8-7 | Contrastar el art. 39 vigente al redactar la cláusula. |
| H-28 | 🟢 | Lista de medios: el diseño habla de medios elegidos por el usuario y del Top 10; DT-03 fija una lista definida por el Product Lead. Sin usuarios, seleccion_medio_usuario no puede vivir en el servidor. Resuelto en lo estructural: rige la lista fija de DT-03; seleccion_medio_usuario y /medios/seleccion salen de la beta (D8-1). | Diseño E4; Malla DT-03 | La lista misma y la fuente del Top 10 siguen en OQ-06. |
| H-29 | 🟡 | No existen datos de entrenamiento; la relatoría aporta proyectos y votaciones, pero pueden faltar ejemplos etiquetados de proyectos y de noticias. | Malla PZ-04 | Definir las etiquetas que necesita la clasificación temática. |
| H-30 | 🟢 | La métrica de éxito habla de datos “en vivo”, pero el tracker no es en tiempo real (H-01). Resuelto en el mecanismo: la beta actualiza todos los proyectos de lunes a viernes y permite la captura bajo demanda (D13-3). Quedan los indicadores y umbrales que vuelven medible la métrica (OQ-22). | D8-6; RF-TRK-03; D13-3 | Mostrar la fecha de la última captura (P-07); indicadores en OQ-22 y P-09. |
| H-31 | 🟢 | Sin cuentas, la captura bajo demanda dispara scraping contra portales de terceros (RF-ING-10) y la generación de brief y ficha consume cómputo. Riesgo aceptado por el Product Lead: la captura es anónima (D13-4). El límite por IP (RF-AUT-02) sigue vigente, y la IP compartida de una oficina del Congreso podría bloquear a varios visitantes legítimos. | RF-AUT-02; RF-ING-10; D8-1, D8-5; D13-4 | El Backend define límites por ruta; revisar el riesgo con la operación de la beta. |
| H-32 | 🟡 | La beta no prueba el gancho comercial NG-02 (“seguimiento con alertas”): sin alertas ni cuentas, solo valida datos, ficha y brief y la experiencia. Tampoco hay forma de medir usuarios registrados. | Malla NG-02, NG-09; D8-3, D8-6 | Es una consecuencia de la decisión; el Product Lead decide si la acepta o cuándo prueba las alertas (OQ-23). |
| H-33 | 🟡 | (v0.6) El monitoreo de Prometheus, Grafana, ELK y PagerDuty (RNF-OPS-01, 02) no se construye en el hosting compartido: se sustituye por los Runtime logs de hPanel, `estado-datos` y la alerta interna. Las métricas de latencia y disponibilidad no se miden. | DN-1 | Decidir si se mide la latencia con una herramienta externa durante la beta (OQ-09). |
| H-34 | 🟢 | La captura bajo demanda se describía “en la caché” (Redis), pero brief, ficha, impacto y clasificación son tablas de la base de datos con llave al proyecto: un proyecto capturado no tenía dónde guardarlos, y openapi.yaml ya modelaba la captura como una ejecución que deja el proyecto en la base. Resuelto: se guarda en la base con su origen (D13-12). | RF-ING-10; RF-BRF-05; RF-CON-10; openapi.yaml | Ajustar esquema_datos.sql (WP1) y la OpenAPI (WP5). (v0.6: ya no hay Redis; el candado de capturas está en la memoria del proceso) |
| H-35 | 🟡 | Con las capturas en la base, una captura bajo demanda intermedia puede dejar el estado nuevo antes de la siguiente corrida programada; si esa corrida compara contra el estado actual, no vería el cambio y el JSON diario lo omitiría. | RF-TRK-04; RF-TRK-07; D13-12 | Comparar contra el estado de la corrida programada anterior (aclaración del redactor, por confirmar). Costo de 4 a 8 h entre WP1 y WP4, estimación del redactor sin datos. |
| H-36 | 🟢 | Las palancas L2 y L3 cambian condiciones que otras fuentes exigen: DL-11 pide revisión obligatoria con 2 aprobaciones, y PZ-07 y RF-CMP-10 piden “una prueba de seguridad” antes de abrir. Resuelto: el Product Lead confirmó que una aprobación y una revisión OWASP guiada las satisfacen (D13-18). | RNF-SEG-02, 06; RNF-MNT-01, 02; RNF-RND-06; PZ-07 | Cerrado con D13-18. |
| H-37 | 🟢 | D13-2 dice que el impacto fiscal y social “entra en la beta”, pero el 2 de noviembre abre sin él (Ola 2); lo mismo ocurre con brief y ficha, clasificación y medios. Resuelto: las Olas 2 y 3 son la segunda entrega de la misma beta (D13-14); D13-2 se mantiene, con fecha posterior. | D13-2; D13-13; D13-14; sección 1.2 | La fecha de la segunda entrega no está fijada; el plan no la compromete. |
| H-38 | 🟢 | El openapi.yaml trae 4 rutas /admin (lanzar scraping, consultar ejecuciones, editar programaciones). Sin cuentas no hay con qué protegerlas: publicadas, cualquiera podría lanzar scrapings contra los portales y cambiar el cron. Resuelto: no se publican en la beta (D13-17). | openapi.yaml; RF-AUT-04; D8-1 | Programaciones en la configuración del servidor; ejecuciones manuales por línea de comandos. La tabla programacion se conserva. |
| H-39 | 🟢 | “Día hábil” frente a “lunes a viernes”: el JSON es por día hábil y la tarea corre de lunes a viernes, pero los festivos que quedan en 2026 caen todos entre lunes y viernes y no hay calendario de festivos. Resuelto: el Product Lead confirmó que la tarea no corre en festivos y que el JSON siguiente cubre desde el último generado (D13-19). | RF-ING-03; RF-TRK-03; RF-TRK-07 | Cerrado con D13-19; falta cargar el calendario de festivos en la configuración (WP4). |
| H-40 | 🟡 | El esquema no puede sostener la detección de cambios: estado_actual y etapa se sobrescriben y no hay historial de cambios; hito, sesion y documento no tienen clave natural, así que cada corrida diaria duplicaría hitos y sesiones y la detección los contaría como nuevos; ejecucion_scraping no se vincula con un proyecto. | esquema_datos.sql; RF-CON-04; RF-TRK-04; RF-TRK-07 | Anexo C.3 (WP1). |
| H-41 | 🟡 | El openapi.yaml no corresponde a la beta: exige JWT en todas las rutas, no define la respuesta 429, no tiene la ruta del JSON diario por día, la de estado de la captura, la de exportación ni la de estado actual, y conserva 6 rutas que salen de la beta. | openapi.yaml; RF-AUT-02, 04; RF-TRK-07; RF-ING-10 | Anexo C.1 y C.2 (WP5). |
| H-42 | 🟡 | Las votaciones se mencionaban (RF-ING-08, RF-TRK-02, RF-CON-03) sin estructura para guardarlas. Resuelto en el diseño: se guarda solo el resultado del debate, con el conteo si el portal lo trae, como parte del hito (D13-20). Sigue abierto: ni el brief ni la ficha tienen ruta de descarga en Word (RF-BRF-04). | RF-ING-08; RF-TRK-02; RF-CON-03; RF-BRF-04; Anexo C.4 | La ruta del Word la define el Backend en la Ola 2. |
| H-43 | 🟡 | La lista de medios incluye 5 medios internacionales (D13-24). El clasificador temático (SVM + TF-IDF, RF-ML-01) y la relación con proyectos de ley (RF-MED-06) están pensados para texto en español; un medio internacional puede publicar en otro idioma, y su relación con proyectos colombianos es incierta. Aplican además los derechos de autor y las condiciones de uso de cada medio (H-18). | RF-MED-01, 06, 08; RF-ML-01; H-18 | OQ-06: qué medios, en qué idioma y si se clasifican y relacionan con proyectos. Es de la Ola 3. |
| H-44 | 🟡 | (v0.6) La búsqueda de texto completo (RF-CON-02) usa FULLTEXT de InnoDB en MariaDB 11.8: no deriva raíces del español y su ranking difiere de MySQL. El esquema se aplicó y probó en MariaDB; la calidad de la búsqueda en español no se ha medido. | DN-1 | Probar «ley»/«leyes» y tildes con datos reales. |
| H-45 | 🟢 | (v0.6) Resuelto por el cambio de motor: ya no se usa MySQL 8.0 sino MariaDB 11.8 del plan de hosting; su calendario de soporte lo gestiona el proveedor. | DN-1 | — |
| H-46 | 🟢 | (v0.6) El límite de solicitudes por IP se evadía con un `X-Forwarded-For` falso (hallazgo alto de la prueba de seguridad del 21 de octubre): la aplicación descartaba la IP real, que el servidor del hosting agrega al final de la cadena. Corregido con `OL_PROXY_SALTOS` = 0 (desplegado el 26 de octubre) y verificado en producción: 75 solicitudes con cabeceras falsas distintas dieron 60 respuestas 200 y 15 respuestas 429. | Prueba de seguridad del 21 de octubre | Cerrado. La prueba la hizo quien escribió el código: falta una revisión independiente (lista de salida del plan). |
| H-47 | 🟡 | (v0.6) Sin verificar en la operación: (a) la zona horaria del cron de hPanel (el cron programado a las 7:00 corrió a las 02:00 de Bogotá, o sea UTC; se dejó en `0 12 * * 1-5`) y que el token del cron coincida con el de la variable; (b) los avisos 202 de la tarea del 26 de octubre no dejaron ejecución visible en `estado-datos`: se agregó registro en el log para aclararlo; (c) las pruebas `reparaciones`, `medios` y `documentacion` contra MariaDB real. | HANDOFF 21 y 26 de octubre | Revisar la corrida del 27 de octubre a las 7:00 de Bogotá y el Runtime logs. |
| H-48 | 🟡 | (v0.6) Sin verificar del proveedor: país del centro de datos del hosting y de la base, si el sitio pasa por una CDN y qué registra (hPanel muestra «CDN» activa y la medición del 21 de octubre no ve una intermedia), retención de las copias diarias del plan y de los registros de acceso de LiteSpeed, y acuerdo de tratamiento de datos de Hostinger. De ello dependen los textos legales (BORRADORES-LEGALES v0.2). | Malla DT-05; Ley 1581 | El Product Lead pregunta a Hostinger; se cierran los `[[…]]` de los textos legales. |
| H-49 | 🟡 | (v0.6) Los lectores usan endpoints internos de los portales (`admin-ajax` de la Cámara, `api/*.php` del Senado), no APIs documentadas: pueden cambiar o bloquearse sin aviso. Los términos de uso de cada portal no se han revisado (`OL_FUENTES_CONDICIONES_REGISTRADAS` vacía: exportación y descarga de documentos deshabilitadas). Pendientes sin fuente: actos legislativos del Senado, agenda de sesiones y votaciones. | OL-102; RF-ING-09 | Revisión de términos por fuente; RF-ING-06 hace visible un cambio de estructura. |
| H-50 | 🟢 | (v0.6) Las dependencias `undici` 7.30.0 y `body-parser` 1.20.8 tenían cuatro avisos de denegación de servicio (escaneo de hPanel del 26 de octubre). Actualizadas a 7.30.1 y 1.20.9; hPanel muestra «No vulnerabilities found». | hPanel → Security → Vulnerabilities | Repetir la revisión tras cada despliegue. |
| H-51 | 🟡 | (v0.6) Un solo proceso y disco no persistente: las capturas y la corrida diaria corren dentro del proceso web; un reinicio (despliegue o del proveedor) las interrumpe. Los límites de memoria y de tiempo por solicitud del hosting no se han medido. | DN-1; DISENO-NODE §5 | No desplegar con una corrida en curso; medir los límites con la carga real. |

## 7. Preguntas abiertas
OQ-01 a OQ-13 vienen de la v0.1; OQ-14 a OQ-21 de la v0.2; OQ-22 y OQ-23 de la v0.3; OQ-24 a OQ-28 son nuevas en la v0.4; OQ-29 a OQ-32 lo son en la v0.5.
| ID | Pregunta | Bloquea | Quién decide | Estado |
| --- | --- | --- | --- | --- |
| OQ-01 | ¿Quién es el cliente y quiénes son los usuarios? | — | — | Cerrada: miembros de UTL y congresistas (NG-01, NG-05, US-07); en la beta, visitantes sin cuenta (D8-1) |
| OQ-02 | ¿Qué rol tiene el equipo frente a los datos y quién es sujeto obligado de PQRS y transparencia? | RNF-PRIV-04 | Product Lead con asesoría jurídica | Parcial: PQRS fuera (LG-02); en la beta el dato personal es la IP. Falta revisar la figura de responsable o encargado. |
| OQ-03 | ¿Qué significa “tiempo real” y cada cuánto se actualiza un proyecto? | RF-TRK-03 | — | Cerrada: diaria y bajo demanda (Diseño E2); reabierta por la métrica en OQ-22 |
| OQ-04 | ¿Cuáles son los proyectos que el servidor actualiza de forma recurrente, quién los define y es una lista global? | RF-TRK-06 | Product Lead | Cerrada: el servidor actualiza todos los proyectos de los portales de lunes a viernes (D13-3); proyecto_priorizado no se usa. Queda precisar qué es “todos” (OQ-26) |
| OQ-05 | ¿Qué contienen el brief y la ficha y bastan plantillas y extracción sin LLM? | RF-BRF-01/02 | Product Lead | Parcial: contenido definido en el diseño y salida en Word; falta el formato y si el resumen es extractivo |
| OQ-06 | ¿Qué medios se rastrean, con qué acceso y cuál es la fuente del ranking de más leídos? | RF-MED-01, RF-MED-08 | Product Lead | Parcial: lista fija del Product Lead: los 5 más leídos del país y los 5 más leídos a nivel internacional (DT-03, D13-24); falta la fuente y la metodología del ranking, y el idioma y el tratamiento de los medios internacionales (H-43) |
| OQ-07 | ¿La app móvil y el push van en v1.0 o v2.0? | RNF-PLT-02 | — | Cerrada: web adaptada, sin tiendas ni push en la beta |
| OQ-08 | ¿Cuál es la taxonomía de temas y qué significa “impacto”? ¿Se permite deep learning que no sea LLM? | RF-ML-01, RF-CON-10 | Datos y Product Lead | Parcial: impacto = extracción (E1) y sin scoring; falta la taxonomía |
| OQ-09 | ¿Cuántos usuarios y qué carga se esperan? ¿Qué disponibilidad y RPO justifican el costo? | RNF-DIS, RNF-RND | Product Lead y Backend | Parcial: proveedor y alcance definidos (D8-7); carga y dimensionamiento abiertos; las metas se prueban con la beta (D13-5) y falta decidir si se fija un valor único o una línea base a medir |
| OQ-10 | ¿De dónde se obtiene el histórico? | RF-ING-07 | Datos | Parcial: relatoría de la Cámara y del Senado (PZ-04) |
| OQ-11 | ¿Qué roles y permisos existen y qué datos son públicos sin sesión? | RF-AUT-02, 04 | Product Lead | Parcial: en la beta no hay roles y toda la API es anónima; el valor del límite lo define el Backend |
| OQ-12 | ¿Cuáles son los criterios de aceptación? | RNF-OPS-06 | Product Lead | Abierta: la aceptación es interna y debe alinearse con la métrica (OQ-22) |
| OQ-13 | ¿Qué dominio público se usará y cuál es la base legal del centro de datos? | RNF-SEG-05, RNF-PRIV-05 | Backend y Product Lead | Parcial: centro de datos en Massachusetts, EE. UU. (D8-7); falta la base legal (H-17). Dominio: congreso.datalexlab.com, con Let’s Encrypt (D13-22); falta crear su registro DNS hacia el VPS (v0.6: el centro de datos del hosting compartido está por confirmar con Hostinger, H-48) |
| OQ-14 | ¿Cómo se recupera la clave de cifrado de las notas y se pueden exportar mientras la cuenta esté activa? | RF-ANO-05, RF-ANO-09 | Product Lead, Backend y jurídico | Diferida: en el backlog hasta que vuelva el Anotador (D8-2) |
| OQ-15 | ¿Qué son las constancias y entran en la beta? | — | Product Lead | Diferida: no entra en la beta (D13-7). Opciones para cuando se retome (US-01): A) plantilla Word neutra con campos prellenados (proyecto, sesión, antecedentes), con el motor de ficha y brief; B) A más biblioteca personal cifrada; C) seguimiento de la constancia en la Gaceta, con ingesta nueva. La B no es viable sin cuentas ni Anotador. |
| OQ-16 | ¿Cuál es la fuente de las citaciones de control político y cómo consume el tracker las decisiones de la Corte Constitucional? | RF-ALT-04, IE-12 | Product Lead y Datos | Diferida con las alertas (D8-3) |
| OQ-17 | ¿Qué es gratuito y qué se cobra, dado que los datos legislativos son abiertos? | RF-AUT-04, RF-CMP-09 | Product Lead | Abierta antes del lanzamiento comercial |
| OQ-18 | ¿Cuál es el nombre comercial y se registra la marca? | RF-BRF-04 | Product Lead | Abierta (LG-05) |
| OQ-19 | ¿Qué régimen aplica a una beta gratuita para servidores públicos y contratistas? | RF-CMP-10 | Verificación jurídica | Cerrada: Ley 1952/2019 (D8-7) |
| OQ-20 | ¿Se confirma el umbral para no facturar electrónicamente? | CON-15 | Contador | Cerrada con corrección: 3.500 UVT, art. 437 par. 3 ET (D8-7). El contador confirma las condiciones de la persona que cobra. |
| OQ-21 | ¿El impacto (RF-CON-10) y la malla de 35 preguntas (RF-CON-15) entran en la beta? | RF-CON-10, RF-CON-15 | Product Lead | Cerrada: el impacto entra en la beta y la malla de 35 preguntas no (D13-2) |
| OQ-22 | ¿Qué significa “datos en vivo” y qué indicadores y umbrales vuelven medibles la facilidad de disponibilizar los datos y la experiencia UX/UI lista para el usuario? | RNF-OPS-05, RNF-OPS-06 | Product Lead | Abierta (D8-6): el mecanismo de actualización es la tarea de lunes a viernes más la captura bajo demanda (D13-3); faltan indicadores y umbrales (P-09) |
| OQ-23 | ¿Cuándo entran los requisitos de la sección 3.7 (cuentas, alertas, Anotador) y cómo se prueba entonces el gancho del seguimiento con alertas? | Sección 3.7; NG-02 | Product Lead | Abierta (D8-1 a D8-3) |
| OQ-24 | ¿Qué valores de estado_dato registran “no genera impacto fiscal” y “en solicitud al Ministerio de Hacienda y Crédito Público”, y siguen en la beta las barras fiscal–social (RF-CON-14)? | RF-CON-10, RF-CON-14 | Product Lead y Datos | Parcial: los valores quedaron definidos en el esquema (D13-23: declarado_sin_impacto y en_tramite_ministerio); sigue abierto si las barras fiscal–social (RF-CON-14) entran. |
| OQ-25 | ¿Qué contiene el JSON diario y qué servicios lo consumirán después de la beta? | RF-TRK-07, RF-TRK-10 | Product Lead | Parcial: el contenido quedó definido en el esquema (D13-23, ResumenDiarioDia); sigue por confirmar (lectura del redactor) que las alertas por WhatsApp y correo y el resumen en pantalla consumirán el mismo JSON. |
| OQ-26 | ¿“Todos los proyectos de los portales” incluye los archivados y el histórico, o solo los que están en trámite? | RF-TRK-06, RF-ING-03 | Product Lead y Datos | Cerrada con D13-13 (palanca L1): proyectos en trámite, sin archivados ni histórico. “En trámite” se entiende sin importar el año de radicación (Constitución art. 162, sin verificar). |
| OQ-27 | ¿Qué significa que la búsqueda bajo demanda “no puede entrar en conflicto” con los proyectos priorizados por el operador legislativo? | RF-ING-10 | Product Lead | Cerrada con D13-12: la captura se guarda en la base con su origen y nunca reemplaza lo que cargó la tarea programada. Queda la comparación de cambios (H-35). |
| OQ-28 | ¿Qué escenario adopta el Product Lead frente a la capacidad disponible: recortar por olas, mover la fecha o combinar ambos? | Alcance de la beta; CON-13 | Product Lead | Cerrada con D13-13: Ola 1 con las cinco palancas el 2 de noviembre; Olas 2 y 3 después. El riesgo queda en H-14. |
| OQ-29 | ¿Los requisitos de las Olas 2 y 3 (clasificación, impacto, brief y ficha, medios) forman parte de la beta, como una segunda entrega, o del lanzamiento comercial? D13-2 dice que el impacto “entra en la beta”. | Sección 3.11; RF-CON-10; criterio de éxito (sección 2.6) | Product Lead | Cerrada con D13-14: segunda entrega de la misma beta; D13-2 se mantiene, con fecha posterior. La fecha de esa entrega no está fijada. |
| OQ-30 | ¿Una aprobación por solicitud de cambios, cobertura solo en rutas críticas y una revisión OWASP guiada satisfacen las condiciones de DL-11, PZ-07 y RF-CMP-10? | RNF-SEG-02, 06; RNF-MNT-01, 02; RF-CMP-10 | Product Lead | Cerrada con D13-18: son suficientes. |
| OQ-31 | ¿Se confirma que la tarea programada no corre en festivos nacionales (calendario en la configuración) y que el JSON del siguiente día hábil cubre lo ocurrido desde el último generado? | RF-ING-03; RF-TRK-07 | Product Lead | Cerrada con D13-19: se confirma el criterio. |
| OQ-32 | ¿Qué se guarda de una votación: solo el resultado de cada debate o el voto de cada congresista? | RF-ING-08; RF-TRK-02; RF-CON-03 | Product Lead y Datos | Cerrada con D13-20: solo el resultado del debate, como parte del hito. |

## 8. Propuestas del redactor (no son requisitos)
Ideas que no figuran en las fuentes. No se incorporaron a los requisitos, salvo P-03; quedan a decisión del Product Lead.
| ID | Propuesta |
| --- | --- |
| P-01 | Modelar los estados del proyecto según el trámite de la Constitución y la Ley 5/1992 (radicación, ponencia, debates, plenarias, conciliación, sanción, archivo) para cubrir RF-TRK-02. |
| P-02 | Retirada: proponía sustituir ARIMA por análisis de supervivencia; el Modelo 6 sale del alcance. |
| P-03 | Incorporada como RF-ING-09 (robots.txt, User-Agent, frecuencia y registro de condiciones de uso). |
| P-04 | Para un RPO < 1 h, archivar continuamente el binlog de MySQL hacia S3 y probar la restauración. |
| P-05 | Registrar un dominio público real y cifrar el volumen de datos del VPS. (v0.6: ya no hay volumen de VPS; queda registrar el dominio, hecho en congreso.datalexlab.com) |
| P-06 | Usar probabilidades calibradas en el clasificador y exponer la confianza real. |
| P-07 | Mostrar en cada proyecto la fecha y hora de la última captura, porque los datos pueden tener hasta 24 h. |
| P-08 | Resolver la pérdida de clave con una clave de recuperación que el usuario guarda y la plataforma no conoce (OQ-14); aplica cuando vuelva el Anotador. |
| P-09 | Hacer medible la métrica de éxito de la beta con indicadores como estos, con umbrales que fija el Product Lead: (1) tiempo entre un cambio en el portal fuente y su aparición en la aplicación; (2) proporción de ejecuciones diarias del scraping que terminan bien y días seguidos sin falla; (3) cobertura de los campos mínimos de RF-ING-08 por proyecto; (4) prueba de usabilidad con miembros de UTL (hay más de 8 disponibles) sobre tareas concretas: buscar, abrir un proyecto, seguirlo y descargar la ficha; (5) revisión de accesibilidad WCAG 2.1 AA y de la vista en celular (RNF-USA-01, 02). |
| P-10 | Para RF-TRK-09, ofrecer exportar e importar la lista de proyectos seguidos como archivo, porque el navegador puede perderla y no se sincroniza entre dispositivos. |
| P-11 | Extraer el impacto con reglas y expresiones regulares sobre las secciones tituladas “impacto fiscal” e “impacto social” de la exposición de motivos, con una lista de frases de declaración (“no genera impacto fiscal”, “solicitud al Ministerio de Hacienda y Crédito Público”); considerar ML solo si las reglas no bastan (RF-CON-10). |
| P-12 | Para el JSON diario: fechas en ISO 8601 con la zona horaria de Bogotá, un archivo por día hábil con nombre determinista, schema_version desde el primer día y un campo fuente por cambio, de modo que los servicios posteriores a la beta lo consuman sin cambios (RF-TRK-07, RF-TRK-10). |

## Anexo A. Glosario
| Término | Definición |
| --- | --- |
| PL | Proyecto de ley. |
| Acto legislativo | Reforma constitucional con trámite propio (art. 375 de la Constitución). |
| UTL | Unidad de Trabajo Legislativo: equipo de apoyo de cada congresista (Ley 5/1992, art. 388, modificado por la Ley 186/1995). |
| Operador legislativo | Término del proyecto; el usuario concreto es un miembro de UTL o un congresista (NG-01). |
| Anotador | Módulo de notas privadas cifradas por usuario; fuera de la beta (sección 3.7). |
| Beta | Salida pública gratuita el 2 de noviembre de 2026 (festivo; último día hábil de trabajo: 30 de octubre), sin cuentas, sin Anotador, sin alertas y sin malla de preguntas. Con D13-13 abre con la Ola 1 del plan de desarrollo (sección 3.11). |
| Visitante | Persona que usa la beta sin registrarse. |
| Seguimiento local | Lista de proyectos que el visitante sigue, guardada en su navegador (RF-TRK-09). |
| Limitación de solicitudes | Tope de solicitudes anónimas por IP, con respuesta HTTP 429 al superarlo (RF-AUT-02). |
| Tarea programada (cron) | Proceso que actualiza de lunes a viernes todos los proyectos de los portales (RF-ING-03). |
| Captura bajo demanda | Extracción de un proyecto por su número, anónima y guardada en la base con su origen (RF-ING-10). |
| Resumen diario (JSON) | Archivo por día hábil con los proyectos que cambiaron; estructura para servicios, sin pantalla (RF-TRK-07, sección 2.7). |
| Ola, WP | Grupo de paquetes de trabajo (WP) del plan de desarrollo, construido en un orden dado. |
| Escenario (E1–E4) | Cada uno de los cuatro flujos del paquete de diseño. |
| Malla de preguntas | Dos cosas: las 35 preguntas por proyecto del escenario 1 (RF-CON-15, fuera de la beta) y el documento MALLA-CAMBIO-UTL de este proyecto (fuente “Malla”). |
| SRS | Especificación de Requisitos de Software. |
| PQRS | Peticiones, quejas, reclamos y sugerencias (fuera de alcance). |
| RTO / RPO | Tiempo máximo de recuperación / pérdida máxima de datos aceptada. |
| DPA / PIA | Acuerdo de tratamiento de datos / evaluación de impacto de privacidad. |
| UVT | Unidad de Valor Tributario. |
| OL-xxx | Códigos de ticket del SDLC (OL-101 a OL-204). |

## Anexo B. Alcance de la verificación
Verificado en línea: nombre de las leyes 2191/2022, 1712/2014 y 5/1992; estructura de la Ley 1755/2015 y plazos del art. 14 del CPACA sustituido; sujetos obligados del art. 5 y definición de datos abiertos del art. 6 de la Ley 1712/2014; art. 375 y art. 138 de la Constitución (Acto Legislativo 02 de 2023); art. 388 de la Ley 5/1992 modificado por la Ley 186/1995; arts. 437 (par. 3 y 5) y 616-2 del Estatuto Tributario, art. 1.6.1.4.3 del Decreto 1625/2016 y valor de la UVT 2026 (Res. DIAN 000238 de 2025); ubicaciones de VPS de Hostinger; festivos nacionales de 2026 (12 de octubre, 2 y 16 de noviembre, 8 y 25 de diciembre) en calendariodecolombia.com, el 13 de octubre.
No verificado: vigencia de la Ley 186/1995 (el texto señala un aparte inexequible sin identificarlo), art. 39 vigente de la Ley 1952/2019 (y si se aprobó el cambio que agregaba “aceptar”), Ley 819/2003 art. 7, Ley 1480/2011, numeración exacta de los arts. 3, 4 y 8 del CPACA, art. 162 de la Constitución, arts. 5 y 26 de la Ley 1581 con su decreto reglamentario, texto vigente de la Circular Externa 005/2017 de la SIC (numeral 3.2), invalidación del Privacy Shield en 2020, Circular Externa 003/2025 y el estudio de la SIC de junio de 2026; se citan de memoria o de fuentes secundarias y deben contrastarse.
Estimaciones sin prueba: dimensionamiento del VPS (H-08), aritmética de disponibilidad (H-06, calculada) y las horas por paquete de trabajo del plan de desarrollo, que el redactor estimó sin datos de velocidad del equipo.
Sin evidencia adjunta: la prueba de extracción de OL-102 (D8-7).
No validado con usuarios: ningún requisito se ha contrastado con miembros de UTL ni congresistas.

## Anexo C. Brechas entre el paquete de diseño y el SRS v0.5
Comparación del 13 de octubre de 2026 entre openapi.yaml (versión 0.1.0, 23 rutas), esquema_datos.sql (29 tablas) y este SRS. Las tablas C.1 a C.3 describen el estado de la v0.1 y el cambio requerido. Ese mismo día, a pedido del Product Lead, los cambios se aplicaron: openapi.yaml v0.2.0 (16 rutas) y esquema_datos.sql v0.2 (23 tablas); las versiones anteriores se conservan como openapi.v0.1.yaml y esquema_datos.v0.1.sql. El resultado y las brechas nuevas están en C.4. Los nombres de rutas y de campos nuevos son propuestas del redactor, por confirmar con el Backend.
### C.1 Rutas del openapi.yaml
| Grupo | Rutas | Cambio para la beta |
| --- | --- | --- |
| Ola 1 (6) | /proyectos; /proyectos/captura; /proyectos/{proyectoId}; /proyectos/{proyectoId}/documentos; /proyectos/{proyectoId}/hitos; /agenda/sesiones | Quitar la seguridad global y las respuestas 401; agregar la respuesta 429. La captura responde 202 con una ejecución (RF-ING-10). |
| Se transforma (1) | /proyectos/{proyectoId}/resumen-diario | El SRS pide un JSON por día hábil con todos los proyectos que cambiaron (RF-TRK-07): sustituirla por una ruta por día (propuesta: GET /resumen-diario?fecha=) con schema_version, cambios, sesiones nuevas e indicador “sin novedad”. |
| Se agregan (3) | Estado de la captura (GET /proyectos/captura/{ejecucionId}); exportación (GET /proyectos/export, RF-CON-07, solo JSON); estado actual (GET /proyectos/{id}/estado, RF-CON-05) | La del estado de la captura es necesaria porque /admin no se publica. RF-CON-05 puede consolidarse con el detalle, que ya trae estadoActual. |
| Ola 2 (3) | /proyectos/{proyectoId}/impacto; /proyectos/{proyectoId}/brief; /proyectos/{proyectoId}/ficha-tecnica | Se conservan en el contrato; no se construyen el 2 de noviembre. El impacto necesita los dos valores nuevos de estado_dato (OQ-24). |
| Ola 3 (3) | /noticias; /medios; /medios/mas-leidos (antes /medios/top10) | Se conservan en el contrato; no se construyen el 2 de noviembre. |
| Salen de la beta (6) | /proyectos/{proyectoId}/malla-preguntas; /malla-preguntas; /tracker/priorizados (GET y PUT); /medios/seleccion (GET y PUT); /alertas/suscripciones; /alertas/suscripciones/{suscripcionId} | Quitarlas del contrato de la beta (D13-2, D13-3, D8-3; sin usuarios, H-28). |
| No se publican (4) | /admin/scraping/ejecuciones; /admin/scraping/ejecuciones/{ejecucionId}; /admin/programaciones; /admin/programaciones/{programacionId} | D13-17. |
| Ausente del diseño | /models/clasificador_temas/versions (RF-MLO-02) | Ola 2. |

Las 23 rutas del diseño quedan así: 6 + 1 + 3 + 3 + 6 + 4. Las 3 rutas que se agregan y la de MLOps no existían en la v0.1.
### C.2 Cambios transversales del contrato
| Elemento | Estado en openapi.yaml | Cambio |
| --- | --- | --- |
| Seguridad | security: bearerAuth global y respuesta 401 en todas las rutas | Quitar: toda la API es anónima (RF-AUT-04) y el esquema bearerAuth sale. |
| Límite de solicitudes | No hay respuesta 429 | Agregar 429 con Retry-After a todas las rutas (RF-AUT-02). |
| Descripciones | info.description y tags mencionan la malla de preguntas, las alertas y la analítica | Actualizar a la beta. |
| Servidor | https://api.example.com/v1, marcador de posición | Resuelto: https://congreso.datalexlab.com/v1 (D13-22); la ruta base /v1 es propuesta. |
| Captura | SolicitudCaptura exige corporación, tipo, número y periodo legislativo | RF-ING-10 dice “por su número”: definir si el visitante da los cuatro datos o solo el número. |

### C.3 Esquema de datos (esquema_datos.sql)
| Elemento | Estado en el diseño | Cambio |
| --- | --- | --- |
| Origen de la captura | proyecto.ultima_captura_at y ejecucion_scraping.disparador existen; ejecucion_scraping no tiene proyecto_id | Registrar el origen de la última captura del proyecto y vincular cada ejecución con su proyecto (D13-12). |
| Historial de cambios | No existe: estado_actual y etapa se sobrescriben; solo hito conserva historia | Tabla de cambios (proyecto, campo, valor anterior, valor nuevo, fecha, corrida) para RF-CON-04, RF-TRK-04 y el JSON diario (H-40). |
| Claves naturales | hito, sesion y documento no tienen restricción única | Definirlas para que cada corrida diaria no duplique registros (por ejemplo, proyecto, tipo, fecha e instancia en hito); sin ellas la detección de cambios cuenta duplicados como nuevos. |
| resumen_diario | Llave (proyecto_id, fecha) y texto por proyecto | RF-TRK-07 pide un documento por día hábil: tabla por fecha con schema_version, contenido en jsonb e indicador de “sin novedad”. |
| Registro de eventos | No existe | Tabla con acción, objeto, fecha-hora, IP anonimizable a los 30 días y resultado (RF-CMP-01, RF-CMP-06). |
| estado_dato | Enumerado de 3 valores | Agregar declarado_sin_impacto y en_tramite_ministerio (D13-23; Ola 2). |
| Tablas sin uso en la beta (8) | usuario; proyecto_priorizado; suscripcion_alerta; notificacion; malla_pregunta; malla_respuesta; malla_respuesta_evidencia; seleccion_medio_usuario | Omitirlas de la primera migración. Los tipos canal_alerta, tipo_evento_alerta y semaforo quedan sin uso. |
| Búsqueda de texto | proyecto.busqueda cubre solo el título; documento.busqueda es aparte | RF-CON-02 y la palanca L5: la consulta debe unir ambos índices. |

### C.4 Resultado de aplicar el Anexo C
| Elemento | Resultado |
| --- | --- |
| openapi.yaml v0.2.0 | 16 rutas: 10 de la Ola 1, 3 de la Ola 2 y 3 de la Ola 3. Salen 10 rutas (6 de la beta y las 4 de /admin), se transforma 1 (el resumen diario) y se agregan 3. Sin seguridad global ni respuestas 401; la respuesta 429 está en todas las operaciones; cada operación indica su ola (x-ola) y los requisitos que cubre (x-requisitos). |
| esquema_datos.sql v0.3 (MySQL 8.0) | 23 tablas, 28 claves foráneas. Salen 8 tablas, se agregan cambio_proyecto y registro_evento y se rehace resumen_diario. proyecto trae ultima_captura_origen y linea_base_programada; ejecucion_scraping trae proyecto_id; hito trae el resultado de la votación (D13-20) y, con sesion, documento y noticia, una clave natural única; ranking_medios y fuente_noticia llevan el alcance (nacional o internacional, D13-24). La v0.2, para PostgreSQL, se conserva como esquema_datos.v0.2-postgresql.sql (Anexo C.5). Se cargó y probó en un MySQL 8.0.46 local. |
| Validación | openapi.yaml pasó el validador oficial de OpenAPI 3.1 (openapi-spec-validator). esquema_datos.sql v0.3 se cargó sin errores en un MySQL 8.0.46 local (23 tablas, 28 claves foráneas, 6 restricciones CHECK) y pasó 50 pruebas de restricciones: claves naturales, CHECK, enumerados, cascadas, anonimización de la IP, resumen diario y búsqueda FULLTEXT (herramientas/probar_esquema_mysql.py). Además pasó un chequeo estructural propio contra los enumerados de la API. Falta ejecutarlo en el servidor del proyecto y con una versión 8.4 LTS (H-45). |
| No se actualizó | Los diagramas (en particular 05_esquema_datos_ER) y LEEME_indice.md siguen mostrando la v0.1. |

Brechas nuevas que aparecieron al aplicar el Anexo C:
| Elemento | Brecha |
| --- | --- |
| Descarga en Word (RF-BRF-04) | Ni la ruta del brief ni la de la ficha entregan un .docx y no hay ruta definida. Es de la Ola 2. Opciones para el Backend: negociación de contenido en las mismas rutas o una ruta propia. |
| Votaciones (H-42) | Resuelto (D13-20): se guarda solo el resultado del debate como parte del hito: columnas votacion_resultado, votos_favor y votos_contra en hito, y el objeto votacion en el esquema Hito de la API. |
| Clave natural de hito | Trata como uno dos hitos del mismo tipo, fecha e instancia. Validar con la evidencia de OL-102, sobre todo para el tipo “otro”. |
| Datos de la captura | El contrato pide corporación, tipo, número y periodo legislativo; RF-ING-10 dice “por su número” (C.2). |

### C.5 Cambio de motor: de PostgreSQL a MySQL 8.0 (D13-21)
El esquema se reescribió el 13 de octubre de 2026 como esquema_datos.sql v0.3 (la versión para PostgreSQL se conserva como esquema_datos.v0.2-postgresql.sql). La tabla siguiente resume las construcciones que cambian.
| En PostgreSQL (v0.2) | En MySQL 8.0 (v0.3) |
| --- | --- |
| CREATE TYPE ... AS ENUM | Columnas ENUM en línea. Los conjuntos de valores se repiten donde se usan; un chequeo los compara con los esquemas de openapi.yaml. |
| uuid con gen_random_uuid() | CHAR(36) con DEFAULT (UUID()) |
| jsonb y text[] | JSON |
| timestamptz | DATETIME(6) en UTC; la API convierte a la hora de Bogotá (P-12) |
| inet | VARCHAR(45) |
| tsvector con GIN, unaccent y pg_trgm | Índices FULLTEXT y la colación utf8mb4_0900_ai_ci (sin raíces del español ni tolerancia a errores de escritura, H-44) |
| UNIQUE NULLS NOT DISTINCT | Columna generada con IFNULL (hito y sesion) y url_hash (documento y noticia) |
| Índices parciales (WHERE) | Índices completos |
| Docker Compose y DockerHub | Servicios del sistema en el VPS, sin registro de imágenes |
| Archivado del WAL (P-04) | Binlog de MySQL (P-04) |
| SQLAlchemy y Alembic | Sin cambio: ambos soportan MySQL |
