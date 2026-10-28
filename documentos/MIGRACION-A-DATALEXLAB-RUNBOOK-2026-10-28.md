# Runbook: pasar `congreso.datalexlab.com` a una app dentro del proyecto datalexlab (temporal) — 28-oct-2026

**Quién lo hace:** el Product Lead, en hPanel (ya lo ha hecho con otras apps de datalexlab). **Qué hago yo:** preparar esto, verificar desde fuera con `herramientas/verificar_despliegue.mjs` y vigilar la corrida. **No toco hPanel, variables ni tokens.**

> **Hallazgo del 28-oct (hPanel, solo lectura): esta migración probablemente NO hace falta.** En el plan Business ya hay 6 sitios: `congreso.datalexlab.com`, `api.datalexlab.com` y `api-latio.datalexlab.com` son **Web apps** y `datalexlab.com`, `lexdataflow.com` y `daralegal.tech` son PHP/HTML. O sea, `congreso.datalexlab.com` **ya es una Web app del proyecto datalexlab, creada igual que las otras** (Express, Node 22.x, rama `deploy`, carpeta `servidor`, auto-despliegue desde GitHub, SSL, CDN). Lo único «aparte» es el dominio temporal `hostingersite.com`, que Hostinger asigna automáticamente a cada sitio: en *Domains → Parked Domains* de este sitio hay 0 de 100 dominios, así que no es un alias que se pueda quitar desde ahí. Lo que queda por decidir es solo qué hacer con ese dominio temporal (ver el informe del 28-oct). El resto del documento se conserva por si se decide mover la app a otro sitio.
>
> **Decisión del Product Lead (28-oct): se deja el dominio temporal tal cual.** No se migra ni se agrega filtro de hosts. Riesgos aceptados: segundo origen público (`purple-goldfish-474071.hostingersite.com`) con su propio cupo del límite por IP, y que el arranque de cada proceso marque como fallida una corrida viva del otro (se corrige solo al terminar la corrida). Se revisa si aparece abuso del límite o antes de un cambio de dominio.

## 0. Qué hay hoy (verificado el 28-oct)
- La app es una Node.js Web App creada como sitio propio, con dominio temporal `purple-goldfish-474071.hostingersite.com`; `congreso.datalexlab.com` está conectado a ella. Los dos dominios sirven la misma app y **la misma base** (comprobado con la comparación de `verificar_despliegue.mjs`).
- `main` = `deploy` = `5ed0c44`. Cron de hPanel `0 12 * * *` (7:00 de Bogotá), funcionando desde el 28-oct. Workflow de GitHub a las 8:00 como vigilante. Secret `OL_TOKEN_TAREAS` en el repositorio.
- La corrida diaria carga las dos fuentes en ~1 minuto, entre las 12:00 y las 12:02 UTC.

## 1. Riesgos propios de esta app (por qué el orden importa)
1. **Al arrancar, cada proceso marca como `fallida` toda corrida programada que siga `en_curso`** (commit `63840c7`). Arrancar la app nueva mientras corre la tarea mataría el registro de esa corrida (el trabajo termina y reescribe su estado, pero la alerta lo vería como fallo). **Arrancar la app nueva solo si `estado-datos` no está `en_curso` y lejos de las 12:00 UTC (7:00 de Bogotá): ni entre las 11:55 y las 12:10 UTC.**
2. **Dos apps, una base.** Mientras convivan, la app nueva no debe tener cron: el único disparador sigue siendo el de la app vieja hasta el corte. Al cortar, el cron se **mueve**, no se duplica (si hubiera dos, el segundo POST recibe 409 o repite trabajo).
3. **Variables:** una por campo y **sin comillas** (un incidente de datalex-lab dejó el CORS roto en silencio por eso). Usar el **mismo `OL_TOKEN_TAREAS`**, para no tocar el cron ni el secret de GitHub.
4. **La IP del visitante depende de la cadena de proxies.** `OL_PROXY_SALTOS=0` e `OL_IP_CABECERA` se midieron en el sitio actual (H-1). En un sitio nuevo hay que repetir la comprobación del límite por IP (ver §5, paso 6).
5. **La web compilada ya viaja en `servidor/public`** (se copia con `node herramientas/copiar_web.mjs --dist web/dist` antes de empujar a `deploy`); la app nueva no necesita construir nada.
6. **Una sola ruta de despliegue:** rama `deploy`, carpeta raíz `servidor`. No conectar `main`.

