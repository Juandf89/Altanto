import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect, useRef } from "react";
import { MARCA } from "../lib/marca";
import { useSeguimiento } from "../lib/seguimiento";

/**
 * «Agenda» en el menú principal. Por defecto SÍ: el 28-oct-2026 apareció la fuente de la Cámara (API REST de WordPress) y la agenda
 * se carga desde la corrida diaria; la del Senado todavía no tiene fuente y la pantalla lo dice. Para ocultarla del menú (y
 * enlazarla solo desde el pie) compilar con VITE_MOSTRAR_AGENDA=0 o poner false aquí. Decisión del Product Lead.
 */
const MOSTRAR_AGENDA = (import.meta.env.VITE_MOSTRAR_AGENDA as string | undefined) !== "0";

/** Monograma: una A de trazo grueso con el travesaño ámbar (el «paso» entre etapas). Mismo dibujo que public/favicon.svg. */
export function Monograma({ tamano = 36 }: { tamano?: number }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="7" fill="var(--color-marca)" />
      <path d="M8 25.5 16 7l8 18.5" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinejoin="miter" />
      <rect x="11" y="19" width="10" height="3" fill="var(--color-acento)" />
    </svg>
  );
}

function Logotipo() {
  return (
    <div className="flex items-center gap-2.5">
      <Link to="/" className="flex items-center gap-2.5 text-tinta no-underline hover:no-underline">
        <Monograma />
        <span className="font-serif text-2xl font-semibold leading-none tracking-tight">{MARCA.nombre}</span>
        <span className="sr-only">, ir al inicio</span>
      </Link>
      <span className="rounded-md border border-regla-fuerte px-1.5 py-0.5 text-xs font-bold uppercase leading-none tracking-wider text-tinta-suave">
        Beta
      </span>
    </div>
  );
}

const enlace = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center justify-center border-b-[3px] px-1 text-center font-medium no-underline hover:no-underline ${
    isActive
      ? "border-marca font-bold text-marca"
      : "border-transparent text-tinta-suave hover:border-regla-fuerte hover:text-tinta"
  }`;

export function Layout() {
  const seguidos = useSeguimiento();
  const { pathname } = useLocation();
  const principal = useRef<HTMLElement>(null);
  const anterior = useRef(pathname);

  // Al cambiar de pantalla, el foco vuelve al contenido (lectores de pantalla y teclado).
  useEffect(() => {
    if (anterior.current === pathname) return; // carga inicial: el foco queda donde el navegador lo pone
    anterior.current = pathname;
    principal.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenido"
        className="absolute left-2 top-2 z-50 -translate-y-24 rounded-md bg-marca px-4 py-2 font-bold text-white focus:translate-y-0"
      >
        Saltar al contenido
      </a>
      <header className="border-b border-regla border-t-4 border-t-marca bg-hoja">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 pt-3 sm:px-6">
          <Logotipo />
          <nav aria-label="Principal" className="-mb-px grid w-full grid-cols-2 gap-x-4 sm:flex sm:w-auto sm:gap-x-6">
            <NavLink to="/" end className={enlace}>
              Buscar
            </NavLink>
            <NavLink to="/seguimiento" className={enlace}>
              Mi seguimiento
              {seguidos.length > 0 && <span className="tabular ml-1.5">({seguidos.length})</span>}
            </NavLink>
            {MOSTRAR_AGENDA && (
              <NavLink to="/agenda" className={enlace}>
                Agenda
              </NavLink>
            )}
            <NavLink to="/medios" className={enlace}>
              Medios
            </NavLink>
            <NavLink to="/consultar" className={enlace}>
              Consultar por número
            </NavLink>
          </nav>
        </div>
      </header>

      <main
        id="contenido"
        ref={principal}
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:px-6 sm:py-10"
      >
        <Outlet />
      </main>

      <footer className="border-t border-regla bg-hoja">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 text-sm text-tinta-suave sm:px-6 lg:grid-cols-[1.1fr_1fr]">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-tinta">
              <Monograma tamano={28} />
              <p className="font-serif text-lg font-semibold">{MARCA.nombre}</p>
            </div>
            <p className="max-w-[60ch]">
              {MARCA.lema}. Los datos vienen de los portales públicos del Senado y la Cámara de Representantes. La
              información oficial es la que publican esos portales.
            </p>
            <p className="max-w-[60ch]">
              {MARCA.nombre} está en versión beta y no tiene relación institucional con el Senado ni con la Cámara de
              Representantes.
            </p>
          </div>
          <div className="space-y-3">
            <p className="max-w-[70ch]" id="aviso-privacidad">
              No pedimos cuenta ni datos de contacto. Tu lista de seguimiento se guarda solo en este navegador. Para
              limitar el abuso y operar el servicio tratamos tu dirección IP: la borramos de nuestro registro a los 30
              días y no usamos cookies ni analítica. Al seguir usando el sitio autorizas ese tratamiento.{" "}
              <Link to="/privacidad" className="font-medium">
                Política de privacidad
              </Link>
            </p>
            <p className="flex flex-wrap gap-x-5">
              <Link to="/estado-de-los-datos" className="inline-flex min-h-11 items-center">
                Estado de los datos
              </Link>
              <Link to="/terminos" className="inline-flex min-h-11 items-center">
                Términos de uso
              </Link>
              {!MOSTRAR_AGENDA && (
                <Link to="/agenda" className="inline-flex min-h-11 items-center">
                  Agenda de sesiones
                </Link>
              )}
              <a href="/docs" className="inline-flex min-h-11 items-center">
                Documentación de la API
              </a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
