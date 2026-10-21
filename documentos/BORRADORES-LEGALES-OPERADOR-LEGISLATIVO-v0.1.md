# Borradores legales de la beta — Operador Legislativo (v0.1)

**Fecha:** 14 de octubre de 2026 · **Estado:** BORRADOR para revisión del Product Lead y de un abogado. **No está listo para publicar.** · **Requisito:** RF-CMP-10 y RNF-PRIV-01 (SRS v0.5) · **Revisión pactada:** miércoles 28 de octubre de 2026

Contiene tres textos: A. Política de tratamiento de datos personales, B. Aviso de privacidad y C. Términos y condiciones. Antes de ellos va la sección 0, que el Product Lead debe leer primero: lista lo que falta decidir, lo que el sistema hace distinto de lo que dice el SRS y lo que no está verificado.

Alcance: la **Ola 1** de la beta (consulta de proyectos, seguimiento local, captura bajo demanda, resumen diario en JSON, datos abiertos). Cuando entren las Olas 2 y 3 (impacto, brief y ficha, medios) o las cuentas y las alertas, los tres textos se reescriben (ver 0.5).

---

## 0. Para el Product Lead

### 0.1 Datos del responsable (recibidos el 14 de octubre)

| Dato | Valor | Estado | Nota |
| --- | --- | --- | --- |
| Responsable | Juan Pablo López Mejía, persona natural (número de cédula entregado al abogado; no se guarda en el repositorio) | Recibido | La cédula **no se publica** en los textos ni se guarda en el repositorio. Domicilio de contacto: **Colombia** (confirmado el 14-oct). «Colombia» es un país, no un domicilio; el abogado debe decidir si basta o si el aviso debe dar una dirección o ciudad. |
| Correo para derechos del titular (RF-CMP-04) | juanpablo.lopez.mejia@gmail.com | Recibido | Es un correo personal que quedará público en la política. Puede preferir un buzón propio del dominio (por ejemplo, datos@datalexlab.com); no cambia el texto. |
| Encargado de atender solicitudes | Juan Pablo López Mejía | Recibido | |
| Fecha de vigencia | 2 de noviembre de 2026 | Recibido | |
| Jurisdicción | «Colombia» | Recibido | Escribí «jueces competentes de la República de Colombia». Si quiere fijar una ciudad (por ejemplo la de su domicilio), dígamela; lo definitivo es decisión del abogado. |

### 0.2 Decisiones que condicionan el texto

| # | Decisión | Por qué importa | Opción que asumí en el borrador |
| --- | --- | --- | --- |
| 1 | **¿Se trata la IP como dato personal?** | RF-CMP-05 pide revisar si la IP exige autorización previa. El art. 10 de la Ley 1581 dispensa la autorización solo para entidades públicas en sus funciones y para datos de naturaleza pública; ninguno cubre la IP que recoge un particular. | Sí, por prudencia. La autorización se obtiene por **conducta inequívoca** (el aviso se muestra al entrar y la persona sigue usando el sitio), que el Decreto 1377/2013 admite (artículo sin verificar en el texto oficial). Un abogado debe confirmarlo. **Confirmado por el Product Lead el 14-oct.** |
| 2 | **Quién es responsable y quién encargado.** | Hostinger (VPS) actúa como encargado; el SRS dice «responsable o encargado» sin cerrar (OQ-02). | La plataforma es **responsable**; Hostinger, **encargado**. **Confirmado por el Product Lead el 14-oct.** |
| 3 | **Transmisión internacional.** | El VPS está en Massachusetts (EE. UU.). La SIC incluyó a EE. UU. en la lista de países adecuados (Circular Externa 005/2017), pero no pude confirmar que siga vigente en octubre de 2026 (H-17). | El texto dice que se apoya en la lista de la SIC **y** en el contrato del proveedor; si la lista cambió, hay que ajustarlo. **Confirmado por el Product Lead el 14-oct.** |
| 4 | **Copias de seguridad (RNF-DIS-03) y S3.** | Un respaldo de la base conserva las IP que el sistema anonimiza a los 30 días (ver 0.3). | **Decidido (14-oct): las copias se conservan 30 días.** Como una copia hecha el día 29 de un registro aún lleva su IP, la IP puede sobrevivir en copias hasta unos **60 días** desde su captura. El texto lo dice así. Si se quiere un tope de 30 días reales hay que excluir la IP de las copias. |
| 5 | **Cómo se acepta T&C sin registro.** | RNF-PRIV-01 lo deja abierto. | Aceptación por uso («al usar el sitio»), con enlace visible. Es lo más débil jurídicamente; no hay forma de probar la aceptación. Alternativa: aviso al primer ingreso con botón «Entendido» guardado en el navegador (no cambia el esquema). **Confirmado por el Product Lead el 14-oct.** |
| 6 | **Correo de contacto en el User-Agent del raspador.** | Es información pública hacia los portales de origen. | No se menciona en los textos. |

