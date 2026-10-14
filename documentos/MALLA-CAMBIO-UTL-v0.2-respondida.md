# Malla de preguntas del cambio, con respuestas — Operador Legislativo

**Pivote a miembros de UTL, salida en noviembre y Anotador · Versión 0.2 (respuestas del Product Lead) · 7 de octubre de 2026**

Origen: MALLA-CAMBIO-UTL-v0.1 resuelta pregunta por pregunta. El SRS sigue en v0.1; las respuestas no se han aplicado.


## 1. Cómo queda el producto según tus respuestas

| Aspecto | Decisión |
| --- | --- |
| Usuarios y cliente | Miembros de UTL y congresistas, cada uno con su cuenta individual y un solo rol. Sin cliente institucional ni relación con las Corporaciones. Después: bancadas, gremios, ONG, periodistas, academia y directivos de entidades públicas. |
| Negocio | Suscripción por usuario. La beta de noviembre es gratuita, sin pasarela de pagos; el lanzamiento comercial es en febrero. Éxito: usuarios registrados y usuarios de pago. |
| Salida | Beta pública hacia mediados de noviembre, con los mismos 3 desarrolladores a dedicación mixta. |
| Plataformas | Web (también para celular) y móvil como web adaptada. Sin Electron y sin tiendas en la beta. |
| Módulos de la beta | Búsqueda y consulta, seguimiento y alertas (WhatsApp y correo), ficha técnica y brief (Word), Anotador, monitoreo de medios y modelos de ML, para proyectos de ley y actos legislativos. |
| Anotador | Notas privadas, cifradas por usuario (nadie del equipo las lee), de texto plano, con etiquetas, vista global y búsqueda, ancladas a proyecto, versión y artículo o hito. Con historial, borrado definitivo, sin uso por el ML y sin exportar al cerrar la cuenta. |
| Datos y cumplimiento | Scraping respetando `robots.txt` y términos de uso. Solo se perfilan proyectos, no personas. Datos de uso solo para operar. Datos legislativos públicos abiertos sin login. PQRS fuera de alcance. Antes de abrir: política de tratamiento, términos y condiciones, y prueba de seguridad. |


## 2. Contradicciones que resolvimos en la sesión

| Tema | Respuestas en conflicto | Cómo quedó |
| --- | --- | --- |
| Pasarela de pagos | NG-03: pasarela desde el primer día. PZ-03: no la marcaste para la beta. | Beta gratuita; la pasarela llega con el lanzamiento comercial. |
| Móvil en tiendas | US-03: distribución por tiendas. PZ-03: no la marcaste para la beta. | Móvil como web adaptada; las tiendas se aplazan. |
| Reporte mensual y UAT | LG-02: mantenerlos. NG-07 y NG-09: sin relación institucional e indicadores internos. | Se reformulan para uso interno (RNF-OPS-05 y RNF-OPS-06). |
| Auditoría y cifrado | RF-CMP-01 (auditoría inmutable) frente a AN-04 (cifrado por usuario) y AN-10 (borrado definitivo). | La auditoría guarda solo el evento con el proyecto, nunca el texto de la nota. |


## 3. Respuestas por dimensión

**Estado:** 🟢 respondida sin reparo; 🟡 respondida con reparo o con algo por verificar; 🔴 respondida, pero choca con otra decisión o con la capacidad del equipo. **Total: 46 preguntas (🟢 24, 🟡 19, 🔴 3).**


### A. Cliente y modelo de negocio

