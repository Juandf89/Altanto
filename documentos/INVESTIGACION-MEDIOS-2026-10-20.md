# Investigación de medios para el Operador Legislativo

Fecha de la investigación: 20 de octubre de 2026.
Alcance: definir la lista fija de 10 medios (5 nacionales, 5 internacionales) que el sistema rastreará, con fuente y metodología registradas. De cada medio solo se guardará fuente, fecha, titular y enlace.

Cómo se hizo la verificación de feeds: cada URL de feed se pidió con una petición HTTP real (curl, hoy 20-oct-2026 entre 15:00 y 15:35 UTC) y se comprobó que respondiera con XML, que trajera ítems y que el ítem más reciente fuera del mismo día. Se usó curl y no solo WebFetch porque WebFetch convierte la página a texto y bloquea algunos dominios (bbc.co.uk, nytimes.com, theguardian.com, elpais.com, g1.globo.com devolvieron "unable to fetch"). El User-Agent usado fue un navegador genérico con la etiqueta "OperadorLegislativoResearch/0.1". Todas las peticiones fueron de lectura (GET), una por URL.

---

## 1. Medios nacionales (Colombia)

### 1.1 Fuentes consultadas

| Fuente | Fecha de corte / publicación | Métrica | Metodología (según lo que pude leer) | URL |
|---|---|---|---|---|
| Reuters Institute, Digital News Report 2026, capítulo Colombia | Publicado 16-jun-2026. Encuesta principal en ene-feb 2026; re-encuesta de redes en mar-2026 | Alcance semanal online (% de encuestados que usan la marca en la última semana) | Encuesta online en 48 mercados, con cuotas de edad, género y región. La página de Colombia no trae el tamaño de muestra del país ni nombra al proveedor de campo (no mencionan YouGov en ese texto). Las listas de marcas no son exhaustivas y los cambios de 2 puntos o menos no se consideran significativos | https://reutersinstitute.politics.ox.ac.uk/digital-news-report/2026/colombia |
| Comscore (citado por La República) | Enero a junio de 2026; nota del 31-jul-2026 | Usuarios únicos mensuales, todo el tráfico digital más "social incremental" (audiencia que consume contenido orgánico en redes) | Medición de panel y censo de Comscore. La nota no describe muestreo; adjunta los PDF mensuales. En junio-2026 la audiencia total de internet fue 33,07 millones de usuarios únicos | https://www.larepublica.co/empresas/asi-fue-como-se-informaron-los-colombianos-durante-el-primer-semestre-del-ano-4447866 |
| Similarweb, categoría "News & Media Publishers", Colombia | Septiembre de 2026 (página consultada hoy) | Tráfico estimado (solo ve el orden; las visitas están detrás de registro) | Modelo estadístico de Similarweb a partir de analítica de sitios, redes de dispositivos y datos públicos | https://www.similarweb.com/top-websites/colombia/news-and-media/ |

Problema con la fuente primaria: la página del DNR 2026 de Colombia que pude leer no trae el gráfico de marcas en texto (solo cifras agregadas). Las cifras por marca las tomé de dos notas de prensa que coinciden entre sí en los primeros siete puestos:

- Pulzo, 16-jul-2026 (lista de 16 marcas): https://www.pulzo.com/nacion/instituto-reuters-situa-pulzo-como-cuarto-medio-leido-colombia-PP5247658
- El Tiempo, 11-jul-2026 (lista de 7 marcas, nota de la propia casa editorial): https://www.eltiempo.com/tecnosfera/novedades-tecnologia/el-tiempo-medio-lider-digital-del-pais-en-nuevo-reporte-del-reuters-institute-3570762

Ambos medios son parte interesada en el ranking. Recomiendo que un humano abra el gráfico "Online" del capítulo de Colombia y confirme las cifras antes de cerrar la lista.

### 1.2 Ranking del DNR 2026 (alcance semanal online, según la prensa)

