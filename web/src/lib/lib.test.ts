import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, mensajeError } from "../api/client";
import { diaBogota, fechaCorta, haceCuanto, legislaturaDe, sumarDias } from "./format";
import { MARCA } from "./marca";
import { reiniciarMemoria, seguimiento } from "./seguimiento";

const ID = "0b6f1d2e-5a3c-4c6e-9d8a-1f2e3d4c5b6a";
const p = {
  id: ID,
  corporacionOrigen: "senado" as const,
  tipo: "proyecto_ley" as const,
  numero: "1/2026S",
  titulo: "T",
};

describe("formato", () => {
  it("no corre la fecha un día por la zona horaria", () => {
    expect(fechaCorta("2026-09-24")).toBe("24 de sept de 2026");
    expect(fechaCorta(null)).toBe("Sin fecha");
  });
  it("agrupa por día de Bogotá, no de UTC", () => {
    expect(diaBogota("2026-10-15T03:30:00Z")).toBe("2026-10-14"); // 10:30 p. m. del 14 en Bogotá
    expect(sumarDias("2026-10-30", 3)).toBe("2026-11-02");
  });
  it("deduce la legislatura: empieza el 20 de julio", () => {
    expect(legislaturaDe("2026-10-14")).toBe("2026-2027");
    expect(legislaturaDe("2027-03-01")).toBe("2026-2027");
    expect(legislaturaDe("2026-07-19")).toBe("2025-2026");
    expect(legislaturaDe("2026-07-20")).toBe("2026-2027");
  });
  it("dice hace cuánto", () => {
    const ahora = new Date("2026-10-14T12:00:00Z");
    expect(haceCuanto("2026-10-14T11:59:30Z", ahora)).toBe("hace un momento");
    expect(haceCuanto("2026-10-14T11:00:00Z", ahora)).toBe("hace 1 hora");
    expect(haceCuanto("2026-10-10T12:00:00Z", ahora)).toBe("hace 4 días");
  });
});

describe("mensajes de error", () => {
  it("429 con Retry-After dice cuántos segundos esperar", () => {
    expect(mensajeError(new ApiError(429, "", 12))).toContain("12 segundos");
    expect(mensajeError(new ApiError(429, ""))).toContain("Espera un momento");
  });
  it("400 y 413 (cuerpo demasiado grande) dicen qué hacer, no «algo falló de nuestro lado»", () => {
    expect(mensajeError(new ApiError(400, "x"))).toContain("no es válida");
    expect(mensajeError(new ApiError(413, "x"))).toContain("demasiado grande");
    expect(mensajeError(new ApiError(413, "x"))).not.toContain("de nuestro lado");
  });
  it("no muestra texto técnico del servidor en errores 500", () => {
    expect(mensajeError(new ApiError(500, "Traceback ..."))).not.toContain("Traceback");
  });
  it("distingue sin conexión, portal caído y ocupado", () => {
    expect(mensajeError(new ApiError(0, ""))).toContain("conexión");
    expect(mensajeError(new ApiError(502, ""))).toContain("portal");
    expect(mensajeError(new ApiError(503, "Hay demasiadas capturas en curso."))).toContain(
      "demasiadas capturas",
    );
  });
});

describe("cliente", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("no envía cookies y arma la consulta sin parámetros vacíos", async () => {
    const f = vi.fn(
      async () => new Response(JSON.stringify({ data: [], meta: { pagina: 1, tamanoPagina: 20, total: 0 } })),
    );
    vi.stubGlobal("fetch", f);
    await api.buscar({
      q: "salud",
      corporacion: "senado",
      numero: "",
      comisionId: 3,
      pagina: 1,
      tamanoPagina: 20,
    });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/v1/proyectos?q=salud&corporacion=senado&comisionId=3&pagina=1&tamanoPagina=20");
    expect(init.credentials).toBe("omit");
  });
  it("convierte un 429 en ApiError con retryAfter", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ detail: "x" }), { status: 429, headers: { "Retry-After": "30" } }),
      ),
    );
    await expect(api.estadoDatos()).rejects.toMatchObject({ status: 429, retryAfter: 30 });
  });
  it("lee el detalle de un problema RFC 7807 y distingue 200 de 202 en la captura", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ type: "about:blank", title: "t", status: 404, detail: "No existe." }),
            {
              status: 404,
              headers: { "Content-Type": "application/problem+json" },
            },
          ),
      ),
    );
    await expect(api.detalle(ID)).rejects.toMatchObject({ status: 404, message: "No existe." });
    const solicitud = {
      corporacion: "senado" as const,
      tipo: "proyecto_ley" as const,
      numero: "1/2026",
      periodoLegislativo: "2026-2027",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ id: ID }), { status: 200 })),
    );
    expect(await api.capturar(solicitud)).toMatchObject({ vigente: true });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ ejecucionId: "e" }), { status: 202 })),
    );
    expect(await api.capturar(solicitud)).toMatchObject({ vigente: false });
  });
  it("una red caída es status 0", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("fallo"))),
    );
    await expect(api.estadoDatos()).rejects.toMatchObject({ status: 0 });
  });
});

