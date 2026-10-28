# Rediseño de la web como «Altanto» — 28-oct-2026

Rama `worktree-agent-a1ecae61e47006a19` (worktree `C:\Users\DELL\Desktop\operador legislativo\.claude\worktrees\agent-a1ecae61e47006a19`). **No se hizo push, merge a main ni deploy. No se tocó `servidor/`, `servidor/public` ni los textos legales (`/privacidad`, `/terminos`).** Es presentación, marca y claridad sobre lo que ya existe: no hay funciones, datos ni campos nuevos.

Marcas: **[V]** verificado (prueba, medición o navegador); **[S]** suposición mía.

## 1. Resumen para el Product Lead

- **«Altanto» es un nombre propuesto, no validado legal ni comercialmente (SRS OQ-18).** Todo el nombre visible sale de una constante: `web/src/lib/marca.ts`. Cambiarlo allí lo cambia en cabecera, pie, títulos de pestaña, metadatos y nombres de archivo de descarga [V].
- Calidad en `web/` [V]: `npm run lint` sin avisos; `npm run typecheck` limpio; `npm test` **96 pruebas pasan** (eran 46); `npm run build` compila (JS 339 KB / 105,6 KB gzip; CSS 27,6 KB / 6,2 KB gzip).
- Accesibilidad automática (axe-core 4.x, reglas WCAG 2.0/2.1 A y AA más buenas prácticas): **0 violaciones y 0 desbordes** en 14 rutas a 1280, 375 y 320 px con datos de maqueta (42 pasadas) [V]; **0 violaciones y 0 desbordes** contra el backend de demostración real (`npm run demo`), 10 rutas × 3 anchos [V]; **0 violaciones y 0 desbordes** a 375 px contra datos de producción por GET públicos (inicio, 2 fichas —incluida la 244/2026C que se desbordaba—, Medios) [V]. Es verificación por herramienta: no hay pasada con lector de pantalla ni dispositivos reales [S: pendiente].
- **Para mostrarlo mañana en local con datos de producción**: ver §9. Ojo con «Consultar por número» (hace un POST real a producción).
- «Agenda» queda **oculta del menú por defecto** (como ya está en `main`: `MOSTRAR_AGENDA=false` en `Layout.tsx`); la ruta `/agenda` sigue viva y hay un enlace «Agenda de sesiones» en el pie. Encender: `VITE_MOSTRAR_AGENDA=1` al compilar o poner `true` en la constante.
- Modo oscuro: **no se hizo** (decisión de alcance: aumenta la superficie de pruebas de contraste y no aportaba a la demo). Los tokens están listos para añadirlo después.

## 2. Decisiones de diseño y por qué

Se consultó la guía `ui-ux-pro-max` (sistema de diseño para «portal gubernamental / servicio cívico»): estilo **Accessible & Ethical** (alto contraste, texto ≥16 px, foco visible, objetivos ≥44 px, movimiento mínimo), tipografía Atkinson Hyperlegible, patrón de columna simple. Se adoptó esa dirección y se descartó lo que choca con la CSP o con la sobriedad (fuentes de Google, degradados, adornos).

