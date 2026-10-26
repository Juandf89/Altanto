import { Titulo } from "../components/piezas";

const CORREO = "juanpablo.lopez.mejia@gmail.com";
const VERSION = "Versión 1.0 · Vigente desde el 2 de noviembre de 2026";

function Correo() {
  return (
    <a href={`mailto:${CORREO}`} className="font-medium underline">
      {CORREO}
    </a>
  );
}

export function PrivacidadPage() {
  return (
    <>
      <Titulo sub={VERSION}>Política de tratamiento de datos personales</Titulo>
      <div className="prosa">
        <h2>1. Quién es el responsable</h2>
        <p>
          <strong>Juan Pablo López Mejía</strong>, persona natural (en adelante «la plataforma» o «nosotros»), es el
          responsable del tratamiento de los datos personales descritos en esta política. Opera el servicio
          «Operador Legislativo», disponible en congreso.datalexlab.com.
        </p>
        <p>
          Contacto para asuntos de datos personales: <Correo />. Atiende las solicitudes Juan Pablo López Mejía.
        </p>

        <h2>2. Qué es la beta y qué datos trata</h2>
        <p>
          La beta es una versión de validación, gratuita y <strong>sin cuentas</strong>: no pedimos nombre, correo,
          teléfono ni contraseña. El único dato que el sitio recoge sobre quien lo visita es su{" "}
          <strong>dirección IP</strong>. La tratamos como dato personal por prudencia, aunque por sí sola no
          identifica a nadie.
        </p>
        <ul>
          <li>
            <strong>La IP en los contadores del límite de solicitudes.</strong> Sirve para impedir abusos. Queda en la
            memoria de la aplicación, expira en un minuto y se pierde al reiniciar.
          </li>
          <li>
            <strong>La IP en el registro de eventos.</strong> El registro guarda el método y la ruta consultada (sin
            los términos de búsqueda), la fecha y la hora y el resultado. Sirve para operar el servicio, medir su uso
            en agregado y detectar fallas. Queda en la base de datos y la IP se <strong>borra a los 30 días</strong>;
            el resto del registro se conserva sin la IP.
          </li>
          <li>
            <strong>Los registros del proveedor de hosting.</strong> El servidor y la infraestructura de red de
            Hostinger pueden guardar la IP en sus propios registros de acceso, según su política. No controlamos esa
            retención.
          </li>
          <li>
            <strong>Las copias de seguridad.</strong> El plan de hosting hace copias automáticas de la base de datos.
            Una copia puede conservar una IP que ya anonimizamos en la base; si se restaura, la anonimizamos de
            inmediato.
          </li>
          <li>
            <strong>Los proyectos que usted decide seguir.</strong> Se guardan solo en su navegador (almacenamiento
            local) hasta que usted borre los datos del sitio. No los recibimos.
          </li>
        </ul>
        <p>
          No usamos cookies, no usamos herramientas de analítica ni de publicidad, y el sitio no carga recursos de
          terceros.
        </p>

        <h2>3. Datos de personas que aparecen en los documentos legislativos</h2>
        <p>
          Los portales públicos de la Cámara de Representantes y del Senado publican los nombres de congresistas,
          autores y ponentes. Los guardamos tal como figuran, como <strong>datos de naturaleza pública</strong> (Ley
          1581 de 2012, art. 10, literal b), únicamente para mostrar quién presentó un proyecto o fue su ponente.{" "}
          <strong>No elaboramos perfiles de personas</strong> ni clasificamos a congresistas, autores ni visitantes.
        </p>
        <p>
          Si usted figura en un documento y considera que un dato suyo está mal reproducido, escriba a <Correo />.
          Corregimos las copias que nosotros guardamos; el original en el portal de origen lo controla la entidad que
          lo publica.
        </p>

        <h2>4. Finalidades</h2>
        <p>
          Usamos los datos del punto 2 <strong>solo para operar el servicio</strong>: limitar solicitudes, mantenerlo
          seguro y estable y producir conteos agregados de uso. No los usamos para analítica de producto, publicidad ni
          perfilamiento, y no los vendemos ni los cedemos.
        </p>

        <h2>5. Autorización</h2>
        <p>
          El aviso de privacidad se muestra de forma visible en el sitio y enlaza a esta política. Al seguir usando el
          sitio, usted manifiesta de manera inequívoca que autoriza el tratamiento descrito. Si no está de acuerdo, no
          lo use: no hay casilla de aceptación porque no hay registro.
        </p>
        <p>La beta no trata datos sensibles ni de niños, niñas y adolescentes.</p>

        <h2>6. Sus derechos</h2>
        <p>
          Usted puede, frente a los datos que tengamos sobre usted: <strong>conocerlos, actualizarlos, rectificarlos y
          suprimirlos</strong>, <strong>revocar</strong> la autorización, pedir prueba de la autorización, ser informado
          del uso que se les ha dado y presentar quejas ante la Superintendencia de Industria y Comercio.
        </p>
        <p>
          <strong>Cómo ejercerlos:</strong> escriba a <Correo /> indicando su solicitud y la IP o el rango de IP desde
          el que accedió (sin ella no podemos encontrar nada, porque no tenemos cuentas). Responderemos en los plazos
          de la Ley 1581 de 2012: diez días hábiles para las consultas y quince días hábiles para los reclamos,
          contados desde el recibo de la solicitud.
        </p>
        <p>
          Los datos que ya fueron anonimizados no se pueden asociar a una persona y, por tanto, no pueden entregarse ni
          rectificarse.
        </p>

        <h2>7. Con quién compartimos datos y dónde se guardan</h2>
        <p>
          <strong>Hostinger</strong> presta el servicio de hosting (aplicación, base de datos, copias automáticas e
          infraestructura de red) y actúa como encargado del tratamiento. Sus servidores están en{" "}
          <strong>Massachusetts, Estados Unidos</strong>; por eso hay una transmisión internacional de datos a un
          encargado, que se rige por los términos de tratamiento de datos de ese proveedor.
        </p>
        <p>
          Entregamos datos a una autoridad solo cuando una ley o una orden de autoridad competente lo exija. No
          enviamos datos de quien visita el sitio a los portales de origen: cuando se captura un proyecto «bajo
          demanda», el portal solo recibe nuestras solicitudes con el identificador de nuestro programa, no la IP ni
          otro dato del visitante.
        </p>

        <h2>8. Seguridad</h2>
        <p>
          Conexión cifrada (HTTPS), base de datos accesible solo desde la aplicación, acceso administrativo restringido
          al responsable y copias automáticas del plan de hosting. Ningún sistema es infalible; si ocurre un incidente
          que afecte datos personales lo informaremos a la autoridad y a los afectados cuando la ley lo exija.
        </p>

        <h2>9. Menores de edad</h2>
        <p>
          El servicio está pensado para miembros de unidades de trabajo legislativo, congresistas y personas interesadas
          en el trabajo del Congreso. No está dirigido a menores y no recogemos datos de ellos a sabiendas.
        </p>

        <h2>10. Cambios en esta política</h2>
        <p>
          Publicaremos la versión nueva en esta dirección con su fecha. Si el cambio es sustancial (por ejemplo, si se
          agregan cuentas o alertas) lo anunciaremos en el sitio antes de que aplique y, cuando haga falta, pediremos
          una nueva autorización.
        </p>
      </div>
    </>
  );
}

