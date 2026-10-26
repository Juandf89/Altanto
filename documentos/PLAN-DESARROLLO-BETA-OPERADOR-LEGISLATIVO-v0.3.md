# Plan de desarrollo de software de la beta — Operador Legislativo
Versión 0.3 — BORRADOR · 26 de octubre de 2026 · Estimaciones del redactor, sin datos de velocidad del equipo. **Esta versión actualiza la infraestructura y el estado real de la Ola 1; las horas, la capacidad y los escenarios son los de la v0.2 y no se reestimaron.** Recoge las decisiones D13-12 a D13-24, DN-1 a DN-5 y DM-1 a DM-4 del Product Lead.
Basado en: SRS v0.6 (decisiones D13-1 a D13-24, DN-1 a DN-5 y DM-1 a DM-4), DISENO-NODE-HOSTINGER v0.1, los handoffs del 14 al 26 de octubre y paquete de diseño (escenarios 1–4). Acompaña a SRS-OPERADOR-LEGISLATIVO-v0.6.
## 0. Estado real al 26 de octubre (cuatro días antes del último día de trabajo)
**Qué cambió desde la v0.2.** El 14 de octubre se descartó el VPS: la beta es una aplicación Node.js 22 (Express) en el hosting compartido de Hostinger, con MariaDB 11.8 del plan, caché y límite de solicitudes en la memoria del proceso, despliegue desde la rama `deploy` y la corrida diaria lanzada por un Cron Job de hPanel (SRS v0.6, DN-1 a DN-5). El backend se reescribió de Python a Node (el código Python quedó como especificación). Producción está en `https://congreso.datalexlab.com` desde el 16 de octubre con datos reales (26 de octubre: 301 proyectos del Senado y 413 de la Cámara). El módulo de medios (Ola 3) se adelantó y corre en producción con dos medios activos.

**Estado de los paquetes de la Ola 1.** Los estados son del redactor, según los handoffs del 14 al 26 de octubre y las comprobaciones en producción del 16 y 26 de octubre. «Hecho» significa construido y desplegado, no aceptado por usuarios (las entrevistas a UTL siguen pendientes, RNF-OPS-06).
| WP | Estado | Evidencia y lo que falta |
| --- | --- | --- |
| WP0 Infraestructura | 🟢 Hecho, con dos cabos | Hosting, subdominio con TLS, rama `deploy`, variables de entorno y base `ol_beta` en producción. Falta verificar el Cron Job (zona horaria UTC y token, corrida del 27 de octubre) y documentar que Remote MySQL está apagado (H-47, H-15). No hay respaldo propio: son las copias del plan (H-48). |
| WP1 Esquema de datos | 🟢 Hecho | `esquema/ola1.mariadb.sql` se aplica al arrancar; probado en MariaDB 11.8 el 15 de octubre. `reparaciones`, `medios` y `documentacion` no se han corrido contra MariaDB real. |
| WP2 Scrapers y ETL | 🟡 Senado y Cámara hechos | Lectores de OL-102 verificados desde el hosting. Falta: extracción del texto de los documentos (solo se guardan enlaces), actos legislativos del Senado, votaciones y el número de Gaceta (H-49). |
| WP4 Tarea programada, captura y resumen diario | 🟢 Hecho | Corrida del 26 de octubre completada (02:00 de Bogotá, UTC), captura bajo demanda probada, resumen diario con cambios reales. La alerta interna por fallo no está verificada en producción. |
| WP5 API REST | 🟢 Hecho | 15 operaciones, `/docs` y `/openapi.yaml` publicados el 21 de octubre. Exportación y descarga de documentos deshabilitadas hasta registrar las condiciones de las fuentes (RF-ING-09). |
| WP9a Aplicación web | 🟡 Hecha, sin revisión de celular ni accesibilidad | Web compilada servida por la propia app. La agenda de sesiones devuelve vacío por falta de fuente (primera partida del orden de recorte). Textos legales de la web son un borrador con «Por definir». |
| WP11 Cumplimiento | 🟡 Hecho en el código, textos pendientes | Registro de eventos y anonimización de IP dentro de la aplicación (desplegada el 26 de octubre; no verificable en producción antes de apertura porque el primer registro con IP cumple 30 días hacia el 15 de noviembre). Política, aviso y términos: borradores v0.2 con `[[…]]` para la revisión del abogado del 28 de octubre. |
| WP12 Calidad y seguridad | 🟡 Parcial | Prueba de seguridad del 21 de octubre (la hizo quien escribió el código; falta una independiente); H-1 cerrado y verificado el 26 de octubre; 0 vulnerabilidades en hPanel; 126 pruebas del servidor pasan. Prueba de carga: solo local. |
| WP13 Diseño UX/UI | 🟢 Hecho | Mock-up de la presentación y la web con la identidad del cliente; sin revisión de accesibilidad registrada. |
| WP10 Medios (Ola 3, adelantado) | 🟡 En producción, parcial | Recolector RSS, ranking y pantalla; activos Semana y El Espectador; El Tiempo, BBC y NYT apagados hasta el abogado; sin feed para Caracol, Pulzo, CNN, Yahoo Japón y Globo. |
| WP3 Otras fuentes; WP6, WP7, WP8, WP9b | ⚪ No iniciados | Gaceta, altas cortes y órganos de control (WP3); clasificador, impacto, brief y ficha (Olas 2 y 3). |

**Lo que falta antes del congelamiento del 28 de octubre** (ver la lista de salida de la sección 10): verificar el cron (27 de octubre); revisión de los textos legales por el abogado (28); respuestas de Hostinger (país, copias y logs, CDN, acuerdo de datos); condiciones de uso de cada fuente; revisión de celular y accesibilidad; y decidir si la agenda sin fuente se recorta.

