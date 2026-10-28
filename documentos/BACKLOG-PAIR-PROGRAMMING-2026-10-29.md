# Backlog de la sesión de pair programming — jueves 29-oct-2026

Preparado el 28-oct-2026 por el líder técnico. Instalación, ramas, comandos y convenciones: ver `GUIA-ARRANQUE-PAIR-PROGRAMMING-2026-10-29.md` (no se repite aquí). Este documento solo dice **qué** hacer, **con qué prueba primero** y **qué no tocar**.

**Marcas de verificación** (en todo el documento):
- **[R]** reproducido por mí con un script o prueba local (SQLite en memoria, fixtures reales de `servidor/pruebas/fixtures/real/2026-10-16`, sin red, sin producción).
- **[L]** leído en el código o en los fixtures; no lo ejecuté.
- **[S]** suposición mía; hay que comprobarla en la sesión.

**Punto de partida medido hoy:** `npm test` en `servidor/` pasa **185** pruebas (el encargo decía 181; ya hay 4 más), en ~7 s. En `web/`, `npx vitest run` pasa **46** pruebas, pero tarda ~80 s en esta máquina: durante la sesión corran solo el archivo que tocan (`npx vitest run src/ruta/archivo.test.tsx`) y la suite completa una vez antes de entregar. Alcance congelado desde el 28-oct: todo lo de abajo es corrección, calidad, pruebas o robustez; nada es función nueva.

---

## 1. Resumen ejecutivo

- **14 tareas** (7 de tamaño S, 6 de M, 1 de L). Tipos principales: servidor 4 · web 4 · datos 3 · pruebas 2 · docs 1 (varias son mixtas; la tabla de §3 pone el principal).
- **Necesitan decisión del Product Lead antes de empezar:** T-02 (qué hacer con proyectos que salen de trámite), T-10 (redacción de textos de pantalla), T-11 (una frase de «Descargas» en la API; el resto es seguro), T-13 (rangos de la captura, decisión D-2 de la revisión de seguridad), T-14 (ocultar «Agenda»).
- **Seguras para empezar ya:** T-01, T-03, T-04, T-05, T-06, T-07, T-08, T-09 y T-12.
- **Hallazgo nuevo de esta preparación (no estaba en el QA):** hay dos defectos de la corrida diaria que hacen que **una corrección de reglas no llegue a los proyectos ya cargados** y que **un proyecto que sale de trámite quede congelado** con su último estado «en trámite» (T-01 y T-02, ambos [R]). Explican por qué el caso H-04 (Senado 073/26) puede seguir mal en producción aunque su arreglo ya está en `main`.
- **Lo que no pude reproducir o no es defecto del código:** ver §2.
- **Nada de esto se despliega en la sesión.** El guion de la demo congela despliegues desde el miércoles a las 18:00 hasta después del jueves. Ver §9.

---

## 2. Estado de cada hallazgo del QA y del guion

Leyenda de destino: **T-xx** = tarea de este backlog · **No es tarea** = ya resuelto, es de la fuente o es de contenido.

| Hallazgo | Estado tras investigarlo | Destino |
| --- | --- | --- |
| H-01 / G-10 / G-17 (límite de 10 por minuto en `/documentos`) | **[R]** local: 10 GET a `/documentos` dan 404 (el id no existe) y el 11.º da **429** con `Retry-After`. Defaults en `servidor/config.mjs`: 60 general, 10 costoso, 5 captura | **No tocar el límite** (ver §7). Solo T-09 (cómo se ve el 429 en la ficha, lo que el QA no probó) |
| H-02 / G (Agenda en el menú) | **[L]** `web/src/components/Layout.tsx`: el enlace está fijo en el menú | T-14 (decisión) |
| H-03 / G-5 (Medios) | Contenido y etiquetado automático; decisión de producto | No es tarea |
| H-04 / G-1 (073/26 «aprobado en plenaria») | **El arreglo ya está en `main`** (`senado.yaml`, commit `63840c7`, con prueba en `lectores.test.mjs`) **[L]**. Pero la fila ya cargada no se corrige sola: la corrida omite proyectos sin cambio de estado **[R]** y, con el alcance por defecto, salta los que ya no están en trámite **[R]** | T-01 + T-02 |
| H-05 (presupuesto sin etapa) | Dos causas distintas. **Senado 111/26** «PENDIENTE ENVIAR A SANCIÓN»: ninguna regla lo reconoce, etapa `null` **[R]**. **Cámara 152/2026C** «Otro»: es el texto del portal; la regresión `aprobado_plenaria → null` ocurre porque el ETL pisa la etapa con `null` **[R]** | T-03 (Senado). Cámara: variante V-1 de §8 (decisión) |
| H-06 / G-12 (desborde a 375 px) | **[L]** causa: el título del documento en `DetallePage.tsx` no tiene regla de corte; jsdom no mide layout, así que **no lo reproduje en navegador** | T-08 |
| H-07 / G-7 (documentos de la Cámara) | Títulos con extensión y guiones, tipo siempre `texto_radicado`, y entradas «index.xhtml» y «Publicación». **[R]** el parser actual produce los tres defectos con una ficha sintética. El tipo «ponencia» no existe en el CHECK del esquema (cinco valores) **[L]**: **no se puede resolver sin cambiar el esquema** | T-05 (título y basura al leer). El tipo: §8 |
| H-08 (gaceta de 021/26 sin número) | **Ya resuelto** en `63840c7`: `numeroDeGaceta("Segunda Ponencia — Gaceta 1610/26")` devuelve `1610/2026` **[R]**, y `repararNumerosDeGaceta` lo completa al arrancar desde el título **[L]** | No es tarea (comprobar en producción tras el próximo reinicio) |
| H-09 / G-8 (enlaces de Gaceta) | Texto del enlace: es redacción de producto | No es tarea (se puede sumar a T-10 si el PL da la frase) |
| H-10 (etapa casi no distingue; 1 hito en la Cámara) | **[L]** el listado y la ficha de la Cámara no traen hitos (OL-102 §1; el fixture de la ficha no tiene ninguno) | No es tarea (límite de la fuente) |
| H-11 (41 proyectos sin comisión) | **[L]** el fixture de la ficha 435/2026C (sin comisión en el listado) tampoco la trae en la ficha | No es tarea (límite de la fuente) |
| H-12 (títulos truncados o con ruido) | Dato de la fuente; repararlo es inventar texto | Descartada (§8) |
| H-13 (mayúsculas) | Pasar a «formato oración» pierde siglas y nombres propios | Descartada (§8) |
| H-14 (`numeroCruzado` siempre `null`) | **[L]** la causa es mecánica: `proyecto.numero_cruzado` existe y la API lo lee (`consultas.mjs:122`), pero **ningún lector ni el ETL lo escribe**. El portal sí lo da (`nro_senado`, `numero_camara`) | Descartada por ahora (§8): es una función que el guion pide no prometer |
| H-15 (autores con ruido) | **[R]** `autoresSenado("… BARRERA., Dr. GERMAN …")` conserva el punto y el «Dr.» | T-06 |
| H-16 / G-15 («del la Cámara») | **[L]** `BotonSeguir.tsx:48` | T-07 |
| H-17 / G-9 / G-16 (textos desfasados) | **[L]** `EstadoDatosPage.tsx:33`, `info.description` en `herramientas/publicar_openapi.mjs`, y el mensaje del 403 en `web/src/api/client.ts` | T-10 (pantalla) y T-11 (API) |
| H-18 / G-13 (`/docs` con jerga e invitación a «Try it out») | **[L]** el archivo publicado trae 12 códigos `D1x-yy`, 10 `RF-…`, 3 `OQ-…`, 2 «palanca», 3 «redactor» y 2 «fuera del contrato». `iniciar.js` pone `tryItOutEnabled: false`, que solo significa «no abierto por defecto»; el botón se oculta con `supportedSubmitMethods: []` (la opción existe en el bundle local de Swagger UI **[L]**; no la probé en navegador) | T-11 |
| H-19 (`robots.txt` y rutas inexistentes responden HTML con 200) | **[R]** `/robots.txt`, `/sitemap.xml`, `/nada-api.php` y hasta `/assets/no-existe.js` devuelven `index.html` con 200 | T-04 |
| Caché de `/assets/*` sin `Cache-Control` (QA, sección Caché) | **[R] no reproducido:** local el archivo sale con `public, max-age=31536000, immutable` (`crear_app.mjs:292`, y `api.test.mjs:411` lo prueba). Lo que vio el QA en producción debe venir de la capa del hosting **[S]** | No es tarea del código. Verificar con `herramientas/verificar_despliegue.mjs` el día del corte |
| H-20 / G-3 (búsqueda «del texto») | **[L]** el ETL nunca escribe `texto_extraido`. Además, en SQLite la búsqueda solo mira `d.texto_extraido`, mientras que en MariaDB mira `d.titulo` y `d.texto_extraido` (`consultas.mjs`, `condicionTexto`): **las pruebas en SQLite no cubren la búsqueda por título de documento** | T-10 (etiqueta). La diferencia entre motores: §8 |
| H-21 (`X-Atribucion` sin tildes) | Decisión de diseño (cabeceras HTTP) | No es tarea |
| G-2 (votaciones) | **[L]** `DetallePage.tsx:156` | T-10 |
| G-4 (atribución dentro del JSON de exportación) | Cambia el formato de la exportación; lo ve el abogado | No es tarea |
| G-6 (resumen del 26-oct con presupuesto) | Consecuencia de H-05 | V-1 (§8) |
| G-11 (fecha de captura que se renueva) | Texto del guion | No es tarea |
| G-14 (mayúsculas, números compuestos, `numeroCruzado`) | Ver H-13, H-14, H-15 | T-06 (autores); el resto descartado |