### 0.3 Lo que el sistema hace distinto de lo que dice el SRS (afecta la veracidad del texto)

Revisé el código entregado el 14 de octubre (`CODIGO-BACKEND-…-2026-10-14b.md`). **Estado el 14-oct: los hallazgos 1 a 3 ya están corregidos en el volcado `CODIGO-BACKEND-…-2026-10-14b.md` (no ejecutado en el VPS).** Los textos solo son ciertos si esos archivos se instalan tal como están:

| # | Hallazgo | Dónde | Consecuencia |
| --- | --- | --- | --- |
| 1 | El servidor web puede escribir un registro de accesos con IP. Caddy no lo hace por defecto; **nginx sí** (`access_log`) y rota según `logrotate`, normalmente más de 30 días. | `deploy/Caddyfile`, `deploy/nginx.conf` | **Corregido:** `nginx.conf` con `access_log off`; el `Caddyfile` sin directiva `log` (comentario que lo advierte). Comprobación en `INSTALACION_VPS.md` §6b. |
| 2 | La API (`uvicorn`, sin `--no-access-log` en el `ExecStart`) registra por defecto la IP de cada solicitud en el diario del sistema. | `deploy/systemd/operador-legislativo.service` | **Corregido:** `--no-access-log` en el `ExecStart` y `deploy/journald-retencion.conf` (`MaxRetentionSec=30day`). El SRS ya habla de logs operativos de 30 días (SDLC F7) distintos del registro de eventos. |
| 3 | `mysqldump` diario + S3 (`INSTALACION_VPS.md` §8) copia la tabla `registro_evento` con IP. La anonimización no alcanza a las copias. | `deploy/INSTALACION_VPS.md` | **Corregido:** `deploy/respaldar.sh` (borra copias de más de 30 días), `operador-respaldo.service` y `.timer`, y `INSTALACION_VPS.md` §8 con el paso «anonimizar tras restaurar». Falta la copia fuera del VPS y su destino. |
| 4 | Los contadores de Redis guardan la IP con un TTL corto (`incr_window`). | `app/cache.py`, `app/ratelimit.py` | Ventana fija de 60 s (`VENTANA_SEG` en `app/ratelimit.py`), menor que las «horas» de RF-CMP-06: cumple. El texto dice «minutos». El bloqueo de capturas simultáneas usa otro TTL que no revisé. |
| 5 | El navegador del visitante guarda en `localStorage` (clave `ol.seguimiento.v2`) la lista de proyectos que sigue. No hay cookies; la API se llama con `credentials: "omit"`. | `src/lib/seguimiento.ts`, `src/lib/api.ts` | El texto dice: sin cookies, sin analítica, sin terceros. **Es cierto solo mientras no se agregue ninguno** (la CSP lo bloquea hoy). |
| 6 | Los portales de origen (Cámara y Senado) publican nombres de congresistas, autores y ponentes. Se guardan en `participante`. | `esquema_datos.sql` | Son datos de personas públicas, tratados en su condición de datos públicos (art. 10 lit. b, Ley 1581). El borrador lo dice y reitera RF-CMP-12 (no se perfila). |

