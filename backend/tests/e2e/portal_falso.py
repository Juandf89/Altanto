"""Portal falso para probar el flujo completo por HTTP real (sin red externa).

NO es HTML de Senado ni de Cámara: usa la estructura sintética de tests/htmlgen.py, la misma que
asumen los YAML placeholder. Sirve para probar el *código* (fetcher, robots.txt, reintentos, ETL,
cambios, resumen, documentos, captura), no para validar selectores de los portales reales (OL-102).

Uso en pruebas:  portal = PortalFalso().start(); ...; portal.stop()
También como servidor manual:  python -m tests.e2e.portal_falso  (puerto 9100)
"""

from __future__ import annotations

import copy
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

from tests import htmlgen as h


def pdf_con_texto(texto: str) -> bytes:
    """PDF mínimo válido de una página con `texto` (solo latin-1) extraíble por pypdf."""
    flujo = f"BT /F1 12 Tf 50 750 Td ({texto}) Tj ET".encode("latin-1")
    objetos = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R "
        b"/Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n" % len(flujo) + flujo + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    salida, desplazamientos = b"%PDF-1.4\n", []
    for i, objeto in enumerate(objetos, 1):
        desplazamientos.append(len(salida))
        salida += b"%d 0 obj\n" % i + objeto + b"\nendobj\n"
    xref = len(salida)
    salida += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objetos) + 1)
    salida += b"".join(b"%010d 00000 n \n" % d for d in desplazamientos)
    salida += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objetos) + 1, xref)
    return salida


TEXTO_PDF = "Articulo 1. Objeto. La presente ley regula el teletrabajo rural y las cooperativas campesinas."

ESTADO_INICIAL = {
    "robots": "User-agent: *\nDisallow: /privado/\n",
    "robots_status": 200,
    "proyectos": [
        {
            "numero": "001/2026 Senado",
            "titulo": "Por medio de la cual se regula el teletrabajo rural",
            "estado": "Radicado",
            "comision": "Comisión Séptima",
            "pdf": True,
            "hitos": [("Radicación", "14/10/2026", "Proyecto radicado en Secretaría General")],
            "votaciones": [],
        },
        {
            "numero": "002/2026 Senado",
            "titulo": "Por la cual se reforma el régimen tributario territorial",
            "estado": "Radicado",
            "comision": "Comisión Tercera",
            "hitos": [("Radicación", "14/10/2026", "Proyecto radicado")],
            "votaciones": [],
        },
        {
            "numero": "003/2026 Senado",
            "titulo": "Por medio de la cual se fortalece la salud mental laboral",
            "estado": "Radicado",
            "comision": "Comisión Séptima",
            "hitos": [("Radicación", "13/10/2026", "Proyecto radicado")],
            "votaciones": [],
        },
    ],
    "sesiones": [
        ("comisión", "Comisión Séptima", "20 de octubre de 2026 9:00", "Salón Boyacá", "/orden/1", "001/2026 Senado")
    ],
}


def _slug(numero: str) -> str:
    return numero.split()[0].replace("/", "-")


class PortalFalso:
    def __init__(self) -> None:
        self.estado = copy.deepcopy(ESTADO_INICIAL)
        self.pdf = pdf_con_texto(TEXTO_PDF)
        self.solicitudes: list[tuple[str, str]] = []  # (user-agent, ruta con query)
        self._fallos_listado = 0
        self._servidor: ThreadingHTTPServer | None = None
        self._hilo: threading.Thread | None = None
        self.url = ""

    # ---------------------------------------------------------------- ciclo de vida
    def start(self, puerto: int = 0) -> PortalFalso:
        portal = self

        class Manejador(BaseHTTPRequestHandler):
            def log_message(self, *args):  # silencioso
                pass

            def do_GET(self):  # noqa: N802 - API de http.server
                portal._atender(self)

        self._servidor = ThreadingHTTPServer(("127.0.0.1", puerto), Manejador)
        self.url = f"http://127.0.0.1:{self._servidor.server_address[1]}"
        self._hilo = threading.Thread(target=self._servidor.serve_forever, daemon=True)
        self._hilo.start()
        return self

    def stop(self) -> None:
        if self._servidor:
            self._servidor.shutdown()
            self._servidor.server_close()

    # ---------------------------------------------------------------- control desde las pruebas
    def fallar_listado(self, n: int) -> None:
        """Las próximas `n` solicitudes del listado responden 503."""
        self._fallos_listado = n

    def proyecto(self, numero: str) -> dict:
        return next(p for p in self.estado["proyectos"] if p["numero"] == numero)

    def pedidas(self, fragmento: str) -> int:
        return sum(1 for _, ruta in self.solicitudes if fragmento in ruta)

    def agentes(self) -> set[str]:
        return {ua for ua, _ in self.solicitudes}

    # ---------------------------------------------------------------- servidor
    def _responder(self, req, codigo: int, cuerpo, tipo: str = "text/html; charset=utf-8") -> None:
        datos = cuerpo.encode() if isinstance(cuerpo, str) else cuerpo
        req.send_response(codigo)
        req.send_header("Content-Type", tipo)
        req.send_header("Content-Length", str(len(datos)))
        req.end_headers()
        req.wfile.write(datos)

    def _atender(self, req) -> None:
        u = urlparse(req.path)
        self.solicitudes.append((req.headers.get("User-Agent", ""), req.path))
        e = self.estado
        if u.path == "/robots.txt":
            return self._responder(req, e["robots_status"], e["robots"], "text/plain")
        if u.path == "/proyectos-de-ley":
            if self._fallos_listado > 0:
                self._fallos_listado -= 1
                return self._responder(req, 503, "servicio no disponible")
            pagina = int(parse_qs(u.query).get("page", ["1"])[0])
            items = [
                h.item_listado(
                    p["numero"],
                    p["titulo"],
                    estado=p["estado"],
                    comision=p["comision"],
                    href=f"/proyectos-de-ley/{_slug(p['numero'])}",
                )
                for p in (e["proyectos"] if pagina == 1 else [])
            ]
            return self._responder(req, 200, h.pagina_listado(*items))
        if u.path.startswith("/proyectos-de-ley/"):
            clave = unquote(u.path.rsplit("/", 1)[1])
            for p in e["proyectos"]:
                if clave in (_slug(p["numero"]), p["numero"]):
                    docs = (
                        [(f"{self.url}/docs/{_slug(p['numero'])}.pdf", "Texto radicado", "texto")]
                        if p.get("pdf")
                        else []
                    )
                    cuerpo = h.detalle(
                        p["titulo"],
                        p["estado"],
                        comision=p["comision"],
                        hitos=[tuple(x) for x in p["hitos"]],
                        votaciones=[tuple(x) for x in p["votaciones"]],
                        documentos=docs,
                    )
                    return self._responder(req, 200, cuerpo)
            return self._responder(req, 404, "no existe")
        if u.path == "/agenda":
            filas = [tuple(f"{self.url}{c}" if c.startswith("/orden") else c for c in s) for s in e["sesiones"]]
            return self._responder(req, 200, h.agenda(*filas))
        if u.path.startswith("/docs/"):
            return self._responder(req, 200, self.pdf, "application/pdf")
        self._responder(req, 404, "no existe")


if __name__ == "__main__":  # servidor manual para explorar a mano
    import time

    p = PortalFalso().start(9100)
    print(f"Portal falso en {p.url}  (Ctrl+C para salir)")
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        p.stop()
