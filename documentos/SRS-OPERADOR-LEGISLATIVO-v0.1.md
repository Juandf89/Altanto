# Especificación de Requisitos de Software (SRS) — Operador Legislativo

**Versión 0.1 — BORRADOR para el kickoff OL-101** · 7 de octubre de 2026 · No validado con Cámara ni Senado.

Basado en: SDLC-OPERADOR-LEGISLATIVO, DECISION-LOG, SETUP-CONFIGURATION, GITHUB-SETUP-COMMANDS y EXECUTION-CHECKLIST.


## Resumen ejecutivo

Este borrador reúne **107 requisitos** extraídos de los cinco documentos del proyecto: 74 funcionales (58 de funciones, 6 de ML y 10 de interfaces externas) y 33 no funcionales. Ninguno ha sido validado con Cámara ni Senado, porque la reunión de OL-101 está prevista para el 15 de octubre. Lo que las fuentes no dicen aparece como pendiente, no como requisito.

Estado de los requisitos: 🟢 **30** consistentes en las fuentes; 🟡 **53** incompletos o ambiguos; 🔴 **24** con contradicción, error o vacío que bloquea el diseño.

**Lo que hay que resolver antes o durante el kickoff (detalle en las secciones 6 y 7):**

- **Para quién se construye** (H-02): el UAT lo firman las cámaras, pero los datos se obtienen por scraping sin acuerdo. De esto dependen roles, base jurídica del tratamiento y obligaciones de PQRS y transparencia.
- **Tiempo real frente a scraping diario** (H-01): el tracker y las alertas prometen inmediatez con datos de hasta 24 h.
- **Brief y ficha técnica sin mecanismo** (H-05): se excluyó el LLM y ningún modelo de OL-204 genera texto.
- **Errores en la matriz de cumplimiento** (H-03, sección 4): la Ley 2191/2022 es de desconexión laboral (la de transparencia es la Ley 1712/2014); la Ley 5/1992 es el Reglamento del Congreso; el plazo general de peticiones es de 15 días; un proyecto de ley no es un acto administrativo.
- **Metas de operación inconsistentes o inviables** (H-06 a H-08): 99.5 % no equivale a 2.4 h/mes; un RPO menor a 1 h no es posible con respaldo diario; 1000 req/s más toda la pila de monitoreo no caben en un VPS de 4 núcleos y 8 GB.
- **Alcance móvil** (H-10): v1.0 en DL-5, v2.0 en el SDLC.
- **Seguridad de infraestructura** (H-15): puertos de base de datos expuestos y certificado imposible para un dominio .local; conviene corregirlo antes de OL-103.


## 1. Introducción


### 1.1 Propósito

Este documento especifica los requisitos funcionales y no funcionales del sistema Operador Legislativo y es el entregable de OL-101 (Fase 1). Sirve de base para OL-201 a OL-204 (API, base de datos, interfaz y modelos de ML) y para el backlog priorizado.


### 1.2 Alcance

Operador Legislativo es una API con aplicaciones desktop y móvil que facilita a los operadores legislativos el seguimiento de proyectos de ley de la Cámara de Representantes y el Senado mediante machine learning clásico. Tiene cuatro módulos: Consulta y Analítica, Tracker Legislativo, Brief y Ficha Técnica, y Monitoreo de Medios; más alertas por WhatsApp y los controles de cumplimiento.

**Fuera de alcance en v1.0, según las fuentes (DL, “Cambios futuros”):** Kubernetes, modelos Transformer para NER, GraphQL, bodega de datos, Kafka para debates en tiempo real, LLM, Telegram como respaldo, resumen diario por correo y solicitud de APIs formales a las cámaras. La mitigación “blockchain de actos” de la matriz de riesgos no se incorpora hasta que alguien la apruebe.


### 1.3 Convenciones

- **Estado:** 🟢 consistente en las fuentes; 🟡 incompleto o ambiguo, requiere definición; 🔴 contradicción, error o vacío que bloquea.
- **Fuentes:** SDLC (SDLC-OPERADOR-LEGISLATIVO), DL-n (decisión n del DECISION-LOG), SET (SETUP-CONFIGURATION), GH (GITHUB-SETUP-COMMANDS), CHK (EXECUTION-CHECKLIST), DESC (descripción del proyecto).
- **Prioridad:** las fuentes no asignan prioridad a ningún requisito; se define en el kickoff, por lo que este borrador no incluye una columna de prioridad.
- **Estructura:** adaptada de ISO/IEC/IEEE 29148 por elección del redactor; puede cambiarse.


### 1.4 Referencias

- SDLC-OPERADOR-LEGISLATIVO.md, DECISION-LOG.md, SETUP-CONFIGURATION.md, GITHUB-SETUP-COMMANDS.md y EXECUTION-CHECKLIST.md (7 de octubre de 2026).
- Normas citadas y verificadas en la sección 4.


## 2. Descripción general


### 2.1 Perspectiva del producto

| Componente | Función | Tecnología |
| --- | --- | --- |
| Scrapers + ETL | Extraen HTML de Senado y Cámara, validan y cargan a PostgreSQL. | Python, BeautifulSoup4, Airflow, Celery |
| Base de datos y caché | Datos legislativos, usuarios, suscripciones, predicciones y auditoría. | PostgreSQL 15, Redis |
| API backend | Búsqueda, tracker, predicciones, medios, suscripciones, cumplimiento. | FastAPI, Python 3.11, SQLAlchemy, Alembic |
| Servicio de ML | Inferencia local de 6 modelos y reentrenamiento mensual. | scikit-learn, XGBoost, spaCy, MLflow |
| Alertas | Envío asíncrono por WhatsApp. | Celery, Redis, Twilio |
| App desktop | Cliente para Windows y macOS. | Electron, React 18, TypeScript, SQLite |
| App móvil | Cliente para iOS y Android. | React Native, Expo Router, TypeScript |
| Infraestructura | Despliegue y monitoreo. | VPS Hostinguer 4 vCPU/8 GB/100 GB, Ubuntu 22.04, Docker Compose, Nginx, GitHub Actions, Prometheus, Grafana, ELK |


### 2.2 Funciones del producto

- **Consulta y Analítica:** búsqueda avanzada con filtros, detalle, clasificación, scoring y relaciones entre PL.
- **Tracker Legislativo:** seguimiento de 5 PL priorizados con hitos, votaciones y cambios de estado.
- **Brief y Ficha Técnica:** generación automática de resúmenes ejecutivos y fichas.
- **Monitoreo de Medios:** rastreo de medios institucionales y de comunicación con análisis de sentimiento.
- **Transversales:** alertas por WhatsApp, autenticación, auditoría, PQRS y derechos del titular de datos.


### 2.3 Partes interesadas y usuarios