### 0.4 Lo que no está verificado (contrastar antes de publicar)

| Qué | Estado |
| --- | --- |
| Contenido mínimo de la política y del aviso de privacidad (Decreto 1377/2013, arts. 13 a 15; compilado en el Decreto 1074/2015) | Leído en fuentes secundarias (búsqueda); no en el Diario Oficial. La numeración compilada (2.2.2.25.3.x) no la verifiqué. |
| Art. 10 de la Ley 1581 (casos sin autorización) y art. 26 (transmisión) | Art. 10 confirmado por fuentes secundarias. Art. 9 (autorización previa), 5 (sensibles), 8 (derechos), 14 y 15 (plazos de consulta y reclamo) y 26 **de memoria**. Los plazos de 10 y 15 días hábiles **no los verifiqué** en el texto oficial. |
| Estados Unidos en la lista de la SIC | Incluido en 2017 (fuentes secundarias). **Vigencia a octubre de 2026 sin confirmar.** El SRS recuerda una petición para excluirlo. |
| Art. 39 de la Ley 1952/2019 | **No lo cito por número.** No pude confirmar el numeral ni si la reforma de la Ley 2094/2021 lo cambió. La cláusula de servidores públicos (C.7) habla de «régimen disciplinario» sin numeral. |
| Ley 1712/2014 (datos abiertos) | Tomada del SRS (Anexo B, 🟢); no la releí. |
| Ley 1480/2011 (consumidor) | Citada de memoria en C.9. Una beta gratuita puede quedar fuera del Estatuto, pero no lo verifiqué. |
| Derechos de autor sobre documentos legislativos | **No analizado.** Las normas y proyectos son información pública; el estatus de las ponencias y los textos de la Gaceta no lo verifiqué. |
| Condiciones de uso de cada portal (RF-ING-09) | Sin revisar. El texto C.5 se limita a decir que las condiciones de cada fuente prevalecen. |

### 0.5 Qué cambia cuando se amplíe la beta

| Si entra… | Hay que… |
| --- | --- |
| Cuentas o alertas (correo, WhatsApp) | Reescribir la política (datos de contacto, autorización expresa, Twilio y proveedor de correo como encargados con transmisión internacional) y el aviso. |
| Olas 2 y 3 (impacto, brief en Word, medios) | Añadir en C: el impacto fiscal es extracción automática del texto radicado, no concepto técnico; reglas para citar medios; contenido de terceros. |
| Cobro | Términos de venta, retracto y facturación (OQ-17, CON-15). |

---

## A. Política de tratamiento de datos personales

**Versión 0.1 · Vigente desde 2 de noviembre de 2026**

### A.1 Quién es el responsable

**Juan Pablo López Mejía**, persona natural (en adelante «**la plataforma**» o «**nosotros**») es el responsable del tratamiento de los datos personales descritos en esta política. Opera el servicio «Operador Legislativo», disponible en `congreso.datalexlab.com`.

Contacto para asuntos de datos personales: juanpablo.lopez.mejia@gmail.com. Atiende las solicitudes: Juan Pablo López Mejía.

### A.2 Qué es la beta y qué datos trata

La beta es una versión de validación, gratuita y **sin cuentas**: no pedimos nombre, correo, teléfono ni contraseña. El único dato que el sitio recoge sobre quien lo visita es su **dirección IP**. Tratamos la IP como dato personal por prudencia, aunque por sí sola no identifica a nadie.