## 1. Decisión tomada y lo que sigue abierto
El Product Lead fijó la beta para el 2 de noviembre de 2026, que es lunes festivo, con 3 desarrolladores de 6 horas diarias. El último día de trabajo es el viernes 30 de octubre. Del 14 al 30 de octubre hay 13 días hábiles y 234 horas brutas (13 días × 3 desarrolladores × 6 horas). Con 15 % de reuniones y coordinación (suposición del redactor) quedan unas 199 horas netas, y esa es la cifra con la que se decide: la v0.1 comparaba con las 234 brutas.
La estimación del redactor para el alcance completo del SRS v0.5 es de 390 a 632 horas (386 a 624 en la v0.1, más 4 a 8 horas por D13-12): la capacidad bruta cubre entre el 37 % y el 60 %. Solo el núcleo (Ola 1: infraestructura, datos, consulta, tracker y resumen diario en JSON) pide de 250 a 392 horas. El alcance completo no cabe en la fecha. Decisión del Product Lead (D13-13): la apertura del 2 de noviembre es la Ola 1 con las cinco palancas de la sección 5; las Olas 2 y 3 van después. Con horas netas, la Ola 1 con palancas (214 a 324 horas) solo cabe si la estimación resulta optimista y las palancas ahorran casi lo máximo. Es un riesgo aceptado (sección 9); la red de seguridad es el orden de recorte de la sección 5.
Decisiones que necesito del Product Lead (detalle en las secciones 5 y 8):
Escenario de alcance y fecha: decidido el 13 de octubre, escenario 3 con las cinco palancas (D13-13, OQ-28 cerrada).
Registro DNS de congreso.datalexlab.com hacia el hosting: hecho el 16 de octubre (DN-1, D13-22). Quedó el registro A en Namecheap, que administra el DNS del dominio.
Asignación de roles de los 3 desarrolladores. El plan supone Backend, Frontend y Datos, como el SDLC; el Product Lead no los ha asignado.
Qué es “todos los proyectos” (OQ-26) y la regla de la captura (OQ-27): decididas con la palanca L1 y con D13-12. Siguen por confirmar el umbral de vigencia de 24 horas y la definición de “en trámite”. Se confirmaron las palancas L2 y L3 (D13-18, OQ-30 cerrada) y el criterio de festivos (D13-19, OQ-31 cerrada). Las Olas 2 y 3 son la segunda entrega de la misma beta (D13-14, OQ-29 cerrada), sin fecha comprometida.
## 2. Alcance que cubre este plan
La beta tiene cuatro módulos más los controles de cumplimiento, sin cuentas, sin Anotador y sin alertas. El plan agrupa el trabajo en tres olas para poder recortar por módulos sin deshacer lo construido.
| Ola del plan | Qué incluye | Qué queda fuera de esa ola |
| --- | --- | --- |
| Ola 1 — Núcleo | Infraestructura y repositorios; esquema de datos; scrapers de Senado y Cámara; tarea programada de lunes a viernes, captura bajo demanda anónima guardada en la base con su origen, detección de cambios y resumen diario en JSON; API con límite por IP; aplicación web (búsqueda, detalle, línea de tiempo, agenda y seguimiento local); cumplimiento mínimo; calidad y despliegue; diseño UX/UI. | Clasificador temático, impacto, brief y ficha, otras fuentes y medios. |
| Ola 2 — Análisis y documentos | Clasificador temático; extracción de impacto fiscal y social; brief y ficha técnica en Word; pantallas de tema, impacto, brief y ficha. | Medios. |
| Ola 3 — Fuentes adicionales y medios | Gaceta, altas cortes, órganos de control y medios; monitoreo de medios (API y pantalla). | — |

Fuera de la beta, sin estimación: cuentas y autenticación, Anotador, alertas, malla de 35 preguntas, versionado del texto por artículo, constancias, aplicaciones nativas, pasarela de pagos y los servicios que consumen el JSON diario (RF-TRK-10).
## 3. Capacidad disponible
| Semana | Días hábiles | Horas por desarrollador | Horas del equipo |
| --- | --- | --- | --- |
| Semana 1: mié 14 – vie 16 oct | 3 | 18 | 54 |
| Semana 2: lun 19 – vie 23 oct | 5 | 30 | 90 |
| Semana 3: lun 26 – vie 30 oct | 5 | 30 | 90 |
| Total | 13 | 78 | 234 |