| Parte | Rol | Fuente | Estado |
| --- | --- | --- | --- |
| Cámara de Representantes | Interlocutor de OL-101; su Director firma el UAT. | SDLC OL-101, F5 | 🟡 |
| Senado de la República | Interlocutor de OL-101; su Director firma el UAT. | SDLC OL-101, F5 | 🟡 |
| Dirección de Comunicaciones (ambas cámaras) | Firma el UAT. | SDLC F5 | 🟡 |
| Operador legislativo (usuario final) | Usuario de las apps; definición y roles pendientes. | SDLC OL-101; DESC | 🔴 |
| Product Lead / Product Manager | Dueño del producto; firma el UAT. | SDLC F5; CHK | 🟢 |
| Equipo de desarrollo (3): Backend, Frontend, Datos | Construcción, operación y guardia. | DL-7 | 🟢 |
| DPO (Oficial de protección de datos) | Designación pendiente. | SDLC Matriz | 🟡 |

Los roles de usuario y sus permisos los debe producir OL-101 (OQ-11); este borrador no los inventa.


### 2.4 Restricciones

| ID | Restricción | Fuente | Nota |
| --- | --- | --- | --- |
| CON-01 | Solo machine learning clásico; sin LLM. | DL-1 | Descripción del proyecto menciona “deep learning” (H-11). |
| CON-02 | Infraestructura: VPS Hostinguer de 4 núcleos, 8 GB RAM y 100 GB SSD con Ubuntu 22.04; Docker Compose, sin Kubernetes en v1.0. | DL-2 | Dimensionamiento en H-08. |
| CON-03 | Canal primario de alertas: WhatsApp vía Twilio. | DL-3 |  |
| CON-04 | Ingesta por scraping HTML; no hay APIs públicas. | DL-4 | Pendiente de confirmar en OL-102 (H-13). |
| CON-05 | Clientes con React Native (móvil) y Electron (desktop), en TypeScript. | DL-5 |  |
| CON-06 | Base de datos PostgreSQL 15 con Redis; ORM SQLAlchemy y migraciones Alembic. | DL-6 |  |
| CON-07 | Equipo de 3 desarrolladores y Product Lead; sprints de 2 semanas. | DL-7 | Cantidad de sprints inconsistente (H-14). |
| CON-08 | Cumplimiento normativo con auditoría inmutable y retención diferenciada. | DL-8 | Citas normativas con errores (sección 4). |
| CON-09 | Versionado de modelos con MLflow. | DL-9 |  |
| CON-10 | Disponibilidad objetivo 99.5 %. | DL-10 | Ver RNF-DIS-01. |
| CON-11 | GitFlow, GitHub Actions y revisión obligatoria. | DL-11 |  |
| CON-12 | Política de la plataforma WhatsApp (restricción externa): los mensajes iniciados por la empresa fuera de la ventana de 24 h requieren plantillas aprobadas y el usuario debe haber dado su consentimiento. | Política WhatsApp/Twilio | No figura en las fuentes; incorporada como restricción externa. |
| CON-13 | Plazo: 6 meses (octubre 2026 – marzo 2027). | SDLC | Ver H-14. |


### 2.5 Supuestos y dependencias

- Los portales del Senado y la Cámara siguen siendo accesibles y su HTML cambia con poca frecuencia (riesgo reconocido en DL-4).
- La reunión de OL-101 entrega casos de uso, los 5 PL y la definición de usuarios.
- La cuenta de Twilio y el número de WhatsApp están disponibles (CHK, prerrequisitos).
- Existen datos históricos 2015–2025 y alguien etiqueta los 1000+ artículos de medios (OQ-10).
- Figma y el sistema de diseño de OL-203 están disponibles para Frontend.


## 3. Requisitos específicos


### 3.1 Requisitos funcionales


#### 3.1.1 Autenticación y acceso

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-AUT-01 | Autenticar usuarios mediante OAuth2 con tokens JWT. | SDLC OL-201; GH .env | 🟢 | Vigencia de tokens (60 min acceso / 30 días refresh) solo aparece en .env.example; confirmar como requisito. |
| RF-AUT-02 | Limitar a 100 solicitudes por minuto por usuario. | SDLC OL-201 | 🟡 | No define límite para accesos anónimos (ver RF-AUT-04). |
| RF-AUT-03 | Ofrecer pantalla de inicio de sesión en desktop y móvil. | SDLC OL-203, F4 | 🟢 |  |
| RF-AUT-04 | Exponer los datos legislativos públicos por API sin autenticación. | SDLC Matriz (Ley 2191/22) | 🔴 | Contradice RF-AUT-01 y toda la capa de usuarios. La ley citada es otra (H-03). Definir qué endpoints son públicos y el control de abuso (OQ-11). |
| RF-AUT-05 | Soportar roles de usuario (campo usuarios.rol). | SDLC OL-202; OL-101 | 🔴 | Roles y permisos no definidos; OL-101 los debe producir (OQ-11). |


#### 3.1.2 Módulo 1 — Consulta y Analítica

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-CON-01 | Búsqueda avanzada de proyectos de ley con filtros (GET /proyectos). | SDLC OL-201; DESC | 🟡 | Filtros no enumerados. Campos candidatos según OL-202: título, autor, comisión, estado, fecha. |
| RF-CON-02 | Búsqueda de texto completo (parámetro q). | SDLC OL-202; Matriz | 🟡 | El esquema indexa solo títulos. ¿Se busca también en el articulado? |
| RF-CON-03 | Detalle de un PL (GET /proyectos/{id}) con estado, votaciones, predicciones y brief. | SDLC OL-201, OL-203 | 🟢 |  |
| RF-CON-04 | Histórico de un PL (GET /proyectos/{id}/histórico). | SDLC OL-201 | 🟡 | Exige guardar historial de estados en cada scraping; OL-202 no tiene tabla de historial ni versiones. |
| RF-CON-05 | Consulta de estado de un PL (GET /proyectos/{id}/estado). | SDLC Matriz (Ley 1755) | 🟡 | Se solapa con RF-CON-03 y RF-CON-04; consolidar o justificar. |
| RF-CON-06 | Descarga de documentos del PL en PDF, Word y JSON (GET /proyectos/{id}/documentos). | SDLC Matriz (Ley 1755) | 🔴 | No se define si se re-publican los documentos originales o se generan; OL-202 no tiene tabla de documentos. |
| RF-CON-07 | Exportación masiva en JSON, CSV y XML (GET /proyectos/export?formato=json&ano=2026). | SDLC Matriz (Ley 2191) | 🟡 | Más parámetros que formato y año no están definidos. |
| RF-CON-08 | Clasificar automáticamente el tema de cada PL (Modelo 1). | SDLC OL-204 | 🟡 | Taxonomía de categorías no definida (solo ejemplos: Tributaria, Laboral, Salud). |
| RF-CON-09 | Calcular la probabilidad de aprobación 0–100 % (Modelo 2) en GET /proyectos/{id}/predicción. | SDLC OL-204, OL-201 | 🟡 | Ver observaciones del Modelo 2 en 3.4. |
| RF-CON-10 | “Análisis de impacto con ML”. | DESC | 🔴 | Ningún modelo de OL-204 produce análisis de impacto. Definir qué es “impacto” antes de especificar (OQ-08). |
| RF-CON-11 | Mostrar PL relacionados por clustering (Modelo 5). | SDLC OL-204 | 🟡 | Sin endpoint ni pantalla asignados. |
| RF-CON-12 | Estimar fecha de aprobación (Modelo 6). | SDLC OL-204 | 🟡 | Sin endpoint ni pantalla asignados. |
| RF-CON-13 | Extraer entidades (congresistas, comisiones, leyes citadas) del texto (Modelo 4). | SDLC OL-204 | 🟡 | Sin endpoint ni uso funcional definido. |


