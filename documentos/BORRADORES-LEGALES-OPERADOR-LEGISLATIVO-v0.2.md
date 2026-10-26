# Borradores legales de la beta — Operador Legislativo (v0.2)

**Fecha:** 16 de octubre de 2026 · **Estado:** BORRADOR para revisión del Product Lead y de un abogado. **No está listo para publicar.** · **Requisito:** RF-CMP-10 y RNF-PRIV-01 (SRS v0.5) · **Revisión pactada:** miércoles 28 de octubre de 2026 · **Sustituye** la v0.1 del 14-oct, que describía un VPS (Massachusetts), Redis y nginx que ya no existen.

Contiene tres textos: A. Política de tratamiento de datos personales, B. Aviso de privacidad y C. Términos y condiciones. Antes de ellos va la sección 0, que el Product Lead debe leer primero: lista lo que cambió desde la v0.1, lo que falta decidir, lo que el sistema hace de verdad y lo que no está verificado.

Alcance: la **Ola 1** de la beta (consulta de proyectos, seguimiento local, captura bajo demanda, resumen diario en JSON, datos abiertos). Cuando entren las Olas 2 y 3 (impacto, brief y ficha, medios) o las cuentas y las alertas, los tres textos se reescriben (ver 0.5).

---

## 0. Para el Product Lead

*Actualizado el 26-oct-2026: se corrigió lo que decía de la CDN y se marcó como desplegada la anonimización de IP y el cambio de `OL_PROXY_SALTOS`.*

### 0.0 Qué cambió desde la v0.1

| Antes (v0.1) | Ahora (v0.2) | Por qué |
| --- | --- | --- |
| VPS de Hostinger en Massachusetts | **Hosting compartido de Hostinger** (aplicación Node.js + base MariaDB del plan); **ubicación del centro de datos sin verificar** | El plan no incluye VPS (decisión del 14-oct). El texto ya no afirma «EE. UU.»: queda entre corchetes hasta que Hostinger lo confirme |
| Contadores de IP en Redis, expiran a los 60 s | Contadores **en la memoria del proceso** (60 s; se pierden al reiniciar) | No hay Redis |
| Logs de nginx/uvicorn/journald con IP, 30 días | **No hay servidor propio**: la aplicación no escribe la IP en sus logs. Los registros de acceso del propio hosting (servidor LiteSpeed y, si está activa, su red de distribución) **no están bajo nuestro control ni verificados** | Ver 0.3, hallazgo 2 |
| Copias propias con `mysqldump` + S3, 30 días | **Copias automáticas del plan de Hostinger** (diarias según hPanel; **retención sin verificar**). No hay copia propia ni S3 | Se descartaron `respaldar.sh` y S3 |
| La IP se anonimizaba con un timer de systemd | Se anonimiza **dentro de la propia aplicación**: al arrancar, cada 6 horas y al final de cada corrida programada | Ver 0.3, hallazgo 1 (corregido el 16-oct) |
| (no se mencionaba) | Hostinger muestra una **CDN activa** para el sitio en hPanel, pero la medición del 21-oct (`/interno/diagnostico-red`) indica que ninguna CDN agrega una dirección a la cadena de IP: el servidor del hosting llega por 127.0.0.1 y agrega la IP real al final. **No se sabe si hay una CDN que vea las solicitudes**; el texto no afirma que exista ni que no | Corregido el 26-oct. Se resuelve preguntándole a Hostinger (0.4) |

### 0.1 Datos del responsable (recibidos el 14 de octubre)

| Dato | Valor | Estado | Nota |
| --- | --- | --- | --- |
| Responsable | Juan Pablo López Mejía, persona natural (número de cédula entregado al abogado; no se guarda en el repositorio) | Recibido | La cédula **no se publica** en los textos ni se guarda en el repositorio. Domicilio de contacto: **Colombia** (confirmado el 14-oct). «Colombia» es un país, no un domicilio; el abogado debe decidir si basta o si el aviso debe dar una dirección o ciudad. |
| Correo para derechos del titular (RF-CMP-04) | juanpablo.lopez.mejia@gmail.com | Recibido | Es un correo personal que quedará público en la política. Puede preferir un buzón propio del dominio (por ejemplo, datos@datalexlab.com); no cambia el texto. |
| Encargado de atender solicitudes | Juan Pablo López Mejía | Recibido | |
| Fecha de vigencia | 2 de noviembre de 2026 | Recibido | |
| Jurisdicción | «Colombia» | Recibido | Escribí «jueces competentes de la República de Colombia». Si quiere fijar una ciudad, dígamela; lo definitivo es decisión del abogado. |

