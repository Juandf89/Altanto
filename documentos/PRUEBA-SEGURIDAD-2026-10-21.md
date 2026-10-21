# Prueba de seguridad previa y de carga — 21 de octubre de 2026

Versión reducida del plan (palancas L2 y L3, D13-18): revisión guiada por OWASP Top 10 sobre el código y sobre producción, más una prueba de humo de carga. La hizo Claude, que además escribió el código; el plan pide que quien verifica no sea quien escribió, así que **no sustituye una revisión independiente** (ver §7). Producción estaba en `82052fd`.

## 1. Resumen
| # | Severidad | Hallazgo | Estado |
| --- | --- | --- | --- |
| H-1 | 🔴 Alta | El límite por IP se evade con un `X-Forwarded-For` falso, y sin él todos los visitantes comparten un solo cupo | Corrección en el código, **sin desplegar**; falta el diagnóstico del hosting y fijar una variable |
| H-2 | 🟡 Media | Cada solicitud rechazada con 429 escribía una fila en `registro_evento` (amplifica el abuso hacia la base) | Corregido en el código, sin desplegar |
| H-3 | 🟢 Baja | `periodoLegislativo` aceptaba años no consecutivos (p. ej. 2026-2099) y lanzaba la captura contra el portal | Corregido en el código, sin desplegar |
| H-4 | 🟢 Baja | Faltaba `Permissions-Policy` | Corregido en el código, sin desplegar |
| H-5 | 🟢 Baja | La cédula del titular está en `BORRADORES-LEGALES` v0.1 y v0.2, dentro del repositorio (privado) | Decisión del Product Lead (§5) |
| H-6 | 🟢 Baja | `/interno/tareas/*` no limita los intentos de token | Mitigación: token largo y aleatorio (§5) |
| H-7 | ⚪ Info | `/robots.txt`, `/favicon.ico` y cualquier ruta desconocida devuelven la página de la web con 200 | Sin corregir |
| H-8 | ⚪ Info | Un token inválido responde con el título «No disponible para esta fuente» | Cosmético, sin corregir |

Sin hallazgos en: inyección SQL, XSS, exposición de archivos, secretos en el repositorio, dependencias, fuga de errores, CORS y cuerpos hostiles (§3).

## 2. H-1 — El límite por IP no identifica al visitante (🔴)
**Lo medido en producción** (GET a `/v1/comisiones`, límite de 60 por minuto):
| Prueba | Resultado |
| --- | --- |
| Sin cabecera, 75 solicitudes seguidas | 60 pasan y 15 reciben 429 (el límite funciona) |
| `X-Forwarded-For` falso y distinto en cada solicitud, 75 solicitudes | **75 pasan y ninguna recibe 429** |
| Dos entradas falsas, la primera fija y la segunda variable | Ningún 429: la primera no cuenta |
| Dos entradas falsas, la primera variable y la segunda fija | 10 de 70 reciben 429: **cuenta la segunda, la que escribe el visitante** |
| Agoto mi cupo y consulto desde **otra IP** (herramienta de lectura web) | **429 con `Retry-After`**: el cupo es compartido |

**Qué significa.**
1. El hosting agrega **una** dirección al final de `X-Forwarded-For`. La app descarta esa última (`OL_PROXY_SALTOS=1`) y toma la anterior, que escribió el visitante. Cualquiera puede evadir el límite con un valor distinto en cada solicitud, incluidas la captura bajo demanda (que consulta los portales del Congreso) y las consultas costosas.
2. Esa dirección agregada **no es la del visitante**: dos clientes distintos comparten cupo. Entonces los 60 por minuto son para todo el sitio. Con la beta abierta, un solo script a 1 solicitud por segundo deja a todos los demás con 429. Además cada carga de la web gasta varias solicitudes.
3. El registro de eventos puede estar guardando la dirección de la infraestructura en vez de la del visitante. Habría que confirmarlo; afecta lo que dice la política de privacidad sobre la IP.

**Efecto secundario de la prueba, para que conste:** al agotar el cupo compartido dejé sin API a cualquier visitante durante unos 35 segundos, varias veces. La beta aún no abre (2-nov), así que no hubo usuarios reales conocidos afectados.

**Corrección hecha (sin desplegar):**
- `OL_IP_CABECERA`: nombre de una cabecera con la IP real que el borde del hosting sobrescribe (por ejemplo `x-real-ip`). Si existe y trae una IP válida, manda sobre `X-Forwarded-For`.
- `GET /interno/diagnostico-red` (con el token): devuelve la dirección del socket, las cabeceras que llegan (sin credenciales ni cookies) y la IP que calcula la app. Sirve para saber qué cabecera trae la IP del visitante sin adivinar.
- Pruebas que reproducen el fallo medido y fijan el comportamiento corregido.

**Pasos para cerrarlo (en este orden):**
1. Desplegar el código (autoriza el Product Lead).
2. El Product Lead corre el diagnóstico desde su equipo, con su token, y pega el resultado en el chat. En PowerShell, en una línea: `curl.exe -s -H "X-Token-Tareas: TU_TOKEN" https://congreso.datalexlab.com/interno/diagnostico-red`
3. Con ese resultado se fija en hPanel `OL_IP_CABECERA` (si el borde trae la IP en una cabecera propia) o `OL_PROXY_SALTOS=0` (si la IP real es la última de `X-Forwarded-For`), y se reinicia la app. Solo sirve una cabecera que el visitante no pueda falsificar: se comprueba mandándola falsa.
4. Se repite la prueba de la tabla de arriba. Criterio de cierre: con cabecera falsa distinta en cada solicitud, 429 a partir de la 61; y una consulta desde otra IP después de agotar la primera, 200.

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

**No se probó la carga en producción, a propósito.** Con el límite por IP actual (H-1) una prueba desde una sola máquina solo mide el límite, y a 100 usuarios tumbaría el cupo de todos. Se puede repetir en el hosting cuando H-1 esté cerrado y con una ventana acordada.

**Lo que habría que medir en producción:** cada solicitud de `/v1` escribe una fila en `registro_evento` (9.578 filas en la prueba local). Con MariaDB remota esa escritura puede ser el cuello de botella; está sin medir.

## 5. Decisiones y acciones del Product Lead
| Qué | Detalle |
| --- | --- |
| Autorizar el despliegue de la corrección | Necesario para cerrar H-1, H-2, H-3 y H-4 |
| Correr el diagnóstico de red (§2, paso 2) | Con su token; el resultado incluye su propia IP y las cabeceras de esa solicitud |
| Fijar `OL_IP_CABECERA` u `OL_PROXY_SALTOS` en hPanel | Según el diagnóstico; después reiniciar la app |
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