#### 3.1.3 Módulo 2 — Tracker Legislativo

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-TRK-01 | Dashboard con 5 widgets para los 5 PL priorizados. | SDLC OL-203; DESC | 🟡 | Los 5 PL no están identificados. ¿Lista fija o configurable por usuario? (OQ-04). |
| RF-TRK-02 | Mostrar hitos, votaciones y cambios de estado de cada PL. | DESC; SDLC OL-203 | 🟡 | Catálogo de estados y hitos no definido (P-01). |
| RF-TRK-03 | Actualizar el tracker y las alertas “en tiempo real”. | SDLC OL-203; DL-10 | 🔴 | Contradice la ingesta diaria a las 7:00 a. m. (H-01, OQ-03). |
| RF-TRK-04 | Detectar cambios de estado comparando ejecuciones sucesivas del scraper y generar evento de alerta. | SDLC §2.5 | 🟡 | Mecanismo de comparación y versionado no especificado. |
| RF-TRK-05 | Permitir suscribirse a un PL (POST /suscripciones; usuario_id, proyecto_id, canal_alerta). | SDLC OL-201, OL-202 | 🟢 |  |
| RF-TRK-06 | Definir la cobertura del scraping: 5 PL priorizados frente al universo completo de PL. | DESC; DL-4; SDLC OL-204 | 🔴 | El módulo de consulta y los datasets (2000+ PL) suponen universo completo; la descripción habla de 5 PL (OQ-04). |


#### 3.1.4 Módulo 3 — Brief y Ficha Técnica

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-BRF-01 | Generar automáticamente un brief ejecutivo por PL. | DESC | 🔴 | DL-1 excluye LLM y OL-204 no tiene modelo de generación de texto. Método (plantillas, extractivo) y contenido sin definir (OQ-05). |
| RF-BRF-02 | Generar una ficha técnica por PL. | DESC | 🔴 | Campos y formato de salida (pantalla, PDF, DOCX) sin definir (OQ-05). |
| RF-BRF-03 | Mostrar el brief en la app desktop (BriefPage). | SDLC F4.1 | 🟡 | La app móvil no tiene ruta de brief en F4.2. |


#### 3.1.5 Módulo 4 — Monitoreo de Medios

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-MED-01 | Rastrear medios institucionales y de comunicación. | DESC | 🔴 | Fuentes no definidas; OL-204 menciona artículos de medios, Twitter y comunicados (OQ-06). |
| RF-MED-02 | Calcular el sentimiento de cada texto (−1, 0, +1) (Modelo 3). | SDLC OL-204 | 🟡 | No se define a qué se asocia el sentimiento (¿PL, congresista, tema?). |
| RF-MED-03 | Exponer GET /medios/{id}/sentimiento. | SDLC OL-201 | 🟡 | {id} no definido: ¿medio, artículo o PL? |
| RF-MED-04 | Pantalla de análisis de sentimiento de medios. | SDLC OL-203 | 🟡 | No aparece en la estructura de las apps (F4). |


#### 3.1.6 Alertas y notificaciones

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-ALT-01 | Enviar alertas por WhatsApp (Twilio) a los suscriptores cuando cambie el estado de un PL. | DL-3; SDLC §2.5 | 🟢 |  |
| RF-ALT-02 | Enviar de forma asíncrona (Celery + Redis) con reintentos y backoff exponencial. | DL-3 | 🟢 |  |
| RF-ALT-03 | Pantalla de configuración de alertas WhatsApp. | SDLC OL-203 | 🟡 | Eventos configurables y frecuencia no definidos. |
| RF-ALT-04 | Alertar vencimiento de plazos. | SDLC Matriz (riesgos) | 🟡 | ¿Plazos de qué: trámite legislativo, PQRS, ambos? |
| RF-ALT-05 | Enviar notificaciones push en móvil (Firebase FCM). | SDLC F4.2 | 🔴 | DL-3 ubica push en v2.0 (OQ-07). |
| RF-ALT-06 | Alertar internamente si el scraper falla dos días seguidos. | DL-4 | 🟢 | Canal de destino de la alerta interna no definido. |
| RF-ALT-07 | Usar mensajes con plantilla aprobada cuando el envío sea fuera de la ventana de 24 h de WhatsApp. | DL-3; CON-12 | 🟡 | DL-3 menciona plantillas; el flujo de aprobación y el opt-in no están especificados. |


#### 3.1.7 Ingesta de datos

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-ING-01 | Scrapear con BeautifulSoup4 los portales del Senado y de la Cámara. | SDLC OL-102; DL-4 | 🟡 | OL-102 aún no se ejecuta; la viabilidad figura como resuelta en las fuentes (H-13). |
| RF-ING-02 | Mantener los selectores CSS en YAML versionados, con alternativas de respaldo. | SDLC F3; DL-4 | 🟢 |  |
| RF-ING-03 | Ejecutar el scraping a diario a las 7:00 a. m. (hora de Bogotá) orquestado por Airflow. | DL-4; SDLC §2.3 | 🟡 | Airflow no está en el docker-compose.yml del SDLC (H-16). |
| RF-ING-04 | Validar la calidad de los datos extraídos (validators.py). | SDLC F3 | 🟡 | Reglas de validación no definidas. |
| RF-ING-05 | Reintentar ante errores 503 del portal. | SDLC Release Notes (ejemplo) | 🟡 | Aparece solo como ejemplo de release; política de reintentos sin definir. |
| RF-ING-06 | Detectar cambios en la estructura HTML y registrarlos en un changelog. | SDLC OL-102; DL-4 | 🟢 |  |
| RF-ING-07 | Cargar el histórico 2015–2025 (2000+ PL y 3000+ votaciones). | SDLC OL-204 | 🔴 | Fuente de los datos históricos no definida (OQ-10). |
| RF-ING-08 | Extraer como mínimo título, autor, comisión, estado y votación de cada PL. | SDLC OL-102, OL-202 | 🟢 | OL-202 agrega texto y fecha. |