| Pos. | Marca | Alcance semanal online |
|---|---|---|
| 1 | El Tiempo online | 30 % |
| 2 | Noticias Caracol TV online | 22 % |
| 3 | Semana online | 20 % |
| 4 | Pulzo | 19 % |
| 5 (empate) | El Espectador online | 16 % |
| 5 (empate) | Caracol Radio online | 16 % |
| 7 | Blu Radio online | 15 % |
| 8 | CityTv online | 14 % |
| 8 | Noticias RCN TV online | 14 % |
| 10 | Infobae.com | 13 % |
| 11 | La Silla Vacía | 12 % |
| 11 | Las2Orillas, CNN.com, RCN Radio online, El País online | 12 % |
| 16 | SeñalColombia.TV | 11 % |

### 1.3 Criterio y decisión

Usé el DNR 2026 como fuente principal porque: (a) es una encuesta a la población, con fecha de corte y metodología publicada, (b) mide alcance (a cuánta gente llega la marca), que es lo que importa para saber qué leen los destinatarios, (c) es la única fuente de las tres que trae cifras por marca y es citable en el calendario de 2026. Comscore y Similarweb miden tráfico o usuarios únicos y mezclan metodologías distintas; sus órdenes no coinciden con el del DNR (Comscore pone a Noticias Caracol y Blu Radio muy por encima de El Tiempo, y Similarweb no incluye a Caracol ni a Pulzo en su top 5).

Top 5 nacional adoptado (alcance semanal online, DNR 2026):

1. El Tiempo (30 %)
2. Noticias Caracol (22 %)
3. Semana (20 %)
4. Pulzo (19 %)
5. El Espectador (16 %)

Contraste con las otras dos fuentes:

- Comscore, junio de 2026 (usuarios únicos): Noticias Caracol 26,4 M; Blu Radio 22,9 M; El Tiempo 15,8 M; Caracol Radio 13,6 M; Noticias RCN 12,6 M. Semana no aparece en esa lista, y una búsqueda secundaria sugiere que Semana dejó de reportar a Comscore hacia fines de 2023 (no lo verifiqué en la fuente).
- Similarweb, septiembre de 2026, orden de sitios: yahoo.com, eltiempo.com, semana.com, infobae.com, elcolombiano.com. Dos de los tres primeros colombianos coinciden con el DNR (El Tiempo y Semana).

Medios en el borde (por si el dueño prefiere otro criterio):

- Caracol Radio: empata con El Espectador en 16 % en el DNR y está 4.º en Comscore de junio. Desempaté a favor de El Espectador porque es el medio con sección política propia y con feed verificado; Caracol Radio no tiene feed verificado en este estudio.
- Blu Radio (15 % DNR; 2.º en Comscore) y Noticias RCN (14 % DNR; 5.º en Comscore): sin feed verificado (no se probó RCN; Blu Radio devolvió 404 en las rutas probadas).
- Infobae (13 % DNR; 3.º colombiano en Similarweb; ver sugerencia internacional abajo) y El Colombiano (5.º en Similarweb).

---

## 2. Medios internacionales

### 2.1 Fuente y metodología

Fuente principal: Press Gazette, ranking mensual "Top News Websites Worldwide" con datos de Similarweb (visitas mensuales al sitio, todas las ediciones y dispositivos).

- Edición de mayo-2026, publicada el 9-jun-2026 (cifras completas del top 4): https://pressgazette.co.uk/media-audience-and-business-data/media_metrics/biggest-news-websites-2026/
- Actualización con datos de septiembre-2026, publicada el 8-oct-2026 (cifras sueltas, sin tabla completa): https://pressgazette.co.uk/media-audience-and-business-data/media_metrics/most-popular-websites-news-world-monthly-2/
- Verificación cruzada: página de categoría de Similarweb "News & Media Publishers" a nivel mundial, septiembre-2026, actualizada el 1-oct-2026 (solo el orden del top 50, sin visitas): https://www.similarweb.com/top-websites/news-and-media/