## 2. Antes de empezar (5 minutos)
- [ ] `estado-datos` completo y sin `en_curso`: `curl.exe -s "https://congreso.datalexlab.com/v1/estado-datos?v=1"`.
- [ ] Hora fuera de 11:55–12:10 UTC (6:55–7:10 de Bogotá).
- [ ] Anotar **fuera del chat y de la terminal compartida** los valores de las variables de la app actual (hPanel → Environment variables). Nombres que se leen en `servidor/config.mjs`:
  - Base: `OL_MYSQL_HOST`, `OL_MYSQL_USER`, `OL_MYSQL_DATABASE`, `OL_MYSQL_PASSWORD`, `OL_MYSQL_PORT`.
  - Entorno y tareas: `OL_ENTORNO` (prod), `OL_TOKEN_TAREAS`, `OL_DIAS_SIN_CORRIDA_EXTRA`, `OL_ALERTA_WEBHOOK_URL`.
  - Límites y red: `OL_LIMITE_GENERAL`, `OL_LIMITE_COSTOSO`, `OL_LIMITE_CAPTURA`, `OL_PROXY_SALTOS`, `OL_IP_CABECERA`.
  - Fuentes y datos: `OL_FUENTES_CONDICIONES_REGISTRADAS` (si existe manda su valor; vacía = exportación apagada), `OL_ALCANCE_PROYECTOS`, `OL_IP_ANONIMIZAR_DIAS`, `OL_NOTICIAS_RETENCION_DIAS`, `OL_EXPORT_MAX_FILAS`.
  - Raspador y capturas: `OL_SCRAPER_USER_AGENT`, `OL_SCRAPER_DELAY_SEG`, `OL_SCRAPER_TIMEOUT_SEG`, `OL_SCRAPER_REINTENTOS`, `OL_SCRAPER_RESPETAR_ROBOTS`, `OL_CAPTURA_MAX_CONCURRENTES`, `OL_CAPTURA_MAX_EN_COLA`, `OL_CAPTURA_MAX_POR_MIN`, `OL_CAPTURA_VIGENCIA_HORAS`.
  - Una variable que hoy esté vacía o sin definir debe quedar igual en la nueva app.
- [ ] Anotar el comando exacto del cron actual (hPanel → Cron Jobs), para recrearlo igual (token incluido, con el espacio antes de la URL).

## 3. Crear la app nueva (sin tocar el dominio real)
1. En el proyecto datalexlab de hPanel, crear la **Node.js Web App** como subdominio/sitio de datalexlab, con versión mayor **fija** (22.x o 24.x; la app pide ≥ 22.13).
2. Conectar el repositorio `congreso`, rama **`deploy`**, carpeta raíz **`servidor`** (deploy key como en las otras apps).
3. Cargar las variables del §2 (sin comillas, una por campo) y desplegar. **No crear cron todavía.**
4. Con la app nueva en su dominio temporal, verificar desde fuera (reemplace la URL):
   ```bash
   node herramientas/verificar_despliegue.mjs https://APP-NUEVA.hostingersite.com --referencia https://congreso.datalexlab.com
   ```
   Debe dar «Todo en orden» y los dos «comparación» en OK (misma base). Si falla, **no seguir**: la línea que falla dice qué variable o qué versión revisar (por ejemplo `404` en `/interno/...` = `OL_TOKEN_TAREAS` no definida o de menos de 24 caracteres; salud sin base = variables `OL_MYSQL_*`).
5. En el **Runtime logs** de la app nueva buscar `[arranque] entorno prod`, `[arranque] fuentes habilitadas: senado, camara` y ningún error de reparaciones.