| Decisión | Por qué |
|---|---|
| **Identidad**: monograma «A» de trazo grueso en azul de imprenta con un travesaño ámbar (el «paso» entre etapas) + logotipo tipográfico «Altanto» en Literata semibold + sello «Beta». SVG propio (`Layout.tsx` y `public/favicon.svg`), sin recursos externos. | Sobrio y legible a 16–36 px; el ámbar solo es decorativo (no lleva texto). «Beta» es veraz (los textos legales lo dicen) y baja expectativas. |
| **Paleta**: azul tinta `#123B5E` como color de marca y de acción; papel frío `#F4F6F8` y hojas blancas; se conservan los colores por cámara (Senado índigo, Cámara verde). | Un solo color de acción y estados con forma o texto. La cámara sigue acompañada siempre de su nombre (el color no es el único canal). |
| **Tipografía**: Atkinson Hyperlegible Next (interfaz) y Literata (títulos de proyecto y marca), ya autoalojadas con `@fontsource`. | Cumple la CSP (solo el propio origen), sin dependencias nuevas; Atkinson es la recomendada por la guía para accesibilidad y Literata da el tono «texto legal». |
| **Tarjetas** para cada proyecto, documento, hito y sección de la ficha. | Reemplazan las listas planas con filetes: separan mejor en celular y dan objetivos claros. |
| **Etapa como línea de avance** (5 pasos con forma: ✓ superada, ● actual, ○ pendiente) con la frase equivalente. | Sale solo del campo `etapa` existente. Lleva la advertencia de que es una clasificación provisional (P-01) y que no desglosa la otra cámara. Archivado, retirado o sin etapa **no** dibujan avance. |
| **Inicio** con banda de búsqueda y franja «Última revisión de los portales…» (de `/estado-datos`; si falla, no se muestra). | Confianza (P-07): la fecha de los datos está en la primera pantalla. Es 1 llamada GET adicional al abrir el inicio. |
| **Menú**: Buscar · Mi seguimiento · Medios · Consultar por número; en celular, rejilla 2×2 con objetivos de 44 px. | Sin «Agenda» (vacía); cabe a 320 px sin desplazamiento horizontal. |
| **Pie** con marca, lema, atribución de la fuente, «beta e independiente» y el aviso de privacidad **sin cambiar su texto**. | La independencia ya está declarada por el Product Lead en Términos §7; el pie solo la repite en pantalla. |
| Texto largo con `overflow-wrap:anywhere` (clase `parte`). | Arregla el desborde de la Cámara a 375 px (QA H-06). |
| **Sin modo oscuro, sin animaciones nuevas** (solo la entrada única existente y transiciones de 150 ms, apagadas con `prefers-reduced-motion`). | Alcance y riesgo. |

## 3. Tokens (un solo lugar: bloque `@theme` de `web/src/index.css`)

| Token | Valor | Uso |
|---|---|---|
| `--color-papel` / `--color-hoja` | `#F4F6F8` / `#FFFFFF` | fondo de página / tarjetas, cabecera y campos |
| `--color-tinta` / `--color-tinta-suave` | `#0F1E2E` / `#46586A` | texto principal / secundario |
| `--color-regla` / `--color-regla-fuerte` | `#D3DBE3` / `#6A7B8C` | filetes decorativos / borde de campos (≥3:1) |
| `--color-marca` / `-hover` / `-fondo` | `#123B5E` / `#0B2A45` / `#E3ECF4` | acción, enlaces, banda de inicio |
| `--color-acento` | `#E9A93A` | solo decorativo (travesaño del monograma) |
| `--color-senado` / `-fondo` | `#3B3C8F` / `#E6E6F5` | etiqueta del Senado |
| `--color-camara` / `-fondo` | `#0B6454` / `#DCF0EA` | etiqueta de la Cámara |
| `--color-tramite` / `-fondo` | `#9A4A06` / `#FBEAD7` | aviso y anillo de foco (3 px) |
| `--color-alerta` / `-fondo` | `#A12B2B` / `#F8E3E1` | error, «cambió desde tu última revisión» |
| `--font-sans` / `--font-serif` | Atkinson Hyperlegible Next / Literata | interfaz / títulos y marca |
| `--radius-control` / `--radius-tarjeta` | 0,5 rem / 0,75 rem | botones y campos / tarjetas |
| `--shadow-tarjeta` | sombra de 1–2 px | tarjetas |

Componentes (clases en `@layer components`): `.tarjeta`, `.boton` / `.boton-suave`, `.campo`, `.insignia(-marca/-alerta/-aviso)`, `.aviso`, `.prosa` (textos legales, solo estilo), `.parte` (partir texto largo). Componentes React nuevos o rehechos: `Etapas`, `FilaProyecto` (tarjeta), `FilaDocumento`, `Participantes`, `Seccion`, `Vacio` (estado vacío con icono), `Layout` (cabecera y pie), `BotonSeguir` (con icono + / ✓).

## 4. Contraste de la paleta (razón calculada; la vigila la prueba `src/lib/contraste.test.ts`)