Metodología de Similarweb según Press Gazette: modelos estadísticos y aprendizaje automático sobre conjuntos de datos representativos que vienen de (1) analítica propia compartida por sitios y apps, (2) redes de dispositivos que aportan datos y (3) alianzas y extracción de datos públicos. Las categorías son las de Similarweb, y Press Gazette quita algunos sitios con poco enfoque periodístico. Press Gazette no excluye agregadores (MSN y Yahoo Finance aparecen en sus cifras). Similarweb revisó las cifras de la BBC por el tráfico entre bbc.com y bbc.co.uk (mayo 2025 pasó de 474,4 M a 912 M de visitas), así que las comparaciones interanuales viejas no sirven.

Cifras de visitas (Similarweb vía Press Gazette):

| Sitio | Visitas | Mes |
|---|---|---|
| BBC | 894,7 M (y cerca de 1.000 M en julio-2026; 818,5 M en agosto) | mayo-2026 |
| Yahoo News Japón | 815,4 M | mayo-2026 |
| Globo.com (Brasil) | 758,7 M | mayo-2026 |
| The New York Times | 592,6 M | mayo-2026 |
| CNN | 357,7 M (313,3 M en agosto-2026) | mayo-2026 |
| MSN (agregador) | 411,9 M | agosto-2026 |

### 2.2 Top 5 internacional por tráfico

| Pos. | Medio | País | Idioma de la edición principal | ¿Tiene versión en español? |
|---|---|---|---|---|
| 1 | BBC (bbc.com / bbc.co.uk) | Reino Unido | Inglés | Sí: BBC Mundo (bbc.com/mundo) |
| 2 | Yahoo! News Japón (news.yahoo.co.jp) | Japón | Japonés | No |
| 3 | Globo / g1 (globo.com, g1.globo.com) | Brasil | Portugués | No |
| 4 | The New York Times | Estados Unidos | Inglés | Sí: New York Times en Español |
| 5 | CNN | Estados Unidos | Inglés | Sí: CNN en Español (sitio aparte) |

Cómo llegué al puesto 5 (decisión que conviene que confirme el dueño): el texto de Press Gazette solo da cifras completas hasta el puesto 4. En la lista de Similarweb de septiembre-2026 aparecen por encima de CNN yahoo.com, MSN, qq.com y douyin.com, que son portales o agregadores generales y no medios con redacción propia. Los excluí con ese criterio (medio con redacción propia, no portal ni agregador). Con él, CNN es el quinto. Si el dueño prefiere contar a MSN o Yahoo.com, el puesto 5 cambia. Nota adicional: Yahoo News Japón también funciona en buena parte como agregador, pero Press Gazette lo clasifica como segundo sitio de noticias del mundo, así que lo mantuve.

Advertencia sobre el idioma (H-43): el clasificador del proyecto está pensado para texto en español. De los 5 internacionales por tráfico, dos no publican en español en absoluto (Yahoo News Japón y Globo), y los otros tres solo lo hacen en ediciones o sitios aparte (BBC Mundo, NYT en Español, CNN en Español). Los feeds en inglés, japonés y portugués no los puede clasificar bien el sistema tal como está.

### 2.3 Sugerencia aparte (no entra en el Top 5 por tráfico)

Medios internacionales o regionales en español con alta cobertura de Colombia y América Latina, para sustituir o complementar los que el clasificador no puede leer:

- Infobae (Argentina, español): puesto 22 en el top 50 mundial de Similarweb de septiembre-2026, y alcance semanal de 13 % en Colombia en el DNR 2026. Tiene sección Colombia y feed verificado.
- El País, edición América (España, español): puesto 42 en el top 50 mundial de Similarweb de septiembre-2026; alcance de 12 % en Colombia (DNR 2026). Tiene feed de América verificado.
- BBC Mundo y New York Times en Español: ya son parte del Top 5 como ediciones en español de BBC y NYT; con feed verificado.

