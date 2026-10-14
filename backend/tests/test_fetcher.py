import pytest
import requests

from scrapers.fetcher import Fetcher, FuenteNoDisponible, NoEncontrado


class Resp:
    def __init__(self, status=200, text="ok", content=b"", headers=None):
        self.status_code, self.text, self._c = status, text, content
        self.headers = headers or {"content-type": "text/html; charset=utf-8"}
        self.encoding = "utf-8"
        self.apparent_encoding = "utf-8"

    def iter_content(self, n):
        yield self._c

    def close(self):
        pass


class Sesion:
    def __init__(self, respuestas):
        self.respuestas = list(respuestas)
        self.headers = {}
        self.llamadas = []

    def get(self, url, **kw):
        self.llamadas.append(url)
        if url.endswith("/robots.txt"):
            return Resp(404)
        r = self.respuestas.pop(0)
        if isinstance(r, Exception):
            raise r
        return r


def crear(respuestas, **kw):
    esperas = []
    f = Fetcher(
        "Bot/1.0", delay_seg=1, reintentos=3, session=Sesion(respuestas), sleep=esperas.append, reloj=lambda: 0.0, **kw
    )
    return f, esperas


def test_reintenta_ante_503_y_luego_responde():
    f, esperas = crear([Resp(503), Resp(503), Resp(200, "listo")])
    assert f.get("https://x.test/a") == "listo"
    assert 2.0 in esperas and 1.0 in esperas  # espera exponencial: 1 s, 2 s


def test_agota_reintentos():
    f, _ = crear([Resp(503)] * 4)
    with pytest.raises(FuenteNoDisponible):
        f.get("https://x.test/a")


def test_reintenta_ante_timeout():
    f, _ = crear([requests.Timeout(), Resp(200, "ok")])
    assert f.get("https://x.test/a") == "ok"


def test_404_no_reintenta():
    f, _ = crear([Resp(404)])
    with pytest.raises(NoEncontrado):
        f.get("https://x.test/a")
    assert len(f.session.llamadas) == 2  # robots.txt + la página


def test_respeta_robots_txt():
    class SesionRobots(Sesion):
        def get(self, url, **kw):
            if url.endswith("/robots.txt"):
                return Resp(200, "User-agent: *\nDisallow: /privado\n")
            return super().get(url, **kw)

    f = Fetcher("Bot/1.0", delay_seg=0, session=SesionRobots([Resp(200, "ok")]), sleep=lambda s: None)
    assert f.get("https://x.test/publico") == "ok"
    with pytest.raises(FuenteNoDisponible, match="robots"):
        f.get("https://x.test/privado/x")


def test_robots_con_error_de_servidor_detiene():
    class S(Sesion):
        def get(self, url, **kw):
            return Resp(500)

    f = Fetcher("Bot/1.0", delay_seg=0, session=S([]), sleep=lambda s: None)
    with pytest.raises(FuenteNoDisponible):
        f.get("https://x.test/a")


def test_tope_de_bytes_en_binarios():
    f, _ = crear([Resp(200, content=b"x" * 100)])
    with pytest.raises(FuenteNoDisponible, match="supera"):
        f.get("https://x.test/a.pdf", binario=True, max_bytes=10)