export function TerminosPage() {
  return (
    <>
      <Titulo sub={VERSION}>Términos y condiciones de uso (beta)</Titulo>
      <div className="prosa">
        <h2>1. Qué es el servicio</h2>
        <p>
          «Operador Legislativo» es una plataforma web gratuita, en <strong>versión beta de validación</strong>, que
          reúne y organiza información pública del trámite legislativo colombiano (proyectos de ley y de acto
          legislativo, sus hitos, documentos y sesiones) tomada de portales públicos del Congreso. El operador es Juan
          Pablo López Mejía.
        </p>

        <h2>2. Aceptación</h2>
        <p>
          Al usar el sitio o su API, usted acepta estos términos y la <a href="/privacidad" className="underline">Política
          de tratamiento de datos</a>. Si no está de acuerdo, no lo use. No hace falta cuenta.
        </p>

        <h2>3. Beta gratuita, sin garantías</h2>
        <p>
          El servicio se ofrece <strong>«tal como está»</strong>, sin contraprestación y como una versión de prueba.
          Puede tener errores, interrupciones o cambios, o terminar sin aviso. No prometemos disponibilidad, exactitud
          ni integridad.
        </p>

        <h2>4. La información puede estar desactualizada o incompleta</h2>
        <p>
          Los datos se extraen automáticamente de portales públicos cuyo formato puede cambiar.{" "}
          <strong>Puede haber retrasos, omisiones o errores de interpretación</strong> (por ejemplo, al traducir el
          estado de un proyecto a nuestras categorías). La fuente oficial es siempre el portal de origen:{" "}
          <strong>verifique allí</strong> antes de actuar con base en lo que vea aquí. Esto no es asesoría jurídica,
          política ni de ningún otro tipo.
        </p>
        <p>
          Cada dato indica de qué fuente viene y cuándo se capturó. Cuando una captura se hace «bajo demanda», puede
          mostrar lo ya guardado si es reciente.
        </p>

        <h2>5. Fuentes y datos abiertos</h2>
        <p>
          Los datos legislativos son información pública. La reutilización de cada fuente queda{" "}
          <strong>sujeta a las condiciones de uso de esa fuente</strong>. La exportación de los datos de los
          proyectos está habilitada para la Cámara de Representantes y el Senado; si una función responde que no está
          disponible para una fuente, puede haberse apagado por sus condiciones. No guardamos copias de los documentos:
          mostramos el enlace al original en el portal de la fuente. Respetamos el robots.txt y los límites de los
          portales de origen.
        </p>
        <p>
          <strong>Atribución.</strong> Los datos de la exportación provienen de los portales públicos de la Cámara de
          Representantes y del Senado de la República, y los organiza Operador Legislativo. Los datos de proyectos de
          ley de la Cámara los publica la propia Cámara en datos.gov.co con licencia{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.es" className="underline" rel="noreferrer">
            CC BY-SA 4.0
          </a>
          : si usted reutiliza esos datos debe citar la fuente y compartir sus adaptaciones con la misma licencia. Cada
          exportación incluye la atribución en la cabecera <code>X-Atribucion</code>.
        </p>
        <p>
          Las noticias que se muestran son enlaces a titulares de medios que publican sus propios canales RSS. Solo
          guardamos la fuente, la fecha, el titular y el enlace; el contenido es de cada medio.
        </p>

        <h2>6. Uso aceptable</h2>
        <p>
          No puede: (a) usar el servicio para fines ilícitos; (b) intentar vulnerar su seguridad, eludir el límite de
          solicitudes o sobrecargarlo; (c) extraer datos de forma masiva fuera de la API y de las exportaciones
          habilitadas; (d) presentar como propio el contenido del sitio o hacer creer que somos una fuente oficial del
          Congreso. Podemos limitar o bloquear el acceso (por ejemplo, por IP) si se infringen estos términos o para
          proteger el servicio.
        </p>
        <p>
          <strong>Límite de solicitudes.</strong> El acceso anónimo está limitado por dirección IP; al superarlo la API
          responde con el código 429.
        </p>

        <h2>7. Servidores públicos y contratistas del Estado</h2>
        <p>
          El servicio es gratuito y se ofrece como <strong>beta de validación del producto</strong>, no como regalo,
          atención, favor ni beneficio personal. Si usted es servidor público o contratista del Estado (por ejemplo,
          miembro de una UTL o congresista), usted es quien debe verificar que su uso se ajusta al{" "}
          <strong>régimen disciplinario aplicable (Ley 1952 de 2019)</strong> y a las reglas internas de su entidad.
          Declaramos que no condicionamos ninguna decisión pública, contrato ni trámite a que usted use el servicio, y
          que no tenemos relación institucional con la Cámara de Representantes ni con el Senado.
        </p>

        <h2>8. Propiedad intelectual</h2>
        <p>
          Los documentos y datos legislativos son públicos y pertenecen a sus fuentes. Lo que es nuestro (software,
          diseño, marca, organización y clasificación de la información) está protegido; no se transfiere ningún
          derecho sobre ello, salvo el de usar el sitio según estos términos.
        </p>

        <h2>9. Limitación de responsabilidad</h2>
        <p>
          En la medida que la ley lo permita, Juan Pablo López Mejía no responde por daños derivados del uso de un
          servicio gratuito en beta, incluidas decisiones tomadas con la información mostrada, errores, retrasos o
          falta de disponibilidad. Esto no limita la responsabilidad que la ley no permita excluir.
        </p>

        <h2>10. Datos personales</h2>
        <p>
          El tratamiento de datos personales se rige por la <a href="/privacidad" className="underline">Política de
          tratamiento de datos</a>. Contacto: <Correo />.
        </p>

        <h2>11. Cambios y terminación</h2>
        <p>
          Podemos modificar estos términos o el servicio en cualquier momento; la versión vigente es la publicada en el
          sitio, con su fecha. Si el cambio es sustancial lo anunciaremos en el sitio. Seguir usando el servicio
          después del cambio implica aceptarlo.
        </p>

        <h2>12. Ley aplicable y jurisdicción</h2>
        <p>
          Estos términos se rigen por las leyes de Colombia. Las controversias se someterán a los jueces competentes de
          la República de Colombia, sin perjuicio de las competencias de las autoridades de protección de datos y de
          consumo.
        </p>
      </div>
    </>
  );
}