El lunes 2 de noviembre es festivo (Día de los Santos) y queda como reserva, no como día de trabajo. Los festivos de 2026 se verificaron en línea el 13 de octubre. Las 234 horas son brutas: si se descuentan reuniones y coordinación en un 15 % (suposición del redactor), quedan unas 199 horas netas. Desde la v0.2 las comparaciones de capacidad usan las 199 netas, salvo donde se diga “brutas”.
## 4. Paquetes de trabajo y estimación
Cada paquete (WP) incluye código, pruebas y revisión. Las horas son un rango del redactor: el extremo bajo supone que todo sale a la primera y el alto, algunos reprocesos. No hay datos de velocidad del equipo.
| WP | Trabajo | Requisitos del SRS | Rol | Horas | Ola |
| --- | --- | --- | --- | --- | --- |
| WP0 | Infraestructura y repositorios: repos y protección de ramas, CI, **aplicación Node.js en el hosting compartido de Hostinger** (despliegue automático desde la rama `deploy`, carpeta raíz `servidor`, variables de entorno), base MariaDB del plan, subdominio congreso.datalexlab.com con TLS del hosting, Cron Job de hPanel para la corrida diaria. (v0.2: VPS con puertos 3306 y 6379 cerrados, Redis con clave, firewall, servicios del sistema y `mysqldump` diario; ya no aplica.) | CON-02; RNF-SEG-03/04/05/06; RNF-DIS-03 | Backend | 16–24 (sin reestimar) | 1 |
| WP1 | Esquema de datos: derivar `esquema/ola1.mariadb.sql` de esquema_datos.sql v0.3 (quitar tablas fuera de alcance, agregar registro de eventos, adaptar resumen diario, agregar origen y fecha de captura por D13-12), aplicado al arrancar; sin Alembic (v0.2: migraciones Alembic) | Sección 3.3; RNF-MNT-03 | Backend / Datos | 14–22 (sin reestimar) | 1 |
| WP2 | Lectores de Senado y Cámara y ETL: lectores de los endpoints de OL-102 (JSON y HTML), catálogo de estados en YAML, extracción de campos mínimos, validación, reintentos, detección de cambios de estructura; el texto de los documentos queda pendiente (v0.2: selectores YAML y descarga de documentos) | RF-ING-01, 02, 04, 05, 06, 08, 09; IE-01, 02; RF-CON-06, 16 | Datos | 50–80 (sin reestimar) | 1 |
| WP4 | Tarea programada de lunes a viernes, captura bajo demanda guardada en la base, detección de cambios contra la corrida programada anterior (H-35), JSON diario y alerta interna de fallo | RF-ING-03, 10; RF-TRK-03, 04, 06, 07; RF-ALT-06 | Datos | 26–40 | 1 |
| WP5 | API REST (ajustar el openapi.yaml según el Anexo C del SRS; sin las rutas /admin, D13-17): búsqueda, detalle, histórico, estado, agenda, documentos, exportación, estado de la captura, JSON diario; OpenAPI y Swagger; límite de solicitudes por IP | RF-AUT-02, 04; RF-CON-01 a 07; RF-TRK-08; RF-ING-10; RNF-MNT-03 | Backend | 40–60 | 1 |
| WP9a | Aplicación web base: búsqueda, detalle, línea de tiempo, agenda, seguimiento local (RF-TRK-09), vista en celular, accesibilidad | RF-CON-01 a 05; RF-TRK-01, 02, 08, 09; IE-10; RNF-USA-01, 02, 03; RNF-PLT-01 | Frontend | 50–80 | 1 |
| WP11 | Cumplimiento: registro de eventos, anonimización de la IP a los 30 días (D13-15), aviso de privacidad visible, publicación de política y términos | RF-CMP-01, 04, 05, 06, 10, 11, 12; RNF-PRIV | Backend | 8–12 | 1 |
| WP12 | Calidad, seguridad y despliegue: pruebas, prueba de seguridad previa, prueba de carga, despliegue y verificación en el hosting | RNF-SEG-02; RNF-RND-06; RNF-MNT-01, 02; RNF-OPS-03, 04, 06 | Todos | 30–50 | 1 |
| WP13 | Diseño UX/UI: mockups de las pantallas de la beta y sistema de diseño base, sobre el paquete de diseño existente | IE-10; RNF-USA-01, 02; sección 2.6 | Frontend | 16–24 | 1 |
|  | Subtotal Ola 1 |  |  | 250–392 |  |
| WP6 | Clasificador temático: taxonomía, etiquetado de ejemplos, entrenamiento SVM + TF-IDF, calibración, MLflow, inferencia en la API | RF-ML-01; RF-CON-08; RF-MLO-01, 02, 03 | Datos | 30–60 | 2 |
| WP7 | Extracción de impacto fiscal y social (incluye los casos “no genera impacto fiscal” y “en solicitud al Ministerio de Hacienda”), con evidencia | RF-CON-10, 14 | Datos | 30–50 | 2 |
| WP8 | Brief y ficha técnica en Word con la marca | RF-BRF-01, 02, 04, 05 | Datos | 24–40 | 2 |
| WP9b | Aplicación web: pantallas de tema, impacto, brief y ficha | RF-CON-03, 08, 10; RF-BRF-03 | Frontend | 20–30 | 2 |
|  | Subtotal Ola 2 |  |  | 104–180 |  |
| WP3 | Otras fuentes: Gaceta del Congreso, altas cortes, órganos de control y medios | RF-ING-01; RF-MED-01; IE-05, 13 | Datos | 24–40 | 3 |
| WP10 | Monitoreo de medios: API y pantalla, deduplicación y relación con proyectos por la comisión cuyo asunto toca la noticia. **Adelantado a producción el 20 de octubre** (DM-1 a DM-4) | RF-MED-05 a 08 | Frontend / Backend | 12–20 | 3 (adelantado) |
|  | Subtotal Ola 3 |  |  | 36–60 |  |
|  | Total |  |  | 390–632 |  |

Carga por rol de la Ola 1 (suposición de reparto: Backend toma WP0, WP5, WP11 y la mitad de WP1; Datos, WP2, WP4 y la otra mitad de WP1; Frontend, WP9a y WP13; WP12 se reparte en tercios). Cada desarrollador tiene 78 horas hasta el 30 de octubre.
| Rol | Horas de la Ola 1 | Capacidad | Diferencia en el extremo bajo | Diferencia en el extremo alto |
| --- | --- | --- | --- | --- |
| Dev 1 — Backend | 81–124 | 78 | +3 | +46 |
| Dev 2 — Frontend | 76–121 | 78 | -2 | +43 |
| Dev 3 — Datos | 93–148 | 78 | +15 | +70 |

