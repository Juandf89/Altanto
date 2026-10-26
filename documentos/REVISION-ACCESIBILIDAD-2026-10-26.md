# Revisión de celular y accesibilidad de la web — 26-oct-2026

Brecha 🟡 «Celular y accesibilidad: sin revisión registrada» de la lista de salida (RNF-USA-01/02, WCAG 2.1 AA).
Alcance: toda la web de la beta (`web/src`). Revisó: sesión de apoyo «celular y accesibilidad», 26-oct-2026.

## 1. Resumen

- La web ya estaba en buen estado: **0 violaciones de axe-core** (reglas WCAG 2.0/2.1 A y AA más buenas prácticas) en las 10 rutas, en escritorio (1280) y celular (375). Sin desborde horizontal en ninguna pantalla a 1280, 375 ni 320 px (excepto la tabla de «Estado de los datos» a 320, corregida).
- Se corrigieron los hallazgos de la tabla de §3 (contraste de bordes de campos, orden de encabezados, título de página por pantalla, reflujo a 320 px, regiones desplazables, objetivos táctiles y nombres accesibles) y se hicieron las **dos mejoras de datos** pedidas (comisión por asignar; texto veraz de la agenda).
- Verificación: `npm run lint && npm run typecheck && npm test && npm run build` pasan; **46 pruebas** (41 + 5 nuevas).
- **No** se ejecutó `copiar_web.mjs` ni se tocó `servidor/public`: el servidor de demostración (puerto 3002) sigue sirviendo la compilación anterior hasta que la sesión principal integre `web/dist`.

## 2. Cómo se revisó

| Qué | Cómo |
|---|---|
| Código | Lectura completa de `Layout`, `piezas`, las 9 pantallas, los componentes y `index.css`. |
| Automática | **axe-core 4.14.0**, instalado **fuera del repo** (carpeta temporal de la sesión; no se cambió ninguna dependencia ni `package.json`). Etiquetas `wcag2a, wcag2aa, wcag21a, wcag21aa, best-practice`. |
| Navegador | Navegador integrado, contra `vite dev` (código fuente actual) con proxy al servidor de demostración (datos DEMO). Rutas: `/`, `/proyectos/:id`, `/seguimiento` (con 2 proyectos y un cambio de estado), `/agenda`, `/medios`, `/consultar`, `/estado-de-los-datos`, `/privacidad`, `/terminos`, ruta inexistente. Anchos 1280, 375 y 320. Se restauró el tamaño de escritorio al terminar. |
| Teclado | Tab real: «Saltar al contenido» aparece con foco visible, Enter lleva el foco a `<main>`, el orden de tabulación sigue el orden visual, anillo de foco de 3 px (2,4 px renderizados) en enlaces y botones. |
| Contraste | Cálculo de razón de contraste para todos los pares de la paleta (ver §5). |
| Objetivos táctiles | Medición de cada enlace/botón/campo visible (≥44 px donde es razonable). |

## 3. Hallazgos por pantalla

Severidad: **A** alta (barrera), **M** media (dificulta), **B** baja (mejora). Estado: ✅ corregido · ⏳ pendiente / decisión.