| Par | Razón | Mínimo |
|---|---|---|
| tinta / papel · hoja | 15,56 · 16,86 | 4,5 |
| tinta-suave / papel · hoja · banda | 6,77 · 7,33 · 6,13 | 4,5 |
| blanco / marca · marca-hover (botón primario) | 11,58 · 14,67 | 4,5 |
| marca / hoja · papel · banda (enlaces, botón secundario) | 11,58 · 10,69 · 9,69 | 4,5 |
| tinta / banda de inicio | 14,11 | 4,5 |
| senado / senado-fondo · blanco / senado | 7,63 · 9,42 | 4,5 |
| camara / camara-fondo · blanco / camara | 5,97 · 7,08 | 4,5 |
| alerta / alerta-fondo · / hoja | 5,89 · 7,25 | 4,5 |
| tramite / tramite-fondo | 5,32 | 4,5 |
| tinta / acento (texto sobre ámbar, si se usara) | 8,19 | 4,5 |
| anillo de foco (tramite) / papel · hoja · banda | 5,78 · 6,26 · 5,24 | 3 |
| borde de campos (regla-fuerte) / hoja · papel | 4,35 · 4,02 | 3 |
| acento / marca (travesaño del monograma, no es texto) | 5,63 | 3 |

## 5. Mapa de pantallas, antes → después (rutas y contratos de datos sin cambios)

| Pantalla (ruta) | Antes | Después |
|---|---|---|
| Inicio / buscar (`/`) | Título + formulario único con filtros y resultados dentro de un `role="search"`; listas planas; títulos del Senado en MAYÚSCULAS; etiqueta «del título o del texto». | Banda de marca con buscador (único `role="search"`; los filtros y resultados quedan fuera → resuelve el pendiente de landmarks del informe de accesibilidad), franja de última revisión, filtros en tarjeta, resultados en tarjetas con título en oración y «+ Seguir / ✓ Siguiendo». Etiqueta «Palabras del título». |
| Ficha (`/proyectos/:id`) | Datos en rejilla; «Etapa» como texto; votaciones: «El portal no ha publicado votaciones»; documentos con nombre de archivo; autores en una línea; desborde a 375 px en la Cámara. | Cabecera en tarjeta; «Estado en el portal» + comisión + radicado + legislatura + fecha de captura; sección **Etapa** (línea de avance); **Línea de tiempo**; **Votaciones** (aviso veraz); **Documentos** legibles; **Participantes** por rol. Sin desborde. Si falla la carga hay `h1` y el mensaje de qué hacer. |
| Mi seguimiento (`/seguimiento`) | Filas con filetes. | Tarjetas; la que cambió lleva borde alerta + insignia «Cambió desde tu última revisión» (texto, no solo color); copia de seguridad en tarjeta. |
| Medios (`/medios`) | «Medios que seguimos» listaba 10 sin decir cuáles leemos; subtítulo prometía orden por comisión. | «Medios de referencia» con «Leemos sus titulares» / «Solo referencia…» por medio (dato `activa`) y frase calculada «Hoy leemos los titulares de …»; aviso de que el tema lo asigna una regla de palabras clave. |
| Agenda (`/agenda`) | En el menú; subtítulo «con los proyectos del orden del día cuando se publican». | Fuera del menú por defecto (enlace en el pie); subtítulo neutro; estado vacío veraz con icono. |
| Estado de los datos (`/estado-de-los-datos`) | Texto «cada fuente se habilita cuando…»; 403 «todavía no está habilitada». | Tarjeta con tabla e insignias de resultado en texto; sección «Datos abiertos» con texto alineado a los Términos; mensaje de 403 neutro. |
| Consultar por número (`/consultar`) | Formulario plano. | Formulario y resultado en tarjetas; título y autores con la misma presentación. |
| Privacidad y Términos | Texto sobre fondo plano. | **Solo estilo**: tarjeta con tipografía serif y separadores. El texto no cambió (verificado: `LegalPages.tsx` sin modificaciones). |

## 6. Cambios de texto (todos en `web/src`; ninguno en textos legales)

