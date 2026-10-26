# Condiciones de uso y de reutilización de las fuentes legislativas (Cámara, Senado, Gaceta)

**Fecha de consulta:** 26 de octubre de 2026 · **Elaborado por:** Claude (sesión de investigación), para el Product Lead · **Estado:** borrador de investigación para decisión. **No es un concepto jurídico ni habilita nada**: `OL_FUENTES_CONDICIONES_REGISTRADAS` sigue vacía y la exportación y la descarga de documentos siguen apagadas hasta que el Product Lead decida.

**Convención.** «**Verificado**» = lo leí en la fuente el 26-oct-2026 (con URL). «**Interpretación**» = mi lectura, que el Product Lead puede no compartir. «**No verificado**» = no pude comprobarlo.

---

## 0. Resumen para decidir (una página)

| Fuente | Valoración | Certeza | En una frase |
| --- | --- | --- | --- |
| **Cámara — datos estructurados de proyectos** (listado, estados, autores, fechas, objeto) | **Permitida con condiciones** | Media | La propia Cámara publica el conjunto «Proyectos de Ley» en datos.gov.co con licencia **CC BY-SA 4.0** (atribución + compartir igual). Pero los términos generales del sitio dicen otra cosa y no se concilian solos. |
| **Cámara — documentos** (PDF de publicación, Gacetas enlazadas) | **No concluyente** (inclina a «requiere autorización») | Media | Ninguna licencia abierta cubre los PDF; los términos del sitio prohíben reproducir y almacenar sin autorización escrita. |
| **Senado — `leyes.senado.gov.co`** (listado y detalle) | **No concluyente** | Media | Sin robots.txt, sin términos, solo «© Todos los derechos reservados». Existe un conjunto del Senado en datos.gov.co con CC BY-SA 4.0, pero está desactualizado (última actualización de filas: 7-dic-2023). |
| **Senado — `senado.gov.co`** (condiciones de uso, datos abiertos) | **No concluyente** | Media | Sus condiciones de uso prohíben reproducir, copiar, distribuir o transformar contenido sin autorización o permiso legal; los 5 «datos abiertos» del sitio no traen licencia. |
| **Gaceta del Congreso / Imprenta Nacional** (`svrpubindc.imprenta.gov.co`, `imprenta.gov.co`) | **No concluyente** | Baja-media | El visor de Gacetas no muestra términos; los términos de la Imprenta prohíben reproducir sin autorización. |
| **`congreso.gov.co`** | **Sin evaluar** | — | El sitio no respondió desde esta sesión (conexión rechazada). |

**Tres hallazgos que cambian la conversación:**

1. **Aunque la exportación y la descarga sigan apagadas, el raspado diario ya está en tensión con los términos de la Cámara.** Leídos al pie de la letra, prohíben «reproducción total o parcial … almacenamiento o acceso» por medios digitales sin autorización previa y escrita (sección 3.1 del PDF de condiciones). Lo único que permiten expresamente es descargar «para uso personal y no comercial». El SRS (DT-01: «scraping con uso comercial respetando robots.txt y términos») pide respetar los términos. Esto es independiente de lo que se decida sobre exportar o descargar.
2. **Hay una vía de licencia clara pero con costo: CC BY-SA 4.0** para los datos estructurados de proyectos de ley de la Cámara (y, desactualizado, del Senado). Permite uso comercial, exige atribución y obliga a licenciar igual lo que se comparta como material adaptado. Una exportación de nuestros datos podría quedar bajo esa misma licencia.
3. **El interruptor técnico no distingue exportación de descarga.** `descargaHabilitada(corporacion)` y la exportación usan la misma lista (`servidor/rutas_v1.mjs:88` y `:120`, leído de pasada). Poner «camara» en la variable abriría las dos cosas. Si el Product Lead quiere abrir la exportación de metadatos y mantener cerrada la descarga de documentos, hace falta un cambio de código (no lo toqué).

---

## 1. Lo que se encontró, por fuente

### 1.1 Cámara de Representantes (`www.camara.gov.co`)

