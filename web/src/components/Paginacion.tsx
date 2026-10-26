export function Paginacion({
  total,
  limit,
  offset,
  onCambiar: cambiar,
}: {
  total: number;
  limit: number;
  offset: number;
  onCambiar: (offset: number) => void;
}) {
  if (total <= limit) return null;
  // Los botones están al final de la lista: al cambiar de página se vuelve al principio de la nueva.
  const onCambiar = (o: number) => {
    cambiar(o);
    window.scrollTo({ top: 0 });
  };
  const pagina = Math.floor(offset / limit) + 1;
  const paginas = Math.ceil(total / limit);
  return (
    <nav aria-label="Paginación de resultados" className="mt-6 flex flex-wrap items-center gap-4">
      <button
        type="button"
        className="boton boton-suave"
        disabled={offset === 0}
        onClick={() => onCambiar(Math.max(0, offset - limit))}
      >
        Anterior
      </button>
      <span className="tabular text-tinta-suave" aria-live="polite">
        Página {pagina} de {paginas}
      </span>
      <button
        type="button"
        className="boton boton-suave"
        disabled={offset + limit >= total}
        onClick={() => onCambiar(offset + limit)}
      >
        Siguiente
      </button>
    </nav>
  );
}