| Dónde | Antes | Después | Motivo |
|---|---|---|---|
| Marca (cabecera, pie, `<title>`, metadatos) | Operador Legislativo | Altanto (de `marca.ts`) | Pedido |
| Título de pestaña | «Pantalla · Operador Legislativo» | «Pantalla · Altanto» | Pedido |
| Lema (inicio, pie) | — | «Seguimiento legislativo de Colombia» | Descriptivo, sin promesas |
| Etiqueta del buscador | «Palabras del título o del texto» | «Palabras del título» | QA H-20: no se pudo comprobar búsqueda en el texto **[S]**; si el Product Lead confirma que sí busca en texto extraído, se revierte en `BuscarPage.tsx` |
| Votaciones sin datos | «El portal no ha publicado votaciones para este proyecto.» | «Este proyecto no tiene votaciones registradas aquí. Eso no significa que no se haya votado: nuestro lector del portal puede no extraerlas. Para confirmarlo, mira el portal oficial.» | Antes prometía de más (afirmaba lo que hace el portal) |
| Estado de los datos | «Cada fuente se habilita cuando están registradas sus condiciones de reutilización.» | «…listado resumido de los proyectos, en JSON: los mismos datos que ves en cada fila de la búsqueda, sin el estado detallado, los autores ni los hitos. Las condiciones de reutilización y la atribución están en los términos de uso.» | QA H-17, H-21 |
| 403 de la exportación | «todavía no está habilitada… cuando se registran sus condiciones de uso» | «no está disponible ahora para esa fuente: puede haberse suspendido por sus condiciones de uso» | Coincide con Términos §5 |
| Etiqueta accesible de «Seguir» | «del la Cámara» | «del Senado» / «de la Cámara» (`aria-label`) | QA H-16 (también corregido en `main`; puede haber un conflicto trivial al integrar) |
| Estado en ficha | «Estado» + «Etapa» (dato) | «Estado en el portal» (literal, en oración) + sección «Etapa» con frase «según nuestra lectura… clasificación provisional» | Honestidad: el estado oficial es el del portal; la etapa es nuestra |
| Documentos | Nombre de archivo, p. ej. `PONENCIA_…_sf.docx`; «index.xhtml» y «Publicación» | Título sin extensión ni guiones bajos; las portadas de la Imprenta dicen «Imprenta Nacional: página de inicio — este enlace lleva a la página general de la Imprenta, no a un documento concreto»; gacetas: «Ir a la Imprenta y buscar la Gaceta N» | QA H-07, H-09 (la causa en los datos sigue; esto es solo presentación) |
| Autores | `DIANA MARTIZA ÁLVAREZ BARRERA.` | `Diana Martiza Álvarez Barrera`; sin autores: «El portal no informa autores para este proyecto.» | QA H-15 |
| Medios | Subtítulo «ordenados por la comisión… cuyo asunto tocan»; lista sin distinguir | Subtítulo neutro; «Leemos sus titulares / Solo referencia»; aviso de que el tema es por palabras clave; opción «Todos los titulares (con y sin tema)» | QA H-03; tema por regla de palabras clave (openapi) |
| Agenda | Subtítulo con «cuando se publican» | «Sesiones … de los 30 días siguientes a la fecha elegida.»; el estado vacío («Todavía no tenemos una fuente…») se conserva | Veracidad |
| Pie | Dos párrafos | + «Altanto está en versión beta y no tiene relación institucional con el Senado ni con la Cámara de Representantes.» (de Términos §7) | Confianza |
| Archivos de descarga | `mi-seguimiento-operador-legislativo.json`, `proyectos-operador-legislativo.json` | `mi-seguimiento-altanto.json`, `proyectos-altanto.json` | Marca; importar una lista antigua sigue funcionando (se lee el contenido, no el nombre) |

**Presentación de texto sin tocar el dato** (`src/lib/texto.ts`, con pruebas): títulos y estados en MAYÚSCULAS → oración (respeta siglas como IVA o DIAN, «Ley 1751» y una lista de nombres propios y lugares); autores en MAYÚSCULAS → «Nombre Apellido» sin punto final; nombres de archivo → título legible. **Límite [S]**: un nombre propio que no esté en la lista (p. ej. un municipio poco común) sale en minúscula dentro de un título que venía en mayúsculas; el dato original no cambia.

**Hallazgos del QA resueltos en `web/`:** H-06 (desborde 375 px), H-07 (nombre de archivo; el tipo único no se muestra: se ve el título), H-13 (MAYÚSCULAS), H-15 (autores), H-16 («del la»), H-17 (textos de exportación), H-02 y H-03 (presentación de Agenda y Medios; la decisión es del Product Lead). **No resueltos aquí (son de datos o servidor):** H-04, H-05, H-08, H-10, H-11, H-12, H-14, H-18 (jerga en `/docs`), H-19.