#### 3.1.8 Cumplimiento y auditoría

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-CMP-01 | Registrar en un audit log cada acción (usuario, acción, objeto, fecha-hora, IP, resultado), de forma inmutable. | SDLC OL-202; Matriz | 🟡 | “Inmutable” sin mecanismo técnico (append-only, hash encadenado). Choca con la supresión de datos (H-20). |
| RF-CMP-02 | Versionar los documentos legislativos. | SDLC Matriz (Ley 5/92) | 🟡 | Depende de RF-CON-06. |
| RF-CMP-03 | Módulo PQRS (POST /peticiones) con alarma al día 8 y respuesta máxima de 10 días. | SDLC Matriz (CPACA, Ley 1755) | 🔴 | El plazo citado es incorrecto (H-03) y no está claro que el sistema deba responder peticiones (H-04, OQ-02). |
| RF-CMP-04 | Endpoints de derechos del titular: GET/PUT/DELETE /mi-datos y PUT /mi-preferencias. | SDLC Matriz (Ley 1581) | 🟡 | Alinear con los derechos de la Ley 1581 (conocer, actualizar, rectificar, suprimir, revocar), no con la sigla ARCO. |
| RF-CMP-05 | Capturar consentimiento (opt-in) para datos sensibles. | SDLC Matriz (Ley 1581) | 🟡 | No se identifica qué datos sensibles se tratarían. |
| RF-CMP-06 | Aplicar retención diferenciada: datos sensibles 3 años, actos legislativos permanentes, con eliminación programada. | SDLC Matriz | 🟡 | Origen del plazo de 3 años no documentado. |
| RF-CMP-07 | Ejecutar pruebas mensuales de equidad del ML (sesgo político ≤ 2 %). | DL-8; SDLC Matriz | 🔴 | Métrica, atributo protegido y datos de referencia no definidos. |
| RF-CMP-08 | Explicar las predicciones del ML (SHAP). | DL-1 | 🟡 | No figura en las respuestas de OL-201. |
| RF-CMP-09 | Publicar datos en formatos abiertos, sin paywall ni restricciones comerciales. | SDLC Matriz (Ley 2191) | 🟡 | Convive mal con una app con login (RF-AUT-04). Base legal errada (H-03). |


#### 3.1.9 Operación de modelos (MLOps)

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| RF-MLO-01 | Reentrenar los modelos mensualmente con un pipeline CI/CD automatizado. | SDLC OL-204; DL-9 | 🟢 |  |
| RF-MLO-02 | Versionar modelos en MLflow y permitir rollback; exponer /models/clasificador_temas/versions. | DL-9 | 🟡 | Solo se nombra el endpoint del clasificador. |
| RF-MLO-03 | Detectar deriva de datos con la prueba de Kolmogorov–Smirnov. | DL-9 | 🟡 | Umbral y frecuencia no definidos. |


### 3.2 Interfaces externas

| ID | Requisito (el sistema deberá…) | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- |
| IE-01 | Portal del Senado (HTML público). | SDLC OL-102 | 🟡 | Dominio senado.gov.co. Estructura por analizar en OL-102. |
| IE-02 | Portal de la Cámara de Representantes (HTML público). | SDLC OL-102 | 🟡 | El SDLC dice “Congreso.gov.co”; confirmar dominio y estructura en OL-102. |
| IE-03 | Twilio WhatsApp API (SID, token y número en variables de entorno). | DL-3; GH .env | 🟢 |  |
| IE-04 | Firebase Cloud Messaging (push móvil). | SDLC F4.2 | 🔴 | Ver RF-ALT-05. |
| IE-05 | Fuentes de medios y redes (artículos, Twitter, comunicados). | SDLC OL-204 | 🔴 | Sin fuentes concretas; acceso y condiciones de uso de X/Twitter sin evaluar (OQ-06). |
| IE-06 | MLflow (registro de modelos). | DL-9 | 🟢 |  |
| IE-07 | Almacenamiento S3 para respaldos. | SDLC F6; DL-2 | 🟡 | DL-2 dice respaldo manual; F6 dice diario (H-07). |
| IE-08 | GitHub (repos, Actions, Secrets) y DockerHub (registro de imágenes). | SDLC F6; GH | 🟢 |  |
| IE-09 | PagerDuty para escalamiento de alertas de operación. | SDLC F7; DL-10 | 🟡 | DL-10 lo marca como opcional. |
| IE-10 | UI: 7 pantallas en desktop y móvil (login, dashboard, búsqueda, detalle, tracker, sentimiento de medios, alertas WhatsApp). | SDLC OL-203 | 🟡 | La estructura móvil (F4.2) solo tiene login, búsqueda, tracker y perfil (H-19). |


### 3.3 Datos

| Entidad | Atributos definidos en OL-202 | Observaciones |
| --- | --- | --- |
| proyectos_ley | id, título, autor, comisión, estado, texto, fecha | Autor y comisión como texto o entidades propias: por definir. |
| votaciones | id, proyecto_id, comisión, resultado, fecha | Sin votos individuales por congresista, que RF-ML-02 parece necesitar. |
| usuarios | id, nombre, email, rol, organización | Falta teléfono para WhatsApp (RF-ALT-01). |
| suscripciones | id, usuario_id, proyecto_id, canal_alerta |  |
| predicciones | id, proyecto_id, modelo, score, confianza, fecha |  |
| audit_log | id, usuario_id, acción, objeto, fecha_hora, ip |  |
| Entidades implícitas, no incluidas en OL-202 | — | Historial/versiones de PL y documentos (RF-CON-04, 06, CMP-02); artículos de medios y sentimiento (RF-MED); peticiones PQRS (RF-CMP-03); consentimientos (RF-CMP-05); alertas enviadas (RF-ALT); ejecuciones del scraper (RF-ING); catálogo de comisiones y congresistas. |

**Datasets previstos (OL-204):** 2000+ proyectos históricos (2015–2025), 3000+ votaciones y 1000+ artículos de medios etiquetados. **Retención (Matriz):** datos sensibles 3 años, actos legislativos permanentes; logs operativos 30 días (F7), distintos del audit log.


### 3.4 Requisitos de machine learning

Restricción común: ML clásico, inferencia local y sin LLM (DL-1), con reentrenamiento mensual y registro en MLflow.