| Dato | Para qué | Dónde queda | Cuánto tiempo |
| --- | --- | --- | --- |
| Dirección IP en los contadores del límite de solicitudes | Impedir abusos (límite por IP y bloqueo de capturas repetidas) | Memoria de Redis | Expira en minutos (ventana de 60 s) |
| Dirección IP en el registro de eventos (acción, objeto, fecha y hora, resultado) | Operar el servicio, medir su uso en agregado y detectar fallas | Base de datos MySQL | La IP se **borra a los 30 días**; el resto del registro se conserva sin la IP |
| Dirección IP en los registros técnicos del servidor | Diagnóstico y seguridad | Servidor | 30 días `[[verificar según 0.3, hallazgos 1 y 2]]` |
| Copias de seguridad | Recuperar el servicio ante una falla | `[[destino]]` | Se conservan 30 días; la IP puede quedar en ellas hasta unos **60 días** desde su captura |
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
| Hostinger | Servidor (VPS) que aloja el sitio, la base de datos y la caché | Encargado | Centro de datos en Massachusetts, EE. UU. |
| `[[Proveedor de respaldos, p. ej. Amazon S3]]` | Copias de seguridad | Encargado | `[[ubicación]]` |
| Autoridades | Cuando una ley o una orden de autoridad competente lo exija | — | — |

**Transmisión internacional.** Los servidores están en EE. UU. Esa transmisión a un encargado se apoya en que ese país figura en la lista de países con nivel adecuado de protección de la SIC (Circular Externa 005 de 2017) `[[verificar vigencia]]` y en los términos de tratamiento de datos de Hostinger `[[pedir y adjuntar el acuerdo]]`.

### A.8 Seguridad

Conexión cifrada (HTTPS), base de datos y caché accesibles solo desde el mismo servidor, acceso al servidor restringido y copia de seguridad `[[confirmar]]`. Ningún sistema es infalible; si ocurre un incidente que afecte datos personales lo informaremos a la autoridad y a los afectados cuando la ley lo exija.

### A.9 Menores de edad

El servicio está pensado para miembros de unidades de trabajo legislativo, congresistas y personas interesadas en el trabajo del Congreso. No está dirigido a menores y no recogemos datos de ellos a sabiendas.

### A.10 Cambios en esta política

Publicaremos la versión nueva en esta dirección con su fecha. Si el cambio es sustancial (por ejemplo, si se agregan cuentas o alertas) lo anunciaremos en el sitio antes de que aplique y, cuando haga falta, pediremos una nueva autorización.

---

## B. Aviso de privacidad

*(Texto corto para mostrar en el sitio al entrar y en el pie de página; enlaza a la política.)*

> **Aviso de privacidad.** Juan Pablo López Mejía es el responsable de sus datos personales. Esta beta no pide cuentas ni datos de contacto; solo trata su **dirección IP** para limitar solicitudes abusivas y para operar el servicio. La IP se borra del registro de eventos a los **30 días**; las copias de seguridad, que se guardan 30 días, pueden conservarla hasta unos **60 días** en total. No usamos cookies, analítica ni publicidad, y no perfilamos personas.
>
> Usted puede conocer, actualizar, rectificar y suprimir sus datos y revocar la autorización escribiendo a juanpablo.lopez.mejia@gmail.com. Al seguir usando el sitio, autoriza este tratamiento. Los servidores están en EE. UU.
>
> Lea la [Política de tratamiento de datos](/politica-de-privacidad) completa. Cambios sustanciales se anunciarán en el sitio.

---

## C. Términos y condiciones de uso (beta)

**Versión 0.1 · Vigente desde 2 de noviembre de 2026**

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

1. Datos del responsable y decisiones 1 a 5 de 0.2: **cerrados el 14 de octubre** (copias a 30 días; supuestos 1, 2, 3 y 5 confirmados).
2. Pendiente del Product Lead: el acuerdo de tratamiento de datos de Hostinger, el proveedor y la ubicación de las copias (`[[destino]]`) y, si cambia, el correo de contacto.
3. Pendiente del equipo: instalar y probar en el VPS los archivos de 0.3 (nada se ha ejecutado), y la copia fuera del VPS.
4. Pendiente del abogado (revisión del 28 de octubre): lo marcado `[[…]]` y lo de 0.4.
