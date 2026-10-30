# Objeto del proyecto desde el texto radicado (PDF) — cómo funciona y cómo se opera

29-oct-2026. Cambio 1 de la sesión del Opportunity Backlog: «Mi seguimiento» muestra el **objeto** del proyecto, que es el
**artículo 1 del texto radicado** (lo que sigue a «DECRETA:»), recortado a 1.500 caracteres. No se guarda el PDF ni su texto.

**Criterio del Product Lead (29-oct):** el proyecto de ley es un documento público; la plataforma solo guarda el texto del objeto
y lo entrega en JSON (`GET /v1/proyectos/{id}/estado`) para disponibilizar la información, sin copia del documento. Es coherente
con la frase de los textos legales «No guardamos copias de los documentos».

## Dónde corre

- **Tarea «objetos»** (`servidor/tareas/objetos.mjs`). Corre **al final de la corrida diaria**, después de los estados y los
  medios. También se puede lanzar sola: `POST /interno/tareas/objetos?max_segundos=600` con el token de tareas.
- La corrida de proyectos **no lee PDF ni vuelve a pedir fichas por el objeto**: revisa estados igual que antes del 29-oct.
- Usa los enlaces de la tabla `documento` (texto radicado del Senado; publicaciones de la Cámara), **los más recientes primero**.

## Por qué es barata

| Medida | Efecto (medido el 29-oct con PDF reales del Senado) |
| --- | --- |
| Lectura **por partes** (cabecera `Range`, la aceptan los dos portales) y solo hasta el artículo 2 | De PDF de 18, 35 y 63 MB se bajaron 7,8, 13,5 y 14 MB; 7 a 10 s cada uno |
| **Escaneo** reconocido en las 3 primeras páginas | Se deja de leer; queda `no_legible` y no se repite |
| **Hilo aparte** con memoria limitada (192 MB) y tiempo máximo (2 min por PDF) | La web siguió respondiendo: el retraso máximo del proceso fue de 17 ms mientras se leían los PDF |
| Estados finales | `pdf` (leído) y `no_legible` no se repiten. Un error de red sí se reintenta otro día |

## Variables (hPanel)

| Variable | Por defecto | Qué hace |
| --- | --- | --- |
| `OL_OBJETO_DESDE_PDF` | apagada | `1` la enciende |
| `OL_OBJETO_PDF_POR_CORRIDA` | 100 | Proyectos por corrida |
| `OL_OBJETO_PDF_MINUTOS` | 10 | Tiempo máximo de la tarea en cada corrida |
| `OL_OBJETO_PDF_MAX_MB` | 40 | Máximo que se baja de un PDF |

## Cómo saber cómo va

En **Runtime logs**, después de la corrida diaria:
`[tareas] objetos: intentos=… ok=… no_legible=… error=… pendientes=… (… s)`.

## Límite conocido

Casi todos los textos radicados recientes del Senado que se revisaron el 29-oct (314, 315, 316, 319 y 322/26) son **escaneos sin
capa de texto**: sin OCR no se puede sacar su artículo 1. «Mi seguimiento» muestra el objeto solo cuando lo hay (decisión del Product
Lead del 29-oct: no se invierte más en cubrir los escaneos). OCR en el hosting no es viable antes del
GovTech Summit (3 y 4 de noviembre).