| # | URL consultada | Qué se encontró (verificado, resumido) | Acceso automatizado | Reutilización / redistribución | Licencia |
| --- | --- | --- | --- | --- | --- |
| C1 | `https://www.camara.gov.co/robots.txt` | Un solo grupo `User-agent: *`: `Disallow: /wp-admin/` y `Allow: /wp-admin/admin-ajax.php`; un `Sitemap`. Sin `Crawl-delay`. | **Permitido** (el endpoint AJAX queda expresamente permitido) | — | — |
| C2 | `https://www.camara.gov.co/wp-content/uploads/2025/07/Politicas-de-Privacidad-y-Condiciones-de-Uso-1.pdf` (idéntico, hash SHA-256 `023df110…7000b`, al enlazado desde el pie en `intranet.camara.gov.co/…/Politicas-de-Privacidad-y-Condiciones-de-Uso.pdf`). 6 páginas, «Políticas de Privacidad y Condiciones de Uso». Leí el texto completo extraído. Metadatos del PDF: creado el 16-nov-2017; se publicó en la ruta `2025/07`. No trae fecha ni versión en el texto. | El texto **no menciona** robots, bots, scraping ni APIs. Sí prohíbe, sin autorización previa y escrita, la «reproducción total o parcial, … almacenamiento o acceso» por medios digitales (sec. 3.1), y exige no interferir con la plataforma ni el funcionamiento normal (sec. 3.1). | **Restringida:** el contenido del sitio es de la Cámara; se permite descargar «para uso personal y no comercial» con mención de la propiedad (sec. 3.1). Prohíbe usar los contenidos para publicidad. Dice que la Cámara no busca lucro con sus contenidos y que no garantiza exactitud, actualización ni disponibilidad (secs. 1, 3.3). Define «derechos de propiedad intelectual» para incluir expresamente **bases de datos**. | Ninguna |
| C3 | `https://www.camara.gov.co/politicas-de-seguridad-de-la-informacion-y-proteccion-de-datos-personales/` | Página de listados de documentos: manual de seguridad, Resolución 1405 de 2019, política de datos personales, aviso de privacidad, manual de tratamiento v1.0 (jul-2020), más los términos del sitio. No trata reutilización ni acceso automatizado. | No dice | No dice | — |
| C4 | `https://www.camara.gov.co/transparencia/datos-abiertos/` y `…/seccion-de-datos-abiertos/` | Sección de datos abiertos con 7 grupos (Representantes, instrumentos de gestión, asistencia a plenarias y comisiones, UTL, ejecución presupuestal, matriz de participación), en XLSX/XLS y enlaces a datos.gov.co. **No lista proyectos de ley en esta sección** y no nombra una licencia; cita la definición de datos abiertos de la Ley 1712. | — | La definición citada habla de datos reutilizables sin restricciones | No nombrada en la página |
| C5 | `https://www.camara.gov.co/wp-content/uploads/2025/06/POLITICA-DE-DATOS-ABIERTOS-CAMARA-DE-REPRESENTANTES-V1.0-JUNIO-DE-2020-1.pdf` (18 pp., código E-1DE-PL001, v1.0, 06-2020; Resolución 940 de 2020 la adopta — **esa resolución es un escaneo de 2 páginas sin texto extraíble; no la leí**) | Adopta la guía de MinTIC. Proclama el principio «gratuitos y bajo licencia abierta». Pone como ejemplo de datos prioritarios a abrir los **proyectos de ley (aprobados y no aprobados) y sus votaciones**. Manda publicar en datos.gov.co y en CSV/JSON/XML. **No nombra una licencia concreta.** | — | Orienta a reutilización sin restricciones | «Licencia abierta» sin especificar |
| C6 | `https://www.datos.gov.co/api/views/kcxp-nxum.json` (metadatos del conjunto **«Proyectos de Ley»**, `https://www.datos.gov.co/d/kcxp-nxum`) | Titular/atribución: «Cámara de Representantes, Bogotá D.C.». 6.606 filas; creado 2017-03-16; filas actualizadas 2026-09-17. 16 columnas (n.º Cámara/Senado, fechas, proyecto, título, objeto, observaciones, tipo, autores, estado, origen, comisión, legislatura, enlace). | Es un conjunto abierto publicado por la entidad | Reutilización con atribución y compartir igual | **`CC_40_BY_SA`: Creative Commons Atribución-CompartirIgual 4.0 Internacional** |
| C7 | `https://www.datos.gov.co/api/views/48i3-vuny.json` («Asistencia … sesiones plenarias») y catálogo de datos.gov.co | Misma licencia y mismo titular. El catálogo muestra también «Vista Proyectos de Ley» (`xs56-s7w6`), «Representantes» (`5pt5-nxdp`) y «Integrantes de UTL» (`7w3p-s9ve`), todos CC BY-SA 4.0 | — | Ídem | CC BY-SA 4.0 |
| C8 | `https://www.camara.gov.co/proyectos-de-ley/` | La página de búsqueda no trae aviso de licencia ni de reutilización junto a los resultados; sí un control «Descargar Listado». | — | Sin aviso | — |

### 1.2 Senado de la República

