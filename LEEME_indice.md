# Operador Legislativo - API Legislativa Colombia

Paquete de especificación, diseño y código (borrador para revisión) · Actualizado el 14 de octubre de 2026 · Repositorio privado `Juandf89/congreso`

## Qué contiene

Los documentos vigentes están en negrita; el resto se conserva como historial.

| Carpeta / archivo | Para qué sirve | Formato |
|---|---|---|
| **`documentos/SRS-OPERADOR-LEGISLATIVO-v0.5`** | Especificación de requisitos de la beta: 99 requisitos, 42 hallazgos, 32 preguntas (11 cerradas, 8 parciales, 10 abiertas y 3 diferidas), Anexo C con las brechas del diseño. Es el documento vigente. | `.md` (fuente de edición) y `.docx` |
| **`documentos/PLAN-DESARROLLO-BETA-OPERADOR-LEGISLATIVO-v0.2`** | Capacidad, paquetes de trabajo, olas, escenarios y riesgos hasta el 2 de noviembre de 2026. | `.md` y `.docx` |
| **`documentos/openapi.yaml`** | Contrato de endpoints (OpenAPI 3.1), versión 0.2.0: 16 rutas, 10 de la Ola 1 | YAML |
| **`documentos/esquema_datos.sql`** | Esquema de datos MySQL 8.0, versión 0.3: 23 tablas, enumerados en línea (D13-21). La versión para PostgreSQL es el historial `esquema_datos.v0.2-postgresql.sql`. | SQL |
| **`documentos/BORRADORES-LEGALES-OPERADOR-LEGISLATIVO-v0.1`** | Borrador de política de tratamiento de datos, aviso de privacidad y términos y condiciones de la beta (RF-CMP-10), con lo que falta decidir y lo no verificado. Revisión el 28 de octubre. **No está listo para publicar.** | `.md` |
| **`documentos/mockup/MOCKUP-OPERADOR-LEGISLATIVO.html`** | Mock-up interactivo de la beta para presentaciones (una sola página, funciona sin conexión salvo la tipografía). **Datos ficticios**; tema oscuro con la paleta de lexdataflow.com y tema claro. Vistas: consulta, detalle con línea de tiempo, seguimiento, agenda, resumen diario (pantalla y JSON), estado de los datos y alcance. Versión publicada: claude.ai/artifact/B5hbbf6zNLnbtfkPt2mjNb (privada). | HTML |
| **`documentos/HANDOFF-OPERADOR-LEGISLATIVO-2026-10-14d.md`** | Cierre del 14 de octubre: cambio a Node.js en el hosting compartido, estado de `servidor/` y qué sigue. **Empezar por aquí.** | Markdown |
| **`documentos/DISENO-NODE-HOSTINGER-v0.1.md`** | Cambio a Node.js en el hosting compartido (la cuenta no tiene VPS; la base es MariaDB 11.8): lo medido, traducción de cada pieza, decisiones abiertas. **Leer primero.** | `.md` |
| `documentos/HANDOFF-OPERADOR-LEGISLATIVO-2026-10-14c.md` | Borradores legales, repositorio y retención de datos del 14 de octubre. Sus pasos del VPS están obsoletos. | Markdown |
| `documentos/HANDOFF-OPERADOR-LEGISLATIVO-2026-10-14b.md` | Estado del código del 14 de octubre (tarde): backend MySQL, web con contrato 0.2.0 y qué no se probó. Leer después del 14c. | Markdown |
| `documentos/CODIGO-BACKEND-…-2026-10-14b.md`, `documentos/CODIGO-WEB-…-2026-10-14b.md` | Volcado del código vigente del backend y de la web (aún sin repositorio en esta carpeta). | Markdown |
| `documentos/MALLA-CAMBIO-UTL-v0.2-respondida` | 46 preguntas respondidas por el Product Lead el 7 de octubre. Las decisiones D8-n y D13-n del SRS son posteriores. | `.md` y `.docx` |
| **`documentos/HANDOFF-OPERADOR-LEGISLATIVO-2026-10-13.md`** | Cierre de la sesión del 13 de octubre: estado, decisiones D13-12 a D13-24, qué sigue y qué no está verificado. **Empezar por aquí.** | Markdown |
| `documentos/HANDOFF-OPERADOR-LEGISLATIVO-2026-10-07.md` | Cierre de la sesión del 7 de octubre (historial). El del 8 de octubre no está en esta carpeta. | Markdown |
| `documentos/malla_preguntas.md` | Malla de 35 preguntas por proyecto en 8 dimensiones. Fuera de la beta (D13-2). | Markdown |
| `documentos/*v0.1*`, `SRS-...-v0.2`, `SRS-...-v0.4.docx`, `PLAN-...-v0.1.docx`, `openapi.v0.1.yaml`, `esquema_datos.v0.1.sql` | Versiones anteriores, solo historial | varios |
| `diagramas/diagramas_operador_legislativo_completo.pdf` | Los 6 diagramas en un PDF. **Refleja el diseño del 5 de octubre** (ver la tabla de abajo). | PDF |
| `diagramas/png/`, `diagramas/svg/`, `diagramas/pdf/` | Imagen de cada diagrama. Mismo estado que el PDF completo. | PNG, SVG, PDF |
| `diagramas/fuentes_mermaid/` | Código fuente de cada diagrama. El `05` está actualizado a la v0.3 del esquema (MySQL); el `05_esquema_datos_ER.v0.1.mmd` es el anterior. | `.mmd` |
| `herramientas/generar_word.py` | Genera el `.docx` desde el `.md` reutilizando el paquete del `.docx` anterior. | Python |
| `herramientas/probar_esquema_mysql.py` | Levanta un MySQL local de uso único, carga `esquema_datos.sql` y corre 50 pruebas de restricciones. Necesita el ZIP de MySQL 8.0 descomprimido. | Python |
| `herramientas/validar_openapi.py`, `herramientas/validar_esquema_mysql.py` | Validan `openapi.yaml` con el validador oficial y `esquema_datos.sql` (estructura y enumerados) contra la API. | Python |