Aun en el extremo bajo, ningún rol queda holgado en la Ola 1, y el rol de Datos es el más cargado porque concentra scrapers, cambios y JSON diario. Si el reparto cambia, la suma no: el cuello es la capacidad total.
Fuera de la estimación (no incluido en las 390–632 horas):
Monitoreo con Prometheus, Grafana, ELK y PagerDuty (RNF-OPS-01 y RNF-OPS-02): no se construye en el hosting compartido (H-33). La beta tiene monitoreo mínimo: `/health`, `/v1/estado-datos`, los Runtime logs de hPanel y la alerta interna por fallo; un monitor externo de disponibilidad no está montado.
Borradores y revisión de política de tratamiento, aviso y términos (RF-CMP-10), a cargo de Claude y del Product Lead; el equipo solo los publica (WP11).
Evaluación de impacto de privacidad, designación del responsable de datos y contrato de transmisión con Hostinger (RNF-PRIV-03, RNF-PRIV-05, H-17).
Entrevistas a miembros de UTL y aceptación interna (RNF-OPS-06), a cargo del Product Lead.
Gestión del proyecto y reuniones.
## 5. Escenarios
Palancas de reducción dentro de la Ola 1. Todas son decisiones del Product Lead porque cambian requisitos del SRS; los ahorros son estimaciones del redactor.
| Palanca | Qué cambia | WP | Ahorro (h) |
| --- | --- | --- | --- |
| L1 | Cobertura de “todos los proyectos” (OQ-26): solo los que están en trámite en la legislatura actual, sin archivados ni histórico | WP2, WP4 | 8–16 |
| L2 | Revisión de código con 1 aprobación en lugar de 2 y cobertura de pruebas > 80 % solo en rutas críticas durante la beta (cambia RNF-SEG-06, RNF-MNT-01 y RNF-MNT-02) | WP12 y todos | 8–16 |
| L3 | Prueba de carga y de seguridad reducidas a una prueba de humo (100 usuarios por pocos minutos) y revisión OWASP guiada (cambia RNF-RND-06 y RNF-SEG-02) | WP12 | 8–14 |
| L4 | Reusar el paquete de diseño (escenarios 1–4) y ajustar mockups en lugar de rehacerlos completos | WP13 | 6–10 |
| L5 | Búsqueda de texto completo con los índices FULLTEXT de MySQL, sin filtros adicionales, y exportación masiva solo en JSON (cambia RF-CON-07) | WP5 | 6–12 |
|  | Total de las cinco palancas |  | 36–68 |

Con las cinco palancas la Ola 1 baja a 214 a 324 horas. Frente a 234 horas brutas cabe solo si la estimación resulta optimista (214 h); frente a las 199 netas no cabe ni en el extremo bajo (faltan 15 h). En el punto medio (269 h, con el ahorro medio de 52 h) faltan unas 35 h brutas y 70 netas; con la estimación media sin palancas (321 h) ni el ahorro máximo (68 h) alcanza (253 h). Para cerrar el 30 de octubre con 199 netas, con la estimación en el extremo bajo (250 h) las palancas tendrían que ahorrar al menos 51 de las 68 horas posibles; el mejor caso es 182 h. Si además se suma el monitoreo mínimo (24 a 40 horas, hoy fuera de la estimación), la Ola 1 con palancas queda en 238 a 364 horas.
| # | Escenario | Horas | Terminación con 234 h brutas (18 h diarias) | Terminación con 199 h netas (15,3 h diarias) | ¿Cabe el 30 de octubre? |
| --- | --- | --- | --- | --- | --- |
| 1 | Alcance completo (Olas 1 a 3) | 390–632 | vie 13 nov a vie 4 dic | vie 20 nov a mar 15 dic | No cabe el 30 de octubre. |
| 2 | Ola 1 sin palancas | 250–392 | mar 3 nov a vie 13 nov | vie 6 nov a vie 20 nov | No cabe ni en el extremo bajo (déficit de 16 h brutas). |
| 3 | Ola 1 con las cinco palancas (ADOPTADO, D13-13); Olas 2 y 3 después | 214–324 | jue 29 oct a lun 9 nov | mar 3 nov a vie 13 nov | Cabe en brutas solo en el extremo bajo; en netas no cabe el 30 de octubre salvo ahorro máximo y estimación baja. |
| 4 | Olas 1 y 2 juntas, sin medios; fecha movida | 354–572 | mié 11 nov a lun 30 nov | mié 18 nov a mié 9 dic | Requiere mover la fecha. |
| 5 | Alcance completo con la fecha movida | 390–632 | vie 13 nov a vie 4 dic | vie 20 nov a mar 15 dic | Requiere mover la fecha. |