| ID | Pregunta | Respuesta | Nota del redactor | Estado |
| --- | --- | --- | --- | --- |
| NG-01 | ¿Quién paga? | Un miembro de la UTL o el congresista; ambas vías son posibles. | Pagador individual, no institucional (NG-04). | 🟢 |
| NG-02 | Gancho de la salida | Seguimiento con alertas, búsqueda y consulta, y ficha técnica con brief. | El Anotador no es gancho, pero va en la beta (PZ-03). | 🟢 |
| NG-03 | Modelo de ingresos | Suscripción por usuario. Pasarela de pagos sí; facturación electrónica no al inicio, por el umbral de 200 UVT. | El umbral de 200 UVT no está verificado: confirmar con contador o DIAN. La beta es gratuita (PZ-03), así que el cobro se aplaza. | 🟡 |
| NG-04 | Unidad de cuenta | El usuario; nada se comparte por defecto. | Coherente con suscripción por usuario y notas privadas. La tabla `usuario` no tiene organización ni rol. | 🟢 |
| NG-05 | Roles | Un solo rol de usuario. El congresista también es usuario, con su cuenta. | La administración interna del equipo queda fuera del modelo de usuarios. | 🟢 |
| NG-06 | Alcance inicial y ampliación | Ambas cámaras desde el inicio. Después: bancadas y partidos, gremios, ONG y fundaciones, periodistas y academia, y directivos de entidades públicas. | Directivos de entidades públicas reabre la venta al Estado en una etapa posterior. Litigantes no entran. | 🟢 |
| NG-07 | Relación con las Corporaciones | Ninguna por ahora. | Solo fuentes públicas; las APIs formales previstas para v2.0 quedan fuera. | 🟢 |
| NG-08 | Aislamiento entre cuentas | Requisito explícito, que se prueba antes de lanzar. | Nuevo requisito no funcional y criterio de aceptación de la beta. | 🟢 |
| NG-09 | Métrica de éxito y reporte | Usuarios registrados y usuarios de pago. Reporte solo interno. | Con beta gratuita, “usuarios de pago” no se medirá en noviembre. | 🟡 |


### B. Usuarios y usabilidad

| ID | Pregunta | Respuesta | Nota del redactor | Estado |
| --- | --- | --- | --- | --- |
| US-01 | Tareas del usuario | Preparar ponencias y proposiciones; seguir comisiones y plenarias; responder solicitudes del congresista; informes de noticias priorizadas y diseño de constancias. | Las constancias son una función nueva, sin definir y fuera del SRS. El control político no quedó como tarea. | 🟡 |
| US-02 | Levantamiento con usuarios | Entrevistas a miembros de UTL; hay más de 8 disponibles. | Reemplaza la reunión de OL-101 con las Corporaciones. | 🟢 |
| US-03 | Plataforma y contexto de uso | Web y móvil. Se trabaja desde la oficina, el celular en sesiones y el portátil. La instalación está restringida en los equipos del Congreso. | Electron (CON-05) deja de ser la vía de escritorio. Las tiendas se aplazaron en PZ-03. | 🟢 |
| US-04 | Canal de alertas | WhatsApp y correo. | Cierra la decisión pendiente del índice. Se mantiene CON-12 (plantillas y consentimiento). | 🟢 |
| US-05 | Eventos, frecuencia y silencio | Cambio de estado, ponencia radicada, citación u orden del día, votación, sanción presidencial, control automático de constitucionalidad y citación de control político al ejecutivo. Frecuencia a elección del usuario; horario de silencio configurable. | Control de constitucionalidad y control político exigen fuentes nuevas (Corte Constitucional y citaciones al ejecutivo): amplía la ingesta. | 🟡 |
| US-06 | Formatos de salida | Word (.docx) con la marca de la plataforma. | Sin PDF ni mensaje para reenviar. Las notas no van en la ficha (AN-07). | 🟢 |
| US-07 | Registro y verificación | Autorregistro sin verificar. | El producto no comprueba que el usuario sea miembro de una UTL; consistente con ampliar a otros usuarios (NG-06). | 🟢 |


### C. Anotador

