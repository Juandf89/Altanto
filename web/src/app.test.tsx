import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ID1, ID2, proyecto, proyectoCompleto, simularApi, verApp } from "./test/utiles";

afterEach(() => vi.unstubAllGlobals());

const pagina = (data: unknown[], total = data.length) => ({
  data,
  meta: { pagina: 1, tamanoPagina: 20, total },
});
const comisiones = {
  json: [
    { id: 1, corporacion: "senado", nombre: "Comisión Primera", tipo: "constitucional_permanente" },
    { id: 2, corporacion: "camara", nombre: "Comisión Tercera", tipo: "constitucional_permanente" },
  ],
};

describe("estructura general", () => {
  it("muestra el aviso de privacidad con enlace y sin casilla (RF-CMP-05)", async () => {
    simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    verApp("/");
    const aviso = await screen.findByText(/No pedimos cuenta/);
    expect(aviso).toBeVisible();
    expect(screen.getByRole("link", { name: "Política de privacidad" })).toHaveAttribute(
      "href",
      "/privacidad",
    );
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
  it("tiene enlace para saltar al contenido y navegación principal", async () => {
    simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    verApp("/");
    expect(screen.getByRole("link", { name: "Saltar al contenido" })).toHaveAttribute("href", "#contenido");
    expect(screen.getByRole("navigation", { name: "Principal" })).toBeInTheDocument();
    await screen.findByText("Sin resultados");
  });
  it("ofrece «Agenda» en el menú ahora que la Cámara tiene fuente", async () => {
    simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    verApp("/");
    const menu = screen.getByRole("navigation", { name: "Principal" });
    expect(within(menu).getByRole("link", { name: "Agenda" })).toHaveAttribute("href", "/agenda");
    expect(within(menu).getByRole("link", { name: "Medios" })).toBeInTheDocument();
    await screen.findByText("Sin resultados");
  });
});

describe("búsqueda", () => {
  it("lista los proyectos con los parámetros del contrato", async () => {
    const { llamadas } = simularApi({
      "/proyectos": {
        json: pagina([
          proyecto(),
          proyecto({ id: ID2, corporacionOrigen: "camara", numero: "017/2026C", titulo: "Otra ley" }),
        ]),
      },
      "/comisiones": comisiones,
    });
    verApp("/");
    expect(await screen.findByText("Por medio de la cual se prueba algo")).toBeInTheDocument();
    expect(screen.getByText("Otra ley")).toBeInTheDocument();
    expect(screen.getByText("2 proyectos")).toBeInTheDocument();
    expect(llamadas.some((l) => l.includes("/proyectos?pagina=1&tamanoPagina=20"))).toBe(true);
  });
  it("un proyecto sin comisión (nula o vacía) dice «No informada por el portal», no «Sin dato»", async () => {
    simularApi({
      "/proyectos": {
        json: pagina([
          proyecto({ comision: null }),
          proyecto({ id: ID2, numero: "017/2026S", titulo: "Otra ley", comision: "" }),
        ]),
      },
      "/comisiones": comisiones,
    });
    verApp("/");
    await screen.findByText("Otra ley");
    expect(screen.getAllByText("No informada por el portal")).toHaveLength(2);
    expect(screen.queryByText("Sin dato")).toBeNull();
  });
  it("buscar por texto y filtrar por comisión usa q y comisionId", async () => {
    const { llamadas } = simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    verApp("/");
    await screen.findByText("Sin resultados");
    await userEvent.type(screen.getByLabelText(/Palabras del título/), "salud mental");
    await userEvent.selectOptions(await screen.findByLabelText("Comisión"), "1");
    await userEvent.click(screen.getAllByRole("button", { name: "Buscar" })[0]!);
    await waitFor(() =>
      expect(llamadas.some((l) => l.includes("q=salud+mental") && l.includes("comisionId=1"))).toBe(true),
    );
  });
  it("sin resultados explica qué hacer", async () => {
    simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    verApp("/?q=zzz");
    expect(await screen.findByText(/No encontramos proyectos con esos criterios/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /consúltalo directamente/ })).toHaveAttribute(
      "href",
      "/consultar",
    );
  });
  it("ante un 429 dice cuánto esperar y permite reintentar", async () => {
    simularApi({
      "/proyectos": {
        status: 429,
        json: { type: "about:blank", title: "x", status: 429, detail: "x" },
        headers: { "Retry-After": "20" },
      },
      "/comisiones": comisiones,
    });
    verApp("/");
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("Espera 20 segundos");
    expect(within(alerta).getByRole("button", { name: "Intentar de nuevo" })).toBeInTheDocument();
  });
});

describe("seguimiento desde la lista", () => {
  it("seguir y dejar de seguir cambia el botón y el contador del menú", async () => {
    simularApi({
      "/estado": {
        json: { proyectoId: ID1, estadoActual: "Radicado", etapa: "radicado", ultimaCapturaAt: null },
      },
      "/proyectos": { json: pagina([proyecto()]) },
      "/comisiones": comisiones,
    });
    verApp("/");
    const boton = await screen.findByRole("button", { name: /Seguir/ });
    expect(boton).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(boton);
    expect(screen.getByRole("button", { name: /Siguiendo/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("link", { name: /Mi seguimiento/ })).toHaveTextContent("(1)");
    await userEvent.click(screen.getByRole("button", { name: /Siguiendo/ }));
    expect(screen.getByRole("link", { name: /Mi seguimiento/ })).not.toHaveTextContent("(1)");
  });
});

describe("detalle", () => {
  const hitos = [
    {
      id: "h1",
      tipo: "radicacion",
      fecha: "2026-09-24",
      corporacion: "senado",
      instancia: null,
      descripcion: "Radicado en Secretaría.",
      documentoId: null,
      votacion: null,
    },
    {
      id: "h2",
      tipo: "aprobacion_comision",
      fecha: "2026-10-05",
      corporacion: "senado",
      instancia: "Comisión Primera",
      descripcion: "Aprobado en primer debate.",
      documentoId: null,
      votacion: { resultado: "aprobado", votosFavor: 14, votosContra: 3 },
    },
  ];
  const documentos = [
    {
      id: "d1",
      tipo: "texto_radicado",
      titulo: "Texto radicado",
      gacetaNumero: null,
      gacetaFecha: null,
      urlOrigen: "https://example.org/t.pdf",
      urlDescarga: "/v1/documentos/d1/archivo",
      hashSha256: null,
      capturadoAt: "2026-10-14T07:00:00-05:00",
    },
  ];
  const rutas = () => ({
    [`/proyectos/${ID1}/hitos`]: { json: hitos },
    [`/proyectos/${ID1}/documentos`]: { json: documentos },
    [`/proyectos/${ID1}`]: { json: proyectoCompleto() },
  });
  it("muestra datos, fecha de captura, línea de tiempo con votación y documentos", async () => {
    simularApi(rutas());
    verApp(`/proyectos/${ID1}`);
    expect(await screen.findByRole("heading", { level: 1, name: /se prueba algo/ })).toBeInTheDocument();
    expect(screen.getByText(/Datos del portal capturados el/)).toBeInTheDocument();
    expect(await screen.findAllByText("Hito publicado por el portal")).toHaveLength(2);
    expect(screen.getByText(/Votación:/)).toHaveTextContent("14 a favor, 3 en contra");
    expect(screen.queryByText(/no ha publicado votaciones/)).toBeNull();
    const tabla = screen.getByRole("table", { name: "Votaciones del proyecto" });
    expect(within(tabla).getByText("14")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Descargar copia" })).toHaveAttribute(
      "href",
      "/v1/documentos/d1/archivo",
    );
    expect(screen.getByRole("link", { name: /Ver en el portal oficial/ })).toHaveAttribute(
      "target",
      "_blank",
    );
    expect(screen.getByText("Ana Pérez")).toBeInTheDocument();
  });
  it("sin comisión muestra «No informada por el portal» y el título de la pestaña nombra el proyecto", async () => {
    simularApi({
      ...rutas(),
      [`/proyectos/${ID1}`]: { json: proyectoCompleto({ comision: null }) },
    });
    verApp(`/proyectos/${ID1}`);
    await screen.findByRole("heading", { level: 1, name: /se prueba algo/ });
    expect(screen.getByText("Comisión").nextElementSibling).toHaveTextContent("No informada por el portal");
    expect(document.title).toBe("Proyecto 010/2026S · Operador Legislativo");
  });
  it("dice si la última captura fue una consulta puntual", async () => {
    simularApi({
      ...rutas(),
      [`/proyectos/${ID1}`]: { json: proyectoCompleto({ origenUltimaCaptura: "demanda" }) },
    });
    verApp(`/proyectos/${ID1}`);
    expect(await screen.findByText(/por una consulta puntual al portal/)).toBeInTheDocument();
  });
  it("proyecto inexistente: mensaje claro sin botón de reintento", async () => {
    const otro = "11111111-2222-3333-4444-555555555555";
    simularApi({
      [`/proyectos/${otro}`]: {
        status: 404,
        json: { status: 404, title: "x", detail: "No existe un proyecto." },
      },
    });
    verApp(`/proyectos/${otro}`);
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("No existe un proyecto.");
    expect(within(alerta).queryByRole("button")).toBeNull();
  });
  it("un identificador que no es uuid se trata como inexistente sin llamar al servidor", async () => {
    const { llamadas } = simularApi({});
    verApp("/proyectos/99");
    expect(await screen.findByRole("alert")).toHaveTextContent("Ese proyecto no existe.");
    expect(llamadas).toEqual([]);
  });
});

describe("mi seguimiento", () => {
  const guardar = (estadoVisto: string | null) =>
    localStorage.setItem(
      "ol.seguimiento.v2",
      JSON.stringify([
        {
          id: ID1,
          corporacionOrigen: "senado",
          tipo: "proyecto_ley",
          numero: "010/2026S",
          titulo: "Una ley",
          estadoVisto,
          seguidoEn: "2026-10-01T00:00:00Z",
        },
      ]),
    );
  const estado = {
    json: {
      proyectoId: ID1,
      estadoActual: "Aprobado en primer debate",
      etapa: "aprobado_primer_debate",
      ultimaCapturaAt: "2026-10-14T07:00:00-05:00",
      origenUltimaCaptura: "programada",
    },
  };
  it("avisa cuando el estado cambió desde la última revisión y permite marcarlo revisado", async () => {
    simularApi({ [`/proyectos/${ID1}/estado`]: estado });
    guardar("Radicado");
    verApp("/seguimiento");
    expect(await screen.findByText("Cambió desde tu última revisión")).toBeInTheDocument();
    // El botón dice a qué proyecto se refiere (hay uno por fila).
    await userEvent.click(screen.getByRole("button", { name: "Marcar como revisado el proyecto 010/2026S" }));
    await waitFor(() => expect(screen.queryByText("Cambió desde tu última revisión")).toBeNull());
  });
  it("sin estado de referencia toma el primero y no avisa de un cambio falso", async () => {
    simularApi({ [`/proyectos/${ID1}/estado`]: estado });
    guardar(null);
    verApp("/seguimiento");
    expect(await screen.findByText("Aprobado en primer debate")).toBeInTheDocument();
    expect(screen.queryByText("Cambió desde tu última revisión")).toBeNull();
    await waitFor(() =>
      expect(localStorage.getItem("ol.seguimiento.v2")).toContain("Aprobado en primer debate"),
    );
  });
  it("cada proyecto es un encabezado de nivel 2 bajo el título de la pantalla (orden de encabezados)", async () => {
    simularApi({ [`/proyectos/${ID1}/estado`]: estado });
    guardar("Aprobado en primer debate");
    verApp("/seguimiento");
    expect(await screen.findByRole("heading", { level: 2, name: "Una ley" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
  });
  it("lista vacía invita a buscar", () => {
    simularApi({});
    verApp("/seguimiento");
    expect(screen.getByText("Aún no sigues ningún proyecto.")).toBeInTheDocument();
  });
});

describe("consultar por número", () => {
  const llenar = async (numero: string) => {
    await userEvent.type(screen.getByLabelText("Número del proyecto"), numero);
    await userEvent.click(screen.getByRole("button", { name: "Consultar" }));
  };
  it("202: consulta el estado de la captura y muestra el proyecto guardado", async () => {
    const { llamadas } = simularApi({
      "/proyectos/captura/ej-1": {
        json: {
          ejecucionId: "ej-1",
          estado: "completada",
          proyectoId: ID1,
          iniciadaAt: null,
          finalizadaAt: null,
          mensaje: null,
        },
      },
      "/proyectos/captura": {
        status: 202,
        json: {
          ejecucionId: "ej-1",
          estado: "en_cola",
          proyectoId: null,
          iniciadaAt: null,
          finalizadaAt: null,
          mensaje: null,
        },
      },
      [`/proyectos/${ID1}`]: {
        json: proyectoCompleto({ titulo: "Ley consultada", origenUltimaCaptura: "demanda" }),
      },
    });
    verApp("/consultar");
    await llenar("010/2026S");
    expect(await screen.findByText("Ley consultada")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver la ficha completa/ })).toHaveAttribute(
      "href",
      `/proyectos/${ID1}`,
    );
    expect(screen.getByText(/Lo pedimos al portal ahora y lo guardamos/)).toBeInTheDocument();
    expect(llamadas[0]).toBe("POST /v1/proyectos/captura");
    expect(llamadas[1]).toBe("GET /v1/proyectos/captura/ej-1");
  });
  it("200: lo guardado sigue vigente y no se vuelve a pedir al portal", async () => {
    simularApi({
      "/proyectos/captura": { status: 200, json: proyecto() },
      [`/proyectos/${ID1}`]: { json: proyectoCompleto({ titulo: "Ya guardada" }) },
    });
    verApp("/consultar");
    await llenar("010/2026S");
    expect(await screen.findByText("Ya guardada")).toBeInTheDocument();
    expect(screen.getByText(/Ya lo teníamos guardado y es reciente/)).toBeInTheDocument();
  });
  it("la captura fallida muestra el mensaje público del servidor", async () => {
    simularApi({
      "/proyectos/captura/ej-2": {
        json: {
          ejecucionId: "ej-2",
          estado: "fallida",
          proyectoId: null,
          iniciadaAt: null,
          finalizadaAt: null,
          mensaje: "El portal no tiene un proyecto con ese número y periodo legislativo.",
        },
      },
      "/proyectos/captura": {
        status: 202,
        json: {
          ejecucionId: "ej-2",
          estado: "en_cola",
          proyectoId: null,
          iniciadaAt: null,
          finalizadaAt: null,
          mensaje: null,
        },
      },
    });
    verApp("/consultar");
    await llenar("999/2026S");
    expect(await screen.findByRole("alert")).toHaveTextContent("El portal no tiene un proyecto");
  });
  it("503 y 429 se explican con acciones posibles", async () => {
    for (const [status, texto, headers] of [
      [503, "Hay demasiadas capturas en curso. Intenta en unos segundos.", { "Retry-After": "10" }],
      [429, "Espera 15 segundos", { "Retry-After": "15" }],
    ] as const) {
      simularApi({
        "/proyectos/captura": { status, json: { status, title: "x", detail: texto }, headers },
      });
      const { unmount } = verApp("/consultar");
      await llenar("1/2026S");
      expect(await screen.findByRole("alert")).toHaveTextContent(texto);
      unmount();
    }
  });
});

describe("agenda y estado de datos", () => {
  it("agrupa las sesiones por día de Bogotá y enlaza los proyectos por su número", async () => {
    simularApi({
      "/agenda/sesiones": {
        json: [
          {
            id: "s1",
            tipo: "plenaria",
            corporacion: "senado",
            comision: null,
            fechaHora: "2026-10-15T09:00:00-05:00",
            ordenDelDiaUrl: null,
            proyectoIds: [ID1],
          },
        ],
      },
      [`/proyectos/${ID1}`]: { json: proyectoCompleto() },
    });
    verApp("/agenda");
    expect(
      await screen.findByRole("heading", { level: 2, name: /15 de octubre de 2026/ }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "010/2026S" })).toHaveAttribute(
      "href",
      `/proyectos/${ID1}`,
    );
    expect(screen.getByText(/Sesión plenaria/)).toBeInTheDocument();
  });
  it("enlaza a la agenda oficial del Senado, que todavía no leemos", async () => {
    simularApi({ "/agenda/sesiones": { json: [] } });
    verApp("/agenda");
    const enlace = await screen.findByRole("link", { name: "su página de agenda legislativa" });
    expect(enlace).toHaveAttribute("href", expect.stringContaining("senado.gov.co"));
    expect(enlace).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });
  it("sin sesiones no afirma que no las haya: dice qué agenda leemos y cuál no tiene fuente", async () => {
    simularApi({ "/agenda/sesiones": { json: [] } });
    verApp("/agenda");
    expect(await screen.findByText("No hay sesiones para mostrar en este período.")).toBeInTheDocument();
    expect(screen.getByText(/Que no aparezcan no significa que no las haya/)).toBeInTheDocument();
    expect(screen.getByText(/la del Senado todavía no tiene fuente/)).toBeInTheDocument();
    expect(screen.queryByText(/No hay sesiones registradas/)).toBeNull();
  });
  it("cada pantalla pone su título en la pestaña", async () => {
    simularApi({ "/agenda/sesiones": { json: [] } });
    verApp("/agenda");
    await screen.findByRole("heading", { level: 1, name: "Agenda de sesiones" });
    expect(document.title).toBe("Agenda de sesiones · Operador Legislativo");
  });
  it("estado de los datos muestra la última revisión de cada portal", async () => {
    simularApi({
      "/estado-datos": {
        json: {
          fuentes: [
            {
              fuente: "camara",
              ultimaEjecucionAt: "2026-10-14T07:00:00-05:00",
              estado: "completada",
              proyectosEnBase: 1234,
              ultimaCapturaAt: "2026-10-14T07:00:00-05:00",
            },
          ],
          ultimoResumenDiario: "2026-10-14",
        },
      },
    });
    verApp("/estado-de-los-datos");
    expect(await screen.findByText("Completada")).toBeInTheDocument();
    expect(screen.getByText(/1\.?234/)).toBeInTheDocument();
    // La descarga está habilitada para las dos fuentes: el texto no promete una habilitación futura.
    expect(screen.getByText(/resumen de 9 campos por proyecto/)).toBeInTheDocument();
    expect(screen.queryByText(/se habilita cuando/)).toBeNull();
  });
  it("la descarga de datos abiertos explica un 403", async () => {
    simularApi({
      "/estado-datos": { json: { fuentes: [], ultimoResumenDiario: null } },
      "/proyectos/export": { status: 403, json: { status: 403, title: "x", detail: "x" } },
    });
    verApp("/estado-de-los-datos");
    await userEvent.click(await screen.findByRole("button", { name: /Descargar datos abiertos/ }));
    expect(await screen.findByRole("status")).toHaveTextContent("todavía no está habilitada");
  });
});

describe("medios", () => {
  const fuente = (id: number, nombre: string, alcance: string) => ({ id, nombre, tipo: "medio", alcance, urlBase: `https://m${id}.test`, activa: true });
  const noticia = (o: Record<string, unknown> = {}) => ({
    id: "n1",
    fuenteId: 1,
    titular: "Reforma tributaria: nuevo impuesto",
    url: "https://m1.test/a",
    fechaPublicacion: "2026-10-20T14:00:00-05:00",
    tema: "Comisión Tercera",
    ...o,
  });
  it("lista los titulares con su medio y tema, y filtra por comisión", async () => {
    const { llamadas } = simularApi({
      "/noticias": { json: pagina([noticia()]) },
      "/medios/mas-leidos": {
        json: {
          fechaCorte: "2026-10-20",
          fuenteRanking: "Fuente de prueba",
          nacional: [{ posicion: 1, fuente: fuente(1, "Medio Uno", "nacional") }],
          internacional: [{ posicion: 1, fuente: fuente(2, "Medio Dos", "internacional") }],
        },
      },
      "/medios": { json: [fuente(1, "Medio Uno", "nacional"), fuente(2, "Medio Dos", "internacional")] },
    });
    verApp("/medios");
    const enlace = await screen.findByRole("link", { name: /Reforma tributaria: nuevo impuesto/ });
    expect(enlace).toHaveAttribute("href", "https://m1.test/a");
    expect(enlace).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(screen.getByText(/Medio Uno · /)).toBeInTheDocument();
    expect(screen.getByText(/Fuente de prueba/)).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Tema (comisión)"), "Comisión Séptima");
    await waitFor(() => expect(llamadas.some((l) => l.includes("tema=Comisi%C3%B3n+S%C3%A9ptima"))).toBe(true));
  });
  it("sin ranking cargado no muestra el bloque y explica cuando no hay titulares", async () => {
    simularApi({
      "/noticias": { json: pagina([]) },
      "/medios/mas-leidos": { status: 404, json: { status: 404, title: "x", detail: "no hay" } },
      "/medios": { json: [] },
    });
    verApp("/medios");
    expect(await screen.findByText("Todavía no hay titulares para este tema.")).toBeInTheDocument();
    expect(screen.queryByText("Medios que seguimos")).toBeNull();
  });
});

describe("textos legales", () => {
  it("la política y los términos están publicados: sin marcas de borrador, con responsable, contacto y país de los servidores", async () => {
    simularApi({ "/proyectos": { json: pagina([]) }, "/comisiones": comisiones });
    const priv = verApp("/privacidad");
    expect(await screen.findByRole("heading", { level: 1, name: /Política de tratamiento de datos personales/ })).toBeInTheDocument();
    const texto = document.body.textContent ?? "";
    expect(texto).toMatch(/Juan Pablo López Mejía/);
    expect(texto).toMatch(/juanpablo\.lopez\.mejia@gmail\.com/);
    expect(texto).toMatch(/Massachusetts, Estados Unidos/);
    expect(texto).toMatch(/Vigente desde el 2 de noviembre de 2026/);
    for (const prohibido of [/Por definir/, /Borrador/, /\[\[/]) expect(texto).not.toMatch(prohibido);
    priv.unmount();

    verApp("/terminos");
    expect(await screen.findByRole("heading", { level: 1, name: /Términos y condiciones de uso/ })).toBeInTheDocument();
    const terminos = document.body.textContent ?? "";
    expect(terminos).toMatch(/Ley 1952 de 2019/);
    expect(terminos).toMatch(/CC BY-SA 4\.0/);
    expect(terminos).toMatch(/X-Atribucion/);
    for (const prohibido of [/Por definir/, /Borrador/, /\[\[/]) expect(terminos).not.toMatch(prohibido);
  });
});
