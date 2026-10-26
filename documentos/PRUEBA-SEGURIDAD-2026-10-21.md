# Prueba de seguridad previa y de carga — 21 de octubre de 2026

Versión reducida del plan (palancas L2 y L3, D13-18): revisión guiada por OWASP Top 10 sobre el código y sobre producción, más una prueba de humo de carga. La hizo Claude, que además escribió el código; el plan pide que quien verifica no sea quien escribió, así que **no sustituye una revisión independiente** (ver §7). Producción estaba en `82052fd`.

## 1. Resumen
| # | Severidad | Hallazgo | Estado |
| --- | --- | --- | --- |
| H-1 | 🔴 Alta | El límite por IP se evade con un `X-Forwarded-For` falso (la app descartaba la IP real) | Causa medida; corrección en el código y en la variable `OL_PROXY_SALTOS=0` del hosting, **pendiente de aplicar y de repetir la prueba** |
| H-2 | 🟡 Media | Cada solicitud rechazada con 429 escribía una fila en `registro_evento` (amplifica el abuso hacia la base) | Corregido en el código, sin desplegar |
| H-3 | 🟢 Baja | `periodoLegislativo` aceptaba años no consecutivos (p. ej. 2026-2099) y lanzaba la captura contra el portal | Corregido en el código, sin desplegar |
| H-4 | 🟢 Baja | Faltaba `Permissions-Policy` | Corregido en el código, sin desplegar |
| H-5 | 🟢 Baja | La cédula del titular está en `BORRADORES-LEGALES` v0.1 y v0.2, dentro del repositorio (privado) | Decisión del Product Lead (§5) |
| H-6 | 🟢 Baja | `/interno/tareas/*` no limita los intentos de token | Mitigación: token largo y aleatorio (§5) |
| H-7 | ⚪ Info | `/robots.txt`, `/favicon.ico` y cualquier ruta desconocida devuelven la página de la web con 200 | Sin corregir |
| H-8 | ⚪ Info | Un token inválido responde con el título «No disponible para esta fuente» | Cosmético, sin corregir |

Sin hallazgos en: inyección SQL, XSS, exposición de archivos, secretos en el repositorio, dependencias, fuga de errores, CORS y cuerpos hostiles (§3).

## 2. H-1 — El límite por IP se evade con un `X-Forwarded-For` falso (🔴)
**Lo medido en producción** (GET a `/v1/comisiones`, límite de 60 por minuto):
| Prueba | Resultado |
| --- | --- |
| Sin cabecera, 75 solicitudes seguidas | 60 pasan y 15 reciben 429 (el límite funciona) |
| `X-Forwarded-For` falso y distinto en cada solicitud, 75 solicitudes | **75 pasan y ninguna recibe 429** |
| Dos entradas falsas, la primera fija y la segunda variable | Ningún 429: la primera no cuenta |
| Dos entradas falsas, la primera variable y la segunda fija | 10 de 70 reciben 429: cuenta la segunda, la que escribe el visitante |

**Causa, confirmada con el diagnóstico de red** (`/interno/diagnostico-red`, desde el equipo del Product Lead): el servidor del hosting llega por `127.0.0.1` y **agrega al final de `X-Forwarded-For` la IP real del visitante**; lo que el visitante escriba queda a la izquierda. No hay una CDN que agregue otra dirección. La app tenía `OL_PROXY_SALTOS=1` (suponía una CDN) y descartaba justo la IP real, así que tomaba la que escribió el visitante. Cualquiera puede evadir el límite con un valor distinto en cada solicitud, incluidas la captura bajo demanda (que consulta los portales del Congreso) y las consultas costosas.

**Corrección:** `OL_PROXY_SALTOS` pasa a 0 por defecto en el código, y se fija igual en hPanel para no depender del despliegue. Además quedan la variable `OL_IP_CABECERA` y la ruta de diagnóstico para casos futuros, y pruebas que reproducen el fallo y fijan el comportamiento corregido.

**Para cerrarlo:**
1. En hPanel, variable de entorno `OL_PROXY_SALTOS` = `0`, y reiniciar la app (o desplegar el código con el nuevo valor por defecto).
2. Repetir la prueba de la tabla. Criterio de cierre: con cabecera falsa distinta en cada solicitud, 429 a partir de la 61.

**Corrección de un error mío en esta revisión.** En una primera versión de este informe afirmé que el cupo era compartido entre todos los visitantes, y que mis pruebas habían dejado sin API a otros usuarios. Era falso: lo concluí porque una consulta hecha con la herramienta de lectura web recibió 429 después de agotar mi cupo, pero esa herramienta sale desde el propio equipo del Product Lead, con la misma IP. El diagnóstico de red lo desmiente: sin cabecera falsa, la app calcula la IP real del visitante. Las pruebas solo afectaron el cupo de esa IP.

