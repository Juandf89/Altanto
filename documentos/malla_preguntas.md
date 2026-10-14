# Malla de preguntas para contraste y debate público

**Módulo 1.1 · API Legislativa Colombia · Borrador para revisión**

## 1. Propósito y regla de oro

La malla aplica las mismas preguntas a cualquier proyecto de ley o de acto legislativo, para que los proyectos sean comparables entre sí. Cada pregunta se responde **únicamente con lo que consta en los documentos capturados** (texto radicado, exposición de motivos, ponencias, gacetas, conceptos). El sistema no infiere, no estima y no completa vacíos: si el dato no está, la respuesta es 🔴 y así se muestra.

## 2. Semáforo de respuesta

| Estado | Criterio | Evidencia exigida |
|---|---|---|
| 🟢 Respondida | Hay una respuesta explícita y verificable en los documentos | Obligatoria: documento, página y extracto |
| 🟡 Parcial | Hay mención sin cifra, sin soporte o sin fuente; o los documentos se contradicen | Obligatoria: la parte que sí consta |
| 🔴 Sin respuesta | No se encuentra en los documentos disponibles | No aplica; se registra "no consta en el texto capturado" |

Regla de integridad: una respuesta 🟢 o 🟡 sin evidencia asociada es inválida y el sistema la degrada a 🔴.

## 3. Preguntas por dimensión

### A. Necesidad y justificación

| ID | Pregunta | Campo que la responde | Fuente primaria |
|---|---|---|---|
| A1 | ¿Qué problema público identifica el proyecto y con qué diagnóstico o cifras lo sustenta? | `diagnostico` | Exposición de motivos |
| A2 | ¿Qué normas vigentes ya regulan la materia y por qué resultan insuficientes según el proyecto? | `normas_vigentes`, `insuficiencia` | Exposición de motivos |
| A3 | ¿Modifica, adiciona o deroga normas vigentes? ¿Cuáles? | `normas_afectadas[]` | Articulado |
| A4 | ¿Existen proyectos anteriores sobre la misma materia (archivados, retirados o hundidos)? | `proyectos_similares[]` | Cruce interno con la base de proyectos |

### B. Impacto fiscal y sostenibilidad

| ID | Pregunta | Campo que la responde | Fuente primaria |
|---|---|---|---|
| B1 | ¿Reporta costo fiscal estimado? ¿De cuánto y en qué horizonte? | `fiscal_monto_cop`, `fiscal_horizonte_anios` | Exposición de motivos, ponencias |
| B2 | ¿Declara compatibilidad con el Marco Fiscal de Mediano Plazo? | `compatibilidad_mfmp` | Exposición de motivos, ponencias |
| B3 | ¿Existe concepto del Ministerio de Hacienda? ¿En qué sentido? | `concepto_minhacienda` | Gacetas, conceptos |
| B4 | ¿El gasto es recurrente o de una sola vez? | `fiscal_recurrente` | Exposición de motivos |
| B5 | ¿A qué nivel de gobierno se traslada el costo (Nación, departamentos, municipios)? | `nivel_gobierno_costo` | Articulado, exposición de motivos |

### C. Impacto social y población beneficiada

| ID | Pregunta | Campo que la responde | Fuente primaria |
|---|---|---|---|
| C1 | ¿Quién es la población beneficiaria y cuántas personas se estiman? | `social_poblacion`, `social_descripcion` | Exposición de motivos |
| C2 | ¿Con qué criterios se focaliza o selecciona a los beneficiarios? | `criterios_focalizacion` | Articulado |
| C3 | ¿Qué grupos podrían resultar afectados negativamente o quedar excluidos? | `grupos_afectados` | Ponencias, conceptos |
| C4 | ¿Incorpora enfoque diferencial (género, étnico, territorial, discapacidad, etc.)? | `enfoque_diferencial` | Articulado, exposición de motivos |
| C5 | ¿Qué indicador de resultado medirá el beneficio social? | `indicador_resultado` | Articulado |

### D. Fuentes de financiación

| ID | Pregunta | Campo que la responde | Fuente primaria |
|---|---|---|---|
| D1 | ¿Cuál es la fuente de financiación (PGN, SGP, SGR, recursos propios, cooperación, nuevo tributo, otra)? | `fuentes_financiacion[]` | Exposición de motivos, articulado |
| D2 | ¿Implica nuevos tributos, cambios de destinación o reasignación de recursos? | `cambio_destinacion` | Articulado |
| D3 | ¿Crea un gasto que depende de apropiación futura sin fuente identificada? | `gasto_sin_fuente` | Derivada de B1 y D1 |
| D4 | ¿Qué entidad ejecuta el gasto? | `entidad_ejecutora` | Articulado |