### 0.2 Decisiones que condicionan el texto

Las decisiones 1, 2, 3 y 5 se confirmaron el 14-oct **con el VPS como premisa**. Aquí se dice qué sigue valiendo.

| # | Decisión | Estado en la v0.2 | Qué hay que hacer |
| --- | --- | --- | --- |
| 1 | **¿Se trata la IP como dato personal?** | Sigue valiendo: sí, por prudencia, con autorización por conducta inequívoca (Decreto 1377/2013, artículo sin verificar). | Un abogado debe confirmarlo |
| 2 | **Quién es responsable y quién encargado.** | Sigue valiendo: la plataforma es **responsable**; Hostinger (hosting, base de datos y su infraestructura de red), **encargado**. | Pedir y adjuntar el acuerdo de tratamiento de datos de Hostinger |
| 3 | **Transmisión internacional.** | **Reabierta.** El texto de la v0.1 decía EE. UU. (Massachusetts) por el VPS. Del hosting compartido no se conoce la ubicación. | Preguntar a Hostinger dónde están el hosting y la base de datos y, si el sitio pasa por una red de distribución (CDN), dónde está. Si es fuera de Colombia, se aplica la lógica de la v0.1 (lista de la SIC, sin verificar su vigencia, H-17); si es en Colombia, se elimina el párrafo de transmisión |
| 4 | **Copias de seguridad.** | **Reabierta.** La decisión «30 días» era para copias propias. Hoy las hace el plan de Hostinger y no controlamos su retención. | Averiguar la retención real en hPanel (Backups). El texto promete **«lo que ofrezca el plan»**, no 30 días, y avisa que la IP puede sobrevivir en copias. La IP anonimizada **después de restaurar** una copia sigue siendo obligatoria (la aplicación lo hace sola al arrancar) |
| 5 | **Cómo se acepta T&C sin registro.** | Sigue valiendo: aceptación por uso con enlace visible; alternativa «Entendido» en el navegador. | — |
| 6 | **Correo de contacto en el User-Agent del raspador.** | Sin cambio: no se menciona en los textos. | — |

### 0.3 Lo que el sistema hace de verdad (revisado contra el código del 16-oct)

| # | Hallazgo | Dónde | Consecuencia |
| --- | --- | --- | --- |
| 1 | **La IP del registro de eventos se anonimizaba solo si alguien llamaba a la tarea `anonimizar`; no había ningún cron para eso.** Con el texto de la v0.1 («se borra a los 30 días») la política habría sido falsa. | `servidor/tareas/anonimizar.mjs`, `servidor/app.mjs` | **Corregido el 16-oct y desplegado** (commit `f37777a`): `app.mjs` anonimiza al arrancar, cada 6 h y al final de cada corrida programada. La política es cierta desde ese despliegue |
| 2 | **Registros de acceso del hosting.** LiteSpeed y, si está activa, la red de distribución de Hostinger pueden guardar la IP y la ruta de cada solicitud por su cuenta. No sabemos cuánto tiempo ni si son accesibles. La aplicación no los escribe. | Infraestructura de Hostinger | El texto A.2 los menciona como «registros técnicos del proveedor, sujetos a su política». **Pregunta pendiente a Hostinger** (retención de logs de acceso y si hay una CDN que los guarde) |
| 3 | La aplicación **no escribe la IP en sus logs** (`console.*`): los mensajes de error traen nombres de error, no direcciones ni consultas. | `servidor/crear_app.mjs`, `servidor/app.mjs` | Cierto hoy; hay que mantenerlo al agregar logs |
| 4 | El registro de eventos guarda acción (método y ruta **sin cadena de consulta**), IP, resultado y hora. No guarda los términos de búsqueda ni cuerpos. | `servidor/crear_app.mjs` (`registrarEvento`) | Coincide con RF-CMP-11; el texto lo dice |
| 5 | El límite de solicitudes cuenta por IP **en memoria** (ventana de 60 s) y se pierde al reiniciar. La IP efectiva se toma de `X-Forwarded-For` con `OL_PROXY_SALTOS` = 0, **medido el 21-oct**: el servidor del hosting agrega la IP real del visitante al final de la cadena. El 26-oct se comprobó en producción con 75 solicitudes y cabeceras falsas distintas: 60 respuestas 200 y 15 respuestas 429. | `servidor/ratelimit.mjs` | Sin cambio en el texto: el límite por IP de C.6 se cumple. El cambio a 0 se desplegó el 26-oct (commit `4f66e5b`; antes, con 1, el límite se evadía: hallazgo H-1 de la prueba de seguridad) |
| 6 | La captura bajo demanda guarda en la base el número y el periodo pedidos, **sin la IP** del visitante. Al portal de origen solo llega el User-Agent propio del raspador. | `servidor/captura.mjs` | Sin dato personal del visitante en la captura |
| 7 | El navegador guarda en `localStorage` (`ol.seguimiento.v2`) la lista de proyectos seguidos. No hay cookies; la API se llama con `credentials: "omit"`. | `web/src/lib/seguimiento.ts`, `web/src/lib/api.ts` | Sin cookies, analítica ni terceros. **Cierto solo mientras no se agregue ninguno** (la CSP lo bloquea hoy) |
| 8 | Los portales de la Cámara y del Senado publican nombres de congresistas, autores y ponentes. Se guardan en `participante` y `proyecto_participante`. | `servidor/datos/etl.mjs` | Datos de personas públicas, tratados como datos de naturaleza pública (art. 10 lit. b, Ley 1581). Ya hay datos reales cargados desde el 16-oct |
| 9 | Los textos de la web (`web/src/pages/LegalPages.tsx`) son un borrador corto con «Por definir» en responsable, responsabilidad y ley aplicable. | `web/` | Falta sustituirlos por los textos A–C cuando el abogado los apruebe |