| Pantalla | Hallazgo | Sev. | Estado |
|---|---|---|---|
| **Todas** | El `<title>` era siempre «Operador Legislativo»: un lector de pantalla no oye cambio al navegar entre pantallas (WCAG 2.4.2). Ahora cada pantalla pone «Título · Operador Legislativo»; el detalle usa «Proyecto 014/2026 · …». (`piezas.tsx`: `Titulo` + `useTituloDePagina`; `DetallePage.tsx`) | M | ✅ |
| **Todas** (campos) | Borde de campos (`--color-regla-fuerte` #8a9a96) con contraste 2,86:1 sobre el fondo del campo; WCAG 1.4.11 pide 3:1. Se oscureció a #75857f (3,77:1 sobre `hoja`, 3,51:1 sobre `papel`). (`index.css`) | M | ✅ |
| **Todas** (campos) | Texto de ayuda (placeholder) con el gris por defecto del navegador, 4,48:1 (justo bajo 4,5:1). Ahora usa `tinta-suave` (7,19:1). (`index.css`) | B | ✅ |
| **Todas** (pie) | Enlaces del pie («Estado de los datos», «Términos de uso», «Documentación de la API») de 18 px de alto: difíciles de tocar en celular. Ahora 44 px de alto, con salto de línea ordenado. (`Layout.tsx`) | M | ✅ |
| **Buscar / Detalle / Seguimiento** | Botones «Seguir»/«Siguiendo», «Marcar como revisado» y «Dejar de seguir» de 40 px de alto. Ahora 44 px (se quitó el `min-h-10` forzado). (`BotonSeguir.tsx`, `SeguimientoPage.tsx`) | B | ✅ |
| **Buscar / Medios** | Al pasar de página, el foco y el scroll se quedaban al final de la lista (donde están los botones). Ahora se vuelve al inicio; el «Página X de Y» ya se anunciaba (`aria-live`). (`Paginacion.tsx`) | M | ✅ |
| **Detalle** | «Volver a la búsqueda» (18 px), «Descargar copia» y «Abrir en el portal» (20 px) con objetivo táctil pequeño. Ahora 44 px. (`DetallePage.tsx`) | B | ✅ |
| **Detalle** | La tabla de votaciones se desplaza horizontalmente en celular, pero la región no se podía enfocar con teclado. Ahora es una región con nombre y `tabIndex=0`. (`DetallePage.tsx`; ver §4: no pude verla con datos reales) | M | ✅ |
| **Mi seguimiento** | Orden de encabezados inválido: `h1` → `h3` (axe `heading-order`; WCAG 1.3.1). Los proyectos pasan a `h2`. (`SeguimientoPage.tsx`) | M | ✅ |
| **Mi seguimiento** | Varios botones «Marcar como revisado» idénticos, sin saber a qué proyecto se refiere cada uno. Ahora el nombre accesible incluye «el proyecto 010/2026S» (como ya hacía «Dejar de seguir»). (`SeguimientoPage.tsx`) | B | ✅ |
| **Estado de los datos** | A 320 px (equivale a 400 % de zoom, WCAG 1.4.10) la columna «Proyectos» quedaba cortada. Ahora la tabla se desplaza dentro de una región enfocable con nombre. (`EstadoDatosPage.tsx`) | M | ✅ |
| **Medios** | Enlaces del ranking («Los 5 más leídos…») con objetivo táctil pequeño. Ahora 44 px. (`MediosPage.tsx`) | B | ✅ |
| **Buscar / Detalle / Consultar** | Comisión vacía mostraba «Sin dato». Ver §6 (mejora de datos a). | — | ✅ |
| **Agenda** | Con la API devolviendo `[]`, decía «No hay sesiones registradas en este período» (sugiere que no hay sesiones, cuando en realidad no hay fuente). Ver §6 (mejora de datos b). | M | ✅ |
| **Buscar** | Todo el contenido (incluidos los resultados) queda dentro de `<form role="search">`: el punto de referencia «búsqueda» abarca también la lista. No impide usar nada; solo hace menos preciso el salto por landmarks. Arreglarlo exige reestructurar el diseño de dos columnas. | B | ⏳ (no se tocó: pide rediseño) |
| **Consultar por número** | Los botones de radio miden 20×20 px (la etiqueta completa, 44 px, sí es objetivo táctil). | B | ✅ ya cumple por la etiqueta |
| **Política / Términos** | El correo de contacto y el enlace a la política son enlaces en línea de 24 px de alto: exentos en AA (enlaces dentro de texto). Sin hallazgos de axe. | B | ✅ sin cambio |
| **Ruta inexistente** | Sin hallazgos. | — | ✅ |

Comprobado y **sin hallazgos**: idioma `es`; enlace «Saltar al contenido» y foco a `<main>` al cambiar de ruta; landmarks (`header`, `nav` con nombre, `main`, `footer`); `aria-current` en la navegación; etiquetas de todos los campos; `fieldset/legend` en cámara y fechas; mensajes de error con `role="alert"` y de carga/resultado con `role="status"`; tablas con `caption` y `scope`; enlaces que abren pestaña nueva avisan («se abre en otra pestaña»); `prefers-reduced-motion` desactiva animaciones y transiciones (regla global en `index.css`); el color nunca es el único canal (la cámara siempre va con su nombre); anillo de foco de 3 px con contraste 5,7:1.

## 4. Lo que NO pude comprobar

- **Lector de pantalla real** (NVDA, JAWS, VoiceOver, TalkBack): todo se verificó con árbol de accesibilidad, axe y lectura del código. Hace falta una pasada manual, sobre todo: anuncio del cambio de pantalla (título + foco en `<main>`), anuncio de resultados de búsqueda y de «Página X de Y», y el orden de lectura de la línea de tiempo.
- **Dispositivos reales**: solo emulación de tamaño en el navegador integrado (375 y 320 px, con agente de usuario móvil). No hay prueba en iOS Safari, Android Chrome ni Firefox; los selectores de fecha nativos se ven distinto en cada uno.
- **Agenda con sesiones**: el demo devuelve `[]` y la API real también; la lista de sesiones (grilla, enlaces a proyectos, «Orden del día») se revisó solo en el código y en una prueba unitaria.
- **Detalle con votaciones, hitos y documentos reales**: el proyecto DEMO no tenía todo; la tabla de votaciones no se vio renderizada en celular. Líneas de tiempo largas y títulos muy largos no se probaron.
- **«Por asignar»** solo se vio en pruebas unitarias: ninguno de los 6 proyectos DEMO tiene la comisión vacía.
- **Estados de carga y error** (429, 503, red caída): cubiertos por las pruebas unitarias existentes, no vistos en pantalla.
- **Zoom del navegador al 200 %, espaciado de texto (1.4.12), modo de contraste forzado de Windows, modo oscuro**: no se probaron (la web no tiene modo oscuro).
- **Contraste de texto sobre estados `hover`** y de la selección de texto: calculado solo para la paleta; no se recorrió cada combinación en pantalla.
- **Motion**: `prefers-reduced-motion` se revisó en el CSS; no se emuló la preferencia en el navegador.
- **Textos legales**: solo se verificó la estructura (encabezados, enlaces, desborde). El contenido es del Product Lead.

## 5. Contraste (razón calculada)

| Par | Razón | Requisito |
|---|---|---|
| tinta sobre papel | 14,52 | 4,5 ✅ |
| tinta-suave sobre papel / hoja | 6,69 / 7,19 | 4,5 ✅ |
| senado sobre senado-fondo · papel sobre senado | 7,63 · 8,53 | 4,5 ✅ |
| camara sobre camara-fondo · papel sobre camara | 5,97 · 6,41 | 4,5 ✅ |
| alerta sobre alerta-fondo · sobre papel | 5,89 · 6,56 | 4,5 ✅ |
| tramite (anillo de foco) sobre papel / hoja | 5,66 / 6,08 | 3 ✅ |
| borde de campo (antes #8a9a96) sobre hoja | 2,86 | 3 ❌ → ✅ con #75857f (3,77 / 3,51) |
| marcador (placeholder) sobre hoja (antes) | 4,48 | 4,5 ⚠ → ✅ 7,19 |

## 6. Mejoras de datos (solo texto veraz y neutro)

**a) Comisión sin dato → «Por asignar».** Con `comision` vacío o nulo, la lista de resultados, el detalle y el resultado de «Consultar por número» muestran «Comisión: **Por asignar**» (antes «Sin dato»). Es una sola función (`textoComision` en `lib/estados.ts`); la etiqueta «Comisión» ya está en la pantalla, por eso el valor es «Por asignar» y no «Comisión por asignar» (que se leería «Comisión: Comisión por asignar»). Si prefieres la frase completa, se cambia en un solo sitio. Cubierto por 2 pruebas nuevas.

**b) Agenda sin sesiones.** Ahora dice, como título, «Todavía no tenemos una fuente para la agenda de sesiones.», y debajo: «Por eso esta pantalla no muestra sesiones y no podemos decir si hay o no sesiones programadas en este período. Para saberlo, consulta la agenda en el portal oficial del Senado o de la Cámara.» También se quitó del subtítulo la frase «cuando el portal los publica», que sugería que el portal alimenta la pantalla. Cubierto por 1 prueba nueva.
**Ojo:** como la API devuelve `[]` tanto cuando no hay fuente como cuando (en el futuro) no haya sesiones en un rango, este texto es veraz hoy pero **habrá que cambiarlo cuando exista la fuente** (ahí sí tendrá sentido «No hay sesiones en este período»). Está en `AgendaPage.tsx`. No se agregó ningún enlace a un portal para no inventar direcciones.