| # | URL consultada | Qué se encontró | Acceso automatizado | Reutilización / redistribución | Licencia |
| --- | --- | --- | --- | --- | --- |
| S1 | `https://leyes.senado.gov.co/robots.txt` | **404** (no existe). | Sin reglas declaradas | — | — |
| S2 | `https://leyes.senado.gov.co/` y `…/js/app.js` | Página estática. Único aviso legal: pie «© Senado de la República de Colombia. Todos los derechos reservados.» Sin enlaces a términos, privacidad ni licencia. `app.js` no contiene avisos de licencia, condiciones de la API ni límites de tasa (llama a `api/search_*.php` y `api/get_detalle_*.php`). | No dice | «Todos los derechos reservados», sin más | Ninguna |
| S3 | `https://www.senado.gov.co/robots.txt` | Un grupo `User-agent: *` con 14 `Disallow` (rutas técnicas de Joomla: `/administrator/`, `/bin/`, `/cache/`, `/cli/`, `/components/`, `/includes/`, `/installation/`, `/language/`, `/layouts/`, `/libraries/`, `/logs/`, `/modules/`, `/plugins/`, `/tmp/`). Sin `Allow`, `Crawl-delay` ni `Sitemap`. | **Permitido** fuera de esas rutas | — | — |
| S4 | `https://www.senado.gov.co/index.php/component/sppagebuilder/?view=page&id=243&Itemid=0` («Términos, Condiciones de uso y Aviso Legal») | **Lectura mediada** (la página se resumió con una herramienta; no vi el texto crudo). Sin fecha. Acceso libre y gratuito; contenido informativo sin garantía de exactitud. Entre las conductas prohibidas: agotar recursos de cómputo de modo que se bloquee a otros usuarios; **extraer información de áreas restringidas**; y **reproducir, copiar, distribuir, comunicar públicamente, transformar o modificar contenidos sin autorización del titular o permiso legal**. Declara protegidas por la Ley 23 de 1982 y la Decisión Andina 351 las páginas, su diseño y su presentación gráfica. **No menciona** robots, scraping, uso comercial ni licencias abiertas. Se reserva modificar los términos sin aviso. | No lo menciona expresamente | Restringida (autorización o permiso legal) | Ninguna |
| S5 | `https://www.senado.gov.co/index.php/transparencia/datos-abiertos/documentos` | Lista 5 hojas de cálculo (Directorio Legislativo, Mesas Directivas, transmisiones de comisiones jul-2020/may-2021, **proyectos de ley legislatura 2017-2018**, debates de control político 2015-2016). **Sin licencia ni términos**; remite a `datos.gov.co/browse?q=senado`. `…/analitica` solo trae 4 títulos de tableros, sin licencia. | — | Sin condiciones declaradas | Ninguna en el sitio |
| S6 | `https://www.datos.gov.co/api/views/feim-cysj.json` («Proyectos de ley del Senado de la República», `https://www.datos.gov.co/d/feim-cysj`) | Atribución «Senado de la República, Bogotá D.C.». 2.274 filas; **filas actualizadas por última vez 2023-12-07**; metadatos modificados 2026-05-18. Siete columnas (n.º Senado/Cámara, título, autor, fecha de presentación, comisión, estado). | Conjunto abierto publicado por la entidad | Con atribución y compartir igual | **CC BY-SA 4.0** |

### 1.3 Gaceta del Congreso e Imprenta Nacional

| # | URL consultada | Qué se encontró | Acceso automatizado | Reutilización / redistribución | Licencia |
| --- | --- | --- | --- | --- | --- |
| G1 | `https://senado.gov.co/index.php/el-senado/area-legislativa/gaceta-del-congreso` | Página del Senado que enlaza la consulta de la Gaceta a `http://svrpubindc.imprenta.gov.co/senado/`. No declara quién publica ni términos de reutilización. | No dice | No dice | — |
| G2 | `http://svrpubindc.imprenta.gov.co/senado/` y `…/robots.txt` | Listado de Gacetas (31.902 registros en la captura), filtrable por corporación y fecha. Sin avisos legales ni términos. **robots.txt: 404.** Pie: dirección y correo de correspondencia de la Imprenta. | Sin reglas declaradas | Sin condiciones declaradas | Ninguna |
| G3 | `https://www.imprenta.gov.co/términos-y-condiciones` (act. oct-2024) y `https://www.imprenta.gov.co/robots.txt` | **Lectura mediada y truncada.** Los contenidos del sitio son de la Imprenta o de terceros autorizados; se prohíbe reproducir, distribuir o modificar sin autorización previa. No mencionan la Gaceta, bots ni licencias. robots.txt del sitio institucional: permite todo salvo parámetros `?lightbox=` y bloquea a PetalBot; pide 10 s de espera a dotbot y AhrefsBot (no a otros). | Permitido (sitio institucional) | Restringida sin autorización | Ninguna |

### 1.4 `congreso.gov.co`

`https://www.congreso.gov.co/` y su `robots.txt`: **conexión rechazada** desde la herramienta de lectura y navegación denegada/fallida en el navegador integrado. **No verificado.** Una búsqueda web no localizó sus términos. Queda pendiente consultarlo desde la red del Product Lead.

---

## 2. Qué permite el robots.txt de cada host (verificado el 26-oct-2026)