Las fechas suponen el ritmo indicado en cada columna, los festivos del 2 y 16 de noviembre y del 8 y 25 de diciembre, y el inicio el 14 de octubre. Para el escenario 3, la Ola 2 (104 a 180 horas) y la Ola 3 (36 a 60) se suman después de la Ola 1: unas 6 a 10 jornadas brutas (7 a 12 netas) la Ola 2 y 2 a 4 (3 a 4 netas) la Ola 3. El plan no compromete esas fechas (OQ-29).
Por qué el escenario 3 (adoptado por el Product Lead el 13 de octubre, D13-13). Mantiene la fecha que el Product Lead fijó, entrega primero lo que valida su criterio de éxito (datos disponibles y experiencia lista para el usuario, SRS 2.6) y deja las piezas con más incertidumbre (clasificador sin datos etiquetados, ficha sin formato, medios sin lista) para después. Su costo es que la beta del 2 de noviembre no incluye clasificación temática, impacto fiscal y social, brief y ficha, ni medios. Si el Product Lead considera que alguno de esos elementos es indispensable para la beta, el camino es mover la fecha (escenarios 4 y 5).
Orden de recorte si el 28 de octubre la Ola 1 no está completa (propuesta; se acuerda hoy para no discutirlo bajo presión): 1) agenda de sesiones (RF-TRK-08); 2) exportación masiva en CSV y XML (RF-CON-07, queda en JSON); 3) tope y exportación del seguimiento local (RF-TRK-09, P-10). No se recorta la cobertura de ambas cámaras, la tarea programada, el resumen diario en JSON, el límite por IP ni los documentos legales. Con horas netas es probable que haga falta aplicar este orden; la revisión del 21 de octubre (sección 11) es la primera señal.
## 6. Cronograma propuesto de la Ola 1
Vigente: el Product Lead adoptó el escenario 3 (D13-13). Los hitos son fechas de control, no compromisos de entrega. **(v0.3)** El cronograma es el de la v0.2 y se conserva como referencia: sus hitos de infraestructura hablan de un VPS (puertos, Redis, firewall, `alembic upgrade head`) que no existe; el hito del 16 de octubre se cumplió con el hosting compartido y el hito del 21 de octubre con los lectores de OL-102. El estado real está en la sección 0.
| Fecha | Hito | Responsables | Criterio de cumplido |
| --- | --- | --- | --- |
| mié 14 oct | Arranque: repositorios creados por el Product Lead, equipo invitado, subdominio definido | Product Lead; Dev 1 | Repos con protección de ramas; DNS apuntando al VPS |
| vie 16 oct | Base lista: CI verde, VPS endurecido (puertos 3306 y 6379 cerrados, Redis con clave, firewall), certificado válido, esquema migrado, análisis de HTML de los portales y primeros mockups | Dev 1, Dev 2, Dev 3 | Escaneo externo sin 5432 ni 6379; HTTPS válido; alembic upgrade head en staging; documento de selectores de Senado y Cámara |
| mié 21 oct | Primeros datos reales: scrapers de Senado y Cámara cargan proyectos en la base de staging | Dev 3 | Campos mínimos de RF-ING-08 en la base; registro de ejecuciones |
| vie 23 oct | Integración: API v1 (búsqueda, detalle, histórico) y aplicación web conectada a datos reales; tarea programada corriendo en staging | Dev 1, Dev 2, Dev 3 | Flujo buscar, abrir proyecto y ver línea de tiempo en staging |
| mié 28 oct | Congelamiento de alcance: resumen diario en JSON, seguimiento local, agenda, registro de eventos y documentos legales en borrador | Todos; Product Lead | Sin funciones nuevas; solo correcciones. Se aplica el orden de recorte si hace falta |
| jue 29 oct | Calidad y seguridad: prueba de seguridad previa, prueba de humo de carga, accesibilidad y vista en celular, corrección de hallazgos | Todos | Lista de hallazgos con severidad; ninguno crítico abierto |
| vie 30 oct | Despliegue en producción en el subdominio, verificación y publicación de aviso, política y términos | Dev 1; Product Lead | Lista de salida de la sección 10 completa |
| lun 2 nov | Festivo: reserva. Fecha de la beta fijada por el Product Lead; si la apertura pública se anuncia ese día, el equipo no trabaja | Product Lead | — |

Orden de trabajo por rol en la Ola 1. Dev 1 (Backend): WP0, WP1, WP5, WP11, y el apoyo a WP12. Dev 2 (Frontend): WP13 los dos primeros días, luego WP9a conectado a la API desde el 21 de octubre. Dev 3 (Datos): análisis de HTML y WP2 desde el primer día, WP4 desde el 21 de octubre. Los tres comparten WP12 el 28 y 29 de octubre.
## 7. Alcance del resumen diario en JSON: beta y después de la beta
Registrado por decisión del Product Lead (D13-1, D13-9 opción 9.6 B y D13-11), igual que en la sección 2.7 del SRS, para que quede claro desde el principio.
| Etapa | Qué incluye | Qué no incluye | Dónde está en este plan |
| --- | --- | --- | --- |
| En la beta | Un JSON por día hábil con todos los proyectos que cambiaron y las sesiones nuevas, o “sin novedad”; guardado y expuesto por API; estructura estable y versionada (schema_version). Lo genera la corrida de lunes a viernes a partir de la detección de cambios. | Pantalla o visualización; alertas por WhatsApp o correo; resumen por visitante; cuentas. | WP4 (24–36 h, Ola 1), WP5 (ruta de la API) |
| Después de la beta | Servicios que consumen el JSON: alertas por WhatsApp y correo, y resumen en pantalla (RF-TRK-10). Lectura del redactor, por confirmar (OQ-25). | — | Sin paquete de trabajo, sin fecha y sin estimación |

