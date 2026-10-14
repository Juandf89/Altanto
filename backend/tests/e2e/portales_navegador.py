"""Sitios falsos con JavaScript para probar scripts/ol102_capturar.py con un navegador real.

NO son los portales reales: imitan solo la *mecánica* descrita en OL-102 (tabla que se llena por POST a
/wp-admin/admin-ajax.php con un nonce incrustado, paginación por botones, formularios que consultan por fetch).
Sirven para verificar que el grabador captura el contrato, enmascara tokens y respeta los topes.
"""

from __future__ import annotations

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from tests.e2e.portal_falso import pdf_con_texto

NONCE = "abc123def456ghi789"
PROYECTOS = [(f"{i:03d}/2026C", f"Por medio de la cual se regula el tema {i}") for i in range(1, 6)]
POR_PAGINA = 2

PAGINA_CAMARA = """<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Proyectos de ley</title>
</head><body>
<input id="filter" type="text"><table id="documentTable"><thead><tr><th>Número</th><th>Título</th></tr></thead>
<tbody></tbody></table><div id="paginas"></div>
<script>
var ol = {ajax_url: "/wp-admin/admin-ajax.php", nonce: "%(nonce)s"};
function cargar(pagina, q) {
  var cuerpo = new URLSearchParams({action: "get_proyectos_ley_page", nonce: ol.nonce, page: pagina,
                                    per_page: %(por_pagina)d, q: q || ""});
  fetch(ol.ajax_url, {method: "POST", headers: {"Content-Type": "application/x-www-form-urlencoded"}, body: cuerpo})
    .then(function (r) { return r.json(); })
    .then(function (j) {
      var tb = document.querySelector("#documentTable tbody"); tb.innerHTML = "";
      j.data.rows.forEach(function (f) {
        var tr = document.createElement("tr");
        tr.innerHTML = "<td>" + f.numero + "</td><td><a href='" + f.url + "'>" + f.titulo + "</a></td>";
        tb.appendChild(tr);
      });
      var p = document.getElementById("paginas"); p.innerHTML = "";
      for (var n = 1; n <= j.data.total_paginas; n++) {
        var b = document.createElement("button"); b.className = "pagina-num"; b.setAttribute("data-pagina", n);
        b.textContent = n; b.onclick = (function (m) { return function () { cargar(m, q); }; })(n); p.appendChild(b);
      }
    });
}
document.getElementById("filter").addEventListener("keydown", function (e) {
  if (e.key === "Enter") { cargar(1, this.value); }
});
cargar(1, "");
</script></body></html>
""" % {
    "nonce": NONCE,
    "por_pagina": POR_PAGINA,
}

PAGINA_SENADO = """<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Leyes</title></head><body>
<form id="buscar_proyecto"><input name="numero" type="text"><input type="hidden" name="_token" value="%(nonce)s">
<button type="submit">Buscar</button></form>
<form id="buscar_tema"><input name="tema" type="text"><button type="submit">Buscar</button></form>
<pre id="salida"></pre>
<script>
document.querySelectorAll("form").forEach(function (f) {
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    fetch("/api/leyes/buscar", {method: "POST", body: new FormData(f)})
      .then(function (r) { return r.json(); })
      .then(function (j) { document.getElementById("salida").textContent = JSON.stringify(j); });
  });
});
</script></body></html>
""" % {"nonce": NONCE}


class SitiosFalsos:
    """Un único servidor que hace de Cámara (WordPress) y de leyes.senado en el mismo host:puerto."""

    def __init__(self, robots: str = "User-agent: *\nDisallow: /privado/\n") -> None:
        self.robots = robots
        self.solicitudes: list[tuple[str, str, str]] = []  # (método, ruta, user-agent)
        self.cuerpos_post: list[str] = []
        self.url = ""
        self._servidor: ThreadingHTTPServer | None = None

    def start(self) -> SitiosFalsos:
        sitio = self

        class Manejador(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):  # noqa: N802
                sitio._atender(self, "GET")

            def do_POST(self):  # noqa: N802
                sitio._atender(self, "POST")

        self._servidor = ThreadingHTTPServer(("127.0.0.1", 0), Manejador)
        self.url = f"http://127.0.0.1:{self._servidor.server_address[1]}"
        threading.Thread(target=self._servidor.serve_forever, daemon=True).start()
        return self

    def stop(self) -> None:
        if self._servidor:
            self._servidor.shutdown()
            self._servidor.server_close()

    def pedidas(self, metodo: str, fragmento: str) -> int:
        return sum(1 for m, r, _ in self.solicitudes if m == metodo and fragmento in r)

    def _enviar(self, req, codigo: int, cuerpo, tipo: str = "text/html; charset=utf-8") -> None:
        datos = cuerpo.encode() if isinstance(cuerpo, str) else cuerpo
        req.send_response(codigo)
        req.send_header("Content-Type", tipo)
        req.send_header("Content-Length", str(len(datos)))
        req.end_headers()
        req.wfile.write(datos)

    def _atender(self, req, metodo: str) -> None:
        u = urlparse(req.path)
        self.solicitudes.append((metodo, req.path, req.headers.get("User-Agent", "")))
        cuerpo_in = ""
        if metodo == "POST":
            n = int(req.headers.get("Content-Length") or 0)
            cuerpo_in = req.rfile.read(n).decode("utf-8", "replace")
            self.cuerpos_post.append(cuerpo_in)
        if u.path == "/robots.txt":
            return self._enviar(req, 200, self.robots, "text/plain")
        if metodo == "GET" and u.path == "/proyectos-de-ley/":
            return self._enviar(req, 200, PAGINA_CAMARA)
        if metodo == "POST" and u.path == "/wp-admin/admin-ajax.php":
            campos = {k: v[0] for k, v in parse_qs(cuerpo_in, keep_blank_values=True).items()}
            pagina = max(int(campos.get("page", "1") or 1), 1)
            q = campos.get("q", "")
            lista = [p for p in PROYECTOS if q in p[0] or q.lower() in p[1].lower()]
            total = max((len(lista) + POR_PAGINA - 1) // POR_PAGINA, 1)
            filas = lista[(pagina - 1) * POR_PAGINA : pagina * POR_PAGINA]
            datos = {
                "success": True,
                "data": {
                    "rows": [
                        {"numero": n, "titulo": t, "url": f"{self.url}/proyecto/{n.replace('/', '-').lower()}/"}
                        for n, t in filas
                    ],
                    "total_paginas": total,
                },
            }
            return self._enviar(req, 200, json.dumps(datos), "application/json")
        if metodo == "GET" and u.path.startswith("/proyecto/"):
            return self._enviar(
                req,
                200,
                "<html><body><h1>Proyecto</h1><p>Estado: en trámite</p>"
                '<a href="/docs/texto.pdf">Texto radicado</a></body></html>',
            )
        if metodo == "GET" and u.path == "/docs/texto.pdf":
            return self._enviar(req, 200, pdf_con_texto("Texto de prueba"), "application/pdf")
        if metodo == "GET" and u.path == "/":
            return self._enviar(req, 200, PAGINA_SENADO)
        if metodo == "POST" and u.path == "/api/leyes/buscar":
            return self._enviar(
                req, 200, json.dumps({"data": [{"numero": "001/2026S"}], "total": 1}), "application/json"
            )
        self._enviar(req, 404, "no existe")