### 0.4 Lo que no está verificado (contrastar antes de publicar)

| Qué | Estado |
| --- | --- |
| **Ubicación del centro de datos del hosting y de la base de datos; y si el sitio pasa por una CDN y dónde** | **Sin verificar** (pregunta a Hostinger). El texto lo deja entre `[[…]]` |
| **Retención de las copias del plan y de los logs de acceso de LiteSpeed (y de la CDN, si la hay)** | **Sin verificar** |
| **Acuerdo de tratamiento de datos de Hostinger** | Sin pedir ni leer |
| Contenido mínimo de la política y del aviso (Decreto 1377/2013, arts. 13 a 15; compilado en el Decreto 1074/2015) | Leído en fuentes secundarias; no en el Diario Oficial. La numeración compilada (2.2.2.25.3.x) no la verifiqué. |
| Art. 10 de la Ley 1581 y art. 26 (transmisión); arts. 9, 5, 8, 14 y 15 | Art. 10 confirmado por fuentes secundarias; los demás **de memoria**. Los plazos de 10 y 15 días hábiles **no los verifiqué** en el texto oficial. |
| Estados Unidos en la lista de la SIC (si el hosting resulta estar allí) | Incluido en 2017 (fuentes secundarias). **Vigencia a octubre de 2026 sin confirmar** (H-17). |
| Art. 39 de la Ley 1952/2019 | **No lo cito por número.** No pude confirmar el numeral ni el efecto de la Ley 2094/2021. |
| Ley 1712/2014 (datos abiertos) | Tomada del SRS (Anexo B); no la releí. |
| Ley 1480/2011 (consumidor) | Citada de memoria en C.9. |
| Derechos de autor sobre documentos legislativos | **No analizado.** |
| Condiciones de uso de cada portal (RF-ING-09) | Sin revisar (`FUENTES_CONDICIONES_REGISTRADAS` sigue vacío). Los endpoints que usa el raspador son internos de cada portal (OL-102), no APIs con términos publicados. El texto C.5 se limita a decir que las condiciones de cada fuente prevalecen. |

### 0.5 Qué cambia cuando se amplíe la beta

| Si entra… | Hay que… |
| --- | --- |
| Cuentas o alertas (correo, WhatsApp) | Reescribir la política (datos de contacto, autorización expresa, Twilio y proveedor de correo como encargados con transmisión internacional) y el aviso. |
| Olas 2 y 3 (impacto, brief en Word, medios) | Añadir en C: el impacto fiscal es extracción automática del texto radicado, no concepto técnico; reglas para citar medios; contenido de terceros. |
| Cobro | Términos de venta, retracto y facturación (OQ-17, CON-15). |

---

## A. Política de tratamiento de datos personales

**Versión 0.2 · Vigente desde 2 de noviembre de 2026**

### A.1 Quién es el responsable