Consecuencias para la construcción: el JSON es un contrato (un cambio incompatible sube schema_version); contiene todos los proyectos que cambiaron y no se filtra por visitante; no se alimenta de la caché de capturas bajo demanda (OQ-27). Contenido mínimo propuesto: fecha, schema_version, lista de cambios (id y número del proyecto, tipo de cambio, valor anterior y nuevo, fecha, enlace de la fuente), sesiones nuevas e indicador “sin novedad”.
## 8. Dependencias y pendientes del Product Lead
| Qué | Para qué | Fecha límite | Bloquea |
| --- | --- | --- | --- |
| Crear la organización y los repositorios de GitHub e invitar al equipo | Todo el desarrollo | mié 14 oct | WP0 y todos |
| Escenario de alcance y fecha y palancas (OQ-28): decidido el 13 de octubre (D13-13) | Fija qué se construye | Hecho | — |
| Registro DNS de congreso.datalexlab.com hacia el hosting (D13-22) | TLS | Hecho el 16 de octubre | — |
| Asignar los roles de los 3 desarrolladores | Reparto de paquetes | mié 14 oct | Todos |
| Evidencia de la prueba OL-102: contratos y capturas de los portales | Lectores | Hecho el 16 de octubre (OL-102-EVIDENCIA-2026-10-16.md) | — |
| “Todos los proyectos” (OQ-26) y regla de la captura (OQ-27): decididas con L1 y D13-12. Falta confirmar el umbral de vigencia de 24 h y la definición de “en trámite” | Duración de la corrida y diseño de la captura | jue 15 oct | WP2, WP4 |
| Palancas L2 y L3 (1 aprobación, cobertura en rutas críticas, revisión OWASP guiada): confirmadas el 13 de octubre (D13-18, OQ-30) | Reglas de WP12 | Hecho | — |
| Olas 2 y 3: segunda entrega de la misma beta (OQ-29), decidido el 13 de octubre (D13-14) | Cómo se comunica la apertura del 2 de noviembre | Hecho | — |
| Criterio de festivos confirmado (D13-19, OQ-31); falta cargar el calendario de festivos en la configuración | WP4 | vie 16 oct | WP4 |
| Revisar y aprobar política, aviso y términos (RF-CMP-10); correo de contacto del titular | Condición para abrir la beta | mié 28 oct | Apertura |
| Taxonomía de temas y ejemplos etiquetados (H-29) | Clasificador | Solo si hay Ola 2 | WP6 |
| Formato de la ficha (OQ-05) y marca (OQ-18) | Ficha y brief en Word | Solo si hay Ola 2 | WP8 |
| Fuente y metodología del ranking de los 5 medios más leídos del país y los 5 internacionales, e idioma de los internacionales (OQ-06, H-43) | Monitoreo de medios | Pendiente: lista de medios internacionales (Yahoo Japón y Globo no sirven en español; el agente sugiere Infobae y El País América) | WP10 |
| Valores de estado_dato: definidos en el esquema (D13-23); falta decidir si entran las barras fiscal–social (OQ-24) | Extracción de impacto | Solo si hay Ola 2 | WP7 |
| Respuestas de Hostinger: país del centro de datos y de la base, si hay una CDN y qué registra, retención de copias y de logs de acceso, acuerdo de tratamiento de datos (H-48) | Cerrar los `[[…]]` de los textos legales | mar 27 oct | Textos legales; revisión del abogado |
| Revisión del abogado del 28 de octubre: borradores legales v0.2 y condiciones de uso de los medios apagados | Aprobar los textos y habilitar El Tiempo, BBC y NYT si procede | mié 28 oct | Apertura |
| Condiciones de uso de las fuentes legislativas (RF-ING-09) | `OL_FUENTES_CONDICIONES_REGISTRADAS` vacía: exportación y descarga de documentos deshabilitadas | Antes de abrir | Exportación y descarga |

## 9. Riesgos
Valoración del redactor; probabilidad e impacto en Alta, Media o Baja.
| Riesgo | Prob. | Impacto | Mitigación |
| --- | --- | --- | --- |
| La Ola 1 con palancas supera las horas netas disponibles salvo estimación optimista y ahorro alto (H-14, riesgo aceptado en D13-13) | Alta | Alto | Revisión el 21 de octubre, congelamiento el 28 y orden de recorte acordado de antemano |
| La base de datos accesible desde Internet (RNF-SEG-04, H-15). Sin VPS: depende de Remote MySQL de hPanel | Baja | Alto | Dejar Remote MySQL apagado y documentarlo; las pruebas contra MariaDB real autorizan una IP y la retiran después |
| El cron de hPanel corre en UTC y su token no coincide con la variable de la aplicación: la corrida diaria no se ejecuta o se ejecuta a las 02:00 de Bogotá (H-47) | Media | Alto | Cron en `0 12 * * 1-5`; verificar la corrida del 27 de octubre y el Runtime logs; la tarea registra en el log su inicio y resultado |
| Los portales cambian o bloquean los endpoints internos que usan los lectores (H-49), o sus términos de uso lo impiden | Media | Alto | Detección de cambios de estructura (RF-ING-06), respeto de robots.txt y frecuencia, revisión de términos por fuente antes de habilitar exportación y descarga |
| “Todos los proyectos” incluye archivados e histórico (OQ-26) y la corrida es larga o satura los portales | Media | Medio | Limitar a proyectos en trámite en la primera versión (L1); respetar robots.txt y frecuencia (RF-ING-09) |
| Sin taxonomía ni datos etiquetados, el clasificador no llega a 90 % (H-29, RF-ML-01) | Alta | Medio | Está en la Ola 2; el objetivo se mide con datos reales y no es criterio de aceptación |
| Falta el formato de la ficha (OQ-05) | Alta | Medio | Está en la Ola 2; el Product Lead entrega el formato antes de empezar WP8 |
| Revisión con 2 aprobaciones entre 3 desarrolladores de dedicación parcial detiene los PR (RNF-SEG-06) | Alta | Medio | Palanca L2: 1 aprobación durante la beta |
| Sin monitoreo de latencia y disponibilidad (H-33) y con un solo proceso que se reinicia en cada despliegue (H-51) | Media | Medio | Monitoreo mínimo (`/health`, `estado-datos`, Runtime logs, alerta interna); no desplegar con una corrida en curso |
| Borradores legales sin revisar antes de abrir (RF-CMP-10) | Media | Alto | Revisión del Product Lead el 28 de octubre; sin ellos no se abre |
| Ubicación del hosting y de la CDN sin confirmar, y sin acuerdo de tratamiento de datos con Hostinger (H-17, H-48) | Media | Medio | El Product Lead pregunta a Hostinger; el texto legal deja los datos entre `[[…]]`; no bloquea el desarrollo, sí la apertura si el abogado lo exige |
| Endpoints costosos anónimos (captura bajo demanda y documentos) (H-31, aceptado) | Media | Medio | Límite por IP y por ruta; revisar con la operación de la beta |
| Cambios del HTML de los portales durante el desarrollo | Media | Medio | Detección y changelog (RF-ING-06) y alerta interna de fallo (RF-ALT-06) |
| Una dependencia de npm trae una vulnerabilidad nueva tras un despliegue (H-50) | Media | Medio | Revisar Security → Vulnerabilities de hPanel tras cada despliegue; `npm audit` en CI |
| El límite por IP se evade si cambia cómo el hosting agrega la IP del visitante (H-46, cerrado el 26 de octubre) | Baja | Medio | `OL_PROXY_SALTOS` = 0 medido; repetir la prueba de 75 solicitudes con cabeceras falsas si cambia el hosting |
| Cada paquete tiene un solo responsable: la ausencia de uno detiene su área | Media | Alto | Revisión cruzada de los paquetes críticos; documentación mínima diaria en el repositorio |
| Una captura bajo demanda intermedia oculta un cambio a la corrida programada y el JSON diario lo omite (H-35) | Media | Medio | Comparar contra el estado de la corrida programada anterior; prueba específica en WP4 |
| Una aprobación y una revisión OWASP guiada no satisfacen DL-11, PZ-07 ni RF-CMP-10 (H-36, resuelto) | Baja | Medio | Confirmado por el Product Lead el 13 de octubre (D13-18) |
| La apertura del 2 de noviembre se entiende como “beta completa” y no incluye impacto, brief, ficha ni medios (H-37) | Media | Medio | Comunicarla como primera entrega de la beta; las Olas 2 y 3 son la segunda (D13-14), sin fecha comprometida |