## Diagramas frente al SRS v0.5

Los diagramas 00 a 04 muestran el flujo del producto completo. La beta del 2 de noviembre abre solo con la Ola 1, así que varias partes ya no aplican. No se redibujaron: el alcance lo define el Product Lead.

| N.º | Diagrama | Qué ya no aplica a la beta |
|---|---|---|
| 00 | Arquitectura general | Las alertas (salida «Línea de tiempo y alertas»). Impacto, brief y ficha, y medios se construyen después (Olas 2 y 3). |
| 01 | Escenario 1: consulta con filtros, impacto y malla de preguntas | La malla de 35 preguntas sale de la beta (D13-2). El impacto es de la Ola 2. |
| 02 | Escenario 2: tracker legislativo con alertas multicanal | Las alertas, el canal y las suscripciones (D8-3); la lista priorizada de 5 proyectos (D13-3). El resumen diario es un JSON sin pantalla (D13-1). |
| 03 | Escenario 3: brief y ficha técnica | «5 proyectos priorizados» (D13-3). Es de la Ola 2. |
| 04 | Escenario 4: barrido de medios | «Medios seleccionados por el usuario» (D8-1, DT-03: lista fija) y el «Top 10 de medios más leídos»: ahora son los 5 más leídos del país y los 5 más leídos a nivel internacional (D13-24). Es de la Ola 3. |
| 05 | Esquema de datos (entidad-relación) | La fuente `.mmd` está en la v0.3 (23 tablas, MySQL). Las imágenes y el PDF siguen en la v0.1 (29 tablas) hasta regenerarlos. |

Los mismos diagramas existen como archivos FigJam en el equipo de Figma del autor; esos archivos tampoco se actualizaron.

## Decisiones pendientes

Las del Product Lead que condicionan el trabajo próximo. La lista completa está en la sección 7 del SRS.

1. **Registro DNS de `congreso.datalexlab.com` hacia el VPS** (D13-22): hace falta antes del 14 de octubre para el certificado Let's Encrypt.
2. **OQ-06:** fuente y metodología del ranking de los 5 medios más leídos del país y los 5 internacionales, e idioma y tratamiento de los internacionales (H-43). Es de la Ola 3.
3. **OQ-24:** si las barras fiscal–social entran y con qué modo de comparación (`percentil` propuesto, `doble_eje` o `valor_absoluto`). Los valores de `estado_dato` ya están definidos.
4. **OQ-25:** si las alertas por WhatsApp y correo y el resumen en pantalla consumirán el mismo JSON diario (el contenido del JSON ya está definido).
5. **Versión de MySQL (H-45):** 8.0 llega al fin de su soporte según el calendario de Oracle (sin verificar); confirmar qué ofrece el VPS y probar el esquema en 8.4 LTS.

Resueltas desde la versión anterior de este índice: el canal de alertas (las alertas salieron de la beta, D8-3), los proyectos priorizados (no hay lista priorizada, D13-3), las palancas L2 y L3 (D13-18), los festivos (D13-19), qué se guarda de una votación (solo el resultado del debate, D13-20), el motor de base de datos y el despliegue (MySQL 8.0 sin Docker, D13-21), el subdominio (D13-22), los valores de impacto y el contenido del JSON (D13-23) y la lista de medios (D13-24).

## Supuestos del diseño

- El impacto fiscal se lee del texto radicado (exposición de motivos, ponencias, conceptos). Cuando no consta, el sistema lo declara como «no reportado» y no lo estima.
- La base legal del impacto fiscal es el art. 7 de la Ley 819 de 2003; la exposición de motivos la exige la Ley 5 de 1992. Ambas citas siguen sin verificar: confirmar el artículo exacto antes de citarlas.
- La beta es anónima: no hay cuentas ni datos de contacto. El único dato personal posible es la IP, que se usa para limitar solicitudes y se anonimiza a los 30 días (D13-15). El tratamiento de datos de contacto para alertas (Ley 1581 de 2012) vuelve a aplicar cuando regresen las alertas.
- Los datos abiertos quedan sujetos a las condiciones de reutilización de cada fuente (D13-16).
- `openapi.yaml` pasó el validador oficial de OpenAPI 3.1. `esquema_datos.sql` (MySQL) se cargó y pasó 50 pruebas de restricciones en un MySQL 8.0.46 local; falta ejecutarlo en el servidor del proyecto.