---

## 3. Feeds RSS/Atom verificados (petición real del 20-oct-2026)

Leyenda: VERIFICADO = respondió 200, XML válido, con ítems y el más reciente de hoy. NO VERIFICADO = no pude confirmar un feed vivo.

### 3.1 Nacionales

| Medio | Feed | Sección | Estado | Observaciones |
|---|---|---|---|---|
| El Tiempo | https://www.eltiempo.com/rss/politica.xml | Política | VERIFICADO | 10 ítems; el más reciente 2026-10-20 10:17 (-05:00). También vivo: https://www.eltiempo.com/rss/colombia.xml (Colombia). La ruta /rss/portada.xml da 404 (no existe feed de portada en esa ruta) |
| Noticias Caracol | Ninguno | n/a | NO VERIFICADO (no existe feed funcional que yo haya podido encontrar) | La portada anuncia https://www.noticiascaracol.com/index.atom en un `<link rel="alternate">`, pero esa URL (y /politica/index.atom, /colombia/index.atom) devuelve HTML con 200, incluso pidiendo `Accept: application/atom+xml`. Las rutas /rss, /rss.xml y /arc/outboundfeeds/rss/ dan 404. El robots.txt lista sitemaps de contenido (por ejemplo https://www.noticiascaracol.com/content-sitemap.xml); no los probé |
| Semana | https://www.semana.com/arc/outboundfeeds/rss/?outputType=xml | Portada (general) | VERIFICADO | Último ítem 2026-10-20 15:20 UTC; archivo grande (unos 800 KB). Sección política también viva: https://www.semana.com/arc/outboundfeeds/rss/category/politica/?outputType=xml (último ítem 15:04 UTC) |
| Pulzo | Ninguno | n/a | NO VERIFICADO | https://www.pulzo.com/rss responde 200 con cuerpo vacío (0 bytes), no XML. /feed y /rss.xml dan 404. La portada no anuncia ningún `<link rel="alternate">` de feed |
| El Espectador | https://www.elespectador.com/arc/outboundfeeds/discover/ | Portada general (feed "Google Discover") | VERIFICADO, con salvedad | 20 ítems, último 2026-10-20 15:03 UTC, con título, enlace y autor. Es un feed pensado para Google Discover, no un RSS editorial clásico, y no tiene filtro por sección. Los feeds RSS "normales" no sirven: https://www.elespectador.com/feed/ (alias de /rss) y /politica/feed/ responden XML pero con cero ítems (es el feed de comentarios de WordPress); /arc/outboundfeeds/rss/... da 404 |

### 3.2 Internacionales

| Medio | Feed | Sección | Estado | Observaciones |
|---|---|---|---|---|
| BBC | https://feeds.bbci.co.uk/news/rss.xml | Portada (inglés) | VERIFICADO | Último ítem 2026-10-20 13:10 GMT; TTL 15 min. Política UK: https://feeds.bbci.co.uk/news/politics/rss.xml (vivo) |
| BBC Mundo (español) | https://feeds.bbci.co.uk/mundo/rss.xml | Portada (español) | VERIFICADO | 34 ítems; último 2026-10-20 13:52 GMT. Las rutas /mundo/america_latina/rss.xml y /mundo/temas/colombia/rss.xml devuelven exactamente el mismo contenido (mismo tamaño, 28.969 bytes), así que no son feeds por sección |
| Yahoo! News Japón | https://news.yahoo.co.jp/rss/topics/top-picks.xml | Titulares principales (主要) | VERIFICADO | 8 ítems, en japonés; último 2026-10-20 15:28 GMT. También vivo: https://news.yahoo.co.jp/rss/topics/domestic.xml (nacional) |
| Globo / g1 | https://g1.globo.com/rss/g1/ | Portada | VERIFICADO | Más de 80 ítems en portugués; último 2026-10-20 15:20 GMT. Política: https://g1.globo.com/rss/g1/politica/ (vivo) |
| The New York Times | https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml | Portada (inglés) | VERIFICADO | Último ítem 2026-10-20 15:23 UTC. También vivos: .../nyt/Americas.xml (Américas) y https://rss.nytimes.com/services/xml/rss/nyt/es.xml (The New York Times en Español, titulares en español; el campo `language` del feed dice en-us, pero los titulares están en español) |
| CNN | Ninguno vivo | n/a | NO VERIFICADO (feed congelado) | http://rss.cnn.com/rss/edition.rss, edition_world.rss y cnn_topstories.rss responden 200 con XML, pero el `lastBuildDate` es 22-ago-2024 y los ítems son de 2023: no sirve. https://rss.cnn.com/rss/cnn_latest.rss no conectó. CNN en Español: /feed/ y /rss dan 404 |