| Host | robots.txt | Qué significa para el raspador |
| --- | --- | --- |
| `www.camara.gov.co` | `Disallow: /wp-admin/`; `Allow: /wp-admin/admin-ajax.php`; sin `Crawl-delay` | Permite el endpoint AJAX (`POST …/wp-admin/admin-ajax.php`) y las fichas (`/<slug>/`) y `/proyectos-de-ley/`. No fija pausa; la de 3 s de OL-102 es cortesía propia. |
| `leyes.senado.gov.co` | 404 | Sin reglas. **Interpretación (RFC 9309, de memoria, no consultado hoy):** la ausencia del archivo se trata como «sin restricciones de rastreo». No equivale a autorización. |
| `www.senado.gov.co` | 14 `Disallow` técnicos de Joomla | No afecta a `/index.php/documentos/…` ni a las páginas de transparencia. |
| `svrpubindc.imprenta.gov.co` | 404 | Sin reglas. |
| `www.imprenta.gov.co` | Todo permitido salvo `?lightbox=`; PetalBot bloqueado | No afecta a la consulta de Gacetas. |
| `www.congreso.gov.co` | **No verificado** | — |

Nota: un robots.txt regula el rastreo, **no** concede derechos de reutilización. Es una señal técnica, no una licencia.

---

## 3. Valoración por fuente

Escala: «reutilización claramente permitida» · «permitida con condiciones» · «no concluyente» · «prohibida». Nada alcanza «claramente permitida» y nada está «prohibida» de forma expresa para datos públicos; la lectura literal de la Cámara (C2) se acerca a «prohibida» para el contenido del sitio, pero choca con su propia licencia abierta (C6).

### 3.1 Cámara — datos estructurados de proyectos → **permitida con condiciones** (certeza media)

- **Verificado:** (a) la Cámara es sujeto obligado de la Ley 1712 (art. 5 incluye todas las ramas del poder público); (b) su política de datos abiertos de 2020 pone los proyectos de ley y sus votaciones entre los datos prioritarios; (c) ella misma publica «Proyectos de Ley» en datos.gov.co con CC BY-SA 4.0, con campos casi idénticos a los del endpoint que lee el raspador (n.º, título, objeto, autores, estado, origen, comisión, legislatura, enlace). El conjunto no es una copia diaria: sus filas se actualizaron por última vez el 17-sep-2026.
- **Interpretación a favor:** el conjunto abierto expresa la intención de la entidad de que esos datos se reutilicen, incluso con fines comerciales (CC BY-SA no los excluye) y con condiciones claras.
- **Interpretación en contra / por qué no es «claramente permitida»:** (i) la licencia está en la ficha del conjunto de datos.gov.co, **no** en el portal ni en el endpoint que leemos; (ii) los términos generales del sitio prohíben almacenar y reproducir sin autorización escrita y limitan lo descargable a «uso personal y no comercial»; (iii) no hay norma que diga cuál prevalece. Mi lectura es que la licencia específica del conjunto prevalece sobre una cláusula general para esos datos, pero **es una lectura, no un dato**.
- **Condiciones que implica:** atribución a la Cámara y enlace a la licencia; indicar si se modificaron los datos; **compartir igual** lo que se comparta como adaptación; no añadir restricciones adicionales ni medidas técnicas que limiten lo concedido (secciones 3(a) y 3(b) de la licencia, leída en `creativecommons.org/licenses/by-sa/4.0/legalcode.es`).

### 3.2 Cámara — documentos (PDF) → **no concluyente** (certeza media)

Ninguna licencia abierta cubre los PDF; los términos del sitio prohíben reproducir y almacenar sin autorización escrita. El conjunto CC BY-SA 4.0 contiene metadatos y un enlace (`link_del_proyecto`), no los documentos. Que el SRS guarde solo URL, hash y texto extraído (DN-2) reduce el volumen de lo copiado, pero el texto extraído sigue siendo una reproducción (ver dudas J-5 y J-6).

### 3.3 Senado — `leyes.senado.gov.co` → **no concluyente** (certeza media)

No hay términos ni licencia en el portal ni en el JS; solo «Todos los derechos reservados». No hay robots.txt. Hay un conjunto del Senado con CC BY-SA 4.0 en datos.gov.co con los mismos campos del listado, pero cubre hasta ~2023 y no es lo que el raspador lee. Los términos del dominio vecino `senado.gov.co` (S4) son restrictivos para reproducir contenido y es razonable que el Senado los invoque. Para una decisión «registrar» faltaría una confirmación de la entidad.

### 3.4 Senado — `senado.gov.co` → **no concluyente** (certeza media)

Condiciones de uso restrictivas (reproducción/distribución/transformación solo con autorización o permiso legal) y datos abiertos sin licencia. Lectura mediada: el Product Lead debe leer el texto original antes de apoyarse en esta fila.

### 3.5 Gaceta / Imprenta → **no concluyente** (certeza baja-media)

El visor no declara nada; los términos del sitio institucional prohíben reproducir sin autorización, pero no mencionan la Gaceta. La Gaceta es un instrumento oficial de publicidad de actos del Congreso (ver J-4). Dos cuestiones jurídicas distintas: el acceso técnico (sin robots) y el derecho de reproducción sobre cada documento.

### 3.6 `congreso.gov.co` → sin evaluar.

---

## 4. Normativa (lo que leí y lo que no)

