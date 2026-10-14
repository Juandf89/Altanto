"""Descarga HTTP respetuosa: User-Agent propio, robots.txt, pausa entre solicitudes y
reintentos con espera exponencial ante 429/502/503/504 (RF-ING-05, RF-ING-09)."""

from __future__ import annotations

import logging
import time
import urllib.robotparser
from urllib.parse import urlparse

import requests

logger = logging.getLogger(__name__)

ESTADOS_REINTENTABLES = {429, 502, 503, 504}


class FuenteNoDisponible(Exception):
    """El portal no respondió bien tras los reintentos, o robots.txt lo impide."""


class NoEncontrado(FuenteNoDisponible):
    """El portal respondió 404."""


class Fetcher:
    def __init__(
        self,
        user_agent: str,
        delay_seg: float = 2.0,
        timeout_seg: int = 20,
        reintentos: int = 3,
        respetar_robots: bool = True,
        session: requests.Session | None = None,
        sleep=time.sleep,
        reloj=time.monotonic,
    ) -> None:
        self.user_agent = user_agent
        self.delay_seg = delay_seg
        self.timeout_seg = timeout_seg
        self.reintentos = reintentos
        self.respetar_robots = respetar_robots
        self.session = session or requests.Session()
        self.session.headers["User-Agent"] = user_agent
        self._sleep = sleep
        self._reloj = reloj
        self._ultimo = 0.0
        self._robots: dict[str, urllib.robotparser.RobotFileParser] = {}

    # --- robots.txt ---
    def _robots_de(self, url: str) -> urllib.robotparser.RobotFileParser:
        p = urlparse(url)
        base = f"{p.scheme}://{p.netloc}"
        if base in self._robots:
            return self._robots[base]
        rp = urllib.robotparser.RobotFileParser()
        try:
            resp = self.session.get(f"{base}/robots.txt", timeout=self.timeout_seg)
        except requests.RequestException as exc:
            raise FuenteNoDisponible(f"No se pudo leer robots.txt de {base}: {exc}") from exc
        if resp.status_code in (401, 403):
            rp.disallow_all = True
        elif resp.status_code >= 500:
            raise FuenteNoDisponible(f"robots.txt de {base} respondió {resp.status_code}")
        elif resp.status_code >= 400:
            rp.allow_all = True
        else:
            rp.parse(resp.text.splitlines())
        self._robots[base] = rp
        return rp

    def permitido(self, url: str) -> bool:
        if not self.respetar_robots:
            return True
        return self._robots_de(url).can_fetch(self.user_agent, url)

    # --- descarga ---
    def _esperar(self) -> None:
        falta = self.delay_seg - (self._reloj() - self._ultimo)
        if falta > 0:
            self._sleep(falta)
        self._ultimo = self._reloj()

    def get(self, url: str, *, binario: bool = False, max_bytes: int | None = None):
        if not self.permitido(url):
            raise FuenteNoDisponible(f"robots.txt no permite descargar {url}")
        ultimo_error: Exception | None = None
        for intento in range(self.reintentos + 1):
            self._esperar()
            try:
                resp = self.session.get(url, timeout=self.timeout_seg, stream=binario)
            except (requests.Timeout, requests.ConnectionError) as exc:
                ultimo_error = exc
            else:
                if resp.status_code == 404:
                    raise NoEncontrado(f"404 en {url}")
                if resp.status_code in ESTADOS_REINTENTABLES:
                    ultimo_error = FuenteNoDisponible(f"HTTP {resp.status_code} en {url}")
                elif resp.status_code >= 400:
                    raise FuenteNoDisponible(f"HTTP {resp.status_code} en {url}")
                else:
                    return self._contenido(resp, binario, max_bytes)
            if intento < self.reintentos:
                espera = self.delay_seg * (2**intento)
                logger.warning("Reintento %s/%s para %s en %.1fs", intento + 1, self.reintentos, url, espera)
                self._sleep(espera)
        raise FuenteNoDisponible(f"Sin respuesta útil de {url}: {ultimo_error}")

    @staticmethod
    def _contenido(resp: requests.Response, binario: bool, max_bytes: int | None):
        if binario:
            partes, total = [], 0
            for trozo in resp.iter_content(65536):
                total += len(trozo)
                if max_bytes and total > max_bytes:
                    resp.close()
                    raise FuenteNoDisponible(f"El archivo supera {max_bytes} bytes")
                partes.append(trozo)
            return b"".join(partes)
        if "charset" not in resp.headers.get("content-type", "").lower():
            resp.encoding = resp.apparent_encoding
        return resp.text