### E. Constitucionalidad y trámite

| ID | Pregunta | Campo que la responde | Fuente primaria |
|---|---|---|---|
| E1 | ¿Hay observaciones sobre unidad de materia (art. 158 CP) en las ponencias? | `obs_unidad_materia` | Ponencias |
| E2 | ¿Es materia de iniciativa privativa del Gobierno (art. 154 CP) y quién lo radicó? | `iniciativa_privativa`, `autor_radicacion` | Texto radicado |
| E3 | ¿Se tramita como ley ordinaria, estatutaria (art. 152 CP) u orgánica (art. 151 CP) y es coherente con su contenido? | `tipo_ley_tramite` | Texto radicado, ponencias |
| E4 | ¿Requiere consulta previa u otro requisito de procedimiento? | `requisito_procedimental` | Ponencias, conceptos |
| E5 | ¿Cita jurisprudencia constitucional relevante sobre la materia? | `jurisprudencia_citada[]` | Exposición de motivos, ponencias |

### F. Implementación

| ID | Pregunta | Campo que la responde | Fuente primaria |
|---|---|---|---|
| F1 | ¿Qué entidades son responsables y qué funciones nuevas asumen? | `entidades_responsables[]` | Articulado |
| F2 | ¿Requiere reglamentación? ¿En qué plazo debe expedirse? | `reglamentacion_plazo` | Articulado |
| F3 | ¿Cuándo entra en vigencia y con qué gradualidad? | `vigencia`, `gradualidad` | Articulado |
| F4 | ¿Crea instituciones, cargos, fondos o sistemas nuevos? | `creaciones[]` | Articulado |

### G. Debate y contraste público

| ID | Pregunta | Campo que la responde | Fuente primaria |
|---|---|---|---|
| G1 | ¿Quiénes son autores y ponentes, y qué bancadas representan? | `autores[]`, `ponentes[]` | Texto radicado, gacetas |
| G2 | ¿Qué posturas a favor y en contra aparecen en ponencias y debates? | `posturas[]` | Ponencias, informes legislativos |
| G3 | ¿Qué entidades u organizaciones han emitido conceptos y en qué sentido? | `conceptos[]` | Gacetas |
| G4 | ¿Qué cobertura han tenido el proyecto y su materia en medios e instituciones? | `cobertura[]` | Módulo de noticias (Escenario 4) |
| G5 | ¿Qué cambios sufrió el texto entre la radicación y la ponencia vigente? | `cambios_texto[]` | Comparación entre versiones |

### H. Seguimiento y evaluación

| ID | Pregunta | Campo que la responde | Fuente primaria |
|---|---|---|---|
| H1 | ¿Prevé mecanismos de seguimiento o informes periódicos al Congreso? | `mecanismo_seguimiento` | Articulado |
| H2 | ¿Define metas medibles y plazos? | `metas_plazos` | Articulado |
| H3 | ¿Tiene cláusula de revisión o vigencia temporal? | `clausula_revision` | Articulado |

**Total: 35 preguntas en 8 dimensiones.**

## 4. Preguntas que alimentan las gráficas del módulo 1.1

| Gráfica | Preguntas fuente | Si el dato es 🔴 |
|---|---|---|
| Impacto fiscal | B1, B4 | Se muestra "No reportado" con la leyenda de estado del dato |
| Impacto social (población beneficiada) | C1 | Ídem |
| Barras comparativas fiscal vs. social | B1 y C1 | No se dibuja la barra faltante; se indica cuál dato falta |
| Fuentes de financiación | D1 | Se muestra "No especificada" |

**Nota de diseño sobre las barras:** el impacto fiscal se mide en pesos y el social en personas, por lo que no pueden compartir eje. La API ofrece tres modos: `percentil` (posición relativa frente a los demás proyectos del mismo periodo, escala 0 a 100), `doble_eje` y `valor_absoluto`. El modo por defecto propuesto es `percentil`.

**Métrica derivada (no es pregunta):** costo por beneficiario = B1 / C1, solo cuando ambos están en 🟢.

## 5. Reglas de evaluación

1. **Evidencia:** cada respuesta guarda documento, página y un extracto de máximo 300 caracteres.
2. **Índice de completitud por dimensión:** (n.º 🟢 + 0,5 × n.º 🟡) / total de preguntas de la dimensión.
3. **Revisión humana:** toda respuesta con confianza de extracción inferior a 0,70 queda marcada como `pendiente_revision` y no se publica como 🟢 hasta ser revisada.
4. **Versionado:** la malla se recalcula cuando se captura una nueva versión del texto o una nueva ponencia; se conserva el historial de respuestas.
5. **Neutralidad:** la malla muestra qué consta y qué no; no emite juicios de conveniencia sobre el proyecto.