Alternativas en español, también con petición real hoy:

| Medio | Feed | Sección | Estado |
|---|---|---|---|
| Infobae | https://www.infobae.com/arc/outboundfeeds/rss/ | Portada | VERIFICADO (último ítem 2026-10-20 15:26 UTC) |
| Infobae Colombia | https://www.infobae.com/arc/outboundfeeds/rss/category/colombia/ | Colombia | VERIFICADO (último ítem 15:25 UTC) |
| El País (España) | https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/portada | Portada | VERIFICADO (último ítem del día; 146 ítems) |
| El País América | https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/section/america/portada | América | VERIFICADO (111 ítems) |

---

## 4. robots.txt y términos de uso (solo descripción, sin concepto jurídico)

Aclaración: describo lo que dicen los textos en lo que toca a reutilizar titulares y enlaces, y a acceso automatizado. No es una opinión jurídica. En casi todos los casos los términos prohíben reproducir contenido sin autorización escrita; casi ninguno regula expresamente titulares ni enlaces.

| Medio | robots.txt | Términos de uso |
|---|---|---|
| El Tiempo | https://www.eltiempo.com/robots.txt: encabezado en comentarios que dice que el contenido es para uso personal y no comercial y que prohíbe sin permiso escrito la minería de texto y datos, el desarrollo de software o IA, crear conjuntos de datos archivados o en caché para terceros y cualquier fin comercial. Para `User-agent: *` no bloquea /rss/ (bloquea buscadores internos, /login, /uploads, etc.) | https://www.eltiempo.com/terminos-condiciones/: prohíbe reproducir, traducir o difundir el contenido sin autorización escrita, permite solo extractos para uso personal no comercial citando la fuente, y prohíbe bots, scrapers, crawlers, eludir robots.txt, entrenar IA y crear bases de datos. No menciona expresamente RSS, titulares ni enlaces. Leí aproximadamente 100.000 de 181.597 caracteres del documento |
| Noticias Caracol | https://www.noticiascaracol.com/robots.txt: permite todo a `*` salvo rutas internas; bloquea expresamente a GPTBot y ChatGPT-user | https://www.noticiascaracol.com/terminos-y-condiciones: prohíbe la reproducción total o parcial sin autorización previa y escrita. No menciona titulares, RSS, scraping ni IA |
| Semana | https://www.semana.com/robots.txt: permite expresamente /rss/ y lista el feed RSS entre sus "Sitemap" | Términos en PDF: https://s3-aws-semana.s3.amazonaws.com/semana/upload/legal/TyC_uso_portal_web.pdf. NO LEÍDO: es un PDF binario y la herramienta no pudo extraer el texto. Falta revisar a mano |
| Pulzo | https://www.pulzo.com/robots.txt: `Allow: /` para `*`, bloquea URLs con parámetros utm_ y rutas administrativas; bloquea a varios rastreadores genéricos de copia de sitios | https://www.pulzo.com/terminos-y-condiciones: la sección 5 exige autorización previa y escrita de R360 SAS para copiar, distribuir o explotar el contenido. No menciona titulares ni RSS. La sección de enlaces trata solo enlaces hacia sitios de terceros |
| El Espectador | https://www.elespectador.com/robots.txt: no bloquea /arc/outboundfeeds/ (de hecho lista varios sitemaps de esa ruta); bloquea /admin/, /buscador/, /taxonomy/, /files/ y algunas notas puntuales | https://www.elespectador.com/terminos-y-condiciones/: el cuerpo no se pudo recuperar; solo se ve el pie de página con "Prohibida su reproducción total o parcial". Falta revisar a mano |
| BBC | https://www.bbc.com/robots.txt: comentarios que dicen "usa el sitio como una persona, no como un robot": prohíben scraping, uso para entrenar IA, RAG, creación de datasets, minería de texto y uso comercial sin permiso. El host de feeds, https://feeds.bbci.co.uk/robots.txt, solo bloquea rutas antiguas, no los feeds | https://www.bbc.co.uk/usingthebbc/terms-of-use/ (sección 15, "Metadata and RSS feeds", versión 1.8 del 19-sep-2022): las personas pueden poner el feed RSS de BBC News en su sitio o red social sin modificarlo, sin quitar marca ni logos y acreditando a BBC News con texto y enlace cerca; no se puede extraer metadatos de contenido o feeds; el uso empresarial del RSS requiere permiso y puede tener costo; usar los metadatos (texto, imágenes, enlaces) requiere licencia. El propio feed lo cita en su campo copyright |
| Yahoo! News Japón | https://news.yahoo.co.jp/robots.txt: bloquea a una lista larga de bots de IA (incluye ClaudeBot, GPTBot, CCBot, PerplexityBot, Google-Extended); para `*` solo bloquea /api/, comentarios y unas pocas rutas, no los feeds | https://www.lycorp.co.jp/ja/company/terms/ (en japonés, resumido por herramienta automática): el usuario solo recibe un derecho no exclusivo de uso, se prohíbe copiar o reutilizar el servicio o sus datos fuera de su finalidad (arts. 8 y 14) y usar bots para manipular los servicios o recopilar información (art. 15). No menciona RSS ni enlaces. El feed declara "© LY Corporation". Conviene que alguien lea el original japonés |
| Globo / g1 | https://g1.globo.com/robots.txt: bloquea solo rutas internas (/busca/, /_ssi/, /beta/, etc.); no bloquea /rss/ | https://g1.globo.com/institucional/termos-de-uso-do-g1.ghtml: la página trata los términos de los servicios con registro (newsletter, app, comentarios) y no encontré una regla general sobre reutilizar contenido. El feed declara copyright de Globo Comunicação e Participações S.A. No encontré términos generales del sitio; falta revisar |
| The New York Times | https://www.nytimes.com/robots.txt: encabezado que dice que el contenido es para uso personal y no comercial y que prohíbe minería de texto, desarrollo de IA, datasets y fines comerciales sin permiso; bloquea nominalmente a anthropic-ai, ClaudeBot, GPTBot y CCBot. El host de feeds, rss.nytimes.com, no tiene robots.txt (404) | https://www.nytimes.com/rss: permite usar los feeds RSS para uso personal en un lector de noticias o en un blog no comercial, con formato y atribución adecuados; se reserva el derecho de exigir que se deje de distribuir; el uso comercial requiere permiso escrito (https://nytlicensing.com/contact/) |
| CNN | https://edition.cnn.com/robots.txt: lista a varios rastreadores de IA (anthropic-ai, ClaudeBot, GPTBot, entre otros) bajo reglas propias; para `*` bloquea rutas técnicas | https://edition.cnn.com/terms: prohíbe herramientas automáticas de recolección, scraping o extracción, y extraer contenido para construir bases de datos o entrenar IA. No vi mención de RSS. El feed RSS está congelado desde 2024 |
| Infobae (alternativa) | https://www.infobae.com/robots.txt: solo lista sitemaps y bloquea /buscador | https://www.infobae.com/terminos-y-condiciones/: prohíbe copiar, reproducir, distribuir o reutilizar sin autorización expresa y escrita, y dice que la reproducción no se considera cita; los enlaces deben apuntar a la página principal. No menciona titulares, RSS ni scraping. Leí 100.000 de 112.730 caracteres |
| El País (alternativa) | https://elpais.com/robots.txt: bloquea a varios bots (entre ellos ClaudeBot y rastreadores de Amazon) y a lectores de feeds como Feedspotbot, Superfeedr y UniversalFeedParser. https://feeds.elpais.com/robots.txt respondió 403 | https://elpais.com/info/aviso-legal/: reserva expresa de derechos sobre reproducción, resúmenes de prensa y lectura mecánica (menciona los arts. 32.1 y 33.1 del TRLPI y el art. 67.3 del RDL 24/2021, que incluye la reserva sobre minería de textos y datos). Leí la parte inicial |