**Método:** los textos de normas se leyeron con una herramienta que resume páginas (gestores normativos de la Alcaldía de Bogotá y del MinTIC), no en el original oficial. **Verifique los artículos citados antes de citarlos en un documento externo.** Los números de artículo corregidos por la propia lectura (p. ej., que la exclusión de ideas está en el art. 7 de la Decisión 351, no en el 8) muestran que la memoria no basta.

| Norma | Qué dice (lectura del 26-oct-2026) | Qué implica (interpretación) |
| --- | --- | --- |
| **Ley 1712 de 2014** (`alcaldiabogota.gov.co/sisjur/…Norma1.jsp?i=56882`) | Art. 2: máxima publicidad (toda información en poder de un sujeto obligado es pública, salvo limitación legal). Art. 5: sujetos obligados incluyen todas las ramas, luego la Legislativa; los particulares usuarios no lo son. Art. 6 lit. j: **datos abiertos** = datos primarios, en formatos estándar e interoperables, a disposición de cualquier ciudadano sin restricciones para que terceros los reutilicen. Arts. 18, 19, 20: información clasificada/reservada, con índice. | Respalda que los datos públicos de trámite sean reutilizables, pero **no convierte automáticamente en datos abiertos todo lo publicado**: depende de que la entidad los haya puesto como tales (con licencia). No encontré aquí una regla sobre derechos de autor de lo publicado. |
| **Decreto 103 de 2015** (`normograma.mintic.gov.co/…decreto_0103_2015.htm`) | Art. 11: MinTIC fija las condiciones técnicas para publicar datos abiertos, en el Portal de Datos Abiertos. Arts. 38 y 40: registro de activos e índice de reservada en hoja de cálculo y en ese portal. **No hallé artículos sobre licencias ni reutilización.** La página advierte que varios artículos se compilaron en el Decreto 1081 de 2015 (**no lo revisé**). | La reglamentación no resuelve por sí sola la licencia. |
| **Resolución MinTIC 1519 de 2020, Anexo 4** («Requisitos mínimos de datos abiertos», dic-2020; copia en `ticsinbarreras.mintic.gov.co/791/articles-193440_documento_0001.pdf`, leída completa, 5 pp.) | Los sujetos obligados deben tener sección de datos abiertos y federarla con datos.gov.co; **deben aprobar y publicar la licencia de datos abiertos** que fije el alcance de uso por terceros; se sugiere que la licencia reconozca la autoría de la entidad y la exonere de responsabilidad por el uso. | La Cámara y el Senado **deberían** tener una licencia publicada. La Cámara la tiene en datos.gov.co (CC BY-SA 4.0); en su sitio no la enuncia. No verifiqué si la Resolución 1519 sigue vigente sin modificaciones. |
| **Ley 1581 de 2012** (`alcaldiabogota.gov.co/sisjur/…Norma1.jsp?i=49981`) | Art. 2: aplica a datos personales en bases de datos de entidades públicas o privadas. Art. 3: dato personal = información vinculada o vinculable a personas naturales determinadas o determinables. Art. 4: principios (finalidad, circulación restringida, acceso limitado…). Art. 10: **no se requiere autorización para datos de naturaleza pública**. Art. 17: deberes del responsable. | Los nombres de congresistas y autores en proyectos son datos personales; que sean públicos exime de autorización, **no** de principios ni de deberes de responsable (finalidad, seguridad, atención de titulares). Coherente con RF-CMP-04/05/12. |
| **Decreto 1377 de 2013** (compilado en el Decreto 1074 de 2015; `normograma.mintic.gov.co/…decreto_1377_2013.htm`) | Art. 3, num. 2: dato público = el que no es semiprivado, privado ni sensible; incluye, entre otros, la calidad de servidor público y datos en gacetas y sentencias ejecutoriadas. Art. 5, par. 2: datos en fuentes de acceso público pueden tratarse si son públicos por naturaleza. | Respalda tratar nombre y cargo de congresistas y autores como dato público. No cubre datos sensibles ni perfilamiento. |
| **Ley 23 de 1982** (`alcaldiabogota.gov.co/sisjur/…Norma1.jsp?i=3431`; la lectura solo cubrió hasta ~el art. 169) | Art. 2: obras protegidas, sin importar la forma. Art. 6: no se protegen ideas, solo su forma. Art. 12: el autor autoriza o prohíbe reproducir, comunicar y transformar. Art. 31: cita permitida con autor y título. **Art. 41: todos pueden reproducir la Constitución, las leyes, los decretos, ordenanzas, acuerdos, reglamentos, otros actos administrativos y decisiones judiciales**, ajustándose a la edición oficial. Art. 42: reproducción permitida cuando lo requiera un órgano legislativo o administrativo. Art. 91: obras de empleados o funcionarios públicos en cumplimiento de funciones pertenecen a la entidad (derechos morales aparte). | El art. 41 cubre normas y actos oficiales ya expedidos; **no menciona expresamente proyectos de ley, ponencias ni Gacetas**. Si esos textos están protegidos y de quién son es una cuestión abierta (J-3, J-4). |
| **Decisión Andina 351 de 1993** (`normograma.mintic.gov.co/…decision_comisioncandina_dec351.htm`) | Art. 7: solo se protege la forma de expresión, no las ideas. Art. 8: presunción de autoría. Art. 13: derecho exclusivo de reproducir. Art. 21: las excepciones deben ser casos que no afecten la explotación normal. Art. 22: usos libres (cita, fines educativos o judiciales, etc.). **Art. 28: las bases de datos se protegen si la selección o disposición es una creación intelectual; no protege los datos compilados.** Art. 10: titularidad de obras por encargo o relación laboral según la ley nacional. No hay artículo sobre textos oficiales. | Los datos aislados (número, estado, fecha) no son obra protegida; una base de datos original sí podría serlo en su estructura. El derecho *sui generis* sobre bases de datos que menciona la licencia CC no sé si existe en Colombia (**no verificado**). |
| **CC BY-SA 4.0** (`creativecommons.org/licenses/by-sa/4.0/legalcode.es`) | Licencia mundial, gratuita, no exclusiva, irrevocable; sin restricción de uso comercial. Atribución, aviso de licencia, indicación de cambios. **CompartirIgual:** lo que se comparta como material adaptado debe licenciarse con la misma licencia o una compatible, sin términos adicionales ni medidas técnicas restrictivas. Sección 4: tratamiento de bases de datos. Sección 5: sin garantías. | Una exportación de datos derivados de un conjunto CC BY-SA probablemente debe salir bajo CC BY-SA (J-7). |

