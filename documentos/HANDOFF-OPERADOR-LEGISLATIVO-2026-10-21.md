# Handoff del 21-oct-2026 — medios en producción, documentación de la API y prueba de seguridad

Estado al cierre: producción, `main` y `deploy` en `9d23570`. **Hay cambios sin commitear en el árbol de trabajo** (§2). Este documento y el del 20-oct (`HANDOFF-OPERADOR-LEGISLATIVO-2026-10-20.md`, sin commitear) son el punto de partida; para la infraestructura sigue valiendo `DISENO-NODE-HOSTINGER-v0.1.md`.

## 1. Qué se hizo hoy
| Tema | Resultado | Commit |
| --- | --- | --- |
| Medios, primera corrida real | El cron cargó el catálogo y los titulares: Semana 72 y El Espectador 20. El Espectador traía un 65 % de opinión (columnas, caricaturas, cartas). | — |
| Medios: ajustes | `excluir_url` en el catálogo (El Espectador excluye `/opinion/`) y `activa` de la fuente = verificada y con feed. Los 13 titulares de opinión ya guardados siguen hasta los 90 días. | `82052fd` |
| Documentación de la API | `/openapi.yaml` (las 15 operaciones construidas) y `/docs` (Swagger UI 5.34.0, archivos locales). La genera `herramientas/publicar_openapi.mjs` desde `documentos/openapi.yaml`; `--comprobar` la valida y hay una prueba. El contrato suma `/comisiones` y `/estado-datos`. Verificado en producción. | `82052fd` |
| Prueba de seguridad y de carga | Informe en `documentos/PRUEBA-SEGURIDAD-2026-10-21.md`. Un hallazgo alto (H-1), tres menores corregidos y la carga local sin errores. Herramientas en `herramientas/seguridad/` (solo corren contra una copia local). | `9d23570` |
| Cédula del titular | Quitada de los borradores legales v0.1 y v0.2 (ni los Word la tenían). El historial de git la conserva; no se reescribió. | `9d23570` |

## 2. Cambios SIN commitear
- `servidor/config.mjs` y `servidor/ratelimit.mjs`: `OL_PROXY_SALTOS` por defecto = **0** (antes 1) y comentarios con la medición.
- `servidor/pruebas/ayudas.mjs` y `servidor/pruebas/api.test.mjs`: el simulador de cabeceras refleja la cadena medida (el hosting agrega la IP real al final).
- `documentos/PRUEBA-SEGURIDAD-2026-10-21.md` corregido (ver H-1) y `documentos/DISENO-NODE-HOSTINGER-v0.1.md` con la posición medida de la IP.
- Este handoff. El servidor pasa 126 pruebas con todo esto.
- Para publicar: commit y `git push origin main` más `git push origin main:deploy`, con la autorización del Product Lead.

## 3. H-1: el límite por IP se evade (🟢 CERRADO el 26-oct)
- **Cierre (26-oct):** commit `4f66e5b` (`OL_PROXY_SALTOS=0` por defecto) desplegado a `deploy`. Repetida la prueba en producción con 75 solicitudes y `X-Forwarded-For` falso y distinto en cada una: **60 respuestas 200 y 15 respuestas 429**. El límite ya no se evade.
- **Medido en producción:** con un `X-Forwarded-For` falso y distinto en cada solicitud pasaron 75 de 75; sin cabecera, el límite frenó a 60.
- **Causa** (diagnóstico `/interno/diagnostico-red`): el servidor del hosting llega por `127.0.0.1` y agrega la IP real **al final** de `X-Forwarded-For`; no hay CDN. La app descartaba esa IP (`OL_PROXY_SALTOS=1`).
- **Corrección:** `OL_PROXY_SALTOS=0`. En el código ya es el valor por defecto (sin desplegar). En hPanel hay que ponerlo como variable y reiniciar para no esperar el despliegue.
- **Cierre:** repetir la prueba. Con cabecera falsa distinta en cada solicitud debe haber 429 desde la 61. La prueba sirve contra producción con 70-75 solicitudes de `GET /v1/comisiones`; agota el cupo de esa IP por un minuto, nada más.
- **Un error mío de hoy, ya retirado del informe:** dije que el cupo era compartido entre visitantes. Era falso: la herramienta de lectura web sale desde el equipo del Product Lead y compartía su IP. No fue un fallo de la app.

