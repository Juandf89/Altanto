# Hand-off del proyecto Operador Legislativo

**Fecha de corte:** 13 de octubre de 2026 (cierre de la sesión) · **Responsable del producto:** el Product Lead · **Documentos vigentes:** SRS v0.5 y plan de desarrollo v0.2

Sustituye al hand-off del 7 de octubre para saber el **estado**. Ese documento queda como historia; el del 8 de octubre no está en esta carpeta.

## 1. Dónde quedó el trabajo

| Entregable | Estado | Ubicación (`documentos/` salvo indicación) |
|---|---|---|
| **SRS v0.5** | Borrador para aprobación del Product Lead. 99 requisitos (🟢 33, 🟡 65, 🔴 1), 45 hallazgos, 32 preguntas. Fuente de edición: el `.md`. | `SRS-OPERADOR-LEGISLATIVO-v0.5.md` y `.docx` |
| **Plan de desarrollo v0.2** | Borrador. Capacidad con horas netas, escenario 3 adoptado, riesgos. | `PLAN-DESARROLLO-BETA-OPERADOR-LEGISLATIVO-v0.2.md` y `.docx` |
| **`openapi.yaml` v0.2.0** | 16 rutas (10 de la Ola 1, 3 de la Ola 2, 3 de la Ola 3). Pasa el validador oficial de OpenAPI 3.1. | `openapi.yaml` |
| **`esquema_datos.sql` v0.3 (MySQL 8.0)** | 23 tablas, 28 claves foráneas. Cargó y pasó 50 pruebas de restricciones en un MySQL 8.0.46 local. **No se ha ejecutado en el servidor del proyecto.** | `esquema_datos.sql` |
| Diagrama ER (fuente) | Actualizado a la v0.3. No se pudo renderizar para comprobarlo. | `../diagramas/fuentes_mermaid/05_esquema_datos_ER.mmd` |
| Imágenes y PDF de los diagramas | **Desactualizados** (v0.1: 29 tablas). Los diagramas 00 a 04 muestran el producto completo y no se redibujaron. | `../diagramas/png`, `svg`, `pdf` |
| Índice del paquete | Al día | `../LEEME_indice.md` |
| Herramientas | 4 scripts (sección 5) | `../herramientas/` |
| Historial | SRS v0.1, v0.2, v0.4; plan v0.1; esquema v0.1 y v0.2 (PostgreSQL); `openapi.v0.1.yaml`; malla v0.1 y v0.2 | `documentos/` |

## 2. Decisiones del Product Lead de la sesión (13 de octubre)

El detalle de D13-1 a D13-11 está en la sección 5.4 del SRS.

| ID | Decisión |
|---|---|
| D13-12 | La captura bajo demanda se guarda en la base de datos, en las mismas tablas, con su origen; Redis solo limita solicitudes y evita capturas simultáneas. |
| D13-13 | La apertura del 2 de noviembre es la Ola 1 del plan con las cinco palancas de reducción (L1 a L5). Las Olas 2 y 3 van después. |
| D13-14 | Las Olas 2 y 3 son la segunda entrega de la misma beta; D13-2 se mantiene con fecha posterior. |
| D13-15 | A los 30 días se anonimiza la IP del registro de eventos y se conserva el resto. |
| D13-16 | Datos abiertos sujetos a las condiciones de cada fuente; exportación y descarga se habilitan fuente por fuente. |
| D13-17 | Las rutas `/admin` no se publican en la beta. |
| D13-18 | Las palancas L2 y L3 (una aprobación, cobertura en rutas críticas, revisión OWASP guiada, prueba de humo) son suficientes. |
| D13-19 | La tarea programada no corre en festivos; el JSON del siguiente día hábil cubre desde el último generado. |
| D13-20 | La votación guarda solo el resultado del debate (más el conteo si el portal lo trae), dentro del hito. |
| D13-21 | MySQL 8.0 en el VPS de Hostinger ya contratado, **sin Docker**, con Redis como servicio del sistema. Reemplaza a PostgreSQL 15 y Docker Compose. |
| D13-22 | Subdominio de la beta: `congreso.datalexlab.com`. |
| D13-23 | Los valores de `estado_dato` (`declarado_sin_impacto`, `en_tramite_ministerio`) y el contenido del JSON diario quedan definidos en el esquema. |
| D13-24 | Medios: los 5 más leídos del país y los 5 más leídos a nivel internacional. |