## 7. Accesibilidad (números)

| Revisión | Resultado |
|---|---|
| axe-core, 14 rutas × 1280/375/320 px, API simulada con casos límite (títulos en MAYÚSCULAS, nombres de archivo largos, comisión vacía, agenda `[]`, 2 medios activos) | **0 violaciones, 0 desbordes** (42 pasadas). Al principio hubo 1 hallazgo (`label-content-name-mismatch` por el `aria-label` del logotipo) → corregido. |
| Mismas rutas contra el backend de demostración local (`servidor` → `npm run demo`) | **0 violaciones, 0 desbordes** (10 rutas × 3 anchos). Un `h1` ausente en la ficha cuando la API responde 429 → corregido (ahora hay `h1` y mensaje). Los 429 de consola son de los límites por minuto del propio demo al recorrer rápido. |
| Producción (solo GET públicos, 12 solicitudes, 375 px): inicio, ficha Senado 193/26, ficha Cámara 244/2026C, Medios | **0 violaciones, 0 desbordes**; todas las respuestas 200 |
| Línea base antes del rediseño (misma herramienta y datos de maqueta) | 0 violaciones, pero **desborde de 522 px a 375 y 577 px a 320** en la ficha de la Cámara |
| Contraste | §4, vigilado por prueba |
| Conservado de la revisión del 26-oct | `lang="es"`, «Saltar al contenido», foco a `<main>` al cambiar de pantalla, títulos por pantalla, objetivos ≥44 px, regiones desplazables enfocables, `prefers-reduced-motion`, enlaces que abren pestaña lo avisan |
| **No verificado [S]** | Lector de pantalla (NVDA, VoiceOver…), dispositivos reales, Firefox/Safari, zoom 200 %, espaciado de texto, modo de contraste forzado. La línea de avance de etapas tiene texto equivalente para lectores de pantalla (cada paso dice «superada / etapa actual / pendiente»), pero **no se probó con uno**. |

Herramienta: axe-core y puppeteer-core instalados **fuera del repo**; ningún cambio en `package.json` (sin dependencias nuevas).

## 8. Capturas antes / después (fuera del repo)