---

## 3. Tabla de tareas

Tamaños: **S** 30 min · **M** 60 min · **L** 90 min o más. «PL» = necesita decisión del Product Lead **antes** de empezar.

| ID | Título | Tam. | Tipo | PL | Origen | Archivos principales |
| --- | --- | --- | --- | --- | --- | --- |
| T-01 | Una regla de etapa nueva llega a los proyectos ya cargados | M | datos | No | H-04, H-05 | `raspador/lectores.mjs`, `datos/etl.mjs` |
| T-02 | Un proyecto que sale de trámite se actualiza una última vez | M | datos | **Sí** | H-04 (hallazgo nuevo) | `tareas/programada.mjs` |
| T-03 | Senado: «Pendiente enviar a sanción» tiene etapa | S | datos | No | H-05 | `raspador/config/senado.yaml` |
| T-04 | Rutas con extensión inexistentes responden 404 | S | servidor | No (robots.txt: nota) | H-19 | `crear_app.mjs` |
| T-05 | Documentos de la Cámara: título legible y sin entradas basura | M | servidor | No | H-07 | `datos/documentos_legibles.mjs` (nuevo), `datos/consultas.mjs` |
| T-06 | Autores sin punto final ni «Dr.» al leer | M | servidor | No | H-15 | `datos/nombres.mjs` (nuevo), `datos/consultas.mjs` |
| T-07 | Etiqueta accesible «del la Cámara» | S | web | No | H-16, G-15 | `components/BotonSeguir.tsx` |
| T-08 | Ficha a 375 px: nombres largos de documento | S | web | No | H-06, G-12 | `pages/DetallePage.tsx` |
| T-09 | Prueba: la ficha ante un 429 de `/documentos` | S | pruebas | No | H-01 (lado web) | archivo de prueba nuevo |
| T-10 | Textos de pantalla que ya no son ciertos | S | web | **Sí** (redacción) | G-2, G-3, G-9, H-17, H-20 | `DetallePage.tsx`, `BuscarPage.tsx`, `EstadoDatosPage.tsx`, `api/client.ts` |
| T-11 | API pública sin jerga interna, sin «responden 403» y sin «Try it out» | M | docs | **Sí** (una frase) | H-17, H-18, G-13, G-16 | `documentos/openapi.yaml`, `herramientas/publicar_openapi.mjs`, `servidor/documentacion/*` |
| T-12 | Red de seguridad: fixtures reales a la API y al contrato | L | pruebas | No | H-05, H-07, H-08 (guardas) | archivos de prueba nuevos |
| T-13 | Captura por número: periodo y número con forma | M | servidor | **Sí** (D-2) | RS-02 pendiente | `rutas_v1.mjs`, `mapeo.mjs` |
| T-14 | Menú sin «Agenda» hasta que haya fuente | S | web | **Sí** | H-02 | `components/Layout.tsx` |

### Estado al 28-oct, tarde (actualizado después de redactar el backlog)

Varias tareas ya las hizo el líder técnico con el Product Lead el 28-oct; **no se repiten en la sesión**. Todo está en `main`/`deploy` salvo lo marcado.

| Tarea | Estado |
| --- | --- |
| T-01 | **Hecha** (`80d68fd`): la corrida compara también la etapa. |
| T-02 | **Hecha** (`80d68fd`): lo que sale de trámite se actualiza una última vez; archivado y retirado son etapas distintas. |
| T-07 | **Hecha** (`68982d4`). |
| T-10 | **Hecha** (textos aprobados por el Product Lead el 28-oct): «Todavía no mostramos votaciones.», «Palabras del título» y la frase de «Estado de los datos» sobre el resumen de 9 campos. El mensaje del 403 se deja igual. |
| T-13 | **Hecha**: periodo actual y 3 anteriores; número con letras, dígitos, espacio, punto, barra y guion (`captura_entradas.test.mjs`). |
| T-14 | **Superada**: «Agenda» se había ocultado, pero el mismo día apareció la fuente de la Cámara (API REST de WordPress) y volvió al menú con textos veraces. La agenda del Senado sigue sin fuente (solo PDF). |
| Nuevas y hechas | Agenda de la Cámara (lector + retiro de sesiones fantasma), `robots.txt` y `sitemap.xml`, `estado-tareas`, verificador de la corrida, tope de 2 h de `enCurso`, corridas huérfanas. |

**Siguen abiertas y son buenas para el pair:** T-03, T-04, T-05, T-06, T-08, T-09, T-11 (una frase del Product Lead), T-12; además, nuevas: el fallo intermitente de `gaceta.test.mjs` (dos veces en frío, sin reproducir en 12 corridas), un `.gitattributes` con `* text=auto eol=lf` (decisión del Product Lead; hoy una prueba falla en clones de Windows con `autocrlf=true`), y el lector de la agenda del Senado (rama `worktree-agent-aea8b8115be4480b0`: PDF con `pdfjs-dist`, sin probar en el hosting).

---

## 4. Detalle de las tareas

> Regla para todas: **la prueba se escribe primero y debe fallar** por la razón descrita antes de tocar el código. Para web, las pruebas nuevas van en **archivos nuevos** (`*.test.tsx` junto al componente) y no en `src/app.test.tsx`, para no pisarse entre pares.

### T-01 · Una regla de etapa nueva llega a los proyectos ya cargados — M · datos · seguro

**Por qué importa.** H-04: el 27-oct se corrigió `senado.yaml` para que «RADICADO EN CÁMARA RETIRADO POR EL AUTOR…» sea `retirado`, pero la fila de 073/26 ya estaba cargada con `aprobado_plenaria`. La corrida diaria no la corrige: `FuenteApi.puedeOmitirDetalle` solo compara estado, comisión y fecha de radicación, y si coinciden llama `confirmarProyecto`, que solo anota la fecha de captura. La etapa se calcula en el listado (`base.estadoCodigo`) pero **nunca se compara con la guardada**. Cualquier arreglo de reglas (incluido T-03) solo alcanza a proyectos nuevos o que cambien de estado.

**Verificado.** **[R]** `etapa_obsoleta.mjs` (§10): con el proyecto cargado, la etapa pasada a mano a `aprobado_plenaria` y las reglas nuevas, la segunda corrida pide **0 detalles** y la etapa **sigue en `aprobado_plenaria`**. **[L]** `lectores.mjs:54-61` y `etl.mjs:203-217`.

**Archivos.**
- `servidor/raspador/lectores.mjs` (`puedeOmitirDetalle`)
- `servidor/datos/etl.mjs` (`proyectoPrevio`: agregar `p.etapa` al `SELECT`)
- Prueba nueva: `servidor/pruebas/etapa_reglas.test.mjs`

**Enfoque sugerido.** Que `puedeOmitirDetalle` exija también `(previo.etapa || null) === (base.estadoCodigo || null)`. Si la etapa calculada difiere de la guardada, se pide el detalle y el flujo normal (`upsertProyecto`) la actualiza; no hay escritura nueva ni arranque especial. Alternativa descartada: una reparación al arrancar con `UPDATE` (como `repararNumerosDeGaceta`), porque escribe en producción sin pasar por la huella ni por `cambio_proyecto`.

**La prueba que se escribe primero** (`etapa_reglas.test.mjs`): *«una etapa guardada con reglas anteriores se recalcula en la siguiente corrida aunque el estado no haya cambiado»*. Afirma: tras forzar una etapa vieja en la fila, la segunda corrida pide el detalle una vez y deja la etapa que dan las reglas actuales.