**Sobre D13-21:** el Product Lead recordaba haberlo anotado en la v0.4. Ningún documento de esta carpeta lo recoge (el v0.4 decía PostgreSQL y Docker Compose); puede estar en el SDLC, el DECISION-LOG, el hand-off del 8 de octubre o el SRS v0.3, que no están aquí.

## 3. Qué sigue, en orden

| # | Qué | Quién | Cuándo |
|---|---|---|---|
| 1 | Crear el registro DNS de `congreso.datalexlab.com` hacia el VPS | Product Lead | mié 14 oct (de él depende el certificado) |
| 2 | Crear la organización y los repositorios de GitHub, invitar al equipo y asignar roles (Backend, Frontend, Datos) | Product Lead | mié 14 oct |
| 3 | Confirmar qué versión de MySQL ofrece o permite el VPS (**H-45**: la rama 8.0 pierde soporte en abril de 2026 según el calendario de Oracle, sin verificar). Si es posible, probar el esquema en 8.4 LTS | Product Lead; Claude prueba | antes de montar WP0 |
| 4 | Adjuntar la evidencia de OL-102 (script, fuentes, campos, tasa de éxito) | Product Lead | jue 15 oct |
| 5 | Confirmar el umbral de vigencia de la captura (propuesta: 24 h) y la definición de «en trámite» (art. 162 de la Constitución, sin verificar) | Product Lead | jue 15 oct |
| 6 | Aprobar o corregir el SRS v0.5 y el plan v0.2 (comentarios sobre el `.docx`) | Product Lead | — |
| 7 | **Borradores legales** (RF-CMP-10): política de tratamiento de datos, aviso de privacidad y términos y condiciones. **No se han empezado.** | Claude prepara; Product Lead revisa | revisión el mié 28 oct |
| 8 | Compartir el SDLC, el DECISION-LOG, el hand-off del 8 de octubre y el SRS v0.3, para corregir H-22 y H-03 y ubicar dónde quedó anotado MySQL | Product Lead | — |
| 9 | Decidir OQ-06 (fuente y metodología del ranking de más leídos, idioma de los medios internacionales, H-43), OQ-24 (barras fiscal–social) y OQ-25 (consumidores del JSON). Solo hacen falta si hay Olas 2 y 3 | Product Lead | no urgente |
| 10 | Regenerar las imágenes de los diagramas (requiere descargar la herramienta de Mermaid) y decidir si se redibujan los diagramas 00 a 04 | Product Lead decide | — |
| 11 | Definir la ruta de descarga en Word del brief y la ficha (RF-BRF-04); cargar el calendario de festivos en la configuración; validar la clave natural de `hito` con la evidencia de OL-102; probar la búsqueda FULLTEXT con textos reales (H-44) | Backend y Datos | según el plan |

Hitos del plan: **21 de octubre** revisión de avance contra las horas estimadas; **28 de octubre** congelamiento de alcance y revisión de los borradores legales; **30 de octubre** último día hábil; **2 de noviembre** (lunes festivo) apertura de la beta.

## 4. Lo que NO está verificado

| Qué | Por qué |
|---|---|
| Aspecto de los `.docx` | Los generé sin Word ni LibreOffice. Verifiqué el esquema OOXML y que el texto coincide con el Markdown, pero no los vi renderizados. Hay que abrirlos en Word. |
| Diagrama ER | No se renderizó el `.mmd`. Coincide con las 23 tablas del esquema. |
| MySQL en el VPS de Hostinger | No se probó nada allí: versión, Redis, acceso, permisos. |
| Fin de soporte de MySQL 8.0 (abril de 2026) | Lo sé de memoria; no lo verifiqué en la fuente. |
| Normas citadas «de memoria» | El Anexo B del SRS las enumera: vigencia de la Ley 186/1995, art. 39 de la Ley 1952/2019, art. 7 de la Ley 819/2003, Ley 1480/2011, artículos del CPACA, art. 162 de la Constitución, arts. 5 y 26 de la Ley 1581, Circulares SIC 005/2017 y 003/2025. |
| SRS frente a las respuestas originales | No se contrastó con lo que respondió el Product Lead el 8 y el 13 de octubre (no están en la carpeta); solo con los documentos. |
| Horas del plan | Estimaciones del redactor sin datos de velocidad. Tras D13-21 no se reestimaron WP0 ni WP1. |
| Descarga de MySQL | No se comparó su SHA-256 con el publicado: el sitio bloquea las consultas por script. |

