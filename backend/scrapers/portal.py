"""Scraper genérico guiado por YAML. Cada portal (Senado, Cámara) es una configuración."""

from __future__ import annotations

import logging
import re
from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import quote, urljoin

import yaml
from bs4 import BeautifulSoup, Tag

from scrapers.fetcher import Fetcher, NoEncontrado
from scrapers.modelos import (
    RegistroDocumento,
    RegistroHito,
    RegistroProyecto,
    RegistroSesion,
    RegistroVotacion,
    parse_entero,
    parse_fecha,
    parse_fecha_hora,
)
from scrapers.validators import validar_pagina_listado

logger = logging.getLogger(__name__)


def extraer(nodo: Tag | BeautifulSoup, selectores: list[str] | str | None) -> str | None:
    """Primer valor no vacío entre selectores de respaldo. 'css@atributo' lee un atributo;
    '@atributo' lee el atributo del propio nodo."""
    if not selectores:
        return None
    if isinstance(selectores, str):
        selectores = [selectores]
    for sel in selectores:
        css, _, attr = sel.partition("@")
        css = css.strip()
        el = nodo.select_one(css) if css else nodo
        if el is None:
            continue
        valor = el.get(attr) if attr else el.get_text(" ", strip=True)
        if isinstance(valor, list):
            valor = " ".join(valor)
        if valor and str(valor).strip():
            return " ".join(str(valor).split())
    return None


def seleccionar(nodo: Tag | BeautifulSoup, selectores: list[str] | str | None) -> list[Tag]:
    """Nodos del primer selector de respaldo que encuentre algo."""
    if not selectores:
        return []
    if isinstance(selectores, str):
        selectores = [selectores]
    for sel in selectores:
        encontrados = nodo.select(sel)
        if encontrados:
            return encontrados
    return []


@dataclass
class PaginaListado:
    pagina: int
    registros: list[RegistroProyecto]
    items_encontrados: int
    problemas: list[str] = field(default_factory=list)