```js
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { FuenteSenado } from "../raspador/lectores.mjs";
import { cargarConfig } from "../raspador/portal.mjs";
import { ejecutarFuente } from "../tareas/programada.mjs";
import { DIR_CONFIG_REAL, FetcherFalso, baseEnMemoria } from "./ayudas.mjs";

const FX = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "real", "2026-10-16");
const leer = (n) => fs.readFileSync(path.join(FX, n), "utf8");
const ahora = () => new Date("2026-10-27T12:00:00Z");
const silencio = { error() {}, warn() {}, log() {} };

test("una etapa guardada con reglas anteriores se recalcula aunque el estado no cambie (H-04)", async () => {
  const crudo = JSON.parse(leer("senado_search_pdly_2026-2027.json"));
  const item = crudo.data.find((i) => i.numero_senado === "298/26"); // «PENDIENTE DE ENVIAR A COMISIÓN» → radicado
  crudo.data = [item];
  const fetcher = new FetcherFalso({
    "POST https://leyes.senado.gov.co/api/search_pdly.php": JSON.stringify(crudo),
    [`https://leyes.senado.gov.co/api/get_detalle_pdly.php?id=${item.id}`]: leer("senado_detalle_pdly_inicial.html"),
  });
  const fuente = new FuenteSenado(cargarConfig(path.join(DIR_CONFIG_REAL, "senado.yaml")), fetcher, { ahora });
  const db = await baseEnMemoria();
  const op = { alcance: "en_tramite", baseline: true, ahora, registro: silencio };
  await ejecutarFuente(db, fuente, op);
  await db.ejecutar("UPDATE proyecto SET etapa = 'primer_debate'"); // como quedó con unas reglas anteriores
  fetcher.pedidas.length = 0;
  await ejecutarFuente(db, fuente, { ...op, baseline: false });
  assert.equal((await db.una("SELECT etapa FROM proyecto")).etapa, "radicado"); // hoy se queda en primer_debate
  assert.equal(fetcher.pedidas.filter((u) => u.includes("get_detalle")).length, 1);
  await db.cerrar();
});
```
Segunda prueba (debe pasar antes y después): con la etapa ya correcta, la segunda corrida sigue pidiendo **cero** detalles. Ya la cubre `lectores.test.mjs` («la segunda vuelta no pide el detalle de lo que no cambió»); no la dupliquen, solo asegúrense de que sigue verde.

**Criterio de aceptación.** La prueba nueva pasa; las 185 existentes siguen pasando; en la corrida normal sin cambios de reglas no aumentan las solicitudes al portal (prueba existente).

**Riesgos y reversión.** La primera corrida después del despliegue pedirá el detalle de cada proyecto cuya etapa guardada difiera de la calculada: se espera un número pequeño (073/26, 111/26 con T-03, quizá algunos más; **cuántos hay en producción es [S]**, no lo consulté). Una ficha de la Cámara pesa ~750 KB, una del Senado ~13 KB. Esos proyectos pasarán por `upsertProyecto` y **generarán `cambio_etapa` en el resumen diario** (correcciones, no trámite): avisar al PL (§9). Reversión: quitar la condición; sin migraciones ni datos que deshacer.

**Dependencias.** Hace falta para que T-03 tenga efecto sobre 111/26 en producción. T-02 se apoya en esta tarea.
**Conflictos de archivo.** Ninguno con otras tareas. Misma zona que T-02 y T-03 (mismo par).

---

### T-02 · Un proyecto que sale de trámite se actualiza una última vez — M · datos · **necesita decisión del PL**

**Por qué importa.** Hallazgo nuevo. Con el alcance por defecto (`en_tramite`, `config.mjs:65`), `ejecutarFuente` descarta con `continue` todo registro del listado cuyo `enTramite` sea falso **antes de mirar la base** (`tareas/programada.mjs:80`). Un proyecto ya cargado que el portal pasa a ARCHIVADO o RETIRADO deja de actualizarse: la API sigue diciendo «en primer debate» para siempre. Para una herramienta de seguimiento, «el proyecto que sigues fue archivado» es justo el cambio que más importa. También deja sin efecto el arreglo de 073/26: bajo la regla nueva ya no está en trámite, así que se salta.

**Verificado.** **[R]** `salida_de_tramite.mjs` (§10): 298/26 cargado «PENDIENTE DE ENVIAR A COMISIÓN»; el portal lo pasa a «ARCHIVADO POR RETIRO DEL AUTOR»; la segunda corrida da `vistos: 0` y la fila conserva estado y etapa viejos.

**Decisión que se necesita (PL).** ¿Se acepta que los proyectos ya cargados que dejan el trámite se actualicen y pasen a mostrarse como «Archivado» o «Retirado» (hoy la web ya tiene esas etiquetas)? Efecto visible: el contador «718 en trámite» dejará de ser exacto por construcción (incluirá archivados que estuvieron cargados), y el resumen diario anunciará esos cambios. **Recomendación del líder técnico: sí**, porque lo contrario muestra datos falsos. Si el PL dice no, la tarea se descarta y se documenta el límite.

**Archivos.** `servidor/tareas/programada.mjs` (condición del `continue`); prueba nueva `servidor/pruebas/salida_de_tramite.test.mjs`.

**Enfoque.** Si `alcance === "en_tramite"` y `!base.enTramite`: consultar `proyectoPrevio`; si **no** hay fila, `continue` (no se cargan archivados nuevos); si **hay** fila, seguir el flujo normal (se detecta el cambio de estado, se pide el detalle una vez, se registra `cambio_estado` y `cambio_etapa`). Una vez igualados estado y etapa (T-01), las corridas siguientes solo hacen `confirmarProyecto`.

**La prueba que se escribe primero:** *«un proyecto cargado que el portal archiva se actualiza una vez; uno archivado que nunca se cargó no se carga»*. Mismo montaje que T-01, con alcance `en_tramite`. **Ojo:** el detalle falso debe cambiar también el texto del estado (`.replace("PENDIENTE DE ENVIAR A COMISIÓN", "ARCHIVADO POR RETIRO DEL AUTOR")`), porque el lector toma el estado del detalle y no del listado.

```js
item.estado = "ARCHIVADO POR RETIRO DEL AUTOR";
fetcher.paginas["POST https://leyes.senado.gov.co/api/search_pdly.php"] = JSON.stringify({ ...crudo, data: [item] });
fetcher.paginas[`https://leyes.senado.gov.co/api/get_detalle_pdly.php?id=${item.id}`] =
  leer("senado_detalle_pdly_inicial.html").replace("PENDIENTE DE ENVIAR A COMISIÓN", item.estado);
await ejecutarFuente(db, fuente, { ...op, baseline: false });
const p = await db.una("SELECT estado_actual, etapa FROM proyecto");
assert.deepEqual([p.estado_actual, p.etapa], ["ARCHIVADO POR RETIRO DEL AUTOR", "retirado"]); // hoy: sigue «PENDIENTE DE ENVIAR A COMISIÓN» / radicado
const cambios = await db.todas("SELECT tipo_cambio FROM cambio_proyecto");
assert.deepEqual(cambios.map((c) => c.tipo_cambio).sort(), ["cambio_estado", "cambio_etapa"]);
// y un archivado que nunca estuvo en la base sigue sin cargarse: partir de una base vacía con 209/26 («ARCHIVADO POR RETIRO DEL AUTOR») y afirmar 0 filas
```

**Criterio de aceptación.** Prueba nueva verde; `lectores.test.mjs`, `tareas.test.mjs` y `tarea_programada.test.mjs` siguen verdes (revisen los contadores `vistos` y `exitos`: pueden cambiar si algún caso previo cargaba un archivado).

**Riesgos y reversión.** Las filas de proyectos archivados dejarán de ser «congeladas» y pasarán a recibir `UPDATE` en la corrida (pocas). El resumen diario del primer día traerá esos cambios. Revertir: restaurar el `continue` incondicional.
**Dependencias.** Después de T-01. **Conflictos:** `programada.mjs` no lo toca nadie más; mismo par que T-01.

---

### T-03 · Senado: «Pendiente enviar a sanción» tiene etapa — S · datos · seguro

**Por qué importa.** H-05: Senado 111/26 (el presupuesto, de lo más visible) sale con `etapa: null`. **[R]** `codigoEstado("PENDIENTE ENVIAR A SANCIÓN")` y la variante «PENDIENTE DE ENVIAR A SANCIÓN» devuelven `null`. Ningún patrón de `senado.yaml` la cubre. El anexo 4 de `OL-102-EVIDENCIA-2026-10-16.md` ya asigna `aprobado_plenaria` a «Sanción Presidencial» de la Cámara; es la misma lectura. **No cambia el significado de las etapas (P-01 sigue abierta): solo reconoce un estado ya visto.** El texto exacto salió del QA (111/26); la variante «DE» es [S].

**Archivos.** `servidor/raspador/config/senado.yaml`; `servidor/pruebas/lectores.test.mjs` (una prueba, junto a la de «retirado»).

**Enfoque.** Agregar `- { patron: "enviar a sancion", codigo: "aprobado_plenaria" }` en `estados:` (después de las reglas de retiro; no choca con «pendiente de enviar a comision» porque dice «sancion»).

**La prueba que se escribe primero:**
```js
test("Senado: «pendiente enviar a sanción» es aprobado_plenaria y no queda sin etapa (QA 27-oct, 111/26)", () => {
  const { fuente } = senado();
  for (const e of ["PENDIENTE ENVIAR A SANCIÓN", "PENDIENTE DE ENVIAR A SANCIÓN"]) {
    assert.equal(fuente.codigoEstado(e), "aprobado_plenaria", e); // hoy: null
  }
  assert.equal(fuente.codigoEstado("PENDIENTE DE ENVIAR A COMISIÓN"), "radicado"); // no se confunde
});
```
**Criterio de aceptación.** Verde esa prueba y toda la suite.
**Riesgos y reversión.** Sola **no cambia nada en producción para 111/26**: su estado no cambia, así que la corrida lo omite (ver T-01). Revertir: quitar la línea.
**Dependencias.** T-01 para que llegue a producción. **Conflictos:** `lectores.test.mjs` (un bloque nuevo al final; T-01 usa archivo propio).

---

### T-04 · Rutas con extensión inexistentes responden 404 — S · servidor · seguro

**Por qué importa.** H-19. **[R]** (`spa_y_cabeceras.mjs`): con la web servida, `/robots.txt`, `/sitemap.xml`, `/nada-api.php` y `/assets/no-existe.js` devuelven `index.html` con **200**. Tras un despliegue, un navegador que pida un `/assets/…js` viejo recibiría HTML con 200 en lugar de un 404 claro. Los rastreadores leen HTML como si fuera `robots.txt`.

**Archivos.** `servidor/crear_app.mjs` (el `app.get(/^\/(?!v1\/|interno\/|health$).*/ …)` de la SPA, ~línea 296); prueba nueva `servidor/pruebas/estaticos.test.mjs` (la prueba existente `api.test.mjs` «sirve la web compilada…» no debe cambiar).

**Enfoque.** Que el respaldo a `index.html` solo atienda rutas **sin extensión** y fuera de `/assets/`; el resto pasa a `next()` y cae en el 404 en problem+json que ya existe al final. Las rutas del cliente (`/proyectos/<uuid>`, `/seguimiento`, `/terminos`…) no llevan punto.

**La prueba que se escribe primero:**
```js
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { iniciarApp } from "./ayudas.mjs";