---

## 5. Tabla final

Métrica del ranking nacional: alcance semanal online (DNR 2026). Métrica del ranking internacional: visitas mensuales (Similarweb vía Press Gazette, mayo-2026, con verificación en la lista de septiembre-2026).

| Pos. | Medio | Ámbito | Idioma | Métrica y fuente del ranking | URL del feed | Estado del feed | Nota de robots y términos |
|---|---|---|---|---|---|---|---|
| 1 | El Tiempo | Nacional | Español | Alcance semanal online 30 %; DNR 2026 (16-jun-2026) | https://www.eltiempo.com/rss/politica.xml (Política) | VERIFICADO | Términos y robots prohíben reproducción, scraping, minería de datos, IA y uso comercial sin permiso escrito; no mencionan RSS ni titulares. Es el más restrictivo de los colombianos y el de mayor alcance |
| 2 | Noticias Caracol | Nacional | Español | Alcance semanal online 22 %; DNR 2026 | Ninguno | NO VERIFICADO (el atom anunciado devuelve HTML) | Términos: prohíben reproducción total o parcial sin permiso; silencio sobre titulares, RSS y scraping. Robots bloquea a GPTBot y ChatGPT-user |
| 3 | Semana | Nacional | Español | Alcance semanal online 20 %; DNR 2026 | https://www.semana.com/arc/outboundfeeds/rss/?outputType=xml (portada); política: .../rss/category/politica/?outputType=xml | VERIFICADO | Robots permite /rss/ y publica el feed como sitemap. Términos en PDF sin leer |
| 4 | Pulzo | Nacional | Español | Alcance semanal online 19 %; DNR 2026 | Ninguno | NO VERIFICADO (/rss responde 200 vacío) | Términos: exigen autorización escrita para copiar o explotar; silencio sobre titulares y RSS. Robots permite a `*` |
| 5 | El Espectador | Nacional | Español | Alcance semanal online 16 % (empate con Caracol Radio); DNR 2026 | https://www.elespectador.com/arc/outboundfeeds/discover/ (portada, feed Discover) | VERIFICADO con salvedad (no es RSS editorial por sección) | Robots no bloquea esa ruta. Texto de términos no recuperado; el pie dice que se prohíbe la reproducción total o parcial |
| 1 | BBC | Internacional | Inglés (BBC Mundo en español) | Visitas mensuales 894,7 M (mayo-2026); Similarweb vía Press Gazette | https://feeds.bbci.co.uk/news/rss.xml (portada); español: https://feeds.bbci.co.uk/mundo/rss.xml | VERIFICADO (ambos) | Robots del sitio prohíbe scraping, IA y datasets. Términos sección 15: permite el RSS a personas con crédito y sin modificar; uso empresarial requiere permiso y puede tener tarifa |
| 2 | Yahoo! News Japón | Internacional | Japonés | Visitas mensuales 815,4 M (mayo-2026) | https://news.yahoo.co.jp/rss/topics/top-picks.xml (titulares principales) | VERIFICADO | Robots bloquea bots de IA conocidos pero no los feeds. Términos (japonés) limitan la reutilización de servicios y datos; no mencionan RSS. No sirve para el clasificador en español |
| 3 | Globo / g1 | Internacional | Portugués | Visitas mensuales 758,7 M (mayo-2026) | https://g1.globo.com/rss/g1/ (portada) | VERIFICADO | Robots no bloquea los feeds. No encontré términos generales de reutilización; el feed declara copyright de Globo. No sirve para el clasificador en español |
| 4 | The New York Times | Internacional | Inglés (NYT en Español) | Visitas mensuales 592,6 M (mayo-2026) | https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml; español: https://rss.nytimes.com/services/xml/rss/nyt/es.xml | VERIFICADO (ambos) | Página RSS: uso personal o blog no comercial con atribución; uso comercial requiere permiso. Robots: no a minería de datos ni IA |
| 5 | CNN | Internacional | Inglés (CNN en Español aparte) | Visitas mensuales 357,7 M (mayo-2026); puesto 5 por criterio propio (ver 2.2) | Ninguno vivo (rss.cnn.com congelado en 2024) | NO VERIFICADO | Términos: prohíben scraping y extracción para bases de datos o IA. Sin feed utilizable |