| ID | Pregunta | Respuesta | Nota del redactor | Estado |
| --- | --- | --- | --- | --- |
| AN-01 | Objetos anotables | Proyectos de ley, actos legislativos, sesiones, debates de control político y notas libres sin proyecto. | Sesiones y debates son objetos nuevos en el modelo de datos. | 🟢 |
| AN-02 | Actos legislativos en el resto del sistema | Búsqueda, seguimiento y alertas, ficha y brief, y ML desde la primera salida. | Trámite propio (art. 375 CP) y modelos pensados para proyectos de ley. OL-102 aún no confirma la estructura de los portales. | 🟡 |
| AN-03 | Visibilidad de las notas | Solo quien la escribe. | Sin función de compartir. | 🟢 |
| AN-04 | Acceso de la plataforma a las notas | Nadie: cifrado por usuario. | La búsqueda solo puede hacerse en el dispositivo y falta definir la recuperación de la clave. | 🟡 |
| AN-05 | Formato y organización | Texto plano; etiquetas, vista global y búsqueda de texto completo. | Sin adjuntos. | 🟢 |
| AN-06 | Ancla de la nota | Proyecto, versión y artículo o hito. | Exige separar el articulado y versionar el texto: es lo más costoso para noviembre. | 🟡 |
| AN-07 | Relación con la ficha técnica | Las notas nunca van en la ficha. | El Anotador complementa la ficha solo en pantalla. | 🟢 |
| AN-08 | Historial, borrado y auditoría | Historial de ediciones y borrado definitivo. La auditoría guarda solo el evento con el proyecto, nunca el texto. | El registro revela qué proyectos anota cada usuario y conserva ID e IP tras cerrar la cuenta (H-20). | 🟡 |
| AN-09 | Sin conexión y conflictos | Requiere conexión. Gana la última edición. | La edición anterior queda en el historial. | 🟢 |
| AN-10 | Salida del usuario y titularidad | Las notas se borran sin exportar al cerrar la cuenta y son del usuario que las escribe. | Revisar el derecho de acceso (Ley 1581/2012): conviene permitir exportar mientras la cuenta esté activa. | 🟡 |
| AN-11 | “No limita los demás módulos” | Criterio de aceptación con dos reglas: ningún campo del Anotador es obligatorio para usar otro módulo y una falla del Anotador no interrumpe las demás funciones. | Nuevo requisito no funcional medible. | 🟢 |
| AN-12 | Uso de las notas por el ML | Prohibido entrenar modelos con ellas o mostrarlas a otros usuarios. | Coherente con el cifrado por usuario. | 🟢 |


### D. Plazo y salida a mercado

| ID | Pregunta | Respuesta | Nota del redactor | Estado |
| --- | --- | --- | --- | --- |
| PZ-01 | Fecha y tipo de salida | Beta pública hacia mediados de noviembre (unas 5,6 semanas desde hoy). | El lanzamiento comercial queda para febrero (PZ-08). | 🟢 |
| PZ-02 | Equipo y dedicación | Los mismos 3 desarrolladores, con dedicación mixta. | La dedicación mixta agrava H-14. | 🟡 |
| PZ-03 | Alcance de la beta | Entran búsqueda y consulta, seguimiento y alertas, ficha y brief, Anotador, monitoreo de medios y modelos de ML. Quedan fuera la pasarela de pagos (beta gratuita) y las tiendas (móvil como web adaptada). | Con 5,6 semanas y dedicación mixta, sigue siendo más de lo que cabe. Ver sección 6. | 🔴 |
| PZ-04 | Datos de entrenamiento del ML | No existen hoy; se probaría con la información de la relatoría de la Cámara y el Senado. | La relatoría no aporta artículos de medios ni etiquetas. Con DT-02 salen variables de personas del Modelo 2. | 🔴 |
| PZ-05 | Ingesta (OL-102) | La hacen juntos el Backend Lead y el Data Engineer. Premisa: los portales públicos son extraíbles de forma confiable. | Sin plan alterno y sin verificar (H-13): hasta ejecutar OL-102 es una hipótesis. | 🟡 |
| PZ-06 | Infraestructura | El servidor ya está contratado. La infraestructura de la beta queda por decidir con el Backend Lead. | Pendiente explícito (H-08, H-15, OQ-09). | 🟡 |
| PZ-07 | Cumplimiento para abrir la beta | Política de tratamiento y autorización, términos y condiciones, y prueba de seguridad. | Las copias de seguridad probadas quedan para después; con notas cifradas el riesgo de perderlas aumenta. | 🟡 |
| PZ-08 | Calendario legislativo | Beta en noviembre y lanzamiento comercial en febrero. | Primer período hasta el 16 de diciembre; el segundo empieza el 16 de febrero (art. 138 CP, Acto Legislativo 02 de 2023). | 🟢 |