test("una ruta con extensión que no existe da 404 y no la página de la app (QA H-19)", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ol-public-"));
  fs.mkdirSync(path.join(dir, "assets"));
  fs.writeFileSync(path.join(dir, "index.html"), "<html><body>app</body></html>");
  const h = await iniciarApp({ dirPublica: dir });
  try {
    for (const ruta of ["/robots.txt", "/sitemap.xml", "/nada-api.php", "/assets/no-existe.js"]) {
      const r = await h.pedir(ruta);
      assert.equal(r.status, 404, ruta); // hoy: 200
      assert.doesNotMatch(r.texto, /<html>/, ruta);
    }
    assert.equal((await h.pedir("/proyectos/abc")).status, 200); // ruta del cliente: sigue igual
    assert.equal((await h.pedir("/")).status, 200);
  } finally {
    await h.cerrar();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
```
**Criterio de aceptación.** Prueba verde; `api.test.mjs` y `documentacion.test.mjs` verdes (`/docs` y `/openapi.yaml` se sirven antes del respaldo).
**Riesgos y reversión.** `/robots.txt` pasa de «HTML con 200» a 404, que para un rastreador equivale a «sin restricciones» (igual que hoy en la práctica). **Qué decir en robots.txt** (indexar o no la beta) es decisión del PL y **no** forma parte de esta tarea. Revertir: restaurar el patrón.
**Dependencias.** Ninguna. **Conflictos:** ninguno (`crear_app.mjs` no lo toca otra tarea; ver §7 sobre `diagnostico-red`).

---

### T-05 · Documentos de la Cámara: título legible y sin entradas basura — M · servidor · seguro

**Por qué importa.** H-07 / G-7: en la ficha de la Cámara los documentos se ven como `PONENCIA-PRIMER-DEBATE-_PAL_244_2026_MANIZALES-DISTRITO-sf.docx` y aparecen «index.xhtml» y «Publicación», que no son documentos.

**Verificado.** **[R]** `h07_documentos_camara.mjs`: con una ficha sintética, el parser actual da título con extensión (`.docx`), `index.xhtml` y «Publicación» (cuando el enlace termina en `/`). **[L]** el parser ya descarta enlaces de otro origen (RS-09, 26-oct): es posible que las filas basura de producción sean **anteriores** a ese arreglo; **no sé si son históricas o si el portal sigue entregándolas [S]**.

**Por qué se arregla al leer y no en el lector.** **[L]** `sincronizarHijos` (`etl.mjs:239-249`) hace `continue` con los documentos ya existentes (no actualiza título ni tipo), y `detalle_solo_si_cambia` evita volver a pedir la ficha de lo que no cambió. Un cambio en el parser no llegaría a las filas ya guardadas. Arreglarlo en `documentosDeProyecto` aplica a todo, no escribe en producción y se revierte con un commit.

**Fuera de alcance:** el **tipo** «ponencia» no existe en el `CHECK` de `documento.tipo` (solo `texto_radicado`, `ficha_tecnica_*`, `gaceta_congreso`, `informe_legislativo_senado`). Añadirlo es cambio de esquema: **no**.

**Archivos.** Módulo nuevo `servidor/datos/documentos_legibles.mjs` (funciones puras `tituloLegible(titulo)` y `esEntradaInutil({ titulo, url_origen })`); `servidor/datos/consultas.mjs` (solo la función `documentosDeProyecto`); prueba nueva `servidor/pruebas/documentos_legibles.test.mjs`.

**Enfoque.** `tituloLegible`: solo si el título **no tiene espacios** (es un nombre de archivo): quitar la extensión (`.pdf .docx .doc .xhtml`…), cambiar `-` y `_` por espacio y colapsar espacios. Los títulos con espacios («Texto radicado», «Primera Ponencia — GACETA 1302/2026») no se tocan. `esEntradaInutil`: título `index.xhtml` o `Publicación` **y** URL cuyo último tramo no es un archivo con extensión de documento (o es `index.xhtml`). No filtrar por título solo.

**La prueba que se escribe primero:**
```js
import assert from "node:assert/strict";
import test from "node:test";
import { crearEjecucion } from "../datos/ejecuciones.mjs";
import { upsertProyecto } from "../datos/etl.mjs";
import { registroDocumento, registroProyecto } from "../raspador/modelos.mjs";
import { iniciarApp } from "./ayudas.mjs";

test("Cámara: los documentos salen con título legible y sin entradas que no son documentos (QA H-07)", async () => {
  const h = await iniciarApp();
  try {
    const ejecucionId = await crearEjecucion(h.db, { objetivo: "proyectos", disparador: "programado", estado: "en_curso" });
    const doc = (url, titulo) => registroDocumento({ url, tipo: "Publicación", titulo });
    const reg = registroProyecto({
      camara: "camara", numero: "244/2026C", titulo: "Acto legislativo de prueba", legislatura: "2026-2027", fechaRadicacion: "2026-09-01",
      documentos: [
        doc("https://www.camara.gov.co/wp-content/uploads/2026/10/PONENCIA-PRIMER-DEBATE-_PAL_244_2026_MANIZALES-DISTRITO-sf.docx", "PONENCIA-PRIMER-DEBATE-_PAL_244_2026_MANIZALES-DISTRITO-sf.docx"),
        doc("https://www.camara.gov.co/wp-content/uploads/2026/10/doc/index.xhtml", "index.xhtml"),
        doc("https://www.camara.gov.co/", "Publicación"),
        registroDocumento({ url: "https://www.camara.gov.co/x/texto.pdf", tipo: "Texto radicado", titulo: "Texto radicado" }),
      ],
    });
    const { proyectoId } = await h.db.transaccion((tx) => upsertProyecto(tx, reg, { ejecucionId, origen: "programada", ahora: new Date("2026-10-27T12:00:00Z") }));
    const docs = (await h.pedir(`/v1/proyectos/${proyectoId}/documentos`)).json;
    assert.deepEqual(docs.map((d) => d.titulo).sort(), ["PONENCIA PRIMER DEBATE PAL 244 2026 MANIZALES DISTRITO sf", "Texto radicado"]); // hoy: 4 entradas, con extensión
  } finally {
    await h.cerrar();
  }
});
```
Añadan pruebas unitarias de las dos funciones (casos límite: título vacío, `null`, mayúsculas en la extensión, URL con parámetros).

**Criterio de aceptación.** Prueba verde; `gaceta.test.mjs` (orden de documentos) y `api.test.mjs` verdes; la forma del JSON de un documento no cambia (mismas claves).
**Riesgos y reversión.** El `ORDER BY tipo, titulo, url_origen, id` sigue usando el título guardado, no el legible (el orden visible puede no ser alfabético por título legible; aceptable). El filtro **oculta** filas, no las borra. Si un documento legítimo se llamara «Publicación», desaparecería: por eso se exige también la URL sin archivo. Revertir: quitar la llamada en `consultas.mjs`.
**Dependencias.** Ninguna. **Conflictos:** `consultas.mjs` también lo edita T-06 (función distinta, hunks distintos): por eso van en pares/rondas distintos y T-05 aterriza primero.

---

### T-06 · Autores sin punto final ni «Dr.» al leer — M · servidor · seguro

**Por qué importa.** H-15 / G-14: «DIANA MARTIZA ÁLVAREZ BARRERA.», «Dr. GERMAN AVILA PLAZAS» (marcado `congresista`).

**Verificado.** **[R]** `estados_y_autores.mjs`: `autoresSenado` conserva ambos. **[R] Trampa importante:** si se «arregla» el lector, `obtenerParticipante` crea un participante nuevo («ANDRÉS GUERRA HOYOS») y `sincronizarHijos` **no borra el vínculo viejo** («…HOYOS.»): el mismo autor sale **dos veces** en el proyecto ya cargado (reproducido). Por eso se normaliza **al leer**, no al escribir.

**Archivos.** Módulo nuevo `servidor/datos/nombres.mjs` (`nombreVisible(nombre)`); `servidor/datos/consultas.mjs` (solo `detalleProyecto`: limpiar y deduplicar por `(nombreVisible, rol)`); prueba nueva `servidor/pruebas/nombres.test.mjs`.

**Enfoque.** `nombreVisible`: recortar espacios; quitar un punto final solo si la palabra final tiene 3 letras o más (no «Juan P.»); quitar un «Dr./Dra./Dr. » **al inicio**. No tocar «Ministro … Dr. X» (medio). No cambiar `tipo` (viene de la base; corregir el tipo exigiría datos).

**La prueba que se escribe primero:**
```js
test("nombreVisible quita el punto final y el «Dr.» inicial sin tocar iniciales ni cargos", () => {
  assert.equal(nombreVisible("DIANA MARTIZA ÁLVAREZ BARRERA."), "DIANA MARTIZA ÁLVAREZ BARRERA");
  assert.equal(nombreVisible("Dr. GERMAN AVILA PLAZAS"), "GERMAN AVILA PLAZAS");
  assert.equal(nombreVisible("Juan P."), "Juan P.");
  assert.equal(nombreVisible("Ministro de Hacienda y Crédito Público Dr. Fulano"), "Ministro de Hacienda y Crédito Público Dr. Fulano");
});
test("detalle: un autor guardado con y sin punto sale una sola vez", async () => {
  // cargar un proyecto con autores ["ANDRÉS GUERRA HOYOS.", "ANDRÉS GUERRA HOYOS"] (dos participantes distintos) y pedir /v1/proyectos/{id}
  // afirmar: participantes.map(p => p.nombre) deepEqual ["ANDRÉS GUERRA HOYOS"]   // hoy: dos
});
```
**Criterio de aceptación.** Verde; `api.test.mjs` verde (hay pruebas de `participantes`); el orden (`ORDER BY pp.rol, pa.nombre`) se conserva.
**Riesgos y reversión.** Cosmético; la base no cambia. Revertir: quitar la llamada.
**Dependencias.** Después de T-05 (mismo archivo `consultas.mjs`). **Conflictos:** `consultas.mjs` con T-05.

---

### T-07 · Etiqueta accesible «del la Cámara» — S · web · seguro

**Por qué importa.** H-16 / G-15: el lector de pantalla dice «Seguir el proyecto 458/2026C **del la** Cámara». **[L]** `web/src/components/BotonSeguir.tsx:48`: `del {… ? "Senado" : "la Cámara"}`. El texto visible no tiene el error; solo el `sr-only`.

**Archivos.** `web/src/components/BotonSeguir.tsx`; prueba nueva `web/src/components/BotonSeguir.test.tsx`.

**Enfoque.** Elegir la preposición junto con el nombre: `{senado ? "del Senado" : "de la Cámara"}`.

**La prueba que se escribe primero:**
```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BotonSeguir } from "./BotonSeguir";

const p = (corporacionOrigen: "senado" | "camara", numero: string) =>
  ({ id: "0b6f1d2e-5a3c-4c6e-9d8a-1f2e3d4c5b6a", corporacionOrigen, tipo: "proyecto_ley" as const, numero, titulo: "T" });

describe("BotonSeguir", () => {
  it("el nombre accesible usa «de la Cámara» y «del Senado» (QA H-16)", () => {
    const { unmount } = render(<BotonSeguir p={p("camara", "458/2026C")} />);
    expect(screen.getByRole("button", { name: "Seguir el proyecto 458/2026C de la Cámara" })).toBeInTheDocument(); // hoy: «del la Cámara»
    unmount();
    render(<BotonSeguir p={p("senado", "193/26")} />);
    expect(screen.getByRole("button", { name: "Seguir el proyecto 193/26 del Senado" })).toBeInTheDocument();
  });
});
```
**Criterio de aceptación.** Verde; `app.test.tsx` (usa `/Seguir/` y `/Siguiendo/`) sigue verde; `npm run lint && npm run typecheck`.
**Riesgos y reversión.** Ninguno. Una línea.
**Dependencias.** Ninguna. **Conflictos:** ninguno.

---

### T-08 · Ficha a 375 px: nombres largos de documento — S · web · seguro

**Por qué importa.** H-06 / G-12: a 375 px la ficha de proyectos de la Cámara con documentos de nombre largo se desborda (420 px medidos contra 375 por el QA). **[L]** `web/src/pages/DetallePage.tsx:176`: `<span className="font-medium">` con el título dentro de un `li` `flex flex-wrap`, sin regla de corte; el enlace «Abrir en el portal» tampoco. **No lo reproduje en navegador** (jsdom no hace layout).

**Archivos.** `web/src/pages/DetallePage.tsx` (solo el `li` de documentos); prueba nueva `web/src/pages/DetalleDocumentos.test.tsx`.

**Enfoque.** Tailwind 4.3.3 (instalado) trae `wrap-anywhere` (lo vi en `node_modules/tailwindcss/dist/lib.js`): `className="font-medium wrap-anywhere"` y `min-w-0` en el contenedor si hace falta. Verificar **a ojo** a 375 px con `npm run dev` y un documento sintético de nombre largo (cuidado: el servidor de demostración `npm run demo` de `servidor/` borra y regenera `servidor/datos-dev.db`; mejor simular la API con `simularApi` o con un proxy a datos de prueba).

**La prueba que se escribe primero** (afirma la clase, porque no se puede medir): *«el título de un documento tiene regla de corte»*.
```tsx
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ID1, proyectoCompleto, simularApi, verApp } from "../test/utiles";