---

## 5. Texto propuesto (no definitivo) para registrar las condiciones por fuente

Se propone registrar **una ficha por fuente y por tipo de dato**. La variable `OL_FUENTES_CONDICIONES_REGISTRADAS` es hoy un conjunto de nombres de corporación (`camara`, `senado`) que habilita **a la vez** exportación y descarga; las fichas de abajo son lo que el Product Lead tendría que dar por «registrado» antes de añadir un nombre (ver D-4). Todo entre corchetes lo completa el Product Lead.

### Ficha A — Cámara de Representantes · datos estructurados de proyectos de ley (solo si se acepta la vía CC BY-SA)

> **Fuente:** Cámara de Representantes de Colombia — portal `www.camara.gov.co` (listado de proyectos de ley y fichas) y conjunto «Proyectos de Ley» de datos.gov.co (`kcxp-nxum`).
> **Condiciones registradas el [fecha] por [Product Lead]:** los datos estructurados de proyectos de ley (número, título, objeto, autores, estado, origen, comisión, legislatura, fechas y enlace) se reutilizan bajo los términos de la licencia **Creative Commons Atribución-CompartirIgual 4.0 Internacional** con que la Cámara publica el conjunto «Proyectos de Ley» en datos.gov.co.
> **Atribución exigida en la plataforma y en toda exportación:** «Datos: Cámara de Representantes de Colombia (www.camara.gov.co), licencia CC BY-SA 4.0. Consultados el [fecha]. [Indicación de que fueron normalizados / combinados con otras fuentes por Operador Legislativo]».
> **Alcance:** solo los campos que la Cámara publica; las clasificaciones, resúmenes y demás elementos añadidos por Operador Legislativo se identifican aparte y no se presentan como datos de la Cámara.
> **Excluye:** documentos (PDF y texto de las publicaciones) y contenidos de otras secciones del sitio.
> **Reservas:** la Cámara no garantiza la exactitud ni la actualización de lo publicado; el acceso automatizado se hace conforme al robots.txt, con identificación del agente, pausas y sin sobrecargar el servicio. Existe una cláusula general de los términos del sitio que restringe reproducir y almacenar sin autorización escrita; la plataforma se apoya en la licencia específica del conjunto [y en la confirmación de la entidad, si se obtiene].

### Ficha B — Cámara de Representantes · documentos (no registrar por ahora)

> **Estado: sin condiciones registradas.** No se descarga ni se redistribuye el archivo. Se conserva únicamente el enlace a la fuente. [Si en el futuro hay autorización escrita de la Cámara o criterio jurídico favorable sobre los documentos, transcribir aquí su alcance, fecha y firmante.]

### Ficha C — Senado de la República · datos estructurados (`leyes.senado.gov.co`) (no registrar hasta confirmar)

> **Estado: sin condiciones registradas.** El portal no publica términos, licencia ni robots.txt. Existe un conjunto del Senado en datos.gov.co con CC BY-SA 4.0 (`feim-cysj`), actualizado por última vez en 2023. [Si el Senado confirma por escrito que los datos del portal de leyes se rigen por esa licencia, o fija otra, transcribir aquí su texto, alcance y fecha, y usar la misma plantilla de atribución de la Ficha A con «Senado de la República (leyes.senado.gov.co)».]

### Ficha D — Gaceta del Congreso / Imprenta Nacional (no registrar por ahora)