describe("seguimiento local", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    reiniciarMemoria();
  });
  it("agrega, no duplica y quita", () => {
    reiniciarMemoria();
    seguimiento.agregar(p, "Radicado");
    seguimiento.agregar(p, "Radicado");
    expect(seguimiento.lista()).toHaveLength(1);
    expect(seguimiento.esta(ID)).toBe(true);
    seguimiento.quitar(ID);
    expect(seguimiento.lista()).toHaveLength(0);
  });
  it("sobrevive a recargar la página (lee de localStorage)", () => {
    reiniciarMemoria();
    seguimiento.agregar(p, "Radicado");
    reiniciarMemoria();
    expect(seguimiento.lista()[0]?.numero).toBe("1/2026S");
  });
  it("ignora datos corruptos del almacenamiento", () => {
    localStorage.setItem("ol.seguimiento.v2", '[{"id":"x"},{"basura":1}]');
    reiniciarMemoria();
    expect(seguimiento.lista()).toEqual([]);
  });
  it("funciona en memoria si el almacenamiento falla", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    reiniciarMemoria();
    expect(() => seguimiento.agregar(p, "Radicado")).not.toThrow();
    expect(seguimiento.esta(ID)).toBe(true);
  });
  it("recuerda el estado visto y lo actualiza", () => {
    reiniciarMemoria();
    seguimiento.agregar(p, "Radicado");
    expect(seguimiento.lista()[0]?.estadoVisto).toBe("Radicado");
    seguimiento.marcarVisto(ID, "Aprobado");
    expect(seguimiento.lista()[0]?.estadoVisto).toBe("Aprobado");
  });
  it("exporta e importa sin duplicar", () => {
    reiniciarMemoria();
    seguimiento.agregar(p, "Radicado");
    const texto = seguimiento.exportar();
    seguimiento.quitar(ID);
    expect(seguimiento.importar(texto)).toBe(1);
    expect(seguimiento.importar(texto)).toBe(0);
    expect(() => seguimiento.importar("no es json")).toThrow(/JSON/);
    expect(() => seguimiento.importar('{"otra":1}')).toThrow(/lista de seguimiento/);
  });
});

describe("imagen al compartir el enlace (Open Graph)", () => {
  const html = readFileSync(resolve(__dirname, "../../index.html"), "utf8");
  const imagen = resolve(__dirname, "../../public", MARCA.imagenSocial.ruta.slice(1));

  it("la URL pública no lleva barra final y la imagen se pide con ruta absoluta del sitio", () => {
    expect(MARCA.url).toMatch(/^https:\/\/[^/]+$/);
    expect(MARCA.imagenSocial.ruta).toMatch(/^\/[^/]/);
  });
  it("index.html declara las etiquetas Open Graph y Twitter con la imagen, su tamaño y su texto alternativo", () => {
    for (const etiqueta of [
      'property="og:type"',
      'property="og:site_name"',
      'property="og:image" content="%MARCA_URL%%MARCA_IMAGEN%"',
      'property="og:image:width"',
      'property="og:image:height"',
      'property="og:image:alt"',
      'name="twitter:card" content="summary_large_image"',
      'name="twitter:image" content="%MARCA_URL%%MARCA_IMAGEN%"',
    ]) {
      expect(html, etiqueta).toContain(etiqueta);
    }
    // Una sola página sirve todas las rutas: una URL fija en la cabecera haría que cualquier enlace compartido apuntara a ella.
    expect(html).not.toContain("og:url");
    expect(html).not.toContain('rel="canonical"');
  });
  it("el archivo existe, es un PNG de las dimensiones declaradas y pesa menos de 300 KB", () => {
    const b = readFileSync(imagen);
    expect(b.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(b.readUInt32BE(16)).toBe(MARCA.imagenSocial.ancho);
    expect(b.readUInt32BE(20)).toBe(MARCA.imagenSocial.alto);
    expect(b.length).toBeLessThan(300 * 1024);
  });
});
