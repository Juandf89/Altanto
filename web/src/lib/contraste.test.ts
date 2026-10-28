import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Lee los tokens de color de index.css (bloque @theme) y comprueba los pares texto/fondo de la paleta (WCAG 2.1 AA). */
const css = readFileSync("src/index.css", "utf8"); // vitest corre desde web/;
const token = (nombre: string): string => {
  const m = css.match(new RegExp(`--color-${nombre}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`Falta el token --color-${nombre}`);
  return m[1]!;
};

function luminancia(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function razon(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

const BLANCO = "#ffffff";
// [primer plano, fondo, mínimo]: 4,5 para texto; 3 para bordes y anillo de foco (WCAG 1.4.3 y 1.4.11)
const TEXTO: [string, string, number][] = [
  ["tinta", "papel", 4.5],
  ["tinta", "hoja", 4.5],
  ["tinta-suave", "papel", 4.5],
  ["tinta-suave", "hoja", 4.5],
  ["tinta-suave", "marca-fondo", 4.5],
  ["tinta", "marca-fondo", 4.5],
  ["marca", "hoja", 4.5],
  ["marca", "papel", 4.5],
  ["marca", "marca-fondo", 4.5],
  ["senado", "senado-fondo", 4.5],
  ["camara", "camara-fondo", 4.5],
  ["camara", "hoja", 4.5],
  ["senado", "hoja", 4.5],
  ["alerta", "alerta-fondo", 4.5],
  ["alerta", "hoja", 4.5],
  ["tramite", "tramite-fondo", 4.5],
  ["tinta", "acento", 4.5],
  ["tramite", "papel", 3],
  ["tramite", "hoja", 3],
  ["tramite", "marca-fondo", 3],
  ["regla-fuerte", "hoja", 3],
  ["regla-fuerte", "papel", 3],
  ["acento", "marca", 3],
];

describe("paleta de Altanto", () => {
  for (const [fg, bg, min] of TEXTO) {
    it(`${fg} sobre ${bg} ≥ ${min}:1`, () => {
      expect(razon(token(fg), token(bg))).toBeGreaterThanOrEqual(min);
    });
  }
  it("texto blanco sobre marca y sobre marca-hover (botón primario) ≥ 4,5:1", () => {
    expect(razon(BLANCO, token("marca"))).toBeGreaterThanOrEqual(4.5);
    expect(razon(BLANCO, token("marca-hover"))).toBeGreaterThanOrEqual(4.5);
  });
  it("texto blanco sobre el color de cada cámara (sello del número) ≥ 4,5:1", () => {
    expect(razon(BLANCO, token("senado"))).toBeGreaterThanOrEqual(4.5);
    expect(razon(BLANCO, token("camara"))).toBeGreaterThanOrEqual(4.5);
  });
});