describe("ficha: documentos con nombre largo", () => {
  it("el título se puede partir en cualquier punto para no desbordar en celular (QA H-06)", async () => {
    const largo = "PONENCIA-PRIMER-DEBATE-_PAL_244_2026_MANIZALES-DISTRITO-sf.docx";
    simularApi({
      [`/proyectos/${ID1}/hitos`]: { json: [] },
      [`/proyectos/${ID1}/documentos`]: { json: [{ id: "d1", tipo: "texto_radicado", titulo: largo, gacetaNumero: null, gacetaFecha: null, urlOrigen: "https://example.org/a.docx", urlDescarga: null, hashSha256: null, capturadoAt: "2026-10-14T07:00:00-05:00" }] },
      [`/proyectos/${ID1}`]: { json: proyectoCompleto() },
    });
    verApp(`/proyectos/${ID1}`);
    expect(await screen.findByText(largo)).toHaveClass("wrap-anywhere"); // hoy: falla
  });
});
```
**Criterio de aceptación.** Prueba verde; lint, typecheck, build; **revisión visual a 375 px** hecha por el par (dejar una línea en la entrega: qué pantalla y qué ancho).
**Riesgos y reversión.** Bajo. Revertir la clase.
**Dependencias.** Ninguna. **Conflictos:** `DetallePage.tsx` con T-10 (otra parte del archivo; mismo par, T-10 después).

---

### T-09 · Prueba: la ficha ante un 429 de `/documentos` — S · pruebas (web) · seguro

**Por qué importa.** H-01 / G-10: el QA no probó qué ve una persona al toparse con el límite de 10 por minuto, y es el riesgo más probable en la sala. Esta tarea **no toca el límite** (§7): fija con una prueba lo que la web hace hoy.

**Verificado.** **[L]** `DetallePage.tsx`: la sección de documentos tiene su propio `ErrorPanel` con «Intentar de nuevo», así que lo esperable es que la ficha siga viva y solo falle esa sección. **[S]** nunca se ha probado: si la prueba falla (por ejemplo, un reintento automático o un error que tumba la ficha), es un defecto real.

**Archivos.** Solo prueba nueva `web/src/pages/DetalleLimite.test.tsx`.

**La prueba que se escribe primero** (en este caso puede pasar al primer intento; si pasa, queda como red de seguridad y se anota «caracterización»):
```tsx
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ID1, proyectoCompleto, simularApi, verApp } from "../test/utiles";

