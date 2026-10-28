import { etiquetaEtapa, pasosDeEtapa, type EstadoPaso } from "../lib/estados";

/** Marca de cada paso: la forma cambia con el estado (check, punto, vacío), no solo el color. */
function Marca({ estado }: { estado: EstadoPaso }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" className="shrink-0 bg-hoja">
      {estado === "hecho" && (
        <>
          <circle cx="12" cy="12" r="11" fill="var(--color-marca)" />
          <path
            d="M7 12.5l3.2 3.2L17 8.8"
            fill="none"
            stroke="#fff"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {estado === "actual" && (
        <>
          <circle cx="12" cy="12" r="10" fill="var(--color-hoja)" stroke="var(--color-marca)" strokeWidth="3" />
          <circle cx="12" cy="12" r="4.5" fill="var(--color-marca)" />
        </>
      )}
      {estado === "pendiente" && (
        <circle cx="12" cy="12" r="10" fill="var(--color-hoja)" stroke="var(--color-regla-fuerte)" strokeWidth="2" />
      )}
    </svg>
  );
}

/**
 * Etapa del proyecto según NUESTRA lectura del estado del portal (provisional). La frase de debajo dice lo mismo con
 * palabras; las etiquetas de cada paso se ven desde 640 px y para lectores de pantalla siempre.
 */
export function Etapas({ etapa }: { etapa: string | null }) {
  const pasos = pasosDeEtapa(etapa);
  if (!pasos) {
    return (
      <p className="max-w-[62ch]">
        {etapa === "archivado" || etapa === "retirado" ? (
          <>
            Etapa según nuestra lectura: <strong>{etiquetaEtapa(etapa)}</strong>. Un proyecto{" "}
            {etapa === "retirado" ? "retirado" : "archivado"} ya no avanza por las demás etapas.
          </>
        ) : etapa ? (
          <>
            Etapa según el portal: <strong>{etiquetaEtapa(etapa)}</strong>. No la pudimos ubicar en nuestras cinco
            etapas.
          </>
        ) : (
          <>Todavía no pudimos ubicar la etapa de este proyecto. Mira el estado que informa el portal.</>
        )}
      </p>
    );
  }
  const actual = pasos.findIndex((p) => p.estado === "actual");
  const ultimoHecho = pasos.map((p) => p.estado).lastIndexOf("hecho");
  const n = pasos.length;
  return (
    <div>
      <ol
        className="grid"
        style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
        aria-label="Etapas del proyecto"
      >
        {pasos.map((p, i) => (
          <li
            key={p.etiqueta}
            aria-current={p.estado === "actual" ? "step" : undefined}
            className="relative flex flex-col items-center text-center"
          >
            {i > 0 && (
              <span
                aria-hidden="true"
                className={`absolute right-1/2 top-[11px] h-[3px] w-full ${p.estado === "pendiente" ? "bg-regla" : "bg-marca"}`}
              />
            )}
            <span className="relative">
              <Marca estado={p.estado} />
            </span>
            <span
              aria-hidden="true"
              className={`mt-1.5 hidden text-sm leading-tight sm:block ${p.estado === "pendiente" ? "text-tinta-suave" : "font-bold text-tinta"}`}
            >
              {p.etiqueta}
            </span>
            <span className="sr-only">
              {p.etiqueta}: {p.estado === "hecho" ? "superada" : p.estado === "actual" ? "etapa actual" : "pendiente"}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 max-w-[62ch]">
        {actual >= 0 ? (
          <>
            Etapa según nuestra lectura: <strong>{etiquetaEtapa(etapa)}</strong> (paso {actual + 1} de {n}).
          </>
        ) : (
          <>
            Etapa según nuestra lectura: <strong>{etiquetaEtapa(etapa)}</strong> (completó el paso {ultimoHecho + 1} de{" "}
            {n}).
          </>
        )}
      </p>
      <p className="mt-1 max-w-[62ch] text-sm text-tinta-suave">
        Es una clasificación provisional nuestra: un proyecto no pasa siempre por todas las etapas y el trámite incluye
        a la otra cámara, que aquí no se desglosa. El estado oficial es el que informa el portal.
      </p>
    </div>
  );
}