## 4. Pendientes
**Del Product Lead (acciones suyas)**
- ~~Variable `OL_PROXY_SALTOS` = `0` en hPanel~~: ya no hace falta, el valor por defecto del código es 0 (desplegado el 26-oct).
- **Rotar `OL_TOKEN_TAREAS`:** quedó visible en la terminal al correr el diagnóstico con `Read-Host`. Valor nuevo, largo y aleatorio, en la variable y en la cabecera `X-Token-Tareas` del Cron Job; si no coinciden, el cron deja de funcionar. Para volver a usar el diagnóstico, leer el token sin mostrarlo (`Read-Host -AsSecureString`).
- ~~Autorizar el commit y despliegue de §2~~: hecho el 26-oct (`4f66e5b`).
- Cron Job a `0 12 * * 1-5` (sigue en UTC: corre a las 02:00 de Bogotá). No tocar el `digest.php` de lexdataflow.com.
- Tres preguntas a Hostinger: país del centro de datos, retención de copias y logs, acuerdo de tratamiento de datos (incluye el respaldo diario, sin evidencia).
- Revisión del abogado el 28-oct: borradores legales v0.2 y condiciones de uso de los medios (El Tiempo, BBC y The New York Times, apagados hasta entonces).
- Lista final de medios internacionales: Yahoo Japón (japonés) y Globo (portugués) no sirven para el clasificador en español; el agente sugiere Infobae y El País América.
- Decidir si se reescribe el historial de git para borrar la cédula (hoy solo está en commits antiguos de un repositorio privado).

**Mías, en el orden acordado**
1. **Reescribir el SRS v0.5 y el plan v0.2 a la infraestructura real** (sin VPS, Redis, MySQL 8.0 ni Alembic; con Node, MariaDB, hosting compartido, medios adelantados, `/docs`, la prueba de seguridad). Era lo siguiente en la fila y no se empezó. Leer primero `DISENO-NODE-HOSTINGER-v0.1.md` y los handoffs 14d, 16b, 20-oct y este.
2. Condiciones de uso de las fuentes (Senado y Cámara) para `OL_FUENTES_CONDICIONES_REGISTRADAS`: sigue vacía y la exportación y la descarga de documentos están deshabilitadas.
3. Verificar la corrida de mañana: que El Espectador ya no traiga opinión y que `activa` salga bien en `/v1/medios`.
4. Calidad de datos abierta: 19 proyectos sin comisión («Comisión por asignar» en la web) y el 83 % en `primer_debate`.

**Brechas del plan que siguen abiertas**
- 🔴 Condiciones de uso de las fuentes registradas; 🔴 revisión independiente de seguridad (la de hoy la hizo quien escribió el código); 🔴 agenda de sesiones sin fuente (devuelve `[]`).
- 🟡 Alerta interna si la corrida falla dos días seguidos: sin verificar. 🟡 Celular y accesibilidad: sin revisión registrada.
- Sin correr contra MariaDB real: `reparaciones.test.mjs`, `medios.test.mjs` y `documentacion.test.mjs`. La última corrida completa fue el 15-oct (45/45).

## 5. Cómo trabajar
- Deploy = `git push origin main:deploy`. El sistema bloquea el despliegue si el Product Lead no lo pidió de forma explícita en ese turno; elegir «qué activar» no es autorizar.
- No desplegar mientras haya una corrida en curso (`/v1/estado-datos`, estado `en_curso`).
- Tras cambiar el contrato: `node herramientas/publicar_openapi.mjs`. Tras cambiar `web/`: `npm run build` y `node herramientas/copiar_web.mjs --dist web/dist`; commitear `servidor/public`.
- Producción: el límite es 60 solicitudes por minuto por IP; una prueba con más solicitudes solo mide el límite.
- Los tokens nunca por el chat ni a la vista en una terminal que Claude pueda leer.
- Windows PowerShell 5.1: sin `&&`; mensajes de commit sin BOM (`[IO.File]::WriteAllText` con `UTF8Encoding($false)`).