## 7. Propuestas de redacción para las etapas (decide el Product Lead)

**No se cambió nada** de las etapas (ni de `etiquetaEtapa` ni de su significado; P-01 sigue abierta). Contexto: hoy la pantalla solo muestra la etiqueta provisional (p. ej. «En primer debate») y, en el detalle, el «Estado» textual del portal (p. ej. «Con ponencia positiva para primer debate»). El 83 % de los proyectos cae en `radicado` o `primer_debate`, así que esas dos etiquetas son las que más importan.

Estas son **propuestas para validar jurídicamente**, no texto verificado. Criterio: describen lo que el nombre de la etapa dice, sin prometer plazos ni resultados, y remiten al portal como fuente oficial.

| Código | Etiqueta hoy | Propuesta de texto de apoyo (una línea bajo la etapa, o ayuda emergente) |
|---|---|---|
| `radicado` | Radicado | «El proyecto fue presentado en la Secretaría General de la cámara de origen. Todavía no hemos detectado un paso posterior en el portal.» |
| `primer_debate` | En primer debate | «El proyecto está en trámite en la comisión constitucional permanente. Esta etapa agrupa desde la designación de ponentes hasta la votación en comisión; el estado del portal indica en qué punto va.» |
| `aprobado_primer_debate` | Aprobado en primer debate | «La comisión aprobó el proyecto. El siguiente paso es el debate en plenaria.» |
| `segundo_debate` | En segundo debate | «El proyecto está en la plenaria de la cámara.» |
| `aprobado_plenaria` | Aprobado en plenaria | «La plenaria aprobó el proyecto. Si hace falta, sigue el trámite en la otra cámara o la conciliación.» |
| `conciliacion` | En conciliación | «Las dos cámaras aprobaron textos distintos y se concilian.» |
| `sancionado` / `archivado` / `retirado` | igual | Sin texto de apoyo (el nombre basta). |