Carpeta: `C:\Users\DELL\AppData\Local\Temp\claude\C--Users-DELL-Desktop-operador-legislativo\4088c4d3-1cc7-4880-b3bb-709ee1144d4e\scratchpad\capturas\`

- Antes (código de `main`, datos de maqueta): `antes-inicio-1280.png`, `antes-inicio-375.png`, `antes-ficha-senado-1280.png`, `antes-ficha-senado-375.png`, `antes-ficha-camara-1280.png`, `antes-ficha-camara-375.png` (muestra el desborde), `antes-medios-1280.png`, `antes-medios-375.png`, `antes-seguimiento-*.png`, `antes-agenda-*.png`.
- Después (mismas pantallas): `despues-<pantalla>-1280.png` y `despues-<pantalla>-375.png` para inicio, ficha-senado, ficha-camara, medios, seguimiento, agenda, consultar, estado-datos y privacidad.
- Backend de demostración real: `demo-inicio-375.png`, `demo-ficha-senado-375.png`.
- Producción (GET públicos): `prod-inicio-375.png`, `prod-ficha-senado-375.png`, `prod-ficha-camara-375.png`, `prod-medios-375.png`. (La de inicio es muy alta —20 tarjetas— y el visor la muestra cortada; la página real no se repite.)

Los datos de las capturas «antes/después» vienen de una API simulada de maqueta (títulos plausibles tomados de los casos del QA); no son datos de producción.

## 9. Cómo mostrarlo mañana en local con datos de producción (sin desplegar)

```powershell
cd "C:\Users\DELL\Desktop\operador legislativo\.claude\worktrees\agent-a1ecae61e47006a19\web"
npm ci                                   # una vez
$env:VITE_BACKEND = "https://congreso.datalexlab.com"
npm run dev                              # abre http://localhost:5173 (el proxy de Vite reenvía /v1 a producción; sin CORS)
```
Para ver «Agenda» en el menú: `$env:VITE_MOSTRAR_AGENDA = "1"` antes de `npm run dev`.

Cuidados [V salvo que diga otra cosa]:
- Todo el público que mire desde esa máquina comparte **una IP**: 60 solicitudes por minuto y 10 por minuto para `/documentos` y `/export` (QA H-01). La ficha gasta 1 de las 10 de documentos por visita; el 429 se muestra con «Espera N segundos» y ahora la ficha no queda sin título. Proyecta una sola persona o sube los límites el jueves como indica el QA.
- **«Consultar por número» hace un POST real a producción** (captura bajo demanda que escribe en su base). Evítala en la demo o avísalo.
- «Descargar datos abiertos» pega a `/export` (límite costoso).
- Los textos de privacidad y términos dicen «Operador Legislativo»: en esta versión se verá «Altanto» en la cabecera y el nombre anterior dentro del texto legal. Dilo antes de mostrarlo.
- La demo oficial del jueves sigue siendo la versión de producción actual: esto es una vista previa local.

## 10. Apariciones del nombre antiguo fuera del rediseño (para el abogado y para decidir)

**En `web/src` (no se tocó, es texto legal aprobado):** `pages/LegalPages.tsx` líneas 23 (Política §1, «Opera el servicio “Operador Legislativo”»), 157 (Términos §1) y 200 (Términos §5, atribución: «los organiza Operador Legislativo»).

**Fuera de `web/src`:**

| Archivo | Dónde | Observación |
|---|---|---|
| `servidor/rutas_v1.mjs:87` | Cabecera `X-Atribucion` de la exportación («organizados por Operador Legislativo») | **Es la atribución CC BY-SA**: debe coincidir con Términos §5; revisar junto con el abogado |
| `servidor/documentacion/openapi.yaml:4,8` y `servidor/documentacion/index.html:6,18` | `info.title`, descripción, título y cabecera de `/docs` | Se publican en `/openapi.yaml` y `/docs` (la versión pública la genera `herramientas/publicar_openapi.mjs`, que también lo nombra) |
| `servidor/app.mjs:1`, `servidor/conexion.mjs:150`, `servidor/package.json:7` | Comentarios y descripción | Internos |
| `servidor/public/index.html` y `assets/*.js` (7 apariciones en el JS) | Web compilada vigente | Se reemplaza al compilar y copiar con `herramientas/copiar_web.mjs` (**no se ejecutó**) |
| `README.md:1,3`, `LEEME_indice.md:1`, `web/README.md:1`, `web/CLAUDE.md:1` | Títulos | Documentación |
| `backend/` (`README.md`, `CLAUDE.md`, `app/__init__.py`, `app/main.py`, `tasks/alerta_interna.py`, unidades `deploy/systemd/*` incl. `operador-legislativo.service`) | Backend Python anterior | Interno |
| `herramientas/publicar_openapi.mjs`, `probar_esquema_mysql.py`, `validar_esquema_mysql.py` | Comentarios y textos | Internos |
| `servidor/pruebas/alerta_interna.test.mjs`, `tareas.test.mjs`, `servidor/tareas/alerta_interna.mjs` | Textos de alertas internas | Internos |
| `documentos/` (≈35 archivos: SRS v0.1–v0.6, borradores legales, handoffs, QA, guion de la demo, plan de desarrollo, informes, `mockup/MOCKUP-OPERADOR-LEGISLATIVO.html`, nombres de archivo `…-OPERADOR-LEGISLATIVO-…`) | Historial | No se renombran |

También usan el nombre técnico antiguo, sin que sea visible: paquete `operador-legislativo-web`, clave de `localStorage` `ol.seguimiento.v2` (**no se cambió a propósito**: renombrarla borraría la lista de seguimiento de quien ya la tiene), variables `OL_*` del servidor y el dominio `congreso.datalexlab.com`.

## 11. Riesgos de adoptarlo antes de la apertura (2-nov)

1. **Nombre sin validar** (OQ-18): publicar «Altanto» sin revisión de marca y con textos legales que dicen «Operador Legislativo» (política, términos y atribución CC BY-SA) es una inconsistencia pública. Los textos legales los aprueba el Product Lead / abogado: no se tocaron.
2. **Cambio de marca y cambio de presentación a la vez** el mismo día de apertura: si algo falla no se sabe cuál fue la causa. Mitigación: el alcance funcional es idéntico y hay 96 pruebas, pero **no hubo prueba con personas ni con lector de pantalla**.
3. **Heurística de mayúsculas** [S]: algún nombre propio poco común saldrá en minúscula en títulos del Senado. Es solo visual.
4. **Una llamada GET más** al abrir el inicio (`/estado-datos`) para la franja de última revisión: despreciable, pero cuenta contra el límite por IP si muchos miran a la vez.
5. **«Agenda» fuera del menú** cambia la navegación que se enseñó en el guion de la demo; la ruta sigue y hay enlace en el pie.
6. **Favicon:** hoy `/favicon.svg` no existe en `servidor/public` (responde la portada HTML); este rediseño añade `web/public/favicon.svg`, que `copiar_web.mjs` copiaría. El servidor debe servirlo como archivo estático [S: no se probó el despliegue].
7. **Conflicto trivial al integrar con `main`:** `main` ya tiene `MOSTRAR_AGENDA=false` en `Layout.tsx` y la corrección de «del la» en `BotonSeguir.tsx`; esta rama toca ambos archivos (mismo efecto).
8. **No se compiló ni copió a `servidor/public`** ni se verificó con `herramientas/verificar_despliegue.mjs`.

## 12. Cómo revertir

- **Solo el nombre:** cambiar `MARCA.nombre` (y, si se quiere, `MARCA.archivos`) en `web/src/lib/marca.ts`. **Ojo:** el monograma «A» (`Monograma` en `Layout.tsx` y `public/favicon.svg`) es de «Altanto» y habría que cambiarlo; y las pruebas `app.test.tsx` (2 títulos de pestaña) y `diseno.test.tsx` usan el literal «Altanto» en algunas comprobaciones.
- **Todo el rediseño:** no integrar la rama. Es una rama aparte: `main` no cambió.
- **Solo la presentación de texto** (MAYÚSCULAS, archivos): dejar de llamar a `aOracion`, `nombrePropio` y `tituloDocumento` (`src/lib/texto.ts`).

## 13. Decisiones para el Product Lead

1. **Nombre «Altanto»**: ¿se adopta, y cuándo? Requiere búsqueda de marca y dominio (OQ-18) y la revisión del abogado.
2. **Textos legales y atribución**: actualizar el nombre en Política §1, Términos §1 y §5 y en la cabecera `X-Atribucion` (§10) si se adopta; hasta entonces, la web mostraría dos nombres.
3. **Agenda**: se deja fuera del menú por defecto (como en `main`). ¿Se vuelve a mostrar si aparece una fuente? Es una constante (`MOSTRAR_AGENDA`).
4. **Buscador «del título»**: ¿existe búsqueda real en el texto extraído? Si sí, volver a «del título o del texto».
5. **Línea de avance de etapas**: ¿se muestra? Usa la clasificación provisional (P-01) y lo dice; si P-01 cambia las etapas hay que ajustar `pasosDeEtapa` (`lib/estados.ts`). Alternativa: quitar la sección y dejar solo el «Estado en el portal».
6. **Monograma y colores**: confirmar la identidad visual (azul tinta + travesaño ámbar) o pedir otra; los tokens están en un solo bloque.
7. **Modo oscuro**: no se hizo; ¿se quiere después de la apertura?
8. **Pasada con lector de pantalla y dispositivos reales** antes de adoptar (NVDA + Chrome/Firefox, VoiceOver en iPhone).
9. **Pantalla «qué cambió» (resumen diario):** la API la tiene (`/v1/resumen-diario`) pero la web no tiene pantalla; no se añadió porque sería una función nueva. Hoy los cambios se ven solo en «Mi seguimiento».

## 14. Commits de la rama

`b79be0c` marca, tokens, cabecera y pie · `8e9be24` presentación de texto y etapas · `45ab870` pantallas · `d33b5c0` pruebas · y el commit final (ficha con h1 al fallar, buscador en celular, `MOSTRAR_AGENDA`, prueba de contraste, este documento).