> **Estado: sin condiciones registradas.** La plataforma enlaza a la Gaceta en la Imprenta Nacional; no la copia ni la redistribuye. [Transcribir aquí cualquier autorización o criterio jurídico obtenido.]

### Aviso opcional para el pie y las exportaciones

> «Los datos de proyectos de ley provienen de los portales oficiales de la Cámara de Representantes y del Senado de la República. Cada fuente conserva sus condiciones de uso; consúltelas antes de reutilizar. Operador Legislativo no es una entidad pública y no garantiza la exactitud ni la actualización de los datos.»

---

## 6. Dudas jurídicas para resolver con un abogado

| ID | Duda | Por qué importa |
| --- | --- | --- |
| **J-1** | Los términos de la Cámara prohíben «almacenamiento o acceso» por medios digitales sin autorización escrita. ¿Obliga esa cláusula a un tercero que lee un endpoint público con un agente identificado? ¿Es oponible, sobre todo siendo un contenido sujeto a la Ley 1712? ¿Vale la pena pedir autorización escrita antes del 2-nov? | Afecta la operación ya en marcha, no solo la exportación. |
| **J-2** | La licencia CC BY-SA 4.0 está en la ficha del conjunto de datos.gov.co. ¿Se extiende a los mismos datos obtenidos desde el portal o el endpoint de la Cámara? ¿Prevalece sobre la cláusula general de los términos del sitio? | Es el fundamento de la Ficha A. |
| **J-3** | Autoría y titularidad de los proyectos de ley, exposiciones de motivos y ponencias: ¿de los congresistas, del Congreso (Ley 23, art. 91, que habla de empleados y funcionarios públicos), o actos oficiales cuya reproducción es libre (art. 41)? ¿Importa que el art. 41 nombre las leyes y actos, no los proyectos? | Define si el texto extraído de documentos puede mostrarse o exportarse. |
| **J-4** | Estatus de las Gacetas del Congreso (publicación oficial de actos y trámite) frente al derecho de autor y los términos de la Imprenta. | Documentos de ambas corporaciones se enlazan a ellas. |
| **J-5** | ¿Guardar el texto extraído de un PDF (DN-2) y mostrarlo, aunque no se guarde el archivo, es reproducción que exige autorización? ¿Y un extracto o resumen automático? | La decisión de arquitectura DN-2 no resuelve el derecho. |
| **J-6** | ¿La descarga de documentos «desde nuestro repositorio» (RF-CON-06) es redistribución, mientras que un enlace a la fuente no lo es? | Distinción entre enlazar y copiar. |
| **J-7** | CompartirIgual: ¿una exportación de la plataforma que combina datos de la Cámara con campos propios es «material adaptado»? ¿Obliga a licenciar toda la exportación bajo CC BY-SA, o solo la parte tomada de la fuente? ¿Cómo convive con una futura suscripción (H-25) y con RF-CMP-09? | Define qué se puede cobrar y qué debe ser libre. |
| **J-8** | ¿Existe en Colombia un derecho *sui generis* sobre bases de datos fuera del art. 28 de la Decisión 351 (que protege la selección o disposición, no los datos)? ¿Una captura sistemática de una base de datos podría ser un acto ilícito aunque cada dato sea público? | No lo verifiqué. |
| **J-9** | Ley 1581: la plataforma almacena nombres de congresistas, ministros y autores. ¿Es «responsable»? ¿Debe inscribir la base en el Registro Nacional de Bases de Datos? ¿Qué finalidad declarar? ¿Hay límites a exportar nombres en bloque aunque sean públicos (principios de finalidad y circulación restringida)? | La exportación pone los nombres en circulación a terceros. |
| **J-10** | El Senado: ¿valen los términos de `senado.gov.co` para `leyes.senado.gov.co`? ¿Cuál es el efecto de «Todos los derechos reservados» sobre datos públicos de trámite? | El portal de leyes no tiene términos propios. |
| **J-11** | Silencio y buena fe: ¿una solicitud de confirmación a las entidades, sin respuesta (o con respuesta genérica), mejora o empeora la posición? ¿El plazo y la vía (derecho de petición, Ley 1755 de 2015, no verificada aquí) son los adecuados? | Define si conviene preguntar. |
| **J-12** | Efecto de la Resolución 1519 de 2020 (obligación de aprobar y publicar la licencia) sobre las entidades que no la publican en su portal: ¿la ausencia se interpreta a favor del reutilizador? | Podría respaldar la reutilización cuando falta licencia, pero es una tesis. |

---

## 7. Decisiones que necesita el Product Lead

