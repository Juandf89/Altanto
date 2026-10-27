# Corrida diaria: por qué no podemos verla y cómo dejarla verificada — 27-oct-2026

Continúa [INFORME-BACKEND-CALIDAD-2026-10-26.md](INFORME-BACKEND-CALIDAD-2026-10-26.md). **Sin commitear ni desplegar.**

## Estado hoy (27-oct, 10:18 de Bogotá)
- `GET /v1/estado-datos` (con parámetro anticaché): la última ejecución de ambas fuentes sigue siendo la del **26-oct 02:00**. La corrida de las 7:00 de hoy **no dejó ejecución**.
- `POST /interno/tareas/programada` sin token → **403** (la ruta existe y la variable `OL_TOKEN_TAREAS` está definida y tiene ≥ 24 caracteres).
- Desde fuera **no se puede saber** qué respondió el cron, si el servidor ya corre `0913b53` ni qué dejó la tarea: eso vive en hPanel y en la base. Ese es el problema de fondo, más que el bug.

## Cómo lo hicimos en los otros proyectos (revisados en `Desktop/datalex-lab` y `CLM_AND_GRAFOS_DATALEXLAB`)
| Proyecto | Programación | Qué la hace confiable |
| --- | --- | --- |
| `datalex-lab` (SECOP, Bitácora) | **GitHub Actions** con `schedule` y `workflow_dispatch` (`.github/workflows/actualizar-*.yml`) | El log de cada corrida queda en GitHub, un fallo avisa por correo, el token vive como *secret* del repo y habla por HTTP con el servidor de Hostinger (`absorber_pendientes_secop.mjs`, `ABSORBER_TOKEN`). `concurrency` evita solapes. Se midió que GitHub retrasa el cron 2-3 h: se compensa con idempotencia, no con exactitud |
| `lexdataflow.com` | Cron de hPanel con un PHP (`digest.php`) | Corre dentro del hosting; no se tocó |
| Operador Legislativo (hasta hoy) | Cron de hPanel → `curl` → **202 y trabajo en segundo plano** | **Nada**: el cron no muestra la respuesta ni el resultado; si la tarea sale sin hacer nada no queda rastro. Es la única pieza de la cuenta sin verificación independiente |

Conclusión: el patrón que ya funciona en la cuenta es **GitHub Actions como programador y verificador**, con el token como secret y el servidor como ejecutor. Se aplica aquí como *respaldo y vigilante* del cron de hPanel (que se queda como disparador principal a las 7:00).

## Qué se construyó
1. **`GET /interno/estado-tareas`** (`servidor/crear_app.mjs`, con el token): día que la app cree que es, si lo considera hábil, cantidad de fechas de `OL_DIAS_SIN_CORRIDA_EXTRA` (y si están mal escritas), fuentes habilitadas, si hay una tarea en curso y las últimas 15 filas de `registro_evento` de las tareas. Sin credenciales, hosts ni IP. Responde de una vez «¿día no hábil, sin fuentes, error de la base o nunca llegó?».
2. **`herramientas/verificar_corrida.mjs`**: en día hábil lee `estado-datos`; si ambas fuentes tienen corrida de hoy (día de Bogotá) termina bien (si alguna está **fallida**, falla para avisar); si falta, imprime el diagnóstico de la app, hace el `POST` e **imprime el código HTTP con su significado** (202 aceptada · 409 ya en curso · 403 el token no coincide · 404 variable no definida), espera hasta 12 min a que aparezca la ejecución y, si no aparece, falla con el diagnóstico completo. Nunca imprime el token. Usa `festivos.mjs` (mismos festivos que la app).
3. **`.github/workflows/verificar-corrida-diaria.yml`**: lunes a viernes `0 13 * * 1-5` (8:00 de Bogotá, una hora después del cron de hPanel) y disparo manual. Solo hace *checkout* de tres archivos; `permissions: contents: read`.
4. **Pruebas:** 11 nuevas (9 en `verificar_corrida.test.mjs` y 2 de `estado-tareas` en `tarea_programada.test.mjs`). `npm test`: **170 de 170**. Prueba en seco contra producción (solo GET): detecta «falta la corrida de hoy», sale con código 1.

