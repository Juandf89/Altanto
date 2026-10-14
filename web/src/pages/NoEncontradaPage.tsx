import { Link } from "react-router-dom";
import { Titulo } from "../components/piezas";

export function NoEncontradaPage() {
  return (
    <>
      <Titulo>Esta página no existe</Titulo>
      <p>
        Revisa la dirección o vuelve a la{" "}
        <Link to="/" className="font-medium">
          búsqueda de proyectos
        </Link>
        .
      </p>
    </>
  );
}
