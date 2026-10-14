import { Titulo } from "../components/piezas";

function Borrador() {
  return (
    <p role="note" className="mb-6 max-w-[66ch] border-l-4 border-tramite bg-tramite-fondo px-4 py-3">
      <strong>Borrador pendiente de revisión jurídica.</strong> Este texto describe lo que hace hoy la
      aplicación; el texto definitivo lo redacta y publica el Product Lead (RF-CMP-10) antes de abrir la beta.
    </p>
  );
}

export function PrivacidadPage() {
  return (
    <>
      <Titulo>Política de privacidad</Titulo>
      <Borrador />
      <div className="prosa">
        <h2>Qué datos tratamos</h2>
        <p>
          Operador Legislativo no tiene cuentas ni formularios de registro. Para consultar no entregas nombre,
          correo ni teléfono.
        </p>
        <h2>Tu dirección IP</h2>
        <p>
          El servidor usa tu dirección IP para limitar el número de consultas por minuto y evitar abusos. El
          registro de eventos no guarda quién eres ni lo que escribes en las búsquedas, y se borra a los 30
          días.
        </p>
        <h2>Tu lista de seguimiento</h2>
        <p>
          La lista de proyectos que sigues se guarda únicamente en este navegador (almacenamiento local). No
          la recibimos. Puedes borrarla desde “Mi seguimiento” o limpiando los datos del sitio en tu
          navegador.
        </p>
        <h2>Los datos de los proyectos</h2>
        <p>
          La información legislativa proviene de portales públicos del Senado y la Cámara de Representantes y
          se muestra sin perfilar a las personas que figuran como autores o ponentes.
        </p>
        <h2>Responsable y contacto</h2>
        <p>Por definir por el Product Lead.</p>
      </div>
    </>
  );
}

export function TerminosPage() {
  return (
    <>
      <Titulo>Términos de uso</Titulo>
      <Borrador />
      <div className="prosa">
        <h2>Servicio gratuito en beta</h2>
        <p>La beta es gratuita y puede cambiar o interrumpirse sin aviso previo.</p>
        <h2>La fuente oficial</h2>
        <p>
          Mostramos datos tomados de los portales del Congreso. Pueden tener retrasos o errores de captura:
          antes de actuar sobre un trámite, confirma en el portal oficial. Cada pantalla indica cuándo se
          capturó el dato.
        </p>
        <h2>Uso razonable</h2>
        <p>
          La API es abierta y anónima, con un límite de consultas por minuto por dirección IP. Si lo superas
          recibirás un aviso para esperar unos segundos.
        </p>
        <h2>Responsabilidad y ley aplicable</h2>
        <p>Por definir por el Product Lead.</p>
      </div>
    </>
  );
}