**Juan Pablo López Mejía**, persona natural (en adelante «**la plataforma**» o «**nosotros**») es el responsable del tratamiento de los datos personales descritos en esta política. Opera el servicio «Operador Legislativo», disponible en `congreso.datalexlab.com`.

Contacto para asuntos de datos personales: juanpablo.lopez.mejia@gmail.com. Atiende las solicitudes: Juan Pablo López Mejía.

### A.2 Qué es la beta y qué datos trata

La beta es una versión de validación, gratuita y **sin cuentas**: no pedimos nombre, correo, teléfono ni contraseña. El único dato que el sitio recoge sobre quien lo visita es su **dirección IP**. Tratamos la IP como dato personal por prudencia, aunque por sí sola no identifica a nadie.

| Dato | Para qué | Dónde queda | Cuánto tiempo |
| --- | --- | --- | --- |
| Dirección IP en los contadores del límite de solicitudes | Impedir abusos (límite por IP y bloqueo de capturas repetidas) | Memoria de la aplicación | Expira en minutos (ventana de 60 s) y se pierde al reiniciar |
| Dirección IP en el registro de eventos (método y ruta sin parámetros de búsqueda, fecha y hora, resultado) | Operar el servicio, medir su uso en agregado y detectar fallas | Base de datos MariaDB del hosting | La IP se **borra a los 30 días**; el resto del registro se conserva sin la IP |
| Dirección IP en los registros de acceso del proveedor de hosting y de su infraestructura de red | Funcionamiento y seguridad de la infraestructura del proveedor | Infraestructura de Hostinger `[[ubicación]]` | Según la política del proveedor `[[verificar con Hostinger]]`; no están bajo nuestro control |
| Copias de seguridad automáticas de la base de datos | Recuperar el servicio ante una falla | Plan de hosting de Hostinger | Según lo que ofrezca el plan `[[verificar retención en hPanel]]`. Una copia puede conservar una IP que ya anonimizamos en la base; si se restaura, la anonimizamos de inmediato |
| Proyectos que usted decide seguir | Mostrarle su lista | **Solo en su navegador** (almacenamiento local) | Hasta que usted borre los datos del sitio. No los recibimos |

No usamos cookies, no usamos herramientas de analítica ni de publicidad, y el sitio no carga recursos de terceros.

### A.3 Datos de personas que aparecen en los documentos legislativos

Los portales públicos de la Cámara de Representantes y del Senado publican los nombres de congresistas, autores y ponentes. Los guardamos tal como figuran, como **datos de naturaleza pública** (Ley 1581 de 2012, art. 10, literal b), únicamente para mostrar quién presentó un proyecto o fue su ponente. **No elaboramos perfiles de personas** ni clasificamos a congresistas, autores ni visitantes. El único modelo de clasificación del sistema clasifica proyectos por tema.

Si usted figura en un documento y considera que un dato suyo está mal reproducido, escriba a juanpablo.lopez.mejia@gmail.com. Corregimos las copias que nosotros guardamos; el original en el portal de origen lo controla la entidad que lo publica.

### A.4 Finalidades

Usamos los datos del punto A.2 **solo para operar el servicio**: limitar solicitudes, mantener el servicio seguro y estable y producir conteos agregados de uso. **No los usamos para analítica de producto, publicidad, perfilamiento ni los vendemos o cedemos.**

### A.5 Autorización

El aviso de privacidad se muestra de forma visible al entrar al sitio y enlaza a esta política. Al seguir usando el sitio, usted manifiesta de manera inequívoca que autoriza el tratamiento descrito. Si no está de acuerdo, no lo use: no hay casilla de aceptación porque no hay registro. `[[Un abogado debe confirmar que esto cumple el art. 9 de la Ley 1581 y el Decreto 1377/2013 para la IP.]]`

La beta no trata datos sensibles ni de niños, niñas y adolescentes.

### A.6 Sus derechos

Usted puede, frente a los datos que tengamos sobre usted: **conocerlos, actualizarlos, rectificarlos, suprimirlos**, **revocar** la autorización, pedir **prueba de la autorización**, ser informado del uso que se les ha dado y presentar quejas ante la Superintendencia de Industria y Comercio.

**Cómo ejercerlos:** escriba a juanpablo.lopez.mejia@gmail.com indicando su solicitud y la IP o rango de IP desde la que accedió (sin ella no podemos encontrar nada, porque no tenemos cuentas). Responderemos en los plazos de la ley: consultas en `[[10]]` días hábiles y reclamos en `[[15]]` días hábiles `[[plazos de la Ley 1581, arts. 14 y 15, sin verificar]]`.

