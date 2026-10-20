import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AgendaPage } from "./pages/AgendaPage";
import { BuscarPage } from "./pages/BuscarPage";
import { ConsultarPage } from "./pages/ConsultarPage";
import { DetallePage } from "./pages/DetallePage";
import { EstadoDatosPage } from "./pages/EstadoDatosPage";
import { PrivacidadPage, TerminosPage } from "./pages/LegalPages";
import { MediosPage } from "./pages/MediosPage";
import { NoEncontradaPage } from "./pages/NoEncontradaPage";
import { SeguimientoPage } from "./pages/SeguimientoPage";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<BuscarPage />} />
        <Route path="proyectos/:id" element={<DetallePage />} />
        <Route path="seguimiento" element={<SeguimientoPage />} />
        <Route path="agenda" element={<AgendaPage />} />
        <Route path="medios" element={<MediosPage />} />
        <Route path="consultar" element={<ConsultarPage />} />
        <Route path="estado-de-los-datos" element={<EstadoDatosPage />} />
        <Route path="privacidad" element={<PrivacidadPage />} />
        <Route path="terminos" element={<TerminosPage />} />
        <Route path="*" element={<NoEncontradaPage />} />
      </Route>
    </Routes>
  );
}
