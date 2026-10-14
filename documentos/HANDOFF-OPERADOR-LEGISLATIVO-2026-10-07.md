# Hand-off del proyecto Operador Legislativo

**Fecha de corte:** 7 de octubre de 2026 (actualizado tras emitir el SRS v0.2) · **Responsable del producto:** Juan Pa (Product Lead)

## 1. Dónde quedó el trabajo

| Entregable | Estado | Ubicación |
|---|---|---|
| **SRS v0.2** (124 requisitos vigentes, 29 hallazgos, 21 preguntas abiertas) | Borrador para tu aprobación; aplica la malla v0.2 y se alinea con el paquete de diseño. **Es el documento vigente.** | Carpeta `documentos/` (docx y md) y Proyecto (`claude/SRS-OPERADOR-LEGISLATIVO-v0.2.md`) |
| SRS v0.1 (107 requisitos, 21 hallazgos, 13 preguntas abiertas) | Se conserva como historial; **no refleja** los cambios de enfoque | `documentos/` y Proyecto (`claude/SRS-OPERADOR-LEGISLATIVO.md`) |
| SRS v0.1 con tus comentarios | Archivo recibido el 7 oct (2 comentarios + párrafo del Anotador) | Solo en tu equipo |
| MALLA-CAMBIO-UTL-v0.1 | 46 preguntas sin respuesta; se conserva como historial | `documentos/` y Proyecto |
| **MALLA-CAMBIO-UTL-v0.2-respondida** | 46 preguntas respondidas, revisión del módulo 2, pendientes. Fuente de las decisiones del SRS v0.2. | `documentos/` y Proyecto |
| Paquete de diseño (diagramas, `openapi.yaml`, `esquema_datos.sql`, `malla_preguntas.md`) | Anterior a esta sesión; no se modificó | `documentos/` y `diagramas/` |

Carpeta en el equipo: Escritorio → `operador legislativo`. El índice `LEEME_indice.md` **no** se actualizó.

## 2. Qué cambió en el proyecto (decisiones del Product Lead)

- **Cliente y usuarios:** no es B2G. Usuarios iniciales: miembros de UTL y congresistas, cada uno con cuenta individual y un solo rol. Sin relación institucional con Cámara y Senado por ahora; solo fuentes públicas.
- **Negocio:** suscripción por usuario. Beta pública **gratuita** hacia mediados de noviembre de 2026; lanzamiento comercial en febrero de 2027.
- **Plataforma:** web, con el móvil como web adaptada. Sin Electron ni tiendas en la beta. Alertas por WhatsApp y correo.
- **Módulos de la beta:** búsqueda y consulta, seguimiento y alertas, ficha técnica y brief (Word), Anotador y monitoreo de medios, para proyectos de ley y actos legislativos.
- **ML:** solo clasificación temática y relación con proyectos de ley. **No hay** análisis de sentimiento, polaridad política, scoring de viabilidad, NER, clustering ni ARIMA.
- **Anotador:** notas privadas, cifradas por usuario, texto plano, con etiquetas, vista global y búsqueda; ancladas a proyecto, versión y artículo o hito; con historial y borrado definitivo; sin uso por el ML; la auditoría guarda solo el evento.
- **Cumplimiento:** PQRS fuera de alcance; reporte mensual y UAT pasan a uso interno; datos legislativos públicos abiertos sin login; antes de abrir la beta: política de tratamiento y autorización, términos y condiciones, y prueba de seguridad.
- **Alcance de noviembre:** lo define el Product Lead, que comunicará cualquier cambio. No proponer recortes por iniciativa propia.

El detalle de las 46 respuestas está en la malla v0.2.

## 3. Pendientes

| Pendiente | Responsable |
|---|---|
| Confirmar el umbral de 200 UVT para no facturar electrónicamente (supuesto no verificado) | Contador o DIAN |
| Definir infraestructura de la beta y dimensionamiento (pendiente explícito; H-08, H-15) | Backend Lead |
| Ejecutar OL-102 y confirmar que los portales son extraíbles de forma confiable | Backend Lead y Data Engineer |
| Revisar condiciones de uso, `robots.txt` y reutilización de información pública (Ley 1712/2014) | Product Lead |
| Confirmar país del centro de datos de Hostinger (transmisión internacional, Ley 1581/2012 art. 26) | Backend Lead |
| Verificar el régimen aplicable a una beta gratuita para empleados y contratistas del Congreso (p. ej. Ley 1952/2019) | Verificación jurídica (a pedido) |
| Borradores de términos, política de tratamiento, aviso de privacidad y autorización de WhatsApp | Claude prepara, Product Lead revisa |
| Recuperación de clave y exportación de notas mientras la cuenta esté activa | Product Lead, Backend y jurídico |
| Fijar el límite de solicitudes para accesos anónimos (RF-AUT-02) | Backend |
| Definir las constancias (función nueva) y su entrada en la beta | Product Lead |
| Elegir nombre comercial y registrar la marca | Product Lead |

## 4. Siguiente paso recomendado

El SRS v0.2 ya está emitido. Falta tu revisión y, en este orden:
1. Aprobar o corregir el SRS v0.2 (comentarios sobre el docx).
2. Decidir las preguntas abiertas OQ-14 a OQ-21 de la sección 7, en particular OQ-21 (si el impacto y la malla de 35 preguntas entran en la beta) y OQ-17 (qué se cobra).
3. Actualizar el SDLC y el DECISION-LOG, que siguen con 6 modelos de ML, Electron y PQRS (H-22).
4. Ejecutar OL-102 y decidir la infraestructura con el Backend Lead.

## 5. Datos de contexto para retomar

- **Normativa verificada en línea:** Ley 5/1992 art. 388 modificado por la Ley 186/1995 (UTL); Constitución art. 375 (actos legislativos) y art. 138 modificado por el Acto Legislativo 02 de 2023 (períodos: 20 jul–16 dic y 16 feb–20 jun). El texto consultado de la Ley 186/1995 señala un aparte inexequible sin identificarlo: verificar vigencia antes de citarlo en un documento formal.
- **Errores de la matriz de cumplimiento del SDLC** (H-03): la Ley 2191/2022 es de desconexión laboral; la transparencia es la Ley 1712/2014.
- **Ojo:** ante diferencias entre el SRS v0.2 y la malla v0.2, manda la malla; el SRS v0.1 ya no rige.
- **Archivos fuente:** los scripts que generan los Word (`content.js`/`content2.js` y `build.js`/`build2.js`) están en el espacio temporal de la sesión y pueden perderse; la fuente de edición es el Markdown del Proyecto, y para regenerar el Word hay que pedirlo.
- **Convención de lenguaje:** documentos en español, semáforo 🟢/🟡/🔴, tablas sobre listas, sin suponer alcance que el Product Lead no haya pedido.
