"""Genera web/public/og-image.png: la imagen que se ve al compartir el enlace de la beta (Open Graph, 1200x630).

Usa la identidad de web/src/lib/marca.ts y del bloque @theme de web/src/index.css (azul de marca, travesaño ámbar,
Literata para el nombre y Atkinson Hyperlegible Next para el resto). Las fuentes salen de los paquetes @fontsource de
web/node_modules (vienen en WOFF2: se convierten a TTF en una carpeta temporal porque Pillow no lee WOFF2).

Requisitos (solo para regenerar la imagen, no para correr la app):  pip install pillow fonttools brotli
Uso:  python herramientas/generar_og_image.py
Luego:  node herramientas/copiar_web.mjs   (la imagen se copia a servidor/public con la web)
"""

import os
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

RAIZ = Path(__file__).resolve().parent.parent
FUENTES = RAIZ / "web" / "node_modules"
SALIDA = RAIZ / "web" / "public" / "og-image.png"

# Texto y colores: los mismos que marca.ts y el @theme de index.css.
NOMBRE = "Altanto"
LEMA = "Seguimiento legislativo de Colombia"
DESCRIPCION = ["Proyectos de ley y de acto legislativo", "del Senado y la Cámara de Representantes"]
MARCA = (0x12, 0x3B, 0x5E)
ACENTO = (0xE9, 0xA9, 0x3A)
BLANCO = (0xFF, 0xFF, 0xFF)
SUAVE = (0xC9, 0xD8, 0xE6)  # texto secundario sobre el azul (contraste > 7:1)

ANCHO, ALTO, ESCALA = 1200, 630, 2  # se dibuja al doble y se reduce: bordes suaves


def ttf(ruta_woff2: Path, destino: Path, peso: int | None = None) -> str:
    f = TTFont(str(ruta_woff2))
    f.flavor = None
    if peso is not None:
        f = instancer.instantiateVariableFont(f, {"wght": peso})
    f.save(str(destino))
    return str(destino)


def fuentes(tmp: Path) -> dict:
    return {
        "nombre": ttf(FUENTES / "@fontsource-variable/literata/files/literata-latin-wght-normal.woff2", tmp / "literata600.ttf", 600),
        "texto": ttf(FUENTES / "@fontsource/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-400-normal.woff2", tmp / "atkinson400.ttf"),
        "negrita": ttf(FUENTES / "@fontsource/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-700-normal.woff2", tmp / "atkinson700.ttf"),
    }


def monograma(d: ImageDraw.ImageDraw, x: float, y: float, lado: float) -> None:
    """La «A» de trazo grueso con travesaño ámbar de favicon.svg (viewBox de 32), sin el cuadrado de fondo."""
    k = lado / 32
    mitad = 3.4 / 2
    p0, p1, p2 = (8.0, 25.5), (16.0, 7.0), (24.0, 25.5)

    def desfase(a, b, signo):
        dx, dy = b[0] - a[0], b[1] - a[1]
        n = (dx * dx + dy * dy) ** 0.5
        nx, ny = -dy / n * mitad * signo, dx / n * mitad * signo
        return (a[0] + nx, a[1] + ny), (b[0] + nx, b[1] + ny)

    def cruce(r1, r2):
        (x1, y1), (x2, y2), (x3, y3), (x4, y4) = r1[0], r1[1], r2[0], r2[1]
        den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
        t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den
        return (x1 + t * (x2 - x1), y1 + t * (y2 - y1))

    # Esquinas del chevron con unión en punta (miter) y extremos rectos, como stroke-linejoin="miter" y linecap="butt".
    izq_a, izq_b = desfase(p0, p1, +1), desfase(p0, p1, -1)  # dos bordes del tramo izquierdo
    der_a, der_b = desfase(p1, p2, +1), desfase(p1, p2, -1)
    # el borde exterior es el que queda a la izquierda del primer tramo y a la derecha del segundo
    ext_izq, int_izq = (izq_a, izq_b) if izq_a[0] < izq_b[0] else (izq_b, izq_a)
    ext_der, int_der = (der_a, der_b) if der_a[0] > der_b[0] else (der_b, der_a)
    apice_ext = cruce(ext_izq, ext_der)
    apice_int = cruce(int_izq, int_der)
    poligono = [ext_izq[0], apice_ext, ext_der[1], int_der[1], apice_int, int_izq[0]]
    d.polygon([(x + px * k, y + py * k) for px, py in poligono], fill=BLANCO)
    d.rectangle([x + 11 * k, y + 19 * k, x + 21 * k, y + 22 * k], fill=ACENTO)


def texto_ajustado(d, texto, ruta_fuente, tam, ancho_max):
    while tam > 12:
        f = ImageFont.truetype(ruta_fuente, tam)
        if d.textlength(texto, font=f) <= ancho_max:
            return f
        tam -= 2
    return ImageFont.truetype(ruta_fuente, 12)


def main() -> int:
    with tempfile.TemporaryDirectory() as t:
        ruta = fuentes(Path(t))
        W, H = ANCHO * ESCALA, ALTO * ESCALA
        img = Image.new("RGB", (W, H), MARCA)
        d = ImageDraw.Draw(img)
        s = ESCALA

        # Franja ámbar en el borde inferior: eco del travesaño del monograma.
        d.rectangle([0, H - 14 * s, W, H], fill=ACENTO)

        # Monograma grande a la izquierda.
        lado = 250 * s
        monograma(d, 84 * s, (ALTO - 14) / 2 * s - lado / 2, lado)

        # Bloque de texto.
        x = 400 * s
        f_nombre = ImageFont.truetype(ruta["nombre"], 132 * s)
        d.text((x, 150 * s), NOMBRE, font=f_nombre, fill=BLANCO)

        # Sello «Beta» a la derecha del nombre.
        f_beta = ImageFont.truetype(ruta["negrita"], 26 * s)
        w_nombre = d.textlength(NOMBRE, font=f_nombre)
        bx, by = x + w_nombre + 28 * s, 190 * s
        w_beta = d.textlength("BETA", font=f_beta)
        d.rounded_rectangle([bx, by, bx + w_beta + 36 * s, by + 46 * s], radius=10 * s, outline=ACENTO, width=3 * s)
        d.text((bx + 18 * s, by + 5 * s), "BETA", font=f_beta, fill=ACENTO)

        # Lema.
        f_lema = texto_ajustado(d, LEMA, ruta["negrita"], 46 * s, (1200 - 80 - 400) * s)
        d.text((x, 322 * s), LEMA, font=f_lema, fill=BLANCO)

        # Descripción en dos líneas.
        f_desc = ImageFont.truetype(ruta["texto"], 30 * s)
        for i, linea in enumerate(DESCRIPCION):
            d.text((x, (402 + i * 44) * s), linea, font=f_desc, fill=SUAVE)

        img = img.resize((ANCHO, ALTO), Image.LANCZOS)
        # Paleta adaptativa: la imagen es plana, así que pesa unos 30-60 KB (WhatsApp recorta las que pasan de ~300 KB).
        img = img.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        SALIDA.parent.mkdir(parents=True, exist_ok=True)
        img.save(SALIDA, optimize=True)
    print(f"Listo: {SALIDA.relative_to(RAIZ)} ({SALIDA.stat().st_size / 1024:.0f} KB, {ANCHO}x{ALTO})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