## Lo que necesito del Product Lead (en este orden)
1. **Autorizar «main y deploy»** de estos cambios (commit + push). Sin el deploy no existe `/interno/estado-tareas` ni el rastro en `registro_evento`.
2. **Crear el secret** en GitHub: repositorio → *Settings → Secrets and variables → Actions → New repository secret* → nombre `OL_TOKEN_TAREAS`, valor = el mismo token de hPanel (cópielo usted; yo no lo manejo). Opcional: variable `OL_DIAS_SIN_CORRIDA_EXTRA` si la usa en hPanel.
3. **Disparar el workflow a mano** (*Actions → Verificar corrida diaria → Run workflow*). El log dirá exactamente qué responde la tarea. Con eso se cierra el enigma de los 202.
4. **Ver lo que el cron muestra hoy.** Dejar el comando del cron de hPanel registrando la respuesta (sin escribir el token en el archivo):
   ```bash
   (date -u; curl -sS -m 30 -i -X POST -H "X-Token-Tareas:EL_TOKEN" https://congreso.datalexlab.com/interno/tareas/programada) >> $HOME/cron-ol.log 2>&1
   ```
   (`-i` imprime la respuesta, no lo que se envía). Y revisar en hPanel el valor de `OL_DIAS_SIN_CORRIDA_EXTRA`.

## Qué esperar según el resultado del paso 3
| El log del workflow dice | Causa | Arreglo |
| --- | --- | --- |
| `POST … → HTTP 403` | El token del secret/cron ≠ la variable de la app | Volver a copiar el mismo valor en los tres sitios |
| `HTTP 404` | `OL_TOKEN_TAREAS` indefinida o < 24 caracteres | Definir la variable (64 hex) y reiniciar |
| `HTTP 202` y luego `terminada: omitida` / `"diaHabil": false` | La app cree que hoy no es hábil | Corregir `OL_DIAS_SIN_CORRIDA_EXTRA` |
| `HTTP 202` y `terminada: sin fuentes` / `"fuentesHabilitadas": []` | Fuentes deshabilitadas | Revisar `verificado` y `OL_ENTORNO` |
| `HTTP 202` y `falló: <CÓDIGO>` | Error de base u otro | El código dice cuál |
| `HTTP 202`, `iniciada` sin fila final | El proceso murió o lo reinició el hosting a mitad de tarea | Ver si hay `[arranque]` nuevos en el Runtime logs; mover la corrida a un proceso externo (ver abajo) |
| `HTTP 202`, `terminada: corrió` y ejecución en `estado-datos` | Todo bien: el problema era del cron de hPanel (token, comando) | Arreglar el cron o dejar solo el workflow |

## Opción de fondo si el hosting mata la tarea en segundo plano
Si el último caso aparece, el cambio estructural (siguiendo `datalex-lab`) es **correr la ingesta en el propio GitHub Actions** y no en el proceso web de Hostinger: el workflow ejecuta `node servidor/tareas/programada.mjs` contra la base (exige permitir conexión remota a MariaDB desde GitHub, que `datalex-lab` ya hace con `SECOP_MYSQL_*`; en Hostinger hay que autorizar *Remote MySQL*), o el servidor atiende una sola fuente por solicitud y el workflow las encadena. Es un cambio mayor y **posterior al congelamiento de alcance**; solo se justifica si el paso 3 lo demuestra.

## Límites
- No se probó nada contra MariaDB real, ni el workflow en GitHub (no se puede ejecutar localmente), ni se tocó ningún secret.
- Los 202 del 26-oct siguen **sin causa demostrada**; esto no la adivina: la hace visible y deja de depender de que el cron de hPanel se explique solo.
- GitHub puede retrasar el cron del workflow (hasta horas): el verificador es respaldo y aviso, no reemplazo del cron de las 7:00.