| ID | Modelo | Entrada, algoritmo y salida | Meta | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RF-ML-01 | Modelo 1 — Clasificador de temas | Entrada: título y artículos. Algoritmo: SVM + TF-IDF. Salida: categoría + confianza. | Exactitud > 90 % | 🟡 | Taxonomía y datos etiquetados no definidos. El código de ejemplo devuelve confianza fija 0.92; SVM no entrega probabilidades sin calibración. |
| RF-ML-02 | Modelo 2 — Scoring de viabilidad | Entrada: historial del autor, comisión, polaridad política, votos. Algoritmo: regresión logística. Salida: % de aprobación. | AUC-ROC > 0.85 | 🔴 | Variable objetivo sin definir (aprobado, archivado, retirado, en curso). “Polaridad política” es dato sensible (Ley 1581 art. 5) y fuente de sesgo; “votos” puede filtrar el resultado. |
| RF-ML-03 | Modelo 3 — Sentimiento | Entrada: medios, Twitter, comunicados. Algoritmo: spaCy + FastText + Random Forest. Salida: −1, 0, +1. | Exactitud > 80 % | 🟡 | 1000+ artículos etiquetados: no se define quién etiqueta ni con qué guía. |
| RF-ML-04 | Modelo 4 — NER | Entrada: texto de PL y debates. Algoritmo: spaCy NER en español. Salida: congresista, comisión, ley citada. | Sin meta | 🟡 | El NER preentrenado reconoce personas, organizaciones y lugares, no “comisión” ni “ley citada”: requiere reglas o entrenamiento propio. |
| RF-ML-05 | Modelo 5 — Clustering | Entrada: corpus de PL. Algoritmo: K-means + Word2Vec. Salida: cluster y PL relacionados. | Sin meta | 🟡 | Número de clusters y criterio de evaluación sin definir. |
| RF-ML-06 | Modelo 6 — Pronóstico | Entrada: histórico de días en trámite. Algoritmo: ARIMA. Salida: fecha estimada de aprobación. | Sin meta | 🔴 | Estimar el tiempo hasta un evento que puede no ocurrir (archivo) no es un problema de series temporales (P-02). |


### 3.5 Requisitos no funcionales


#### 3.5.1 Disponibilidad y continuidad

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-DIS-01 | Disponibilidad mensual del 99.5 %. | ≤ 3.6 h de indisponibilidad por mes de 30 días. Prometheus + Grafana. | DL-10; SDLC SLA | 🔴 | Las fuentes dicen “2.4 h/mes”, que corresponde a ~99.67 % (H-06). |
| RNF-DIS-02 | RTO < 4 h y RPO < 1 h. | Prueba de restauración trimestral. | DL-10; SDLC F6 | 🔴 | Con respaldo diario el RPO real es hasta 24 h (H-07). |
| RNF-DIS-03 | Respaldo diario a S3 (más respaldo automático diario del VPS). | Validación de restauración. | SDLC F6; SET 1.1; DL-2 | 🟡 | DL-2: respaldo manual a S3 con automatización futura. |
| RNF-DIS-04 | Severidades P1/P2/P3 con tiempos de respuesta y resolución. | P1 15 min / 1 h; P2 30 min / 4 h; P3 2 h / 24 h. | SDLC F7 | 🟢 | Con 3 desarrolladores y guardia 24/7 rotativa, definir cobertura real. |
| RNF-DIS-05 | Postmortem de incidentes en 48 h (5 Porqués). | Documento por incidente. | SDLC F7 | 🟢 |  |


#### 3.5.2 Rendimiento

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-RND-01 | Latencia de la API. | P95 < 2 s. | SDLC SLA | 🟡 | Convive con metas más estrictas (H-09). |
| RNF-RND-02 | Latencia de búsqueda. | < 500 ms. | SDLC SLA | 🟡 | Percentil no indicado. |
| RNF-RND-03 | Latencia de inferencia ML. | < 100 ms. | SDLC SLA; DL-1 | 🟡 | Percentil no indicado. |
| RNF-RND-04 | Tiempo de respuesta de la API. | < 100 ms. | SDLC F5 | 🔴 | Contradice RNF-RND-01/02 (H-09). |
| RNF-RND-05 | Throughput mínimo. | ≥ 1000 req/s. | SDLC SLA | 🔴 | No es coherente con la prueba de carga (100 usuarios) ni con el VPS de 4 núcleos/8 GB (H-08). |
| RNF-RND-06 | Prueba de carga previa a producción. | 100 usuarios concurrentes con Artillery. | SDLC F5 | 🟢 |  |