## 3. Lo que se revisó y no dio hallazgos
| Área (OWASP 2021) | Qué se hizo | Resultado |
| --- | --- | --- |
| A01 Control de acceso | `/v1/admin` y `/admin`; `/interno/*` sin token, con token vacío, falso y con `Bearer` falso; comparación del token | 404 y 403 correctos; la comparación es en tiempo constante; sin token configurado la ruta no existe |
| A03 Inyección | 48 entradas hostiles en una copia local: SQLi en `q`, `numero`, `id`, `tema`; comodines `LIKE`; operadores de FULLTEXT; Unicode con bytes nulos; cuerpos JSON rotos, de 1 MB, de tipo equivocado, `__proto__`; CRLF en el número | 0 fallas, 0 fugas. Todas las consultas van parametrizadas; la búsqueda de texto solo deja pasar letras, dígitos y guion bajo |
| A04 Diseño inseguro | Qué hace la captura bajo demanda con lo que escribe el usuario | El número viaja como campo de formulario (Cámara) o se compara localmente (Senado): sin SSRF ni inyección de URL. Falta el límite por IP correcto (H-1) |
| A05 Configuración | Cabeceras en `/v1` y en la web; CORS; `X-Powered-By` | HSTS, CSP (`default-src 'self'`), `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`; sin CORS; sin `X-Powered-By` |
| A06 Componentes | `npm audit` del servidor y de la web, con y sin dependencias de desarrollo | 0 vulnerabilidades |
| A08 Integridad | Secretos, archivos sensibles y direcciones reales en lo rastreado por git | Sin secretos; `.env` ignorado; solo `*.example` rastreados |
| A09 Registro | Qué guardan el registro y los mensajes de error | Sin parámetros de búsqueda ni cuerpos; errores sin pila, rutas ni mensajes de la base; los mensajes de captura son constantes |
| Exposición de archivos | 22 rutas en producción (`/.env`, `/.git/*`, `/app.mjs`, `/package.json`, el SQL del esquema, `/node_modules/*`, traversal con `..`, `%2e%2e`, `\`, doble codificación y byte nulo) | Ninguna devuelve código ni datos; las rutas de código devuelven la página de la web y `.env` y `.git` responden 403 desde el hosting |
| A07 Autenticación, A02 Criptografía | No aplica (API anónima, sin cuentas); HTTPS lo termina el hosting con HSTS de un año | Sin hallazgos |

## 4. Prueba de humo de carga
**Ejecutada contra una copia local con SQLite, no contra producción.** Son números del código, no del hosting: el cliente y el servidor compartían una máquina y la base era un archivo local. En producción la latencia a MariaDB pesa mucho más (las pruebas contra la base del hosting tardan unos 4,5 minutos).

100 usuarios simultáneos durante 60 s, con una mezcla de lista, búsqueda, detalle, hitos, comisiones, noticias, resumen, estado y la web, y pausas de lectura de 0,2 a 1 s.
| Resultado | Valor |
| --- | --- |
| Solicitudes | 9.578 (160 por segundo) |
| Errores | 0 (todas 200) |
| Latencia de la API | p50 de 9 a 12 ms; p95 de 55 a 69 ms; p99 de 129 a 418 ms; máximo 557 ms |
| Web (`/`) | p50 34 ms; p95 191 ms; p99 652 ms |

**No se probó la carga en producción, a propósito.** Con el límite por IP, una prueba desde una sola máquina solo mide el límite (60 solicitudes por minuto por IP) y no la capacidad del servidor. Para medirla hace falta una ventana acordada con el cupo elevado o varias IP.

**Lo que habría que medir en producción:** cada solicitud de `/v1` escribe una fila en `registro_evento` (9.578 filas en la prueba local). Con MariaDB remota esa escritura puede ser el cuello de botella; está sin medir.

## 5. Decisiones y acciones del Product Lead
| Qué | Detalle |
| --- | --- |
| Fijar `OL_PROXY_SALTOS` = `0` en hPanel y reiniciar la app | Cierra H-1 aunque el despliegue tarde |
| Rotar `OL_TOKEN_TAREAS` | El valor quedó visible en la terminal el 21-oct al correr el diagnóstico (el campo de `Read-Host` lo muestra). Poner uno nuevo en la variable y en la cabecera `X-Token-Tareas` del Cron Job, y reiniciar la app |
| H-5: la cédula en los borradores legales | El repositorio es privado (comprobado sin autenticar: GitHub responde 404), pero hay 3 desarrolladores previstos y el historial de git conserva el número. Opciones: quitarla de los borradores y del historial, o dejarla donde está |
| H-6: token de `/interno` | Comprobar que `OL_TOKEN_TAREAS` tenga al menos 32 caracteres aleatorios. Claude no puede ver su valor |

## 6. Cómo repetirla
Las dos herramientas están en `herramientas/seguridad/` y se niegan a correr contra un servidor que no sea local:
- `node herramientas/seguridad/entradas_hostiles.mjs http://localhost:3056` (48 comprobaciones; imprime fallas y posibles fugas).
- `node herramientas/seguridad/carga_humo.mjs http://localhost:3056 100 60` (usuarios y segundos).

Para levantar la app local con límites altos: `OL_LIMITE_GENERAL=100000 OL_LIMITE_CAPTURA=100000 OL_LIMITE_COSTOSO=100000 PORT=3056 node servidor/app.mjs`. Las pruebas automáticas de esta revisión están en `servidor/pruebas/seguridad.test.mjs`.

## 7. Límites de esta revisión
- La hizo quien escribió el código; no es la revisión independiente que pide el plan (RNF-SEG-02). Una persona externa debería repetir al menos H-1 y la revisión de la captura bajo demanda.
- Las pruebas de inyección corrieron sobre SQLite. En MariaDB la búsqueda de texto usa `MATCH … AGAINST` en modo booleano; por construcción solo recibe letras, dígitos y guion bajo, pero no se probó con hostilidad contra el motor real.
- No se revisó la configuración TLS, los encabezados del CDN ni el panel de Hostinger; no se hizo prueba de denegación de servicio volumétrica ni de WAF.
- No se revisaron las condiciones de uso de los medios ni los textos legales: es otro frente (§ pendiente del plan).
