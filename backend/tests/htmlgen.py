"""HTML sintético con la estructura que asumen los YAML placeholder de scrapers/config.
NO es HTML real de los portales: se reemplaza con la evidencia de OL-102."""

from __future__ import annotations

from scrapers.fetcher import NoEncontrado

BASE = "https://www.senado.gov.co"


def item_listado(
    numero,
    titulo,
    estado="Radicado",
    comision="Comisión Séptima",
    tipo="Proyecto de ley",
    fecha="14 de octubre de 2026",
    autores=("H.S. Ana Pérez",),
    href=None,
):
    href = href or f"/proyectos-de-ley/{numero.split()[0].replace('/', '-')}"
    autores_html = "".join(f'<span class="autor">{a}</span>' for a in autores)
    return f"""
<div class="proyecto-item">
  <a class="detalle" href="{href}"><h3 class="titulo">{titulo}</h3></a>
  <span class="numero">{numero}</span><span class="tipo">{tipo}</span>
  <span class="estado">{estado}</span><span class="comision">{comision}</span>
  <span class="legislatura">2026-2027</span><span class="fecha">{fecha}</span>{autores_html}
</div>"""


def pagina_listado(*items):
    return f"<html><body>{''.join(items)}</body></html>"


def detalle(
    titulo, estado, comision="Comisión Séptima", hitos=(), votaciones=(), documentos=(), autores=("H.S. Ana Pérez",)
):
    hitos_html = "".join(
        f'<li><span class="hito-tipo">{t}</span><span class="hito-fecha">{f}</span>'
        f'<span class="hito-desc">{d}</span></li>'
        for t, f, d in hitos
    )
    vot_html = "".join(
        f'<tr><td class="instancia">{i}</td><td class="fecha">{f}</td><td class="favor">{a}</td>'
        f'<td class="contra">{c}</td><td class="abstencion">{ab}</td><td class="resultado">{r}</td></tr>'
        for i, f, a, c, ab, r in votaciones
    )
    docs_html = "".join(f'<li><a href="{u}">{t}</a><span class="doc-tipo">{tp}</span></li>' for u, t, tp in documentos)
    aut_html = "".join(f"<li>{a}</li>" for a in autores)
    return f"""<html><body>
<h1 class="titulo">{titulo}</h1><div class="estado-actual">{estado}</div>
<div class="comision-actual">{comision}</div><div class="legislatura">2026-2027</div>
<div class="fecha-radicacion">14/10/2026</div>
<ul class="autores">{aut_html}</ul><ul class="tramite">{hitos_html}</ul>
<table class="votaciones"><tbody>{vot_html}</tbody></table><ul class="documentos">{docs_html}</ul>
</body></html>"""


def agenda(*sesiones):
    cuerpo = "".join(
        f'<div class="sesion"><span class="sesion-tipo">{t}</span><span class="sesion-comision">{c}</span>'
        f'<span class="sesion-fecha">{f}</span><span class="sesion-lugar">{l}</span>'
        f'<a class="orden-dia" href="{u}">Orden del día</a><span class="sesion-proyectos">{p}</span></div>'
        for t, c, f, l, u, p in sesiones
    )
    return f"<html><body>{cuerpo}</body></html>"


class FetcherFalso:
    """Sustituto de Fetcher: devuelve HTML por URL exacta; 404 si no está."""

    def __init__(self, paginas: dict[str, str | Exception]):
        self.paginas = paginas
        self.pedidas: list[str] = []

    def get(self, url, *, binario=False, max_bytes=None):
        self.pedidas.append(url)
        if url not in self.paginas:
            raise NoEncontrado(f"404 en {url}")
        valor = self.paginas[url]
        if isinstance(valor, Exception):
            raise valor
        return valor