#### 3.5.3 Seguridad

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-SEG-01 | Cifrado en tránsito TLS 1.3 y en reposo AES-256. | Inspección de configuración. | SDLC Matriz | 🟡 | El mecanismo de cifrado en reposo no está definido (P-05). |
| RNF-SEG-02 | Pruebas de seguridad: OWASP Top 10, SQL injection, XSS, CSRF, rate limiting y pruebas de penetración. | Informe previo a producción. | SDLC F5; Matriz | 🟢 |  |
| RNF-SEG-03 | Secretos fuera del repositorio (.env, GitHub Secrets), acceso SSH por llave y 2FA obligatorio en GitHub. | Revisión de CI/CD y de accesos. | SET; GH; CHK | 🟢 |  |
| RNF-SEG-04 | PostgreSQL y Redis no accesibles desde Internet. | Escaneo de puertos externo. | CHK 1.4 (vs SET 1.3) | 🔴 | SET abre 5432/tcp al público y el compose publica 5432 y 6379 (H-15). |
| RNF-SEG-05 | Certificado TLS válido (Let's Encrypt) para la API. | Navegador y escaneo TLS. | SET 4.3; SDLC F6 | 🔴 | SET usa dominio .local, para el que Let's Encrypt no emite certificados (H-15, OQ-13). |
| RNF-SEG-06 | Branch protection en main: 2 aprobaciones y CI verde. | Configuración del repositorio. | SET 2.3; DL-11 | 🟢 |  |


#### 3.5.4 Privacidad

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-PRIV-01 | Antes del lanzamiento: evaluación de impacto de privacidad (PIA), acuerdo de tratamiento de datos (DPA) con Cámara/Senado, DPO designado y políticas de retención. | Documentos firmados. | SDLC Matriz (checklist) | 🟡 | El rol del equipo frente a los datos (responsable o encargado) no está definido (OQ-02). |
| RNF-PRIV-02 | Registrar en el audit log los accesos a datos personales. | Revisión del log. | SDLC Matriz | 🟢 |  |


#### 3.5.5 Usabilidad y modo offline

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-USA-01 | Accesibilidad WCAG 2.1 AA. | Auditoría de accesibilidad. | SDLC OL-203 | 🟢 |  |
| RNF-USA-02 | Diseño responsivo para desktop 1920×1080 y móvil 375 px. | Revisión sobre mockups y build. | SDLC OL-203 | 🟢 |  |
| RNF-USA-03 | Operación offline: caché local (SQLite) y sincronización al reconectar. | Pruebas sin conexión. | DL-5; SDLC F4 | 🟡 | No define si el offline es solo lectura, qué se cachea ni cómo se resuelven conflictos. |


#### 3.5.6 Plataformas

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-PLT-01 | Desktop: instaladores .exe (Windows) y .dmg (macOS). | Build con electron-builder. | SDLC F4.1 | 🟢 |  |
| RNF-PLT-02 | Móvil: iOS y Android publicadas en las tiendas. | Build con EAS. | DL-5 (v1.0); SDLC F4.2 (v2.0) | 🔴 | Contradicción de versión (H-10, OQ-07). |


#### 3.5.7 Mantenibilidad y calidad

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-MNT-01 | Cobertura de pruebas > 80 % (pytest, Jest), linting (Black, Flake8, ESLint) y tipado estricto (mypy, TypeScript). | Reporte de cobertura en CI. | SDLC SLA | 🟢 |  |
| RNF-MNT-02 | Revisión de código con 2 aprobaciones; GitFlow; CI verde para fusionar. | Reglas de repositorio. | DL-11; SET | 🟢 |  |
| RNF-MNT-03 | API documentada en OpenAPI 3.0 con Swagger UI en /docs; migraciones Alembic versionadas. | Swagger accesible; alembic upgrade head. | SDLC OL-201, OL-202 | 🟢 |  |


#### 3.5.8 Operación, despliegue y aceptación

| ID | Requisito | Métrica / verificación | Fuente | Est. | Observación |
| --- | --- | --- | --- | --- | --- |
| RNF-OPS-01 | Monitoreo con Prometheus y Grafana (latencia p50/p95/p99, errores, conexiones BD, hit ratio Redis, uptime) y logs en ELK con retención de 30 días. | Dashboards operativos. | SDLC F6, F7 | 🟡 | ELK, Prometheus, Grafana, Airflow y Celery sobre un mismo VPS de 4 núcleos/8 GB (H-08). |
| RNF-OPS-02 | Alertas: uptime < 99.5 %, error > 1 %, P95 > 2 s, disco PostgreSQL > 80 %, hacia PagerDuty. | Reglas en Prometheus. | SDLC F7 | 🟡 | DL-10 lo marca como opcional. |
| RNF-OPS-03 | Staging automático en cada commit a develop; producción manual con aprobación y guardia lista; releases semanales. | Historial de despliegues. | SDLC SLA; GH CI | 🟢 |  |
| RNF-OPS-04 | Rollback inmediato si error > 5 %, P95 > 5 s, fallos de BD o fallos de autenticación > 10 %. | Imagen previa en el registro. | SDLC F6 | 🟢 |  |
| RNF-OPS-05 | Reporte mensual a Cámara/Senado: uptime, latencia, búsquedas/día, alertas enviadas, usuarios activos, incidentes y eventos de seguridad. | Reporte mensual. | SDLC F7 | 🟢 | Exige instrumentar estas métricas desde el inicio. |
| RNF-OPS-06 | Aceptación (UAT) firmada por Director de Cámara, Director de Senado, Dirección de Comunicaciones y Product Manager antes de producción. | UAT_Sign_Off.pdf. | SDLC F5 | 🟡 | Criterios de aceptación no definidos (OQ-12). |


## 4. Cumplimiento normativo: verificación de las citas del SDLC

Las normas del SDLC se contrastaron con fuentes en línea (títulos y estructura de las leyes 2191/2022, 1712/2014, 1755/2015 y 5/1992). La numeración de artículos del CPACA y de los decretos reglamentarios debe revisarse contra el texto vigente antes de citarla en un documento final.

| Norma | Cita en el SDLC | Verificación | Est. | Acción |
| --- | --- | --- | --- | --- |
| Ley 5 de 1992 | “Código de Procedimiento Administrativo (CPA)”; cita arts. 3, 4, 7 y 8 como debido proceso, motivación, publicidad y oportunidad. | Es el Reglamento del Congreso (Senado y Cámara). El procedimiento administrativo general es el CPACA (Ley 1437/2011). Los artículos citados no se verificaron contra su texto. | 🔴 | Corregir nombre y rehacer el mapeo con su articulado y el trámite de las leyes de la Constitución (título VI, cap. 3). |
| Ley 1437 de 2011 (CPACA) | Principios en “arts. 3–12”; imparcialidad en “art. 8”; cumplimiento de plazos en “art. 4”. | Los principios están en el art. 3 (la imparcialidad en el num. 3). El art. 8 trata el deber de información al público y el art. 4 la finalidad (a verificar). El CPACA rige a autoridades en función administrativa; el trámite legislativo se rige por la Constitución y la Ley 5/1992. | 🟡 | Replantear qué parte del CPACA aplica al sistema y por qué. |
| CPACA arts. 79–86 | “Cada PL es un acto administrativo”. | Un proyecto de ley no es acto administrativo: la ley es acto de la función legislativa. | 🔴 | Eliminar la premisa y los requisitos que derivan de ella (motivación, notificación, recursos por PL). |
| CPACA art. 14 | Peticiones: “máximo 10 días hábiles”. | Art. 14 sustituido por la Ley 1755/2015: 15 días por regla general, 10 días para documentos e información, 30 para consultas. El texto dice “días”; confirmar el cómputo en hábiles. | 🔴 | Corregir RF-CMP-03 y el SLA (alarma al día 8). |
| Ley 1755 de 2015 | “Arts. 2, 6 y 9”: derechos, facilidades, plazo. | La Ley 1755/2015 tiene 2 artículos: el 1 sustituye el Título II del CPACA (arts. 13–33) y el 2 trata la vigencia. Los artículos citados son del CPACA. | 🔴 | Citar CPACA arts. 13–33 (texto sustituido). |
| Ley 1581 de 2012 | Art. 8 derechos del titular (“ARCO”); retención, cifrado, DPA. | Art. 8 correcto. La ley habla de conocer, actualizar, rectificar, suprimir y revocar; “ARCO” no es su denominación. La orientación política es dato sensible (art. 5). Reglamentación: Decreto 1377/2013, compilado en el Decreto 1074/2015. | 🟢 | Ajustar vocabulario; evaluar “polaridad política” del Modelo 2. |
| Ley 2191 de 2022 | “Transparencia y Acceso a Información Pública”; arts. 2, 3, 9 y 10. | La Ley 2191/2022 es la ley de desconexión laboral. La norma de transparencia es la Ley 1712 de 2014; el art. 5 define como sujetos obligados a las entidades de todas las ramas del poder público y a quienes ejercen función pública. | 🔴 | Reemplazar por Ley 1712/2014 (y Decreto 103/2015) y revisar cada artículo citado. |
| No incluidas en la matriz | — | (a) Transmisión internacional de datos: Twilio, S3 y Firebase operan fuera del país (Ley 1581 art. 26; Decreto 1377/2013 art. 25, hoy Decreto 1074/2015). (b) Derechos de autor y condiciones de uso de los medios que se rastrean. (c) Constitución art. 162: un PL continúa en la siguiente legislatura si tuvo primer debate, máximo dos; afecta el modelo de estados y las variables objetivo de los Modelos 2 y 6. (d) Ley 134 de 1994, que figura en el alcance del proyecto. | 🟡 | Decidir cuáles se incorporan (OQ-02, OQ-06). |

Fuentes de la verificación: Ley 2191/2022 (desconexión laboral), Ley 1712/2014 (título y art. 5), Ley 1755/2015 (art. 14 sustituido) y Ley 5/1992 (Reglamento del Congreso), consultadas en línea (normograma de la CRA, Salud Capital, Función Pública y sitio del Senado).


## 5. Trazabilidad

| Grupo | Requisitos | Diseño | Construcción | Verificación |
| --- | --- | --- | --- | --- |
| Autenticación y acceso | RF-AUT, RNF-SEG | OL-201, OL-202 | F3 Sprint 6–7; F4 | Pruebas de API, seguridad (F5) |
| Módulo Consulta | RF-CON, RF-ML-01/02/05/06 | OL-201, OL-202, OL-204 | F3 Sprint 8–9, 12 | Unitarias e integración; UAT |
| Módulo Tracker | RF-TRK, RF-ALT | OL-201, OL-203 | F3 Sprint 8–9; F4 | E2E (Playwright, Detox); UAT |
| Módulo Brief y Ficha | RF-BRF | Sin diseño asignado | F3 Sprint 8–9 | Bloqueado hasta OQ-05 |
| Módulo Medios | RF-MED, RF-ML-03/04 | OL-201, OL-204 | F3 Sprint 8–9, 12 | Pruebas de modelo; UAT |
| Ingesta | RF-ING | OL-102 | F3 Sprint 10–11 | Pruebas de scrapers; monitoreo |
| Cumplimiento | RF-CMP, RNF-PRIV | OL-202; Matriz | F3; checklist de lanzamiento | Revisión jurídica; pruebas |
| MLOps | RF-MLO | OL-204 | F3 Sprint 12 | Pipeline CI/CD |
| Rendimiento y disponibilidad | RNF-RND, RNF-DIS | OL-201 | F6 | Prueba de carga; Prometheus |
| Operación | RNF-OPS | — | F6, F7 | Simulacros; reporte mensual |


## 6. Hallazgos y contradicciones entre las fuentes

Severidad: 🔴 bloquea o puede causar un error de fondo; 🟡 requiere una decisión; 🟢 menor.

| ID | Sev. | Hallazgo | Fuentes | Decisión o acción |
| --- | --- | --- | --- | --- |
| H-01 | 🔴 | “Tiempo real” frente a ingesta diaria: tracker y alertas “en tiempo real” dependen de un scraping a las 7:00 a. m.; los datos tienen hasta 24 h de antigüedad. | SDLC OL-203, F3; DL-4, DL-10 | Definir frecuencia real (OQ-03) y ajustar nomenclatura y SLA. |
| H-02 | 🔴 | No está definido para quién se construye: UAT firmado por directores de Cámara y Senado y DPA con ambas, pero la ingesta es por scraping sin acuerdo y v2.0 contempla “solicitar APIs formales”. “Operador legislativo” no está definido. | SDLC F5, Matriz; DL-4 | OQ-01 y OQ-02. De la respuesta dependen roles, base jurídica del tratamiento y obligaciones. |
| H-03 | 🔴 | Errores en la matriz de cumplimiento: Ley 5/1992 mal descrita; Ley 2191/2022 es desconexión laboral (la de transparencia es la Ley 1712/2014); plazo de peticiones y artículos de la Ley 1755 mal citados; “cada PL es acto administrativo”. | SDLC Matriz; DL-8 | Rehacer la matriz (sección 4) antes de derivar requisitos de cumplimiento. |
| H-04 | 🔴 | Ni PQRS ni transparencia tienen sujeto obligado claro: son deberes de la entidad pública; el sistema solo los cumple si actúa por ella. | SDLC Matriz | OQ-02; si no actúa por la entidad, RF-CMP-03 sale del alcance. |
| H-05 | 🔴 | Brief y ficha técnica sin mecanismo: DL-1 descarta LLM y los 6 modelos de OL-204 no generan texto. | DESC; DL-1; SDLC OL-204 | OQ-05: definir contenido y si bastan plantillas y extracción. |
| H-06 | 🔴 | Aritmética de disponibilidad: 99.5 % de 720 h equivale a 3.6 h/mes de caída, no 2.4 h. | DL-10; SDLC SLA | Fijar la meta correcta (99.5 % o 2.4 h ≈ 99.67 %). |
| H-07 | 🔴 | RPO < 1 h es incompatible con respaldo diario; además DL-2 dice respaldo manual a S3. | DL-2, DL-10; SDLC F6 | Cambiar la meta o añadir archivado continuo (P-04). |
| H-08 | 🔴 | Capacidad: 1000 req/s, ELK, Prometheus, Grafana, Airflow, Celery, PostgreSQL, Redis y 6 modelos ML en un VPS de 4 núcleos y 8 GB; la prueba de carga solo exige 100 usuarios. | SDLC SLA, F6; DL-2 | OQ-09: carga esperada real; revisar dimensionamiento antes de comprar. |
| H-09 | 🟡 | Metas de latencia incompatibles: P95 < 2 s, búsqueda < 500 ms, ML < 100 ms, API < 100 ms; la nota de release de ejemplo habla de P95 150 ms. | SDLC SLA, F5, F6 | Unificar con percentil, endpoint y condiciones de carga. |
| H-10 | 🔴 | App móvil en tiendas: DL-5 la fija en v1.0; SDLC F4.2 en v2.0. Push FCM: SDLC F4.2 lo incluye; DL-3 lo pasa a v2.0. | DL-3, DL-5; SDLC F4.2 | OQ-07. |
| H-11 | 🟡 | La descripción del proyecto habla de “machine learning y deep learning”; DL-1 limita a ML clásico y sin LLM. Además, spaCy y FastText ya usan redes neuronales. | DESC; DL-1 | Aclarar si se prohíbe solo LLM o todo deep learning (OQ-08). |
| H-12 | 🟡 | Defectos de especificación ML: confianza fija en el ejemplo; NER sin las entidades pedidas; ARIMA para tiempo hasta evento; “polaridad política” y “votos” como variables del Modelo 2. | SDLC OL-204, §2.4 | Ajustar OL-204 (P-02, P-06). |
| H-13 | 🟡 | La viabilidad del scraping se da por resuelta en DL-4 y en el SDLC, pero OL-102 aún no se ejecuta; dominios, URL y selectores del ejemplo son ilustrativos. | DL-4; SDLC OL-102 | Tratar CON-04 como hipótesis hasta cerrar OL-102 (P-03). |
| H-14 | 🟡 | Cronograma: las duraciones de fase suman 27 semanas (con solapes entre F3 y F4) frente a 6 meses; DL-7 habla de 18 sprints (en 26 semanas caben 13); la numeración de semanas y sprints no coincide con las fechas; el backend lo construye una sola persona en 7 semanas. | SDLC; DL-7 | Replanificar tras cerrar el alcance. |
| H-15 | 🔴 | Seguridad de infraestructura: SET abre el puerto 5432 al público (CHK solo local); el compose publica 5432 y 6379 (Docker evita el firewall ufw); Redis sin contraseña; certificado Let's Encrypt sobre dominio .local. | SET 1.3, 4.3; CHK 1.4; SDLC compose | Corregir antes de OL-103 (OQ-13). |
| H-16 | 🟡 | Airflow, Prometheus, Grafana y ELK se exigen pero no figuran en el docker-compose.yml, que solo trae PostgreSQL, Redis, backend, Celery y Flower. | SDLC F3, F6 | Decidir si Airflow es necesario o basta Celery beat. |
| H-17 | 🟡 | Datos personales y proveedores fuera del país: Twilio, S3 y Firebase; ubicación del centro de datos del VPS sin precisar. | DL-2, DL-3 | Contrato de transmisión y evaluación (OQ-02, OQ-13). |
| H-18 | 🟡 | Medios y redes: derechos de autor y condiciones de uso; acceso a X/Twitter sin evaluar. | SDLC OL-204 | OQ-06. |
| H-19 | 🟡 | Paridad de pantallas: OL-203 lista 7 pantallas para desktop y móvil; la estructura móvil solo tiene 4 rutas. | SDLC OL-203, F4 | Definir pantallas por plataforma. |
| H-20 | 🟡 | Auditoría inmutable frente a derecho de supresión; la mitigación “blockchain de actos” no está en el stack ni tiene responsable. | SDLC Matriz | Definir retención del log y retirar o justificar blockchain. |
| H-21 | 🟢 | Menores: el standup del “lunes 9 de octubre de 2026” no existe (el 9 es viernes y el lunes 12 es festivo). “Hostinguer” parece ser Hostinger y la URL del documento es dudosa. Expo SDK 50 usa React Native 0.73, no 0.72. requirements.txt no incluye librerías para FastText/Word2Vec ni ARIMA. | CHK; SET; GH | Corregir en los documentos. |


## 7. Preguntas abiertas para el kickoff (OL-101)

| ID | Pregunta | Bloquea | Quién decide (propuesto) |
| --- | --- | --- | --- |
| OQ-01 | ¿Quién es el cliente y quiénes son los usuarios? ¿Qué es un “operador legislativo” (personal de las cámaras o terceros que siguen el Congreso)? | RF-AUT-05, RNF-PRIV, RNF-OPS-06 | Product Lead con Cámara/Senado |
| OQ-02 | ¿Qué rol tiene el equipo frente a los datos personales (responsable o encargado) y quién es el sujeto obligado de PQRS y transparencia? | RF-CMP-03/04/09, RNF-PRIV | Product Lead con asesoría jurídica |
| OQ-03 | ¿Qué significa “tiempo real”? ¿Cada cuánto debe actualizarse un PL priorizado? | RF-TRK-03, RF-ALT-01 | Product Lead con usuarios |
| OQ-04 | ¿Cuáles son los 5 PL priorizados, quién los define y son fijos o configurables? ¿El scraping cubre solo esos o todo el universo? | RF-TRK-01/06, RF-CON-01 | Cámara/Senado y operador |
| OQ-05 | ¿Qué contienen el brief y la ficha técnica, en qué formato salen y bastan plantillas y extracción sin LLM? | RF-BRF-01/02/03 | Product Lead |
| OQ-06 | ¿Qué medios y redes se rastrean, con qué acceso y a qué se asocia el sentimiento? | RF-MED, IE-05 | Product Lead y Datos |
| OQ-07 | ¿La app móvil y el push van en v1.0 o v2.0? | RNF-PLT-02, RF-ALT-05 | Product Lead |
| OQ-08 | ¿Cuál es la taxonomía de temas, la variable objetivo del scoring y qué significa “impacto”? ¿Se permite deep learning que no sea LLM? | RF-CON-08/09/10, RF-ML | Datos y Product Lead |
| OQ-09 | ¿Cuántos usuarios y qué carga se esperan realmente? ¿Qué disponibilidad y RPO justifican el costo? | RNF-DIS, RNF-RND | Product Lead y Backend |
| OQ-10 | ¿De dónde se obtiene el histórico 2015–2025? | RF-ING-07 | Datos |
| OQ-11 | ¿Qué roles y permisos existen y qué datos son públicos sin sesión? | RF-AUT-04/05 | Product Lead |
| OQ-12 | ¿Cuáles son los criterios de aceptación del UAT? | RNF-OPS-06 | Product Lead con firmantes |
| OQ-13 | ¿Qué dominio público se usará y en qué país está el centro de datos del VPS? | RNF-SEG-05, H-17 | Backend |


## 8. Propuestas del redactor (no son requisitos)

Ideas que no figuran en las fuentes. No se incorporaron a los requisitos; quedan a decisión del Product Lead.

| ID | Propuesta |
| --- | --- |
| P-01 | Modelar los estados del PL según el trámite de la Constitución y la Ley 5/1992 (radicación, ponencia, debates, plenarias, conciliación, sanción, archivo) para cubrir RF-TRK-02. |
| P-02 | Sustituir ARIMA del Modelo 6 por análisis de supervivencia (tiempo hasta evento con datos censurados), y definir la etiqueta del Modelo 2 considerando el archivo por vencimiento de legislaturas. |
| P-03 | Respetar robots.txt y limitar la frecuencia del scraping, identificando el User-Agent; registrar condiciones de uso de cada fuente. |
| P-04 | Para un RPO < 1 h, archivar continuamente el WAL de PostgreSQL hacia S3 y probar la restauración. |
| P-05 | Registrar un dominio público real y cifrar el volumen de datos del VPS. |
| P-06 | Usar probabilidades calibradas en el clasificador y exponer la confianza real. |


## Anexo A. Glosario

| Término | Definición |
| --- | --- |
| PL | Proyecto de ley. |
| SRS | Especificación de Requisitos de Software. |
| PQRS | Peticiones, quejas, reclamos y sugerencias. |
| RTO / RPO | Tiempo máximo de recuperación / pérdida máxima de datos aceptada. |
| DPA / DPO / PIA | Acuerdo de tratamiento de datos / oficial de protección de datos / evaluación de impacto de privacidad. |
| UAT | Pruebas de aceptación de usuario. |
| Operador legislativo | Sin definición en las fuentes (OQ-01). |
| OL-xxx | Códigos de ticket del SDLC (OL-101 a OL-204). |


## Anexo B. Alcance de la verificación

- Verificado en línea: nombre de las leyes 2191/2022, 1712/2014 y 5/1992; estructura de la Ley 1755/2015 y plazos del art. 14 del CPACA sustituido; sujetos obligados del art. 5 de la Ley 1712/2014.
- No verificado: numeración exacta de los arts. 3, 4 y 8 del CPACA, art. 162 de la Constitución y arts. 5 y 26 de la Ley 1581 con su decreto reglamentario; se citan de memoria y deben contrastarse.
- Estimaciones sin prueba: dimensionamiento del VPS (H-08) y aritmética de disponibilidad (H-06, calculada).
- No contrastado con Senado ni Cámara: ningún requisito ha sido validado con las partes interesadas.