## 4. El corte (10 minutos; con el trabajo del §3 ya verificado)
1. Confirmar de nuevo que no hay corrida en curso y que no es 11:55–12:10 UTC.
2. Desconectar `congreso.datalexlab.com` de la app **vieja** y conectarlo a la app **nueva** (dominio personalizado + SSL).
3. Esperar a que resuelva (minutos) y repetir `verificar_despliegue.mjs https://congreso.datalexlab.com` (sin `--referencia`).
4. **Mover el cron:** recrearlo en el sitio nuevo con el comando exacto anotado y borrarlo del sitio viejo. No dejar los dos. Probarlo con **View Output** después de ponerlo a correr un par de minutos adelante y devolverlo a `0 12 * * *` (hora UTC; 7:00 de Bogotá).
5. Mantener la app vieja encendida y **sin dominio real** hasta validar (no borrarla).

## 5. Verificación posterior (el mismo día)
1. `verificar_despliegue.mjs https://congreso.datalexlab.com` → todo OK.
2. **Workflow de GitHub:** *Actions → Verificar corrida diaria → Run workflow*. Debe terminar en verde con «Corrida de hoy completada» sin disparar nada: demuestra que el token del secret sigue valiendo en la app nueva.
3. Que la gaceta del 021/26 siga con `1610/2026` (misma base) y que `GET /v1/proyectos/%` dé 400.
4. **Mañana a las 7:00 de Bogotá:** la corrida debe quedar en `estado-datos` con hora ≈ 07:01 y en `registro_evento` (`SELECT ocurrido_at, resultado FROM registro_evento WHERE accion = 'TAREA programada' ORDER BY id DESC LIMIT 10;`, horas en UTC).
5. El Runtime logs de la app nueva debe mostrar `[tareas] programada: …` a las 12:00 UTC.
6. **Límite por IP en el sitio nuevo (H-1):** repetir la prueba de H-1 (la del 26-oct): 75 solicitudes con `X-Forwarded-For` falso distinto. Se esperan **60 respuestas 200 y 15 con 429**; la IP de quien la corre queda limitada ~1 minuto.
   ```bash
   for i in $(seq 1 75); do curl -s -o /dev/null -w "%{http_code}\n" -H "X-Forwarded-For: 10.$((i%250)).$((i/250)).$i" https://congreso.datalexlab.com/v1/estado-datos; done | sort | uniq -c
   ```
   Si da más de 60 respuestas 200, ajustar `OL_PROXY_SALTOS` o `OL_IP_CABECERA` con `/interno/diagnostico-red` (necesita el token; lo ejecuta el Product Lead).
7. Pasadas 24–48 h sin novedad: borrar la app vieja (esto libera su dominio temporal) y anotar la fecha aquí.

## 6. Plan de vuelta atrás (si algo falla tras el corte)
1. Desconectar `congreso.datalexlab.com` de la app nueva y volver a conectarlo a la **vieja** (sigue viva y con las mismas variables).
2. Mover el cron de vuelta (o borrarlo del sitio nuevo y recrearlo en el viejo con el mismo comando).
3. `verificar_despliegue.mjs https://congreso.datalexlab.com` debe volver a «Todo en orden».
4. Dejar anotado en este documento qué falló, para corregirlo antes de repetir.

## 7. Registro de la ejecución (se llena el día de la migración)
| Paso | Hora | Resultado | Quién |
| --- | --- | --- | --- |
| Estado previo sin `en_curso` | | | |
| App nueva creada y verificada en su dominio temporal | | | |
| Corte del dominio | | | |
| Cron movido y probado con View Output | | | |
| Verificación del dominio real | | | |
| Workflow lanzado a mano en verde | | | |
| Corrida de las 7:00 del día siguiente | | | |
| Prueba de límite por IP (60/15) | | | |
| App vieja borrada | | | |

## 8. Lo que no depende de esta migración
El alcance de la demo del jueves, el cron y el workflow siguen igual; la migración **no es necesaria** para la beta y se puede aplazar al 3-nov. Si se hace antes de la demo, hacerla **hoy** y no la mañana del jueves.