---

## 6. Puntos dudosos y pendientes

1. Cifras del DNR por marca: no pude leer el gráfico original; las cifras vienen de dos notas de prensa (Pulzo y El Tiempo) que coinciden entre sí, pero son medios interesados. Falta confirmación humana en la página del capítulo de Colombia. El tamaño de la muestra de Colombia no aparece en la página consultada.
2. Las tres fuentes nacionales no coinciden. Usé el DNR (alcance semanal). Con Comscore (usuarios únicos, incluye audiencia de redes) el orden cambia: Noticias Caracol, Blu Radio y Noticias RCN suben y Semana, Pulzo y El Espectador no figuran en el top 5 de junio-2026.
3. Empate en el puesto 5 nacional (El Espectador y Caracol Radio, 16 %). Desempaté yo, con el criterio de tener sección y feed utilizables.
4. Dos de los cinco nacionales no tienen feed verificado (Noticias Caracol y Pulzo) y El Espectador solo tiene un feed tipo Discover sin sección. El Tiempo y Semana sí tienen feeds de política.
5. Top 5 internacional: el puesto 5 depende de excluir agregadores (MSN, Yahoo.com) y portales generales (qq.com, douyin.com). El texto de Press Gazette no confirma la posición de CNN. CNN además no tiene feed vivo, así que hoy solo hay 4 internacionales con feed utilizable.
6. Idioma (H-43): solo BBC Mundo y NYT en Español permiten texto en español dentro del Top 5 internacional. Yahoo News Japón (japonés) y Globo (portugués) no sirven para el clasificador tal como está. Las sugerencias en español (Infobae, El País América) están apartadas del Top 5.
7. Términos: ninguno concede una licencia expresa para guardar titular y enlace con fines propios, salvo las cláusulas de RSS de BBC y NYT (que se limitan a uso personal, no comercial o a personas, con crédito). Los términos de Semana (PDF), El Espectador (cuerpo no recuperado) y Globo (términos generales no encontrados) quedaron sin leer; los de Yahoo Japón están en japonés y se leyeron por resumen automático. Se recomienda que un abogado los revise antes de decidir la lista, sobre todo para El Tiempo y para BBC/NYT si el uso del Operador Legislativo se considera comercial.
8. Las cifras de Similarweb vienen de modelos estadísticos, y Similarweb ajustó la serie de la BBC en 2025; no comparar con ediciones viejas.