| ID | Decisión | Opciones | Mi recomendación (no la tomo yo) |
| --- | --- | --- | --- |
| **D-1** | **Postura de apertura el 2-nov** | (a) abrir con exportación y descarga apagadas, para las dos fuentes; (b) habilitar solo la exportación de metadatos de la Cámara bajo CC BY-SA; (c) habilitar fuente por fuente según avance la confirmación | **(a) como base del 2-nov** y (c) como camino. Hoy ninguna fuente llega a «claramente permitida»; mantener apagado es lo único que no depende de J-1 a J-9. |
| **D-2** | **Pedir confirmación escrita a las entidades** (Cámara, Senado, Imprenta) antes o después de abrir | Enviar solicitud (borrador en el anexo); abrir primero y preguntar después; no preguntar | Enviar antes del 2-nov, con la decisión sobre J-11 tomada. Cada respuesta escrita convierte un «no concluyente» en algo registrable. |
| **D-3** | **¿Aceptar CC BY-SA como régimen de la exportación de datos de fuente?** | Sí (exportar campos de fuente con atribución, bajo CC BY-SA, y mantener los datos propios en otra capa); no (no exportar datos de la Cámara hasta una licencia sin CompartirIgual) | Decidir con J-7 resuelto. Si es «sí», revisar la coherencia con H-25 (suscripción) y RF-CMP-09. |
| **D-4** | **Separar exportación y descarga en el código** | Hoy un solo interruptor por corporación (`rutas_v1.mjs:88` y `:120`); separar (dos listas) o mantener | Si se elige D-1(b), separar antes de poner «camara» en la variable; si no, no tocar. Es un cambio de backend: lo gestiona esa sesión, no esta. |
| **D-5** | **El raspado diario frente a los términos de la Cámara (hallazgo 1)** | Aceptar el riesgo mientras se pide autorización; pedir autorización y esperar; sustituir temporalmente la Cámara por el conjunto de datos.gov.co (se actualiza con retraso: 17-sep-2026) | Aceptar documentadamente mientras se envía D-2; el cambio de fuente no sirve para estados diarios. |
| **D-6** | **Atribución visible** | Aviso en el pie y en cada exportación (texto sugerido en la sección 5) | Sí, con independencia de lo demás. Cumple la atribución si se opta por CC BY-SA y es honesto en cualquier caso. |
| **D-7** | **Documentos (RF-CON-06)** | Mantener apagados indefinidamente y enlazar a la fuente; pedir autorización específica; esperar criterio sobre J-3 a J-6 | Mantener apagados y enlazar a la fuente en la beta. |

---

## 8. Alcance y límites de esta investigación

- **Solicitudes:** solo `GET`, de páginas públicas, con pausas; unas 45 solicitudes en total entre portales, gestores normativos y datos.gov.co (incluidas sus APIs públicas de metadatos y del catálogo). Ningún `POST` a los portales. No ejecuté el raspador. Descargué 5 PDF públicos pequeños (0,4-1,5 MB; términos de la Cámara, política de datos abiertos, cartilla, resolución 940, anexo de MinTIC), guardados fuera del repo, sin redistribuirlos.
- **Lectura mediada:** salvo los PDF de la Cámara y del anexo de MinTIC, que extraje y leí completos, las demás páginas se leyeron con una herramienta que resume. Las conclusiones sobre **S4 (Senado, condiciones de uso)** y **G3 (Imprenta)** son las más frágiles; conviene leer esos textos en el navegador.
- **No verificado:** `congreso.gov.co`; Resolución 940 de 2020 (escaneo); Decreto 1081 de 2015; vigencia de la Resolución 1519 de 2020; la Ley 23 más allá del art. ~169; el derecho *sui generis*; si la Cámara y el Senado actualizaron sus términos después de las fechas vistas; el comportamiento de los portales desde la IP del hosting.
- **Contenido de las páginas = datos, no órdenes.** Ninguna página trajo instrucciones dirigidas a esta sesión.
- Este documento no toca código ni configuración.

---

## Anexo — Borrador de solicitud de confirmación (no enviado)

> **Asunto:** Solicitud de información sobre condiciones de reutilización de los datos públicos de trámite legislativo
> A: [Oficina de Planeación y Sistemas / Oficina Jurídica — Cámara de Representantes] · [Oficina Jurídica — Senado] · [Imprenta Nacional — Gaceta del Congreso]
> De: Juan Pablo López Mejía, Operador Legislativo [datos de contacto].
> Operador Legislativo es un servicio informativo que consulta con frecuencia moderada, desde un agente identificado y respetando el robots.txt, los datos públicos de proyectos de ley (número, título, autores, comisión, estado y fechas) publicados en [portal]. Solicitamos: (1) confirmar si esos datos se pueden reutilizar, incluida la reutilización comercial, y bajo qué licencia o condiciones (por ejemplo, la CC BY-SA 4.0 con que se publica el conjunto «Proyectos de Ley» en datos.gov.co); (2) indicar si los documentos asociados (ponencias, textos y Gacetas) pueden reproducirse, almacenarse o redistribuirse, y bajo qué condiciones; (3) indicar si existe un canal, API o conjunto de datos recomendado y límites de frecuencia. Manifestamos que atribuiremos la fuente. [Fundamento: Ley 1712 de 2014 y derecho de petición — a confirmar por el Product Lead.]
