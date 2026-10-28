import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect, useRef } from "react";
import { useSeguimiento } from "../lib/seguimiento";

/**
 * Agenda de sesiones en el menú. Se había ocultado el 28-oct-2026 porque ninguna fuente la publicaba; ese mismo día se encontró la
 * de la Cámara (API REST de WordPress, ver servidor/raspador/agenda_camara.mjs) y se vuelve a mostrar. La del Senado sigue sin
 * fuente y la pantalla lo dice. Ponerla en false la oculta del menú (la ruta /agenda sigue existiendo).
 */
const MOSTRAR_AGENDA = true;

function Marca() {
  return (
    <Link
      to="/"
      className="flex items-center gap-3 no-underline"
      aria-label="Operador Legislativo, ir al inicio"
    >
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="5" fill="var(--color-tinta)" />
        <rect x="7" y="7" width="4" height="18" fill="#9b9cea" />
        <rect x="14" y="7" width="4" height="18" fill="#f2f4f3" />
        <rect x="21" y="7" width="4" height="18" fill="#52c7ac" />
      </svg>
      <span className="text-lg font-bold leading-none tracking-tight">Operador Legislativo</span>
    </Link>
  );
}

const enlace = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center border-b-[3px] px-1 font-medium no-underline ${
    isActive
      ? "border-tinta font-bold"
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
        className="absolute left-2 top-2 z-50 -translate-y-24 rounded bg-tinta px-4 py-2 font-bold text-papel focus:translate-y-0"
      >
        Saltar al contenido
      </a>
      <header className="border-b border-regla bg-hoja">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-1 px-4 pt-3 sm:px-6">
          <Marca />
          <nav aria-label="Principal" className="-mb-px flex flex-wrap gap-x-5">
            <NavLink to="/" end className={enlace}>
              Buscar
            </NavLink>
            <NavLink to="/seguimiento" className={enlace}>
              Mi seguimiento
              {seguidos.length > 0 && (
                <span className="tabular ml-1.5 text-tinta-suave">({seguidos.length})</span>
              )}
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
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:px-6"
      >
        <Outlet />
      </main>

      <footer className="border-t border-regla bg-hoja">
        <div className="mx-auto max-w-6xl space-y-3 px-4 py-6 text-sm text-tinta-suave sm:px-6">
          <p className="max-w-[70ch]" id="aviso-privacidad">
            No pedimos cuenta ni datos de contacto. Tu lista de seguimiento se guarda solo en este navegador.
            Para limitar el abuso y operar el servicio tratamos tu dirección IP: la borramos de nuestro registro a
            los 30 días y no usamos cookies ni analítica. Al seguir usando el sitio autorizas ese tratamiento.{" "}
            <Link to="/privacidad" className="font-medium text-tinta">
              Política de privacidad
            </Link>
          </p>
          <p className="max-w-[70ch]">
            Los datos vienen de los portales públicos del Senado y la Cámara de Representantes. La información
            oficial es la que publican esos portales.
          </p>
          <p className="flex flex-wrap gap-x-5">
            <Link to="/estado-de-los-datos" className="inline-flex min-h-11 items-center">
              Estado de los datos
            </Link>
            <Link to="/terminos" className="inline-flex min-h-11 items-center">
              Términos de uso
            </Link>
            <a href="/docs" className="inline-flex min-h-11 items-center">
              Documentación de la API
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