Los datos que ya fueron anonimizados no se pueden asociar a una persona y, por tanto, no pueden entregarse ni rectificarse.

### A.7 Con quién compartimos datos y dónde se guardan

| Quién | Para qué | Rol | Ubicación |
| --- | --- | --- | --- |
| Hostinger | Hosting de la aplicación, base de datos MariaDB, copias automáticas e infraestructura de red | Encargado | `[[ubicación del centro de datos: pendiente de confirmar con Hostinger]]` |
| Autoridades | Cuando una ley o una orden de autoridad competente lo exija | — | — |

No enviamos datos de quien visita el sitio a los portales de origen: cuando una captura se hace «bajo demanda», el portal solo recibe nuestras solicitudes con el identificador del raspador, no la IP ni otro dato del visitante.

**Transmisión internacional.** `[[Si Hostinger confirma que los servidores están fuera de Colombia: «Los servidores están en <país>. La transmisión a un encargado se apoya en el nivel de protección de ese país según la lista de la SIC (Circular Externa 005 de 2017, vigencia por verificar) y en los términos de tratamiento de datos de Hostinger (pedir y adjuntar el acuerdo)». Si están en Colombia, se elimina este párrafo.]]`

### A.8 Seguridad

Conexión cifrada (HTTPS), base de datos accesible solo desde la aplicación, acceso administrativo restringido al responsable y copias automáticas del plan de hosting `[[confirmar]]`. Ningún sistema es infalible; si ocurre un incidente que afecte datos personales lo informaremos a la autoridad y a los afectados cuando la ley lo exija.

### A.9 Menores de edad

El servicio está pensado para miembros de unidades de trabajo legislativo, congresistas y personas interesadas en el trabajo del Congreso. No está dirigido a menores y no recogemos datos de ellos a sabiendas.

### A.10 Cambios en esta política

Publicaremos la versión nueva en esta dirección con su fecha. Si el cambio es sustancial (por ejemplo, si se agregan cuentas o alertas) lo anunciaremos en el sitio antes de que aplique y, cuando haga falta, pediremos una nueva autorización.

---

## B. Aviso de privacidad

*(Texto corto para mostrar en el sitio al entrar y en el pie de página; enlaza a la política.)*

> **Aviso de privacidad.** Juan Pablo López Mejía es el responsable de sus datos personales. Esta beta no pide cuentas ni datos de contacto; solo trata su **dirección IP** para limitar solicitudes abusivas y para operar el servicio. La IP se borra del registro de eventos a los **30 días**; el proveedor de hosting y sus copias de seguridad pueden conservarla por más tiempo, según sus propias políticas. No usamos cookies, analítica ni publicidad, y no perfilamos personas.
>
> Usted puede conocer, actualizar, rectificar y suprimir sus datos y revocar la autorización escribiendo a juanpablo.lopez.mejia@gmail.com. Al seguir usando el sitio, autoriza este tratamiento. `[[Los servidores están en <país>: completar cuando Hostinger lo confirme.]]`
>
> Lea la [Política de tratamiento de datos](/politica-de-privacidad) completa. Cambios sustanciales se anunciarán en el sitio.

---

## C. Términos y condiciones de uso (beta)

**Versión 0.2 · Vigente desde 2 de noviembre de 2026**

### C.1 Qué es el servicio

«Operador Legislativo» es una plataforma web gratuita, en **versión beta de validación**, que reúne y organiza información pública del trámite legislativo colombiano (proyectos de ley y de acto legislativo, sus hitos, documentos y sesiones) tomada de portales públicos del Congreso. El operador es Juan Pablo López Mejía.

### C.2 Aceptación

Al usar el sitio o su API, usted acepta estos términos y la [Política de tratamiento de datos](/politica-de-privacidad). Si no está de acuerdo, no lo use. No hace falta cuenta.

### C.3 Beta gratuita, sin garantías

El servicio se ofrece **«tal como está»**, sin contraprestación y como una versión de prueba. Puede tener errores, interrupciones, cambios o terminar sin aviso. No prometemos disponibilidad, exactitud ni integridad.

### C.4 La información puede estar desactualizada o incompleta

Los datos se extraen automáticamente de portales públicos cuyo formato puede cambiar. **Puede haber retrasos, omisiones o errores de interpretación** (por ejemplo, al traducir el estado de un proyecto a nuestras categorías). La fuente oficial es siempre el portal de origen: **verifique allí** antes de actuar con base en lo que vea aquí. No es asesoría jurídica, política ni de ningún otro tipo.