describe("ficha con el límite por IP", () => {
  it("si /documentos da 429, la ficha sigue visible y esa sección dice cuánto esperar (QA H-01)", async () => {
    simularApi({
      [`/proyectos/${ID1}/hitos`]: { json: [] },
      [`/proyectos/${ID1}/documentos`]: { status: 429, json: { status: 429, title: "x", detail: "x" }, headers: { "Retry-After": "34" } },
      [`/proyectos/${ID1}`]: { json: proyectoCompleto() },
    });
    verApp(`/proyectos/${ID1}`);
    expect(await screen.findByRole("heading", { level: 1, name: /se prueba algo/ })).toBeInTheDocument();
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("Espera 34 segundos");
    expect(within(alerta).getByRole("button", { name: "Intentar de nuevo" })).toBeInTheDocument();
  });
});
```
Añadan el caso en que el 429 llega en `/proyectos/{id}` (la ficha entera): debe verse el aviso y el botón, sin pantalla en blanco.

**Criterio de aceptación.** Verde; si encuentran un defecto, descríbanlo en la entrega en vez de arreglarlo ahí mismo si requiere decisión de texto.
**Riesgos y reversión.** Ninguno (solo pruebas).
**Dependencias.** Ninguna. **Conflictos:** ninguno (archivo nuevo).

---

### T-10 · Textos de pantalla que ya no son ciertos — S · web · **necesita decisión del PL (redacción)**

**Por qué importa.** El guion (G-2, G-3, G-9) y el QA (H-17, H-20) los listan como correcciones de una línea. Afirman más de lo que sabemos o contradicen una decisión ya tomada.

| Dónde | Hoy | Problema | Propuesta (a aprobar por el PL) |
| --- | --- | --- | --- |
| `DetallePage.tsx:156` | «El portal no ha publicado votaciones para este proyecto.» | El lector no extrae votaciones **[L]** | «Todavía no mostramos votaciones.» (la del guion) |
| `BuscarPage.tsx:83` | «Palabras del título o del texto» | `texto_extraido` nunca se escribe **[L]** | «Palabras del título» (la del guion: «Busca en títulos») |
| `EstadoDatosPage.tsx:33` | «Cada fuente se habilita cuando están registradas sus condiciones de reutilización.» | Ambas fuentes están habilitadas por decisión del 26-oct | Decir que la descarga es un resumen de 9 campos con atribución (alineado con Términos §5) |
| `api/client.ts` (caso 403) | «Se habilita cuando se registran sus condiciones de uso» | Solo sale hoy con el interruptor de emergencia | Dejarlo o reformular (decide el PL) |

**Archivos.** `web/src/pages/DetallePage.tsx`, `web/src/pages/BuscarPage.tsx`, `web/src/pages/EstadoDatosPage.tsx`, `web/src/api/client.ts`; prueba nueva `web/src/textos.test.tsx`. **Ojo:** `app.test.tsx:445` afirma «todavía no está habilitada» para el 403 y `app.test.tsx:76` usa `getByLabelText(/Palabras del título/)` (sigue valiendo con la etiqueta nueva). Si cambia el mensaje del 403, hay que actualizar ese test y avisarlo en la entrega. **No tocar `LegalPages.tsx`** (textos legales: PL y abogado).

**La prueba que se escribe primero:** una por texto, con la frase que apruebe el PL; el ejemplo asume las del guion.
```tsx
it("sin votaciones no afirma lo que el lector no sabe (G-2)", async () => {
  /* misma simulación de T-09 con hitos [] y documentos [] */
  expect(await screen.findByText("Todavía no mostramos votaciones.")).toBeInTheDocument(); // hoy: «El portal no ha publicado votaciones…»
});
it("la caja de búsqueda no promete texto completo (G-3)", async () => {
  /* verApp("/") con /proyectos y /comisiones simulados */
  expect(await screen.findByLabelText("Palabras del título")).toBeInTheDocument();
});
```
**Criterio de aceptación.** Textos aprobados por el PL aplicados; pruebas verdes; lint, typecheck, build.
**Riesgos y reversión.** Texto solo. Si el PL no responde antes de la sesión, **saltar esta tarea**.
**Dependencias.** Ninguna técnica. **Conflictos:** `DetallePage.tsx` con T-08 (mismo par, T-08 antes).

---

### T-11 · API pública sin jerga interna, sin «responden 403» y sin «Try it out» — M · docs/servidor · **una frase necesita OK del PL**

**Por qué importa.** H-17, H-18, G-13, G-16. La pantalla `/docs` y `/openapi.yaml` son lo primero que verá alguien técnico. **[L]** conteo en `servidor/documentacion/openapi.yaml`: 12 códigos `D1x-yy`, 10 `RF-…`, 3 `OQ-…`, 2 «palanca», 3 «propuesta del redactor», 2 «fuera del contrato original»; y la descripción general dice que exportación y descargas «mientras tanto responden 403».

**Archivos (en este orden).**
1. `documentos/openapi.yaml` (contrato completo, es la fuente) y la constante `DESCRIPCION` en `herramientas/publicar_openapi.mjs`.
2. Regenerar: `node herramientas/publicar_openapi.mjs` (escribe `servidor/documentacion/openapi.yaml`; **no se edita a mano**).
3. `servidor/documentacion/iniciar.js`: agregar `supportedSubmitMethods: []` para ocultar «Try it out» **[S: probarlo en `/docs/` local]**.
4. `servidor/pruebas/documentacion.test.mjs`.

**Enfoque.** Reescribir cada descripción en lenguaje de usuario de la API (quitar ids internos, no el contenido útil). La frase de «Descargas» debe decir que la exportación está habilitada para la Cámara y el Senado, con atribución en `X-Atribucion` y los Términos §5; **esa frase la aprueba el PL** (nunca dejar «mientras tanto responden 403», que es falso hoy). Los textos de error de `rutas_v1.mjs` que traen «(D13-16)» van en la respuesta pública 403 de la exportación: cambiarlos es opcional y **debe ir en la misma entrega** porque hay pruebas que los leen (revisen con `grep`).

**La prueba que se escribe primero** (en `documentacion.test.mjs`):
```js
test("la especificación publicada no trae jerga interna ni dice que la exportación responde 403 (QA H-17/H-18)", () => {
  const texto = fs.readFileSync(path.join(AQUI, "..", "documentacion", "openapi.yaml"), "utf8");
  for (const mal of [/\bD1\d-\d+/, /\bRF-[A-Z]+-\d+/, /\bOQ-\d+/, /propuesta del redactor/i, /fuera del contrato original/i, /palanca L\d/i, /mientras tanto responden 403/]) {
    assert.doesNotMatch(texto, mal, String(mal)); // hoy: todas fallan
  }
});
test("Swagger UI no ofrece «Try it out»", () => {
  assert.match(fs.readFileSync(path.join(AQUI, "..", "documentacion", "iniciar.js"), "utf8"), /supportedSubmitMethods:\s*\[\s*\]/);
});
```
La prueba existente «la copia publicada está al día con el contrato completo» obliga a regenerar el archivo: es la red de seguridad contra editar a mano.

**Criterio de aceptación.** Pruebas nuevas y las 4 de `documentacion.test.mjs` verdes; abrir `/docs/` local (con `iniciarApp` o `npm run demo` en un puerto libre; ver advertencia de T-08) y comprobar que no hay botón «Try it out» y que se lee bien.
**Riesgos y reversión.** Texto y un archivo estático. Cuidado con el contrato: no tocar `x-ola` ni rutas (la prueba «las operaciones … son exactamente las rutas del servidor» lo vigila). Revertir: `git checkout` de los 3 archivos y regenerar.
**Dependencias.** Frase del PL. **Conflictos:** ninguno con otras tareas.

---

### T-12 · Red de seguridad: fixtures reales a la API y al contrato — L · pruebas · seguro (si sobra tiempo)

**Por qué importa.** Los lectores se prueban contra capturas reales y la API contra datos sintéticos; **nada une ambos extremos**. Esta tarea fija esa unión para que T-01 a T-06 no se rompan entre sí y para detectar divergencias con el contrato OpenAPI.

**Verificado.** **[R]** `real_a_api.mjs`: cargar el Senado y la Cámara reales por `ejecutarFuente` con `FetcherFalso` y leer la API funciona. **Cuidado:** solo hay detalle real para dos proyectos del Senado (ids 10222 y 10116) y una ficha de la Cámara (435/2026C); con los 16 del listado, 12 fallan por falta de detalle y no se cargan. El montaje debe **filtrar el listado a esos tres** (como hace ya `lectores.test.mjs` con `soloDosDetalles`). **[R]** `contrato.mjs`: con esos datos, todas las claves de `/proyectos`, `/proyectos/{id}`, `/hitos`, `/documentos`, `/estado`, `/comisiones` y `/estado-datos` están en el contrato publicado (hoy sin divergencias).

**Archivos.** Dos archivos de prueba nuevos, `servidor/pruebas/real_a_api.test.mjs` y `servidor/pruebas/contrato.test.mjs`. **No tocar `ayudas.mjs`** (compartido): copien el montaje dentro de cada archivo.

**Qué afirman.**
- `real_a_api`: etapas esperadas de los tres proyectos; 193/26 con 9 participantes y documentos `[gaceta 1143/2026, gaceta 1302/2026, texto_radicado]`; `numeroCruzado` es `null` (documenta H-14); 435/2026C con un documento de título `PL-MATRICULA-EXTRAORDINARIA` y un hito.
- `contrato`: función `revisar(valor, esquema)` que recorre `$ref`/`allOf` y falla si una respuesta trae una clave que el contrato no declara o si falta una requerida (el borrador está en `contrato.mjs`, §10).

**Criterio de aceptación.** Ambas verdes y rápidas (< 2 s); al romper adrede un campo (por ejemplo renombrar `gacetaNumero` en `consultas.mjs`) la de contrato falla.
**Riesgos y reversión.** Solo pruebas. Riesgo: pruebas frágiles si afirman demasiado; afirmen lo que ya es un acuerdo.
**Dependencias.** Mejor después de T-05 y T-06 (si no, sus afirmaciones de título y autor cambian). **Conflictos:** ninguno (archivos nuevos).

---

### T-13 · Captura por número: periodo y número con forma — M · servidor · **necesita decisión del PL (D-2)**

**Por qué importa.** RS-02 de la revisión de seguridad, parte que el 26-oct **se dejó sin aplicar** porque son parámetros de producto. Hoy `periodoValido` acepta cualquier `AAAA-AAAA+1` **[R]** (`0000-0001`, `1990-1991` y `2999-3000` dan `true`) y el número acepta cualquier cadena de 1 a 40 caracteres **[L]** (`rutas_v1.mjs:143-145`): viajan al portal como término de búsqueda o filtro.

**Decisión que se necesita (PL, D-2 de `REVISION-SEGURIDAD-CODIGO-2026-10-26.md`):** (a) periodos permitidos: la revisión propone **el actual y los 3 anteriores**; (b) patrón del número: propone `/^[\p{L}\p{N}][\p{L}\p{N} .\/-]{0,39}$/u` (acepta `193/26`, `447/2026C`, `157/26 Acum 152/26`); (c) mensaje al usuario. La web (`ConsultarPage.tsx:25`) ya propone el periodo vigente por defecto.

**Archivos.** `servidor/rutas_v1.mjs` (bloque de validación de `POST /proyectos/captura`), `servidor/mapeo.mjs` (si se agrega un validador con rango), prueba nueva `servidor/pruebas/captura_entradas.test.mjs`. **No tocar** `ratelimit.mjs`, `captura.mjs` ni los límites.

**La prueba que se escribe primero** (sin fuentes habilitadas: la validación ocurre antes, así que hoy da 503 «no habilitada» y no 422; eso es lo que demuestra el defecto):
```js
test("captura: periodo fuera de rango y número con caracteres raros dan 422 (RS-02)", async () => {
  const h = await iniciarApp({ ahora: () => new Date("2026-10-29T15:00:00Z") });
  try {
    const cuerpo = (extra) => ({ corporacion: "senado", tipo: "proyecto_ley", numero: "193/26", periodoLegislativo: "2026-2027", ...extra });
    for (const mal of [{ periodoLegislativo: "1990-1991" }, { periodoLegislativo: "2999-3000" }, { numero: "<script>" }, { numero: "193/26\n" }]) {
      assert.equal((await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: cuerpo(mal) })).status, 422, JSON.stringify(mal)); // hoy: 503
    }
    for (const bien of [{}, { numero: "157/26 Acum 152/26" }, { numero: "447/2026C", periodoLegislativo: "2023-2024" }]) {
      assert.notEqual((await h.pedir("/v1/proyectos/captura", { metodo: "POST", cuerpo: cuerpo(bien) })).status, 422, JSON.stringify(bien));
    }
  } finally {
    await h.cerrar();
  }
});
```
**Criterio de aceptación.** Verde con los valores que fije el PL; `api.test.mjs`, `seguridad.test.mjs`, `endurecimiento.test.mjs` y `web` («Consultar por número») verdes.
**Riesgos y reversión.** Rechazar un número real con otro formato (comprobar con los números de los fixtures: `073/26`, `447/2026C`, `157/26 Acum 152/26`). Revertir: quitar las dos condiciones.
**Dependencias.** Decisión del PL. **Conflictos:** `rutas_v1.mjs` no lo toca nadie más.

---

### T-14 · Menú sin «Agenda» hasta que haya fuente — S · web · **necesita decisión del PL**

**Por qué importa.** H-02: «Agenda» está en el menú principal y es una pantalla vacía (con texto veraz). El QA y la revisión de accesibilidad dejan la decisión al PL (ocultar, «próximamente», o dejar el aviso).

**Archivos.** `web/src/components/Layout.tsx` (el `NavLink` a `/agenda`); prueba nueva `web/src/components/MenuPrincipal.test.tsx`. La ruta `/agenda` **no se elimina** (las pruebas de `AgendaPage` en `app.test.tsx:385-422` siguen válidas y los enlaces antiguos no se rompen).

**La prueba que se escribe primero** (si el PL elige ocultar):
```tsx
it("el menú principal no ofrece «Agenda» mientras no haya fuente (H-02)", async () => {
  simularApi({ "/proyectos": { json: { data: [], meta: { pagina: 1, tamanoPagina: 20, total: 0 } } }, "/comisiones": { json: [] } });
  verApp("/");
  const menu = await screen.findByRole("navigation", { name: "Principal" });
  expect(within(menu).queryByRole("link", { name: "Agenda" })).toBeNull(); // hoy: está
  expect(within(menu).getByRole("link", { name: "Medios" })).toBeInTheDocument();
});
```
**Criterio de aceptación.** Verde; `/agenda` sigue cargando; lint, typecheck, build.
**Riesgos y reversión.** Cambio de producto visible: no hacerlo sin el OK. Revertir una línea.
**Dependencias.** Decisión del PL. **Conflictos:** ninguno.

---

## 5. Matriz de conflictos de archivos

«=» = mismo archivo. Se marca solo lo que se solapa.

| Archivo | Tareas que lo tocan | Conflicto real | Cómo repartir |
| --- | --- | --- | --- |
| `servidor/datos/consultas.mjs` | T-05 (`documentosDeProyecto`), T-06 (`detalleProyecto`) | Funciones distintas, mismo archivo | Pares distintos y T-05 primero; o el mismo par, una tras otra |
| `web/src/pages/DetallePage.tsx` | T-08 (lista de documentos), T-10 (texto de votaciones) | Líneas distintas | Mismo par, T-08 antes de T-10 |
| `servidor/raspador/lectores.mjs` y `datos/etl.mjs` | T-01 | Ninguno | — |
| `servidor/tareas/programada.mjs` | T-02 | Ninguno | Mismo par que T-01 |
| `servidor/pruebas/lectores.test.mjs` | T-03 (un bloque) | Ninguno si T-01 usa su archivo nuevo | Mantener T-01 en `etapa_reglas.test.mjs` |
| `web/src/app.test.tsx` | T-10 (si cambia el mensaje del 403) | Solo ese caso | Las demás pruebas web van en archivos nuevos |
| `servidor/crear_app.mjs` | T-04 | Ninguno (ver §7: no retirar `diagnostico-red`) | — |
| `documentos/openapi.yaml`, `herramientas/publicar_openapi.mjs`, `servidor/documentacion/*` | T-11 | Ninguno | — |

Dependencias entre tareas: T-03 solo llega a producción con T-01; T-02 va después de T-01; T-06 después de T-05; T-12 mejor después de T-05 y T-06; T-10, T-11, T-13 y T-14 esperan decisión.

---

## 6. Reparto propuesto

Tres pares, dos rondas. Cada ronda ~75 a 90 min; total 2 h 45 min con descansos cortos.

**Ronda 1 (≈ 90 min)**

| Par | Tareas (en orden) | Tiempo | Por qué así |
| --- | --- | --- | --- |
| **A, datos** | T-03 (S) → T-01 (M) | 30 + 60 | T-03 calienta con el patrón de los lectores; T-01 es la más valiosa y cierra el hallazgo nuevo |
| **B, servidor** | T-05 (M) → T-04 (S) | 60 + 30 | T-05 aterriza antes que T-06 (`consultas.mjs`); T-04 es independiente |
| **C, web** | T-07 (S) → T-08 (S) → T-09 (S) | 30 + 30 + 30 | Tres S sin dependencias; T-08 abre `DetallePage.tsx` antes que T-10 |

**Ronda 2 (≈ 75 min)**

| Par | Tareas (en orden) | Tiempo | Condición |
| --- | --- | --- | --- |
| **A, datos** | T-02 (M) **si el PL respondió**; si no, T-06 (M) | 60 | T-02 tiene prioridad sobre T-06 por valor; T-06 pasa a «si sobra» |
| **B, servidor/docs** | T-11 (M) | 60 | Necesita la frase de «Descargas» del PL; si no llegó, hacer todo menos esa frase y marcarla pendiente |
| **C, web** | T-10 (S) **si el PL aprobó los textos**; si no, T-14 si decidió ocultar «Agenda»; si no, T-06 | 30 a 60 | T-06 solo si el par A hizo T-02 y T-05 ya aterrizó |

**Si sobra tiempo (en este orden):** T-06 (si no se hizo) → T-12 → T-13 y T-14 solo con decisión del PL.

Entrega de cada par: una rama por tarea (convenciones en `GUIA-ARRANQUE-PAIR-PROGRAMMING-2026-10-29.md`), con la prueba que falló primero citada en el mensaje del commit, `npm test` (servidor) o `npm run lint && npm run typecheck && npm test && npm run build` (web) verdes. **Nadie hace push a `deploy`** ni despliega.

---

## 7. Lo que NO debe hacerse en la sesión (aunque parezca fácil)

| No hacer | Por qué |
| --- | --- |
| **Tocar el límite por IP** (`ratelimit.mjs`, `OL_LIMITE_*`, sacar `/documentos` del cubo costoso, agrupar IPv6 por /64) | Es control de seguridad que ya falló una vez (H-1); necesita revisión de seguridad. Subir `OL_LIMITE_*` en hPanel para la demo es decisión del PL (G-17) y se hace el miércoles, no aquí |
| **Cambiar el esquema SQL**, añadir columnas, tablas o valores al `CHECK` (por ejemplo el tipo `ponencia`) | Alcance congelado; la copia de MariaDB no se migra en la sesión |
| **Desplegar**, empujar a `deploy`, «Run workflow», tocar el cron, hPanel, variables de entorno o secretos | Congelamiento desde el miércoles 18:00 |
| **Llamar a producción o a `/interno/*`**; leer o imprimir tokens, claves o variables | Regla del proyecto |
| **Correr `npm run test:mariadb`** o cualquier cosa con `OL_MYSQL_*` | Exige credenciales y vacía tablas. Añadir los archivos nuevos a `pruebas/correr_en_mariadb.mjs` sin poder correrlo puede dejar roto ese comando |
| **Retirar `/interno/diagnostico-red`** (D-5) | El runbook de migración (`MIGRACION-A-DATALEXLAB-RUNBOOK-2026-10-28.md`, línea 58) lo usa para fijar `OL_PROXY_SALTOS` en el sitio nuevo |
| **`redirect: "manual"` en `fetcher.mjs`** (parte pendiente de RS-09) | Puede romper la corrida diaria si un portal redirige (por ejemplo http a https); sin evidencia de redirecciones reales |
| **`UPDATE`/`DELETE` masivos sobre datos de producción** como atajo (borrar documentos basura, fusionar participantes duplicados, reparaciones al arrancar) | Para esta sesión todo se hace al leer o en el flujo normal de la corrida; una reparación con escritura la decide el PL |
| **Retención de `registro_evento` (RS-07)** | Decisión con el abogado |
| **Textos legales** (`LegalPages.tsx`) y la redacción de etapas (P-01) | Del PL y el abogado; la regla 5 de `web/CLAUDE.md` lo prohíbe |
| **`npm run demo` sin leer la advertencia** | Borra y regenera `servidor/datos-dev.db` |
| **Subir dependencias** (`npm audit fix`, overrides) | Fuera de alcance; la revisión de dependencias ya está hecha |

---

## 8. Ideas descartadas y por qué

| Idea | Por qué se descarta |
| --- | --- |
| Poblar `numeroCruzado` (H-14) desde `nro_senado` y `numero_camara` | Es una función que el guion pide **no prometer**; los formatos no coinciden (`433/26` frente a `433/2026C`), no existe normalización y cambiaría la huella de todos los proyectos. Si el PL la quiere, es tarea de Ola 2 |
| Mostrar «mismo proyecto en la otra cámara» cruzando por título | Función nueva y suposición (el QA mismo lo marca como suposición) |
| Completar la comisión de los 29 proyectos de la Cámara (H-11) | El fixture de la ficha tampoco la trae **[L]**: es límite de la fuente |
| Hitos de la Cámara con más de uno (H-10) | El portal no los publica en listado ni ficha **[L]** |
| Reparar títulos truncados («or medio de la cual») o con ruido (H-12), y pasar títulos a formato oración (H-13) | Inventar texto de una fuente oficial; perderíamos siglas y nombres propios. Se declara el límite |
| Nuevo valor de tipo de documento «ponencia» | Cambio de esquema |
| Actos legislativos del Senado (`search_pal.php`), agenda, votaciones, texto completo de documentos (`texto_extraido`), Gaceta con fecha vía Imprenta | Funciones nuevas / fuentes nuevas con sus condiciones de uso |
| Pantalla del resumen diario en la web | Función nueva |
| Canal y cobertura de la alerta «la corrida no ocurrió», deduplicar la alerta, monitor externo | Decisión de operación del PL (decisiones 3 a 6 del informe de calidad del 26-oct); no es de pair programming |
| Que un detalle caído no impida cargar un proyecto nuevo (cargar solo el listado) | Cambio de comportamiento de la corrida; hoy un proyecto cuyo detalle falla no se carga y se reporta como error. Decisión de producto |
| Quitar la diferencia de motores en `condicionTexto` (SQLite busca solo `texto_extraido`, MariaDB también el título del documento) | Corregirla sin poder correr MariaDB es arriesgado; **anotarla**: la búsqueda por título de documento no está cubierta por pruebas en SQLite |
| Cabecera `X-Atribucion` con tildes o atribución dentro del JSON (G-4) | Diseño HTTP y revisión del abogado |
| Reestructurar el landmark de búsqueda en `BuscarPage` | Rediseño; la revisión de accesibilidad recomienda después de la beta |

**Variantes que dependen de una decisión (no son tareas hasta que el PL conteste):**
- **V-1, etapa que no se pisa con «Otro» (H-05 Cámara, G-6):** hoy `upsertProyecto` guarda `etapa = null` cuando el portal dice «Otro» **[R]**, y el resumen diario anuncia `aprobado_plenaria → null`. Opción: conservar la etapa anterior si el estado no se reconoce. Es cambio de semántica; con prueba: cargar con «Sanción Presidencial», luego «Otro», y afirmar que la etapa sigue `aprobado_plenaria`. Tamaño S/M, archivo `datos/etl.mjs`.
- **V-2, «400 o 413» para cuerpos grandes:** el cambio ya está en `main` (413). Si el PL prefiere el 400, es una línea en `problemas.mjs`.

---

## 9. Lo que cada tarea toca en producción

**Nada se despliega durante la sesión.** Cuando se despliegue (después de la demo; el guion congela despliegues desde el miércoles 18:00), esto es lo que cambia:

| Tarea | Qué toca al desplegar | Escribe datos de producción | Notas |
| --- | --- | --- | --- |
| T-01 | Código de la corrida diaria (`lectores.mjs`, `etl.mjs`) | **Sí, indirectamente:** la primera corrida actualiza la etapa de los proyectos con etapa vieja (pocos **[S]**) y registra `cambio_proyecto` | El resumen diario de ese día incluirá correcciones de etapa. Avisar al PL. Desplegar fuera de la ventana 6:55 a 7:10 de Bogotá (una corrida en marcha se marca «interrumpida») |
| T-02 | Código de la corrida diaria | **Sí:** proyectos ya cargados que salieron de trámite se actualizan una vez | Cambia el sentido del contador «en trámite»; el PL decide. El resumen diario lo anuncia |
| T-03 | `senado.yaml` | Solo vía T-01 (111/26 pasa de `null` a `aprobado_plenaria`) | Sola no hace nada en proyectos ya cargados |
| T-04 | `crear_app.mjs` (servido estático) | No | `/robots.txt` y rutas con extensión inexistentes pasan a 404. Reinicio de la app |
| T-05 | `datos/consultas.mjs` + módulo nuevo | No (solo cambia lo que devuelve la API en `titulo` y oculta 2 clases de filas) | Quien consuma la API verá títulos distintos |
| T-06 | `datos/consultas.mjs` + módulo nuevo | No | Cambia el texto de `participantes[].nombre` |
| T-07, T-08, T-10, T-14 | Web compilada: `npm run build` y `node herramientas/copiar_web.mjs --dist web/dist` cambian `servidor/public` | No | Se despliega con la rama `deploy`; el `index.html` va con `no-cache` y los `assets` con hash |
| T-09, T-12 | Nada (solo pruebas) | No | — |
| T-11 | `servidor/documentacion/` (estático) | No | `/openapi.yaml` y `/docs` (caché de 5 min) |
| T-13 | `rutas_v1.mjs`, `mapeo.mjs` | No | La captura rechaza con 422 lo que hoy acepta. Verificar que «Consultar por número» sigue enviando un periodo válido |

Riesgo común a T-01, T-02, T-05 y T-06 en el mismo despliegue: si algo sale raro, sirve revertir el commit de la tarea sin tocar datos (T-05 y T-06 no escriben; T-01 y T-02 solo cambian filas que la corrida normal también habría cambiado si el estado hubiera variado).

---

## 10. Decisiones del Product Lead que se piden antes del jueves

| # | Decisión | Desbloquea | Recomendación |
| --- | --- | --- | --- |
| 1 | ¿Los proyectos ya cargados que el portal archiva o retira se actualizan y se muestran como tales? (cambia el sentido de «718 en trámite») | T-02 | Sí |
| 2 | Redacción de los textos: «Todavía no mostramos votaciones.», «Palabras del título», texto de la descarga de datos abiertos y mensaje del 403 | T-10 | Aprobar las del guion |
| 3 | Frase de «Descargas» en la descripción de la API (exportación habilitada, con atribución) | T-11 | Aprobar una frase alineada con Términos §5 |
| 4 | D-2: periodos permitidos de la captura (propuesta: el actual y 3 anteriores) y patrón del número | T-13 | Aceptar la propuesta de la revisión de seguridad |
| 5 | ¿Se oculta «Agenda» del menú? ¿«Medios»? | T-14 | Ocultar «Agenda» hasta que haya fuente |
| 6 | ¿Qué debe decir `robots.txt` (indexar o no la beta)? | (no bloquea T-04) | Decidir antes del 2-nov |
| 7 | V-1: ¿conservar la etapa cuando el portal dice «Otro»? | variante | Sí, si se acepta que la etapa pueda quedar desactualizada |
| 8 | Aviso: el primer resumen diario después de desplegar T-01 y T-02 traerá cambios de etapa que son correcciones | despliegue | Desplegar después de la demo |

---

## 11. Cómo repetir lo que reproduje

Scripts fuera del repositorio. Solo importan módulos del repo por ruta, usan SQLite en memoria y `FetcherFalso`; no hacen red ni leen variables de entorno. Se corren desde cualquier carpeta con (cambien `NOMBRE`):

```
node --no-warnings "C:\Users\DELL\AppData\Local\Temp\claude\C--Users-DELL-Desktop-operador-legislativo\4088c4d3-1cc7-4880-b3bb-709ee1144d4e\scratchpad\NOMBRE.mjs"
```

| Script | Qué muestra | Usado en |
| --- | --- | --- |
| `h01_limite.mjs` | 10 solicitudes a `/documentos` dan 404 y la 11.ª da 429 con `Retry-After` | H-01 |
| `h07_documentos_camara.mjs` | Ficha sintética de la Cámara: título con `.docx`, «index.xhtml», «Publicación» y tipo `texto_radicado` | T-05 |
| `estados_y_autores.mjs` | «PENDIENTE ENVIAR A SANCIÓN» sin etapa; autores con punto y «Dr.»; autor duplicado al cambiar la forma de escribirlo; etapa pisada con `null` por «Otro» | T-03, T-06, V-1 |
| `spa_y_cabeceras.mjs` | Rutas con extensión que devuelven `index.html` con 200; `/assets/*` sale con `immutable` | T-04, caché |
| `etapa_obsoleta.mjs` | Etapa vieja que sobrevive a la regla nueva (0 detalles pedidos) | T-01 |
| `salida_de_tramite.mjs` | Proyecto archivado por el portal que no se actualiza con alcance `en_tramite` | T-02 |
| `real_a_api.mjs` | Fixtures reales a la API (3 proyectos cargados; los demás fallan por falta de detalle) | T-12 |
| `contrato.mjs` | Respuestas de la API contra `servidor/documentacion/openapi.yaml`: sin diferencias de claves | T-12 |

Línea base: `npm test` (en `servidor/`) 185 de 185; `npx vitest run` (en `web/`) 46 de 46. No modifiqué ningún archivo existente del repositorio.

**Lo que no verifiqué:** nada en producción (no la consulté); el desborde de T-08 en un navegador real; el botón «Try it out» de T-11 en el navegador; cuántos proyectos de producción tienen una etapa vieja o están archivados sin actualizar (T-01, T-02); si las filas «index.xhtml» y «Publicación» de producción son históricas; y nada contra MariaDB.