## 10. Definición de terminado y criterios de salida
Un paquete está terminado cuando: el código está fusionado en develop por solicitud de cambios con 1 aprobación (palanca L2, D13-13); las pruebas pasan en CI; la OpenAPI está actualizada si el paquete toca la API; está desplegado en staging; y los requisitos del SRS que cubre quedan verificados por quien no lo escribió.
Lista de salida para abrir la beta (Ola 1):
Todo el tráfico por HTTPS con certificado válido en el subdominio (RNF-SEG-05).
La base de datos MariaDB no es accesible desde Internet: Remote MySQL de hPanel apagado, comprobado y documentado (RNF-SEG-04).
La tarea de lunes a viernes corre sobre los proyectos en trámite (OQ-26, palanca L1) y registra cada ejecución; hay alerta interna si falla dos días seguidos (RF-ING-03, RF-ALT-06).
El JSON diario del último día hábil está disponible por API, con schema_version (RF-TRK-07).
La API anónima responde HTTP 429 al superar el límite por IP, comprobado (RF-AUT-02).
Las rutas /admin no están publicadas (D13-17) y la API responde de forma anónima, con 429 al superar el límite (Anexo C del SRS).
Las condiciones de uso de cada fuente quedaron registradas antes de habilitar su exportación y la descarga de sus documentos (RF-ING-09, D13-16).
Búsqueda, detalle, histórico de estados y línea de tiempo funcionan con datos reales del Senado y de la Cámara; el seguimiento local funciona (RF-CON-01 a 05, RF-TRK-01, 02, 09).
La captura bajo demanda funciona, queda guardada en la base con su origen y no pisa los datos de la tarea programada; una captura intermedia no oculta un cambio al JSON diario (RF-ING-10, H-35).
Aviso de privacidad visible y enlazado a la política; política y términos publicados (RF-CMP-05, RF-CMP-10).
Registro de eventos activo y anonimización de la IP a los 30 días implementada y probada en pruebas automáticas; los contadores del límite viven en la memoria del proceso y vencen en un minuto (RF-CMP-01, RF-CMP-06).
Una prueba de seguridad previa hecha y sus hallazgos críticos corregidos (RNF-SEG-02).
Copias diarias del plan de hosting: existen, con retención y restauración sin verificar; la restauración probada no es condición (RNF-DIS-03, PZ-07, H-48).
Vista en celular y accesibilidad revisadas sobre las pantallas de la beta (RNF-USA-01, 02).
Las metas de disponibilidad, recuperación y latencia se miden con la beta y no son criterio de salida (D13-5).

**Estado de la lista de salida al 26 de octubre.** 🟢 cumplido; 🟡 parcial o sin verificar; 🔴 no cumplido.
| # | Criterio | Estado | Evidencia y lo que falta |
| --- | --- | --- | --- |
| 1 | HTTPS con certificado válido (RNF-SEG-05) | 🟢 | TLS del hosting funcionando desde el 16 de octubre |
| 2 | Base de datos no accesible desde Internet (RNF-SEG-04) | 🟡 | Remote MySQL apagado salvo pruebas; falta comprobarlo y documentarlo |
| 3 | Tarea de lunes a viernes sobre proyectos en trámite, con registro y alerta si falla (RF-ING-03, RF-ALT-06) | 🟡 | Corrida del 26 de octubre completada (301 Senado y 413 Cámara); cron y token por verificar el 27 de octubre; alerta interna no verificada |
| 4 | JSON diario del último día hábil por API, con `schema_version` (RF-TRK-07) | 🟢 | `/v1/resumen-diario` del 26 de octubre con cambios reales |
| 5 | HTTP 429 al superar el límite por IP (RF-AUT-02) | 🟢 | Verificado el 26 de octubre: 60 respuestas 200 y 15 respuestas 429 con cabeceras falsas distintas |
| 6 | Rutas /admin no publicadas (D13-17) | 🟢 | No hay rutas /admin; `/interno/*` exige token y está apagada sin él |
| 7 | Condiciones de uso de cada fuente registradas (RF-ING-09, D13-16) | 🟡 | Decisión del Product Lead del 26 de octubre: exportación habilitada para la Cámara y el Senado (datos públicos) con atribución en `X-Atribucion` y en los términos. La investigación (FUENTES-CONDICIONES-DE-USO-2026-10-26.md) no encontró ninguna fuente «claramente permitida»: riesgo asumido y documentado; los documentos no se guardan, solo se enlaza al original |
| 8 | Búsqueda, detalle, histórico y línea de tiempo con datos reales; seguimiento local | 🟢 | Funcionan con datos reales; sin aceptación por usuarios (RNF-OPS-06) |
| 9 | Captura bajo demanda guardada con su origen y sin pisar la corrida programada | 🟢 | Probada en producción el 16 de octubre; pruebas automáticas de la regla |
| 10 | Aviso de privacidad visible; política y términos publicados (RF-CMP-05, RF-CMP-10) | 🟡 | Borradores v0.2 con `[[…]]`; la web muestra un texto corto con «Por definir»; revisión del abogado el 28 de octubre |
| 11 | Registro de eventos y anonimización a los 30 días comprobada (RF-CMP-01, RF-CMP-06) | 🟡 | Implementada y desplegada; no se puede comprobar en producción antes del 15 de noviembre (el primer registro con IP cumple 30 días entonces) |
| 12 | Prueba de seguridad previa con hallazgos críticos corregidos (RNF-SEG-02) | 🟢 | Hecha el 21 de octubre por quien escribió el código; H-1 cerrado; 0 vulnerabilidades en hPanel. Falta una revisión independiente |
| 13 | Copias diarias (RNF-DIS-03) | 🟡 | Del plan de hosting; retención y evidencia sin verificar |
| 14 | Vista en celular y accesibilidad revisadas (RNF-USA-01, 02) | 🟡 | Sin revisión registrada |
| 15 | Agenda de sesiones | 🔴 | Devuelve vacío por falta de fuente; es la primera partida del orden de recorte (sección 5) |

