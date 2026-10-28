import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MARCA, tituloDePagina } from "./lib/marca";
import {
  aOracion,
  esMayusculas,
  esPortadaDeImprenta,
  nombrePropio,
  pareceNombreDeArchivo,
  tituloDocumento,
} from "./lib/texto";
import { pasosDeEtapa } from "./lib/estados";
import { ID1, proyecto, proyectoCompleto, simularApi, verApp } from "./test/utiles";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  vi.unstubAllEnvs();
});

const pagina = (data: unknown[]) => ({ data, meta: { pagina: 1, tamanoPagina: 20, total: data.length } });
const comisiones = {
  json: [{ id: 1, corporacion: "senado", nombre: "Comisión Primera", tipo: "constitucional_permanente" }],
};

describe("marca", () => {
  it("el nombre y el lema salen de una sola constante", () => {
    expect(MARCA.nombre).toBe("Altanto");
    expect(tituloDePagina("Medios")).toBe(`Medios · ${MARCA.nombre}`);
    expect(tituloDePagina()).toBe(MARCA.nombre);
  });

  it("la cabecera y el pie muestran el nombre de la marca y declaran que es una beta independiente", async () => {
    simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    verApp("/");
    expect(await screen.findByRole("link", { name: `${MARCA.nombre}, ir al inicio` })).toHaveAttribute("href", "/");
    const pie = screen.getByRole("contentinfo");
    expect(
      within(pie).getByText(new RegExp(`${MARCA.nombre} está en versión beta y no tiene relación institucional`)),
    ).toBeVisible();
    expect(document.title).toBe(`Buscar proyectos · ${MARCA.nombre}`);
  });

  it("el nombre anterior no aparece en ninguna pantalla de la interfaz (los textos legales quedan fuera)", async () => {
    for (const ruta of ["/", "/seguimiento", "/agenda", "/medios", "/consultar", "/estado-de-los-datos", "/nada"]) {
      simularApi({
        "/proyectos": { json: pagina([]) },
        "/comisiones": comisiones,
        "/estado-datos": { json: { fuentes: [], ultimoResumenDiario: null } },
        "/agenda": { json: [] },
        "/medios/mas-leidos": { status: 404, json: { status: 404, title: "x", detail: "x" } },
        "/medios": { json: [] },
        "/noticias": { json: pagina([]) },
      });
      const { unmount } = verApp(ruta);
      await screen.findAllByRole("heading", { level: 1 });
      expect(document.body.textContent).not.toMatch(/Operador Legislativo/);
      expect(document.title).not.toMatch(/Operador Legislativo/);
      unmount();
    }
  });
});

describe("menú y Agenda configurable", () => {
  it("por defecto «Agenda» está en el menú y no se repite en el pie", async () => {
    simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    verApp("/");
    const menu = screen.getByRole("navigation", { name: "Principal" });
    expect(within(menu).getByRole("link", { name: "Agenda" })).toHaveAttribute("href", "/agenda");
    expect(within(screen.getByRole("contentinfo")).queryByRole("link", { name: "Agenda de sesiones" })).toBeNull();
    await screen.findByText("Sin resultados");
  });

  it("con el interruptor en 0 «Agenda» sale del menú, pero la ruta y el enlace del pie siguen", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_MOSTRAR_AGENDA", "0");
    const utiles = await import("./test/utiles");
    utiles.simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    utiles.verApp("/");
    const menu = screen.getByRole("navigation", { name: "Principal" });
    expect(within(menu).queryByRole("link", { name: "Agenda" })).toBeNull();
    expect(within(screen.getByRole("contentinfo")).getByRole("link", { name: "Agenda de sesiones" })).toHaveAttribute(
      "href",
      "/agenda",
    );
    await screen.findByText("Sin resultados");
  });
});