Dos alternativas de fondo para `radicado` y `primer_debate`, que no son solo de texto:
1. **Mostrar el «Estado» del portal como dato principal** y la etapa como agrupador secundario: el estado textual del portal es más preciso que nuestra etapa deducida.
2. **Subdividir `primer_debate`** (p. ej. «En comisión: ponencia pendiente» / «En comisión: con ponencia») si el scraper puede distinguirlo. Es un cambio de semántica y de backend: queda fuera de esta tarea.

## 8. Decisiones que necesita el Product Lead

1. **Redacción de «Por asignar»**: ¿«Por asignar» (hoy) o «Comisión por asignar» (frase completa)? Además, **verificar que sea veraz**: un valor nulo puede significar que la comisión aún no fue asignada *o* que el scraper no la pudo leer. Si lo segundo es posible, «Por asignar» afirma algo que no sabemos; alternativa neutral: «Aún no publicada en el portal».
2. **Texto de la agenda**: aprobar la redacción de §6b y decidir **hasta cuándo se mantiene** la pantalla «Agenda» en el menú si no habrá fuente en la beta (opciones: dejarla con el aviso, ocultarla del menú, o mantenerla para el lanzamiento con el aviso). Cuando exista la fuente, hay que cambiar el texto.
3. **Textos de apoyo de las etapas** (§7): aprobar, ajustar o descartar las propuestas, y decidir si el «Estado» del portal pasa a ser el dato principal.
4. **Pasada con lector de pantalla y dispositivos reales** antes del 2-nov (§4): ¿quién la hace y en qué dispositivos? Sugerido: NVDA + Firefox/Chrome en Windows y VoiceOver en un iPhone, recorriendo Buscar → Detalle → Seguir → Mi seguimiento.
5. **Compromiso de accesibilidad**: la política y los términos no mencionan accesibilidad. Si se quiere declarar un nivel (p. ej. «buscamos cumplir WCAG 2.1 AA»), conviene decidirlo con el texto en mano; hoy está **verificado por herramienta, no por personas usuarias con discapacidad**.
6. **Reestructurar Buscar** (landmark de búsqueda que envuelve los resultados, §3): ¿vale la pena antes de la apertura o queda para después de la beta? Mi recomendación: después.

## 9. Archivos tocados

`web/src/index.css`, `lib/estados.ts`, `components/{piezas,FilaProyecto,BotonSeguir,Paginacion,Layout}.tsx`, `pages/{AgendaPage,ConsultarPage,DetallePage,EstadoDatosPage,MediosPage,SeguimientoPage}.tsx`, `app.test.tsx` (5 pruebas nuevas y un ajuste de selector: «Marcar como revisado el proyecto 010/2026S»), y este informe. No se hizo commit, push, deploy ni cambio de rama; no se tocó `servidor/` ni `documentos/` salvo este informe. Para ver los cambios en el servidor de demostración falta `npm run build` + integración (`copiar_web.mjs`) por la sesión principal.