### E. Datos y fuentes

| ID | Pregunta | Respuesta | Nota del redactor | Estado |
| --- | --- | --- | --- | --- |
| DT-01 | Scraping con uso comercial | Se mantiene, respetando `robots.txt` y los términos de uso. La revisión jurídica de condiciones y reutilización (Ley 1712/2014) queda a tu cargo. | Debe hacerse antes de la beta (P-03). | 🟡 |
| DT-02 | Perfilado de personas | Solo proyectos; no se perfila a personas. | Choca con el Modelo 2 (historial del autor, polaridad política) y con el sentimiento por congresista: hay que rediseñarlos (RF-CMP-07). | 🔴 |
| DT-03 | Lista de medios | Lista fija que defines tú, con origen y metodología documentados. |  | 🟢 |
| DT-04 | Datos de uso | Solo para operar el servicio. | Sin analítica de producto sobre el uso; la autorización debe decirlo. | 🟢 |
| DT-05 | Ubicación del servidor | Se aloja en Hostinger; no indicaste el país del centro de datos. | Falta confirmarlo para saber si hay transmisión internacional (Ley 1581/2012, art. 26). | 🟡 |


### F. Cumplimiento normativo

| ID | Pregunta | Respuesta | Nota del redactor | Estado |
| --- | --- | --- | --- | --- |
| LG-01 | Roles frente a los datos | Responsable del tratamiento de los datos de cuenta; proveedor de almacenamiento del contenido cifrado de las notas. | Cifrar no saca necesariamente de la figura de encargado: revisar al redactar la política de tratamiento. | 🟡 |
| LG-02 | Requisitos retirados o ajustados | Se retira PQRS (RF-CMP-03). RNF-OPS-05 y RNF-OPS-06 se reformulan para uso interno. Se mantienen los datos abiertos sin login para todos los datos legislativos públicos. | Falta fijar el límite de solicitudes para accesos anónimos (RF-AUT-02). | 🟡 |
| LG-03 | Documentos legales | Yo preparo los borradores y tú los revisas. Los términos incluyen una cláusula sobre uso por servidores públicos y contratistas del Estado. | Son condición para abrir la beta (PZ-07). | 🟢 |
| LG-04 | Beta gratuita y servidores públicos | Tu posición: la beta es iteración de producto, no un regalo del servicio. | Verificación normativa pendiente (Ley 1952/2019 u otro régimen). Los términos deben decir que es una beta de validación sin contraprestación. | 🟡 |
| LG-05 | Nombre y marca | Se busca otro nombre comercial y registro de marca. | Nombre por definir; afecta dominio y marca (OQ-13). | 🟡 |


## 4. Funciones y requisitos nuevos que surgieron

- **Diseño de constancias** (US-01): función nueva, sin definir; falta saber si entra en la beta.
- **Alertas de control de constitucionalidad, sanción presidencial y citaciones de control político al ejecutivo** (US-05): requieren fuentes nuevas de ingesta.
- **Notas ancladas a sesiones, debates de control político y notas libres** (AN-01), además de proyectos y actos legislativos.
- **Cifrado por usuario de las notas, con recuperación de clave** (AN-04): requisito de seguridad nuevo.
- **Aislamiento total entre cuentas** (NG-08): requisito no funcional con prueba previa a la beta.
- **Autorregistro sin verificación** (US-07) y **límite de solicitudes para accesos anónimos** (LG-02), hoy sin definir.
- **Salida en Word con marca de la plataforma** (US-06) y **historial de ediciones de notas** (AN-08).
- **Nuevo nombre comercial y registro de marca** (LG-05).