describe("presentación de textos del portal", () => {
  it("el título del Senado en MAYÚSCULAS se muestra en oración y el de la Cámara no cambia", async () => {
    simularApi({
      "/proyectos": {
        json: pagina([
          proyecto({ titulo: "POR LA CUAL SE MODIFICA LA LEY 1751 DE 2015 Y SE DICTAN OTRAS DISPOSICIONES" }),
          proyecto({
            id: "otro",
            corporacionOrigen: "camara",
            numero: "044/2026C",
            titulo: "Por medio de la cual se prueba algo",
          }),
        ]),
      },
      "/comisiones": comisiones,
    });
    verApp("/");
    expect(
      await screen.findByRole("link", {
        name: "Por la cual se modifica la Ley 1751 de 2015 y se dictan otras disposiciones",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Por medio de la cual se prueba algo" })).toBeInTheDocument();
  });

  it("la etiqueta accesible de «Seguir» no repite «del la» (errata del QA)", async () => {
    simularApi({
      "/proyectos": {
        json: pagina([proyecto({ id: "c1", corporacionOrigen: "camara", numero: "458/2026C" }), proyecto()]),
      },
      "/comisiones": comisiones,
    });
    verApp("/");
    expect(
      await screen.findByRole("button", { name: "Seguir el proyecto 458/2026C de la Cámara" }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Seguir el proyecto 010/2026S del Senado" })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/del la /);
  });

  it("la búsqueda dice que busca en el título (no promete texto de los documentos)", async () => {
    simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    verApp("/");
    expect(await screen.findByLabelText("Palabras del título")).toBeInTheDocument();
    expect(screen.queryByText(/o del texto/)).toBeNull();
  });
});

describe("ficha del proyecto", () => {
  const hito = {
    id: "h1",
    tipo: "radicacion",
    fecha: "2026-09-24",
    corporacion: "senado",
    instancia: null,
    descripcion: null,
    documentoId: null,
    votacion: null,
  };
  const doc = (o: Record<string, unknown>) => ({
    id: "d",
    tipo: "texto_radicado",
    titulo: null,
    gacetaNumero: null,
    gacetaFecha: null,
    urlOrigen: "https://example.org/x.pdf",
    urlDescarga: null,
    hashSha256: null,
    capturadoAt: "2026-10-16T08:00:00-05:00",
    ...o,
  });
  const ficha = (extra: Record<string, unknown>, docs: unknown[] = [], hitos: unknown[] = [hito]) =>
    simularApi({
      [`/proyectos/${ID1}/hitos`]: { json: hitos },
      [`/proyectos/${ID1}/documentos`]: { json: docs },
      [`/proyectos/${ID1}`]: { json: proyectoCompleto(extra) },
    });

  it("muestra la etapa como línea de avance con el paso actual y una frase que la acompaña", async () => {
    ficha({ etapa: "primer_debate" });
    verApp(`/proyectos/${ID1}`);
    const lista = await screen.findByRole("list", { name: "Etapas del proyecto" });
    const items = within(lista).getAllByRole("listitem");
    expect(items).toHaveLength(5);
    expect(items[1]).toHaveAttribute("aria-current", "step");
    expect(items[0]).toHaveTextContent("Radicado: superada");
    expect(items[4]).toHaveTextContent("Sancionado: pendiente");
    expect(screen.getByText(/paso 2 de 5/)).toBeInTheDocument();
    expect(screen.getByText(/clasificación provisional nuestra/)).toBeInTheDocument();
  });

  it("sin etapa no dibuja una línea de avance y lo dice", async () => {
    ficha({ etapa: null });
    verApp(`/proyectos/${ID1}`);
    expect(await screen.findByText(/Todavía no pudimos ubicar la etapa/)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Etapas del proyecto" })).toBeNull();
  });

  it("sin votaciones registradas no afirma que el portal no las publicó", async () => {
    ficha({});
    verApp(`/proyectos/${ID1}`);
    const aviso = await screen.findByText(/no tiene votaciones registradas aquí/);
    expect(aviso).toHaveTextContent("nuestro lector del portal puede no extraerlas");
    expect(document.body.textContent).not.toMatch(/El portal no ha publicado votaciones/);
  });

  it("los documentos de la Cámara muestran un título legible y las portadas de la Imprenta se explican", async () => {
    ficha({ corporacionOrigen: "camara", numero: "244/2026C" }, [
      doc({ id: "a", titulo: "PONENCIA_PRIMER_DEBATE_PAL_244_2026_MANIZALES_DISTRITO_ESPECIAL_sf.docx" }),
      doc({ id: "b", titulo: "index.xhtml", urlOrigen: "https://svrpubindc.imprenta.gov.co/index.xhtml" }),
      doc({
        id: "c",
        tipo: "gaceta_congreso",
        titulo: "Primera ponencia — Gaceta 1302/2026",
        gacetaNumero: "1302/2026",
        urlOrigen: "https://svrpubindc.imprenta.gov.co/senado/#primera-ponencia-gaceta-1302-2026",
      }),
    ]);
    verApp(`/proyectos/${ID1}`);
    expect(
      await screen.findByText("Ponencia primer debate pal 244 2026 Manizales distrito especial sf"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/\.docx/)).toBeNull();
    expect(screen.getByText("Imprenta Nacional: página de inicio")).toBeInTheDocument();
    expect(
      screen.getByText(/lleva a la página general de la Imprenta, no a un documento concreto/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ir a la Imprenta y buscar la Gaceta 1302\/2026/ })).toHaveAttribute(
      "href",
      expect.stringContaining("imprenta.gov.co"),
    );
  });

  it("los autores en MAYÚSCULAS y con punto final se muestran como nombres", async () => {
    ficha({
      participantes: [
        { nombre: "DIANA MARTIZA ÁLVAREZ BARRERA.", tipo: "congresista", bancada: null, rol: "autor" },
        { nombre: "JUAN DE LA CRUZ", tipo: "congresista", bancada: null, rol: "ponente" },
      ],
    });
    verApp(`/proyectos/${ID1}`);
    expect(await screen.findByText("Diana Martiza Álvarez Barrera")).toBeInTheDocument();
    expect(screen.getByText("Juan de la Cruz")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Autores/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Ponentes/ })).toBeInTheDocument();
  });
});

describe("ficha con error", () => {
  it("si la ficha no carga (p. ej. 429) igual hay un h1 y el mensaje dice qué hacer", async () => {
    simularApi({
      [`/proyectos/${ID1}`]: {
        status: 429,
        json: { status: 429, title: "x", detail: "x" },
        headers: { "Retry-After": "20" },
      },
      [`/proyectos/${ID1}/hitos`]: { status: 429, json: {} },
      [`/proyectos/${ID1}/documentos`]: { status: 429, json: {} },
    });
    verApp(`/proyectos/${ID1}`);
    expect(
      await screen.findByRole("heading", { level: 1, name: "No pudimos mostrar el proyecto" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Espera 20 segundos");
  });
});

describe("medios y estado de los datos sin promesas de más", () => {
  const fuente = (id: number, nombre: string, activa: boolean) => ({
    id,
    nombre,
    tipo: "medio",
    alcance: "nacional",
    urlBase: `https://m${id}.test`,
    activa,
  });
  it("dice qué medios alimentan los titulares y cuáles son solo referencia", async () => {
    const m = [fuente(1, "Medio Uno", true), fuente(2, "Medio Dos", false)];
    simularApi({
      "/noticias": { json: pagina([]) },
      "/medios/mas-leidos": {
        json: {
          fechaCorte: "2026-10-20",
          fuenteRanking: null,
          nacional: m.map((f, i) => ({ posicion: i + 1, fuente: f })),
          internacional: [],
        },
      },
      "/medios": { json: m },
    });
    verApp("/medios");
    expect(
      await screen.findByText(/Hoy leemos los titulares de Medio Uno\. Los demás aparecen solo como referencia/),
    ).toBeInTheDocument();
    expect(screen.getByText("Leemos sus titulares")).toBeInTheDocument();
    expect(screen.getByText("Solo referencia: todavía no leemos sus titulares")).toBeInTheDocument();
    expect(screen.getByText(/lo asigna una regla de palabras clave/)).toBeInTheDocument();
  });

  it("«Estado de los datos» ya no dice que la exportación espera condiciones de reutilización", async () => {
    simularApi({ "/estado-datos": { json: { fuentes: [], ultimoResumenDiario: null } } });
    verApp("/estado-de-los-datos");
    expect(await screen.findByText(/listado resumido de los proyectos/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/se habilita cuando están registradas/);
  });

  it("la agenda vacía no afirma que no haya sesiones y dice que la del Senado no tiene fuente", async () => {
    simularApi({ "/agenda": { json: [] }, "/proyectos": { json: pagina([]) } });
    verApp("/agenda");
    expect(await screen.findByText("No hay sesiones para mostrar en este período.")).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/la del Senado todavía no tiene fuente/);
    expect(document.body.textContent).not.toMatch(/No hay sesiones registradas/);
  });
});

describe("inicio: franja de datos", () => {
  it("muestra la última revisión real de los portales y el total de proyectos", async () => {
    simularApi({
      "/proyectos": { json: pagina([]) },
      "/comisiones": comisiones,
      "/estado-datos": {
        json: {
          fuentes: [
            {
              fuente: "senado",
              ultimaEjecucionAt: "2026-10-28T07:03:28-05:00",
              estado: "completada",
              proyectosEnBase: 302,
              ultimaCapturaAt: null,
            },
            {
              fuente: "camara",
              ultimaEjecucionAt: "2026-10-28T07:03:54-05:00",
              estado: "completada",
              proyectosEnBase: 416,
              ultimaCapturaAt: null,
            },
          ],
          ultimoResumenDiario: null,
        },
      },
    });
    verApp("/");
    expect(await screen.findByText(/Última revisión de los portales/)).toHaveTextContent("718");
  });

  it("si el estado de los datos falla, la franja no se muestra y el inicio funciona", async () => {
    simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    verApp("/");
    await screen.findByText("Sin resultados");
    expect(screen.queryByText(/Última revisión de los portales/)).toBeNull();
  });
});

describe("funciones de presentación", () => {
  it("esMayusculas distingue MAYÚSCULAS de texto mixto", () => {
    expect(esMayusculas("POR MEDIO DE LA CUAL SE CREA")).toBe(true);
    expect(esMayusculas("Por medio de la cual se crea el PL 12")).toBe(false);
    expect(esMayusculas("PL")).toBe(false);
  });
  it("aOracion respeta siglas, normas citadas y nombres propios conocidos", () => {
    expect(aOracion("POR MEDIO DE LA CUAL SE MODIFICA LA LEY 1751 DE 2015 Y EL IVA EN BOGOTÁ D.C.")).toBe(
      "Por medio de la cual se modifica la Ley 1751 de 2015 y el IVA en Bogotá D.C.",
    );
    expect(aOracion("LA DIAN EN NORTE DE SANTANDER. SE CREA UN PROGRAMA")).toBe(
      "La DIAN en Norte de Santander. Se crea un programa",
    );
    expect(aOracion("Por medio de la cual se prueba")).toBe("Por medio de la cual se prueba");
  });
  it("nombrePropio quita el punto final y pasa a nombre propio sin tocar las abreviaturas", () => {
    expect(nombrePropio("ANDRÉS GUERRA HOYOS.")).toBe("Andrés Guerra Hoyos");
    expect(nombrePropio("H.S. MARÍA DE LOS ÁNGELES RUIZ")).toBe("H.S. María de los Ángeles Ruiz");
    expect(nombrePropio("Ana Pérez")).toBe("Ana Pérez");
    expect(nombrePropio("Pedro Gil Jr.")).toBe("Pedro Gil Jr.");
  });
  it("reconoce nombres de archivo y los vuelve títulos legibles", () => {
    expect(pareceNombreDeArchivo("P.L.193-2026SC-EXENCION.pdf")).toBe(true);
    expect(pareceNombreDeArchivo("Texto radicado")).toBe(false);
    expect(tituloDocumento("INFORME_DE_PONENCIA_No_244_DE_2026.pdf")).toBe("Informe de ponencia no 244 de 2026");
    expect(tituloDocumento("Exposición de motivos — Gaceta 1017/2026")).toBe(
      "Exposición de motivos — Gaceta 1017/2026",
    );
  });
  it("detecta las portadas de la Imprenta, no las gacetas con título propio", () => {
    expect(esPortadaDeImprenta("index.xhtml", "https://svrpubindc.imprenta.gov.co/index.xhtml")).toBe(true);
    expect(esPortadaDeImprenta("Publicación", "https://svrpubindc.imprenta.gov.co/senado/")).toBe(true);
    expect(esPortadaDeImprenta("Primera ponencia", "https://svrpubindc.imprenta.gov.co/senado/#x")).toBe(false);
    expect(esPortadaDeImprenta("index.xhtml", "https://otro.gov.co/index.xhtml")).toBe(false);
  });
  it("pasosDeEtapa: actual, superadas y pendientes; archivado, retirado y sin etapa no dibujan avance", () => {
    expect(pasosDeEtapa("segundo_debate")?.map((p) => p.estado)).toEqual([
      "hecho",
      "hecho",
      "actual",
      "pendiente",
      "pendiente",
    ]);
    expect(pasosDeEtapa("aprobado_primer_debate")?.map((p) => p.estado)).toEqual([
      "hecho",
      "hecho",
      "pendiente",
      "pendiente",
      "pendiente",
    ]);
    expect(pasosDeEtapa("sancionado")?.every((p) => p.estado === "hecho")).toBe(true);
    for (const e of ["archivado", "retirado", null, "desconocida"]) expect(pasosDeEtapa(e)).toBeNull();
  });
});