class Fuente:
    def __init__(self, cfg: dict, fetcher: Fetcher) -> None:
        self.cfg = cfg
        self.fetcher = fetcher
        self.nombre: str = cfg["fuente"]
        self.camara: str = cfg["camara"]
        self.verificado: bool = bool(cfg.get("verificado", False))
        self.base_url: str = cfg["base_url"]
        self._estados = [(re.compile(e["patron"], re.I), e["codigo"]) for e in cfg.get("estados", [])]
        self._cerrados = set(cfg.get("estados_cerrados", []))

    # ------------------------------------------------------------------ utilidades
    def _url(self, ruta: str) -> str:
        return urljoin(self.base_url, ruta)

    def codigo_estado(self, estado: str | None) -> str | None:
        if not estado:
            return None
        for patron, codigo in self._estados:
            if patron.search(estado):
                return codigo
        return None

    # ------------------------------------------------------------------ listado
    def parsear_listado(self, html: str, pagina: int) -> PaginaListado:
        cfg = self.cfg["listado"]
        soup = BeautifulSoup(html, "lxml")
        items = seleccionar(soup, cfg["item"])
        registros: list[RegistroProyecto] = []
        for item in items:
            reg = self._registro_de_listado(item, cfg["campos"])
            if reg is not None:
                registros.append(reg)
        problemas = validar_pagina_listado(len(items), len(registros), pagina == cfg.get("pagina_inicial", 1))
        return PaginaListado(pagina, registros, len(items), problemas)

    def _registro_de_listado(self, item: Tag, campos: dict) -> RegistroProyecto | None:
        numero = extraer(item, campos.get("numero"))
        titulo = extraer(item, campos.get("titulo"))
        if not numero or not titulo:
            return None
        estado = extraer(item, campos.get("estado"))
        href = extraer(item, campos.get("url_detalle"))
        tipo = extraer(item, campos.get("tipo"))
        codigo = self.codigo_estado(estado)
        try:
            return RegistroProyecto(
                camara=self.camara,
                numero=numero,
                tipo_proyecto="acto_legislativo" if tipo and "acto" in tipo.lower() else "proyecto_de_ley",
                titulo=titulo,
                autores=[
                    a for a in (n.get_text(" ", strip=True) for n in seleccionar(item, campos.get("autores"))) if a
                ],
                comision=extraer(item, campos.get("comision")),
                estado=estado,
                estado_codigo=codigo,
                legislatura=extraer(item, campos.get("legislatura")),
                fecha_radicacion=parse_fecha(extraer(item, campos.get("fecha_radicacion"))),
                en_tramite=codigo not in self._cerrados,
                url_detalle=self._url(href) if href else None,
                url_fuente=self._url(href) if href else None,
            )
        except ValueError:
            return None

    def listar(self, max_paginas: int | None = None) -> Iterator[PaginaListado]:
        cfg = self.cfg["listado"]
        pagina = cfg.get("pagina_inicial", 1)
        tope = max_paginas or cfg.get("max_paginas", 500)
        for _ in range(tope):
            url = self._url(cfg["url"].format(pagina=pagina))
            try:
                html = self.fetcher.get(url)
            except NoEncontrado:
                return
            resultado = self.parsear_listado(html, pagina)
            yield resultado
            if resultado.items_encontrados == 0:
                return
            pagina += 1

    # ------------------------------------------------------------------ detalle
    def parsear_detalle(self, html: str, base: RegistroProyecto) -> RegistroProyecto:
        cfg = self.cfg.get("detalle", {})
        soup = BeautifulSoup(html, "lxml")
        datos = base.model_copy(deep=True)

        for campo in ("titulo", "estado", "comision", "legislatura"):
            valor = extraer(soup, cfg.get("campos", {}).get(campo))
            if valor:
                setattr(datos, campo, valor)
        fecha = parse_fecha(extraer(soup, cfg.get("campos", {}).get("fecha_radicacion")))
        if fecha:
            datos.fecha_radicacion = fecha
        autores = [n.get_text(" ", strip=True) for n in seleccionar(soup, cfg.get("autores"))]
        if autores:
            datos.autores = [a for a in autores if a]
        datos.estado_codigo = self.codigo_estado(datos.estado)
        datos.en_tramite = datos.estado_codigo not in self._cerrados

        h = cfg.get("hitos", {})
        datos.hitos = [
            RegistroHito(
                tipo=extraer(n, h.get("tipo")),
                fecha=parse_fecha(extraer(n, h.get("fecha"))),
                instancia=extraer(n, h.get("instancia")),
                descripcion=desc,
                fuente_url=datos.url_fuente,
            )
            for n in seleccionar(soup, h.get("item"))
            if (desc := extraer(n, h.get("descripcion")))
        ]
        v = cfg.get("votaciones", {})
        datos.votaciones = [
            RegistroVotacion(
                instancia=extraer(n, v.get("instancia")),
                fecha=parse_fecha(extraer(n, v.get("fecha"))),
                a_favor=parse_entero(extraer(n, v.get("a_favor"))),
                en_contra=parse_entero(extraer(n, v.get("en_contra"))),
                abstenciones=parse_entero(extraer(n, v.get("abstenciones"))),
                resultado=extraer(n, v.get("resultado")),
                fuente_url=datos.url_fuente,
            )
            for n in seleccionar(soup, v.get("item"))
        ]
        d = cfg.get("documentos", {})
        docs = []
        for n in seleccionar(soup, d.get("item")):
            href = extraer(n, d.get("url"))
            if href:
                docs.append(
                    RegistroDocumento(
                        url=self._url(href), tipo=extraer(n, d.get("tipo")), titulo=extraer(n, d.get("titulo"))
                    )
                )
        datos.documentos = docs
        return datos

    def detalle(self, base: RegistroProyecto) -> RegistroProyecto:
        if not base.url_detalle:
            return base
        return self.parsear_detalle(self.fetcher.get(base.url_detalle), base)

    # ------------------------------------------------------------------ captura bajo demanda
    def capturar(self, numero: str, tipo_proyecto: str = "proyecto_de_ley") -> RegistroProyecto | None:
        """Extrae un proyecto por su número. Devuelve None si el portal responde 404."""
        cfg = self.cfg.get("captura")
        if not cfg:
            raise NotImplementedError(f"La fuente {self.nombre} no define 'captura' en su YAML.")
        url = self._url(cfg["url"].format(numero=quote(numero, safe="")))
        try:
            html = self.fetcher.get(url)
        except NoEncontrado:
            return None
        base = RegistroProyecto(
            camara=self.camara,
            numero=numero,
            tipo_proyecto=tipo_proyecto,
            titulo="(sin título)",
            url_fuente=url,
            url_detalle=url,
        )
        datos = self.parsear_detalle(html, base)
        if datos.titulo == "(sin título)":
            return None  # la página existe pero no tiene el contenido esperado
        return datos

    # ------------------------------------------------------------------ agenda
    def parsear_agenda(self, html: str) -> list[RegistroSesion]:
        cfg = self.cfg.get("agenda")
        if not cfg:
            return []
        soup = BeautifulSoup(html, "lxml")
        sesiones = []
        for n in seleccionar(soup, cfg["item"]):
            fecha_hora = parse_fecha_hora(extraer(n, cfg.get("fecha_hora")))
            if fecha_hora is None:
                continue
            href = extraer(n, cfg.get("orden_del_dia_url"))
            proyectos = extraer(n, cfg.get("proyectos"))
            sesiones.append(
                RegistroSesion(
                    camara=self.camara,
                    tipo=extraer(n, cfg.get("tipo")),
                    comision=extraer(n, cfg.get("comision")),
                    fecha_hora=fecha_hora,
                    lugar=extraer(n, cfg.get("lugar")),
                    orden_del_dia_url=self._url(href) if href else None,
                    proyectos_numeros=[p.strip() for p in re.split(r"[;,]", proyectos or "") if p.strip()],
                )
            )
        return sesiones

    def agenda(self) -> list[RegistroSesion]:
        cfg = self.cfg.get("agenda")
        if not cfg:
            return []
        return self.parsear_agenda(self.fetcher.get(self._url(cfg["url"])))


def cargar_config(ruta: Path) -> dict:
    with ruta.open(encoding="utf-8") as f:
        return yaml.safe_load(f)