## 5. Pendientes con responsable

| Pendiente | Pregunta | Responsable |
| --- | --- | --- |
| Confirmar el umbral de 200 UVT para no facturar electrónicamente | NG-03 | Contador o DIAN |
| Definir infraestructura de la beta y dimensionamiento (anotación explícita) | PZ-06 | Backend Lead |
| Ejecutar OL-102 y confirmar que los portales son extraíbles de forma confiable | PZ-05, AN-02 | Backend Lead y Data Engineer |
| Revisar condiciones de uso, `robots.txt` y reutilización de información pública (Ley 1712/2014) | DT-01 | Tú, como abogado del proyecto |
| Confirmar el país del centro de datos de Hostinger y la transmisión internacional | DT-05 | Backend Lead |
| Verificar el régimen aplicable a una beta gratuita para empleados y contratistas del Congreso | LG-04 | Verificación jurídica; la hago cuando me lo pidas |
| Preparar borradores de términos, política de tratamiento, aviso de privacidad y autorización de WhatsApp | LG-03 | Yo preparo; tú revisas |
| Definir recuperación de clave y exportación de notas mientras la cuenta esté activa | AN-04, AN-10 | Product Lead, Backend y jurídico |
| Rediseñar el Modelo 2 y el sentimiento sin variables de personas | DT-02, PZ-04 | Data Engineer y Product Lead |
| Elegir el nombre comercial y registrar la marca | LG-05 | Product Lead |


## 6. Lectura del redactor

- **La beta de noviembre sigue sobredimensionada.** Quedaron dentro los 4 módulos, medios, ML, actos legislativos en todas las funciones y un Anotador cifrado con anclaje por artículo, para 3 desarrolladores a dedicación mixta en unas 5,6 semanas, con la ingesta aún sin verificar. Retiraste pagos y tiendas, y eso ayuda, pero no alcanza. Mi propuesta, para tu decisión y sin aplicarla: sacar de la beta el ML supervisado (no hay datos de entrenamiento, PZ-04) y el monitoreo de medios, simplificar el Anotador al anclaje por proyecto (AN-06) y limitar los actos legislativos a búsqueda y seguimiento (AN-02).
- **Perfilar solo proyectos obliga a rediseñar el ML.** El Modelo 2 usa historial del autor y polaridad política, y el módulo de medios mide sentimiento: ambos describen personas (DT-02). Hay que redefinir qué variables entran.
- **El cifrado por usuario tiene un costo operativo.** Si el usuario pierde su clave, pierde sus notas; la búsqueda solo funciona en su dispositivo; y las copias de seguridad quedaron fuera de las condiciones de la beta (PZ-07).
- **Datos legislativos abiertos y suscripción conviven mal si no se define qué se cobra.** Si la búsqueda y los datos públicos son gratis y sin login, el valor cobrable queda en alertas, ficha y brief, y Anotador. Conviene decirlo expresamente antes del lanzamiento de febrero.
- **Los directivos de entidades públicas como futuros usuarios** (NG-06) reabren la venta al Estado y el estatuto de contratación; no es un problema de la beta, pero sí del plan de ampliación.
- **La premisa de que los portales son extraíbles de forma confiable** (PZ-05) sostiene todo el cronograma. Si OL-102 la contradice, no hay plan alterno.


## 7. Siguiente paso

Con estas respuestas puedo emitir el SRS v0.2: reescribir alcance, partes interesadas y plazo; agregar los requisitos del Anotador y los nuevos de la sección 4; retirar o reformular los requisitos de PQRS, reporte mensual y UAT; y actualizar los hallazgos y preguntas abiertas afectados, con trazabilidad a cada respuesta. Antes, dime si quieres decidir el recorte de alcance de la sección 6, porque cambia qué requisitos entran en el SRS v0.2.