Cada dato indica de qué fuente viene y cuándo se capturó. Cuando una captura se hace «bajo demanda», puede mostrar lo ya guardado si es reciente.

### C.5 Fuentes y datos abiertos

Los datos legislativos son información pública. La reutilización de cada fuente queda **sujeta a las condiciones de uso de esa fuente**. Habilitamos la exportación y la descarga de documentos fuente por fuente, cuando esas condiciones están registradas; si una función responde que no está disponible para una fuente, es por eso. Respetamos el `robots.txt` y los límites de los portales de origen.

### C.6 Uso aceptable

No puede: (a) usar el servicio para fines ilícitos; (b) intentar vulnerar su seguridad, eludir el límite de solicitudes o sobrecargarlo; (c) extraer datos de forma masiva fuera de la API y de las exportaciones habilitadas; (d) presentar como propio el contenido del sitio o hacer creer que somos una fuente oficial del Congreso. Podemos limitar o bloquear el acceso (por ejemplo, por IP) si se infringen estos términos o para proteger el servicio.

**Límite de solicitudes.** El acceso anónimo está limitado por dirección IP; al superarlo la API responde con el código 429.

### C.7 Servidores públicos y contratistas del Estado

El servicio es gratuito y se ofrece como **beta de validación del producto**, no como regalo, atención, favor ni beneficio personal. Si usted es servidor público o contratista del Estado (por ejemplo, miembro de una UTL o congresista), usted es quien debe verificar que su uso se ajusta al **régimen disciplinario aplicable (Ley 1952 de 2019)** y a las reglas internas de su entidad. Declaramos que no condicionamos ninguna decisión pública, contrato ni trámite a que usted use el servicio, y que no tenemos relación institucional con la Cámara de Representantes ni con el Senado. `[[Un abogado debe revisar esta cláusula y contrastar el art. 39 vigente de la Ley 1952/2019 antes de publicar.]]`

### C.8 Propiedad intelectual

Los documentos y datos legislativos son públicos y pertenecen a sus fuentes. Lo que es nuestro (software, diseño, marca, organización y clasificación de la información) está protegido; no se transfiere ningún derecho sobre ello, salvo el de usar el sitio según estos términos. `[[Pendiente revisar el estatus de derechos de autor de ponencias y documentos de la Gaceta.]]`

### C.9 Limitación de responsabilidad

En la medida que la ley lo permita, Juan Pablo López Mejía no responde por daños derivados del uso de un servicio gratuito en beta, incluidas decisiones tomadas con la información mostrada, errores, retrasos o falta de disponibilidad. Esto no limita la responsabilidad que la ley no permita excluir. `[[Confirmar si el Estatuto del Consumidor (Ley 1480/2011) aplica a una beta gratuita.]]`

### C.10 Datos personales

El tratamiento de datos personales se rige por la [Política de tratamiento de datos](/politica-de-privacidad). Contacto: juanpablo.lopez.mejia@gmail.com.

### C.11 Cambios y terminación

Podemos modificar estos términos o el servicio en cualquier momento; la versión vigente es la publicada en el sitio, con su fecha. Si el cambio es sustancial lo anunciaremos en el sitio. Seguir usando el servicio después del cambio implica aceptarlo.

### C.12 Ley aplicable y jurisdicción

Estos términos se rigen por las leyes de Colombia. Las controversias se someterán a los jueces competentes de la República de Colombia, sin perjuicio de las competencias de las autoridades de protección de datos y de consumo.

---

## Siguiente paso propuesto

1. Datos del responsable: **cerrados el 14 de octubre**. Decisiones 1, 2 y 5 de 0.2 siguen valiendo; **la 3 (transmisión internacional) y la 4 (copias) se reabrieron** por el cambio a hosting compartido.
2. Pendiente del Product Lead: preguntar a Hostinger (a) en qué país están el hosting y la base de datos, y si el sitio pasa por una CDN (hPanel muestra una activa) y qué registra, (b) la retención de las copias del plan y de los logs de acceso, (c) el acuerdo de tratamiento de datos; y, si cambia, el correo de contacto.
3. Pendiente del equipo: sustituir los textos de `web/src/pages/LegalPages.tsx` por A–C cuando el abogado los apruebe.
4. Pendiente del abogado (revisión del 28 de octubre): lo marcado `[[…]]` y lo de 0.4.