## 5. Datos de contexto para retomar

- **Capacidad:** 13 días hábiles (14 a 30 de octubre) × 3 desarrolladores × 6 h = 234 h brutas, unas 199 netas. La Ola 1 con las cinco palancas pide 214 a 324 h: solo cabe con estimación optimista y ahorro casi máximo. Riesgo aceptado por el Product Lead (H-14). Orden de recorte propuesto en el plan, sección 5.
- **Festivos 2026 que quedan:** 2 y 16 de noviembre, 8 y 25 de diciembre.
- **Stack:** MySQL 8.0, Redis, FastAPI, SQLAlchemy y Alembic, scikit-learn (SVM + TF-IDF) para el único modelo; VPS de 4 vCPU, 8 GB y Ubuntu 22.04; centro de datos en Massachusetts (EE. UU.).
- **Dominio:** `api.datalexlab.com` pertenece al proyecto CLM y Grafos, que es otro proyecto: no mezclar.
- **Único requisito 🔴:** RNF-SEG-04 (MySQL y Redis no accesibles desde Internet; puertos 3306 y 6379). Los documentos SET y CHK del SDLC describen PostgreSQL y Docker y deben reescribirse.
- **Herramientas (`../herramientas/`):**
  - `generar_word.py`: genera el `.docx` desde el `.md` reutilizando el paquete del `.docx` anterior. Uso: `python generar_word.py <md> <docx_anterior> <docx_salida> <texto_del_pie_anterior> <texto_del_pie_nuevo> <título>`.
  - `probar_esquema_mysql.py`: levanta un MySQL local de uso único en `127.0.0.1:33306`, carga el esquema y corre 50 pruebas. Uso: `python probar_esquema_mysql.py <carpeta_de_mysql_descomprimido> <carpeta_de_trabajo>`.
  - `validar_openapi.py` y `validar_esquema_mysql.py`: validan la API con el validador oficial y el esquema contra la API.
- **Dependencias temporales, que pueden perderse:** en la carpeta temporal de la sesión quedaron el validador de OpenAPI (`pip install --target <carpeta> openapi-spec-validator`) y el ZIP de MySQL 8.0.46 (236,5 MB, `https://cdn.mysql.com/Downloads/MySQL-8.0/mysql-8.0.46-winx64.zip`; esa versión puede haber cambiado). Para volver a usarlos hay que reinstalarlos.
- **Autorizaciones:** el Product Lead autorizó solo esas dos descargas y ya se usaron. Cualquier descarga nueva (MySQL 8.4, Mermaid, Pandoc) necesita autorización nueva.
- **Alcance:** lo define el Product Lead, que comunicará los cambios. No proponer recortes por iniciativa propia.
- **Convención de lenguaje:** documentos en español, semáforo 🟢🟡🔴, tablas sobre listas, sin suponer alcance que el Product Lead no haya pedido.
- **Ante diferencias** entre el SRS v0.5 y la malla v0.2 de MALLA-CAMBIO-UTL: manda el SRS v0.5, que incorpora decisiones posteriores (D8-n y D13-n).

## 6. Cómo retomar

1. Leer este hand-off, y del SRS las secciones 6 (hallazgos) y 7 (preguntas abiertas).
2. Pedir al Product Lead las respuestas de los puntos 1 a 5 de la sección 3.
3. Empezar los borradores legales (punto 7), que tienen fecha: revisión el 28 de octubre.
