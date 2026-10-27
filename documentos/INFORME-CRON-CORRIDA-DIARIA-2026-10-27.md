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

## Resultado y decisión del Product Lead (27-oct, 11:03 de Bogotá)
**Resultado.** Se creó el secret como secret de *repositorio* (la primera vez quedó como secret de un *environment* llamado `OL_TOKEN_TAREAS`, que el workflow no ve). El workflow disparó la tarea: `POST /interno/tareas/programada → HTTP 202` y la corrida quedó **completada** en ambas fuentes (Senado 11:03:28, 302 proyectos; Cámara 11:03:54, 416). El diagnóstico de la app mostró `diaHabil: true`, `diasSinCorridaConfigurados: 0`, `fuentesHabilitadas: ["senado","camara"]`, `enCurso: false`, `entorno: "prod"`.

**Qué queda descartado para los 202 del 26-oct:** fecha configurada como día sin corrida, fuentes deshabilitadas, bandera `enCurso` colgada, token de la tarea. **Sigue sin causa demostrada:** un fallo puntual (error de la base o del proceso) que no dejó huella. Si se repite, `registro_evento` traerá el código.

**Decisión (acogida por el Product Lead): dejar los dos disparadores durante la beta.**
- Cron de hPanel `0 12 * * 1-5` (7:00 de Bogotá): disparador principal y puntual, sin depender de un tercero.
- Workflow `verificar-corrida-diaria` (8:00 de Bogotá): vigilante y respaldo; si falta la corrida la dispara y avisa por correo si no queda o si falló.
- **Revisión tras una semana de datos** (`SELECT ocurrido_at, resultado FROM registro_evento WHERE accion = 'TAREA programada' ORDER BY id DESC;`, horas en UTC): si el cron de hPanel falla o el workflow tiene que dispararla casi todos los días, se borra el cron y el workflow pasa a las 12:00 UTC (sin cambios de código: el script ya dispara si falta). Si el cron corre todos los días a las 12:00 UTC, se conserva.

**Primera prueba real del cron de hPanel con el código nuevo:** 28-oct a las 7:00 de Bogotá (el cron del 27-oct corrió antes del deploy y no dejó rastro). Pendiente: cambiar el comando del cron a la forma que registra la respuesta en `~/cron-ol.log` (ver arriba).

## Causa encontrada del cron de hPanel (27-oct, captura del PL)
El comando del Cron Job tenía el token **pegado a la URL, sin espacio** (`-H X-Token-Tareas:<token>https://congreso.datalexlab.com/interno/tareas/programada`). `curl` tomó todo como el valor de la cabecera y quedó sin URL; **View Output** de hPanel decía `curl: no URL specified!`. Por eso la corrida de las 7:00 del 27-oct no ocurrió: el cron nunca llegó al servidor. (El comando además corre `0 12 * * *`, todos los días; es inofensivo porque la app se salta fines de semana y festivos y lo deja anotado.)
Arreglo: un espacio entre el token y la URL. Comando recomendado, que además guarda la respuesta: `curl -sS -i -m 30 -X POST -H X-Token-Tareas:<token> https://congreso.datalexlab.com/interno/tareas/programada >> $HOME/cron-ol.log 2>&1`.
Como la captura mostró el token a la vista, se recomienda rotarlo y dejar el valor nuevo en los tres sitios (variable de hPanel con reinicio, cron y secret de GitHub).

## Estado al cierre del 27-oct
- **Cron de hPanel corregido y verificado en pantalla:** `0 12 * * *` (7:00 de Bogotá; hPanel solo permite «todos los días» o un día suelto, y la app se salta fines de semana y festivos), con el espacio entre el token y la URL y la respuesta registrada en `$HOME/cron-ol.log`. El cron roto ya no está; solo queda este y el `digest.php` de lexdataflow.
- **Token:** decisión del Product Lead de **no rotarlo** (había quedado visible en dos capturas). Debe seguir idéntico en la variable de hPanel, el cron y el secret de GitHub. Queda el riesgo conocido de esa exposición.
- **Secret de GitHub:** quedó como secret de repositorio; el *environment* sobrante `OL_TOKEN_TAREAS` fue borrado.
- **Primera prueba real del cron de hPanel:** 28-oct, 7:00 de Bogotá; el workflow de las 8:00 lo confirma o lo respalda.
- **Pendientes de decisión:** canal de la alerta, alertas repetidas, `registro_evento` para trazas (revisión del abogado el 28-oct), corridas huérfanas, vencimiento de `enCurso` (ambos cambios posteriores al congelamiento), `gacetaFecha` y Gaceta de la Cámara, `npm run test:mariadb`, y la revisión del cron a la semana.