## 11. Forma de trabajo
Reunión diaria de 15 minutos al inicio de la jornada de cada desarrollador; si no coinciden, un mensaje escrito con lo hecho, lo siguiente y los bloqueos. El SDLC propone lunes y jueves; con 13 días hábiles conviene diario (propuesta).
Ramas: GitFlow con develop y main; solicitudes de cambio pequeñas; staging se despliega solo desde develop; producción es manual con aprobación del Dev 1 y guardia lista (RNF-OPS-03).
Congelamiento de alcance el 28 de octubre. Desde ese día solo correcciones.
Estado visible: el tablero de GitHub Issues con un issue por requisito del SRS y por paquete; el Product Lead ve el avance contra los hitos de la sección 6.
Revisión del plan: cada lunes y al cierre del 21 de octubre se compara el avance real con las horas estimadas; si el gasto supera el rango alto, se aplica el orden de recorte.
## 12. Supuestos y límites
Las horas son estimaciones del redactor, sin datos de velocidad del equipo ni medición de los portales. Se afinan con lo que ocurra hasta el 16 de octubre.
Se supone que el diseño (escenarios 1–4, openapi.yaml v0.2.0 de 16 rutas y esquema_datos.sql v0.3 de 23 tablas para MySQL 8.0, ajustados el 13 de octubre según el Anexo C del SRS) se reutiliza y no se rehace; la estimación de WP1, WP5 y WP13 lo da por hecho. Ese ajuste ya hecho puede reducir WP1 y WP5 en una cantidad que no se estimó. El openapi.yaml pasó el validador oficial de OpenAPI 3.1; el esquema_datos.sql se cargó y pasó 50 pruebas de restricciones en un MySQL 8.0.46 local (herramientas/probar_esquema_mysql.py); falta ejecutarlo en el servidor del proyecto y con 8.4 LTS (H-45). No incluyen la ruta de descarga en Word (H-42). La votación guarda solo el resultado del debate, dentro del hito (D13-20). El cambio de motor y de despliegue (D13-21: MySQL en lugar de PostgreSQL, sin Docker) no se reestimó: WP0 y WP1 pueden moverse en una cantidad que no se estimó. (v0.3: el diseño se reutilizó en parte; el backend se reescribió en Node.js sobre el esquema derivado a MariaDB 11.8 y el contrato `openapi.yaml` se publica con 15 operaciones. Las horas de WP0, WP1, WP2 y WP5 no se reestimaron con ese cambio.)
Se supone que la extracción de texto de los documentos (PDF) está incluida en WP2. Si los documentos son escaneados, hace falta OCR, que no está estimado.
Se supone que el Product Lead responde las dependencias de la sección 8 en las fechas indicadas. Cada día de retraso en una dependencia de la fecha del 14 de octubre se descuenta de las 234 horas.
Los roles (Backend, Frontend, Datos) son una suposición; con otros reparto la suma de horas no cambia.
Este plan no reemplaza al SDLC, que sigue desactualizado en autenticación, WhatsApp, aplicación móvil y seis modelos de ML (H-22); actualizarlo requiere la autorización del Product Lead.
## Anexo. Paquetes de trabajo por grupo de requisitos
| Grupo del SRS | Paquetes |
| --- | --- |
| Acceso y límite de solicitudes | WP5, WP0 |
| Módulo 1 — Consulta y analítica | WP5, WP9a (Ola 1); WP6, WP7, WP9b (Ola 2) |
| Módulo 2 — Tracker | WP4, WP5, WP9a (Ola 1) |
| Módulo 3 — Brief y ficha | WP8, WP9b (Ola 2) |
| Módulo 4 — Medios | WP3, WP10 (Ola 3) |
| Ingesta | WP2, WP4 (Ola 1); WP3 (Ola 3) |
| Cumplimiento | WP11 (Ola 1) |
| MLOps | WP6 (Ola 2) |
| Rendimiento y disponibilidad | WP0, WP12 (Ola 1) |
| Operación y éxito de la beta | WP12, WP13 (Ola 1) |

