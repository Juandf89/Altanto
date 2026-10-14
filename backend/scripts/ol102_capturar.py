"""OL-102 — Captura de HTML real de los portales para usarlo como fixtures de prueba.

Qué hace (todo de solo lectura, con el mismo comportamiento respetuoso del scraper):
  * respeta robots.txt, se identifica con un User-Agent propio, espera entre solicitudes y respeta un tope total;
  * si un host responde 403/429 o no responde tras reintentos, no insiste: deja de pedirle;
  * guarda cada respuesta en disco, con manifiesto (URL, bytes, SHA-256, estado) y un REPORTE.md;
  * enmascara tokens (nonce/csrf) antes de guardar: no quedan credenciales en los archivos;
  * al final empaqueta todo en un .tar.gz para adjuntarlo a la conversación.

Fases (se pueden correr por separado):
  estatico     solo `requests` (sin dependencias extra): robots.txt, páginas clave, app.js del Senado.
  camara-ajax  Playwright: abre el listado de la Cámara como un visitante, pagina y busca; graba la petición
               y la respuesta reales de admin-ajax.php (el contrato que necesita el scraper).
  senado-ajax  Playwright: envía los formularios de búsqueda de leyes.senado.gov.co vacíos y graba las
               peticiones de datos que dispara su app.js.
  todo         las tres.

Uso (desde la raíz del repositorio, en una red con acceso a los portales):
    pip install -r requirements-tools.txt && playwright install chromium     # solo para las fases con navegador
    python -m scripts.ol102_capturar estatico --contacto tu-correo@dominio.co
    python -m scripts.ol102_capturar todo --contacto tu-correo@dominio.co
    python -m scripts.ol102_capturar todo --simular        # muestra qué pediría, sin tocar la red
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import re
import sys
import tarfile
import time
from pathlib import Path
from urllib.parse import parse_qsl, urljoin, urlparse

from bs4 import BeautifulSoup

from scrapers.fetcher import Fetcher, FuenteNoDisponible, NoEncontrado

RAIZ = Path(__file__).resolve().parents[1]
USER_AGENT_BASE = "OperadorLegislativoBot/0.1"

CAMARA = "https://www.camara.gov.co"
SENADO_LEYES = "https://leyes.senado.gov.co"
SENADO_WWW = "https://www.senado.gov.co"
SECRETARIA_SENADO = "http://www.secretariasenado.gov.co"

ASSET_EXT = re.compile(r"\.(css|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot|map)(\?|$)", re.I)
_TOKEN_JS = re.compile(r"""(?i)(\w*(?:nonce|token|csrf)\w*["']?\s*[:=]\s*["'])([A-Za-z0-9_\-.]{6,})""")
_TOKEN_INPUT = re.compile(r"""(?i)(name=["']\w*(?:nonce|token|csrf)\w*["'][^>]*?value=["'])([^"']+)""")
_TOKEN_URL = re.compile(r"""(?i)([?&]\w*(?:nonce|token|csrf)\w*=)([A-Za-z0-9_\-.]+)""")
_CLAVE_SENSIBLE = re.compile(r"nonce|token|csrf|secret|key|password|clave", re.I)


class TopeAlcanzado(Exception):
    """Se llegó al máximo de solicitudes autorizado para esta ejecución."""


# ====================================================================================== funciones puras
def enmascarar_tokens(texto: str) -> str:
    """Reemplaza el valor de cualquier nonce/csrf/token (en JS, inputs ocultos o URLs) antes de guardar."""
    texto = _TOKEN_JS.sub(r"\1TOKEN_ENMASCARADO", texto)
    texto = _TOKEN_INPUT.sub(r"\1TOKEN_ENMASCARADO", texto)
    return _TOKEN_URL.sub(r"\1TOKEN_ENMASCARADO", texto)


def detectar_nonces(html: str) -> list[str]:
    """Nombres (no valores) de las claves tipo nonce/csrf que aparecen en el HTML."""
    return sorted(
        {m.group(1) for m in re.finditer(r"""(?i)(\w*(?:nonce|csrf)\w*)["']?\s*[:=]\s*["'][A-Za-z0-9_\-.]{6,}""", html)}
    )


def parsear_cuerpo(cuerpo: str | None, content_type: str = "") -> dict[str, str]:
    """Campos de una petición (urlencoded, JSON o multipart), con los valores sensibles ocultos."""
    if not cuerpo:
        return {}
    ct = (content_type or "").lower()
    campos: dict[str, str] = {}
    if "json" in ct:
        try:
            datos = json.loads(cuerpo)
            if isinstance(datos, dict):
                campos = {
                    str(k): json.dumps(v, ensure_ascii=False) if not isinstance(v, str) else v for k, v in datos.items()
                }
        except ValueError:
            campos = {"(cuerpo no JSON)": cuerpo[:80]}
    elif "multipart" in ct:
        campos = {k: v for k, v in re.findall(r'name="([^"]+)"\r?\n\r?\n(.*?)\r?\n--', cuerpo, re.S)}
    else:
        campos = dict(parse_qsl(cuerpo, keep_blank_values=True))
    return {k: ("<oculto>" if _CLAVE_SENSIBLE.search(k) else str(v)[:120]) for k, v in campos.items()}


def inventario_tablas(html: str) -> list[dict]:
    soup = BeautifulSoup(html, "lxml")
    salida = []
    for t in soup.find_all("table"):
        cuerpo = t.find("tbody")
        filas = len(cuerpo.find_all("tr")) if cuerpo else max(len(t.find_all("tr")) - 1, 0)
        salida.append(
            {
                "id": t.get("id"),
                "clases": " ".join(t.get("class") or []),
                "cabeceras": [th.get_text(" ", strip=True) for th in t.find_all("th")][:20],
                "filas_en_html": filas,
            }
        )
    return salida


def inventario_formularios(html: str) -> list[dict]:
    soup = BeautifulSoup(html, "lxml")
    salida = []
    for f in soup.find_all("form"):
        campos = [
            {"nombre": e.get("name") or e.get("id") or "", "tipo": e.get("type") or e.name}
            for e in f.find_all(["input", "select", "textarea", "button"])
            if e.get("type") != "hidden"
        ]
        ocultos = [e.get("name") for e in f.find_all("input", attrs={"type": "hidden"}) if e.get("name")]
        salida.append(
            {
                "id": f.get("id"),
                "accion": enmascarar_tokens(f.get("action") or ""),
                "metodo": (f.get("method") or "get").lower(),
                "data": {k: v for k, v in f.attrs.items() if k.startswith("data-")},
                "campos": campos,
                "campos_ocultos": ocultos,
            }
        )
    return salida


def extraer_endpoints_js(js: str) -> dict:
    """Pistas sobre a qué endpoints llama un script: rutas, llamadas fetch/ajax y variables 'endpoint'."""
    lineas = js.splitlines()
    urls: list[str] = []
    for m in re.finditer(r"""["'`]((?:https?:)?//[^"'`\s]+|/[A-Za-z0-9_\-./{}$]+)["'`]""", js):
        u = m.group(1)
        if ASSET_EXT.search(u) or u in ("/", "//") or u in urls:
            continue
        urls.append(u)
    llamadas = []
    for i, linea in enumerate(lineas):
        if re.search(r"\b(fetch|axios|XMLHttpRequest)\b|\$\.(ajax|get|post|getJSON)\b|\.open\(", linea):
            contexto = " ".join(x.strip() for x in lineas[max(0, i - 1) : i + 2])
            llamadas.append({"linea": i + 1, "texto": enmascarar_tokens(contexto)[:300]})
    endpoints = [
        {"linea": i + 1, "texto": enmascarar_tokens(linea.strip())[:200]}
        for i, linea in enumerate(lineas)
        if re.search(r"endpoint|action\s*[:=]|\.php", linea, re.I)
    ]
    return {"urls": urls[:60], "llamadas": llamadas[:30], "lineas_endpoint": endpoints[:30]}


def sin_query(url: str) -> str:
    return url.split("?")[0]


# ====================================================================================== registro de capturas
class Registro:
    """Guarda lo que se descarga, lo anota en el manifiesto y hace cumplir tope y bloqueos por host."""

    def __init__(self, salida: Path, fetcher: Fetcher, max_solicitudes: int, log=print) -> None:
        self.salida = salida
        self.fetcher = fetcher
        self.max = max_solicitudes
        self.n = 0
        self.entradas: list[dict] = []
        self.bloqueados: dict[str, str] = {}
        self.log = log
        salida.mkdir(parents=True, exist_ok=True)

    def contar(self, cuanto: int = 1) -> None:
        if self.n + cuanto > self.max:
            raise TopeAlcanzado(f"Se alcanzó el tope de {self.max} solicitudes")
        self.n += cuanto

    def anotar(self, **datos) -> dict:
        datos.setdefault("capturado_en", dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"))
        self.entradas.append(datos)
        return datos

    def guardar_texto(self, nombre: str, texto: str, enmascarar: bool = True) -> Path:
        ruta = self.salida / nombre
        ruta.write_text(enmascarar_tokens(texto) if enmascarar else texto, encoding="utf-8")
        return ruta

    def get(self, nombre: str, url: str, descripcion: str = "", *, binario: bool = False, max_bytes: int | None = None):
        """Descarga `url` y la guarda como `nombre`. Devuelve el contenido o None si no se pudo."""
        host = urlparse(url).netloc
        if host in self.bloqueados:
            self.anotar(
                nombre=nombre,
                url=url,
                descripcion=descripcion,
                estado="omitido",
                detalle=f"host marcado como bloqueado: {self.bloqueados[host]}",
            )
            return None
        self.contar()
        entrada = {"nombre": nombre, "url": url, "descripcion": descripcion}
        try:
            contenido = self.fetcher.get(url, binario=binario, max_bytes=max_bytes)
        except NoEncontrado:
            self.log(f"  404  {url}")
            self.anotar(**entrada, estado="404")
            return None
        except FuenteNoDisponible as exc:
            motivo = str(exc)
            self.log(f"  ERR  {url}  {motivo[:110]}")
            self.anotar(**entrada, estado="error", detalle=motivo[:300])
            if re.search(r"HTTP (403|429)|Sin respuesta útil|robots\.txt", motivo):
                self.bloqueados[host] = motivo[:120]  # no se insiste contra un host que nos rechaza
            return None
        if binario:
            (self.salida / nombre).write_bytes(contenido)
            datos = contenido
        else:
            ruta = self.guardar_texto(nombre, contenido, enmascarar=not nombre.endswith(".js"))
            datos = ruta.read_bytes()
        self.log(f"  ok   {url}  ({len(datos)} bytes)")
        self.anotar(**entrada, estado="ok", bytes=len(datos), sha256=hashlib.sha256(datos).hexdigest())
        return contenido


# ====================================================================================== fase estática
def objetivos(bases: dict[str, str]) -> list[tuple[str, str, str]]:
    c, sl, sw, ss = bases["camara"], bases["senado_leyes"], bases["senado_www"], bases["secretaria"]
    return [
        ("camara_robots.txt", f"{c}/robots.txt", "robots.txt de la Cámara"),
        (
            "camara_sitemap_index.xml",
            f"{c}/sitemap_index.xml",
            "Mapa del sitio (posible vía alterna para listar proyectos)",
        ),
        (
            "camara_listado_estatico.html",
            f"{c}/proyectos-de-ley/",
            "Listado de proyectos (HTML antes de ejecutar JavaScript)",
        ),
        ("camara_buscador_legislativo.html", f"{c}/buscador-legislativo/", "Buscador legislativo"),
        ("camara_agenda_consolidada.html", f"{c}/agenda-consolidada/", "Agenda legislativa"),
        ("camara_orden_del_dia.html", f"{c}/secretaria-general/orden-del-dia-secretaria-general/", "Orden del día"),
        ("senado_leyes_robots.txt", f"{sl}/robots.txt", "robots.txt del sitio de leyes del Senado"),
        ("senado_leyes_inicio.html", f"{sl}/", "Sección de Leyes (formularios y tablas)"),
        ("senado_leyes_app.js", f"{sl}/js/app.js", "Script que consulta los datos"),
        ("senado_www_robots.txt", f"{sw}/robots.txt", "robots.txt de www.senado.gov.co"),
        ("senado_datos_abiertos.html", f"{sw}/index.php/transparencia/datos-abiertos", "Datos abiertos"),
        (
            "senado_datos_abiertos_documentos.html",
            f"{sw}/index.php/transparencia/datos-abiertos/documentos",
            "Datos abiertos: documentos",
        ),
        (
            "senado_datos_abiertos_analitica.html",
            f"{sw}/index.php/transparencia/datos-abiertos/analitica",
            "Datos abiertos: analítica",
        ),
        (
            "senado_agenda_legislativa.html",
            f"{sw}/index.php/component/sppagebuilder/?view=page&id=155",
            "Agenda legislativa",
        ),
        ("senado_gaceta.html", f"{sw}/index.php/el-senado/area-legislativa/gaceta-del-congreso", "Gaceta del Congreso"),
        ("senado_orden_del_dia.html", f"{ss}/index.php/orden-del-dia-senado", "Orden del día de Plenaria"),
    ]


def fase_estatica(reg: Registro, bases: dict[str, str], analisis: dict) -> None:
    reg.log("== Fase estática (requests)")
    for nombre, url, descripcion in objetivos(bases):
        try:
            contenido = reg.get(nombre, url, descripcion)
        except TopeAlcanzado as exc:
            reg.log(f"  {exc}")
            break
        if not contenido or not nombre.endswith(".html"):
            if contenido and nombre.endswith(".js"):
                analisis[nombre] = extraer_endpoints_js(contenido)
            continue
        analisis[nombre] = {
            "tablas": inventario_tablas(contenido),
            "formularios": inventario_formularios(contenido),
            "claves_nonce_en_html": detectar_nonces(contenido),
        }


# ====================================================================================== fases con navegador
def _abrir_navegador(p, chromium: str | None, user_agent: str):
    kw: dict = {"headless": True}
    if chromium:
        kw["executable_path"] = chromium
    navegador = p.chromium.launch(**kw)
    contexto = navegador.new_context(user_agent=user_agent, locale="es-CO")
    pagina = contexto.new_page()
    # Como visitante normal, pero sin descargar imágenes, fuentes ni medios: menos carga para el portal.
    pagina.route(
        "**/*",
        lambda ruta: ruta.abort() if ruta.request.resource_type in ("image", "media", "font") else ruta.continue_(),
    )
    return navegador, pagina


def _contrato(resp, etiqueta: str) -> dict:
    req = resp.request
    cabeceras = req.headers
    return {
        "etiqueta": etiqueta,
        "metodo": req.method,
        "url": sin_query(resp.url),
        "tipo_recurso": req.resource_type,
        "content_type_solicitud": cabeceras.get("content-type", ""),
        "campos_solicitud": parsear_cuerpo(req.post_data, cabeceras.get("content-type", "")),
        "estado": resp.status,
        "content_type_respuesta": resp.headers.get("content-type", ""),
    }


def _describir_respuesta(texto: str, contrato: dict) -> None:
    contrato["bytes_respuesta"] = len(texto)
    try:
        j = json.loads(texto)
    except ValueError:
        contrato["formato_respuesta"] = "html/texto" if texto.lstrip().startswith("<") else "texto"
        return
    contrato["formato_respuesta"] = "json"
    if isinstance(j, dict):
        contrato["claves_respuesta"] = list(j)[:15]
        if isinstance(j.get("data"), dict):
            contrato["claves_data"] = list(j["data"])[:15]


def fase_camara_ajax(reg: Registro, base: str, args, analisis: dict) -> None:
    reg.log("== Fase Cámara (navegador): listado, paginación y búsqueda")
    url = f"{base}/proyectos-de-ley/"
    ajax = f"{base}/wp-admin/admin-ajax.php"
    if not (reg.fetcher.permitido(url) and reg.fetcher.permitido(ajax)):
        reg.log("  robots.txt no permite el listado o admin-ajax.php: se omite esta fase")
        reg.anotar(nombre="camara_ajax", url=url, estado="omitido", detalle="robots.txt no lo permite")
        return
    from playwright.sync_api import TimeoutError as PWTimeout
    from playwright.sync_api import sync_playwright

    respuestas: list = []
    contratos: list[dict] = []
    filas: list[dict] = []
    with sync_playwright() as p:
        navegador, pagina = _abrir_navegador(p, args.chromium, args.user_agent)
        try:
            pagina.on("response", lambda r: respuestas.append(r) if "admin-ajax.php" in r.url else None)
            reg.contar()
            pagina.goto(url, wait_until="networkidle", timeout=60000)
            try:
                pagina.wait_for_selector("#documentTable tbody tr", timeout=20000)
            except PWTimeout:
                reg.log("  la tabla no mostró filas tras cargar (se guarda el DOM tal como quedó)")
            reg.guardar_texto("camara_listado_renderizado.html", pagina.content())
            reg.anotar(
                nombre="camara_listado_renderizado.html",
                url=url,
                estado="ok",
                descripcion="DOM del listado después de ejecutar JavaScript",
            )
            filas = pagina.eval_on_selector_all(
                "#documentTable tbody tr",
                "rs => rs.map(r => ({numero: (r.cells[0]||{}).innerText||'',"
                " href: ((r.querySelector('a')||{}).href)||''}))",
            )
            analisis["camara_listado_renderizado"] = {"filas_renderizadas": len(filas)}

            # Paginación: se pulsan los botones de la propia página (un clic = una petición real).
            for n in range(2, args.paginas + 1):
                boton = pagina.query_selector(f'button.pagina-num[data-pagina="{n}"]')
                if boton is None:
                    reg.log(f"  no hay botón de la página {n}; se detiene la paginación")
                    break
                reg.contar()
                try:
                    with pagina.expect_response(lambda r: "admin-ajax.php" in r.url, timeout=30000):
                        boton.click()
                except PWTimeout:
                    reg.log(f"  sin respuesta al pedir la página {n}")
                    break
                time.sleep(args.delay)

            # Búsqueda por número: define cómo se podrá capturar un proyecto por su número (RF-ING-10).
            if filas and filas[0]["numero"].strip():
                numero = filas[0]["numero"].strip()
                caja = pagina.query_selector("#filter")
                if caja:
                    reg.contar()
                    antes = len(respuestas)
                    caja.fill(numero)
                    caja.press("Enter")
                    pagina.wait_for_timeout(6000)
                    reg.log(f"  búsqueda por número '{numero}': {len(respuestas) - antes} petición(es) nueva(s)")
                    analisis["camara_busqueda_por_numero"] = {
                        "numero_buscado": numero,
                        "peticiones": len(respuestas) - antes,
                    }

            for i, resp in enumerate(respuestas, 1):
                etiqueta = f"ajax_{i}"
                contrato = _contrato(resp, etiqueta)
                try:
                    texto = resp.text()
                except Exception as exc:  # noqa: BLE001 - la respuesta pudo cerrarse
                    contrato["error_lectura"] = str(exc)[:100]
                    contratos.append(contrato)
                    continue
                _describir_respuesta(texto, contrato)
                reg.guardar_texto(f"camara_{etiqueta}_respuesta.txt", texto)
                contratos.append(contrato)
            reg.guardar_texto(
                "camara_ajax_contrato.json", json.dumps(contratos, ensure_ascii=False, indent=2), enmascarar=False
            )
            reg.anotar(
                nombre="camara_ajax_contrato.json",
                url=ajax,
                estado="ok",
                descripcion=f"{len(contratos)} petición(es) admin-ajax.php grabadas (tokens ocultos)",
            )
        finally:
            navegador.close()

    # Detalles y un PDF, con el Fetcher respetuoso (sin navegador).
    enlaces = [f["href"] for f in filas if f["href"]][: args.detalles]
    primer_detalle = primer_url = None
    for i, href in enumerate(enlaces, 1):
        html = reg.get(f"camara_detalle_{i}.html", href, "Ficha de un proyecto")
        if html and primer_detalle is None:
            primer_detalle, primer_url = html, href
        if html:
            analisis[f"camara_detalle_{i}.html"] = {
                "contiene_etiqueta_estado_en_html_estatico": bool(re.search(r"(?i)estado", html)),
                "formularios": len(inventario_formularios(html)),
            }
    if primer_detalle and not args.sin_pdf:
        m = re.search(r"""href=["']([^"']+\.pdf)["']""", primer_detalle, re.I)
        if m:
            reg.get(
                "camara_documento_1.pdf",
                urljoin(primer_url, m.group(1)),
                "PDF de un proyecto",
                binario=True,
                max_bytes=8 * 1024 * 1024,
            )


def fase_senado_ajax(reg: Registro, base: str, args, analisis: dict) -> None:
    reg.log("== Fase Senado (navegador): formularios de búsqueda de leyes.senado.gov.co")
    url = f"{base}/"
    if not reg.fetcher.permitido(url):
        reg.log("  robots.txt no permite la página: se omite esta fase")
        reg.anotar(nombre="senado_ajax", url=url, estado="omitido", detalle="robots.txt no lo permite")
        return
    from playwright.sync_api import TimeoutError as PWTimeout
    from playwright.sync_api import sync_playwright

    contratos: list[dict] = []
    with sync_playwright() as p:
        navegador, pagina = _abrir_navegador(p, args.chromium, args.user_agent)
        try:
            eventos: list = []
            pagina.on(
                "response",
                lambda r: (
                    eventos.append(r)
                    if (
                        r.request.resource_type in ("fetch", "xhr")
                        or (r.request.resource_type == "document" and r.request.method == "POST")
                    )
                    else None
                ),
            )
            reg.contar()
            pagina.goto(url, wait_until="networkidle", timeout=60000)
            cantidad = pagina.evaluate("document.forms.length")
            reg.guardar_texto("senado_leyes_renderizado.html", pagina.content())
            reg.anotar(
                nombre="senado_leyes_renderizado.html", url=url, estado="ok", descripcion="DOM tras ejecutar JavaScript"
            )
            for i in range(min(cantidad, args.max_formularios)):
                reg.contar()
                if i:
                    pagina.goto(url, wait_until="networkidle", timeout=60000)
                antes = len(eventos)
                id_form = pagina.evaluate("i => document.forms[i].id || ''", i)
                try:
                    pagina.evaluate(
                        "i => { const f = document.forms[i]; f.requestSubmit ? f.requestSubmit() : f.submit(); }", i
                    )
                    pagina.wait_for_load_state("networkidle", timeout=10000)
                except PWTimeout:
                    pass
                pagina.wait_for_timeout(1500)
                nuevos = eventos[antes:]
                reg.log(f"  formulario #{i} ('{id_form}'): {len(nuevos)} petición(es) de datos")
                for j, resp in enumerate(nuevos, 1):
                    etiqueta = f"form{i}_{j}"
                    contrato = _contrato(resp, etiqueta)
                    contrato["formulario"] = {"indice": i, "id": id_form}
                    try:
                        texto = resp.text()
                    except Exception as exc:  # noqa: BLE001
                        contrato["error_lectura"] = str(exc)[:100]
                    else:
                        _describir_respuesta(texto, contrato)
                        reg.guardar_texto(f"senado_{etiqueta}_respuesta.txt", texto)
                    contratos.append(contrato)
                time.sleep(args.delay)
            reg.guardar_texto(
                "senado_ajax_contrato.json", json.dumps(contratos, ensure_ascii=False, indent=2), enmascarar=False
            )
            reg.anotar(
                nombre="senado_ajax_contrato.json",
                url=url,
                estado="ok",
                descripcion=f"{len(contratos)} petición(es) de datos grabadas (tokens ocultos)",
            )
        finally:
            navegador.close()


# ====================================================================================== reporte y empaquetado
def escribir_reporte(reg: Registro, args, analisis: dict, inicio: dt.datetime) -> Path:
    estados: dict[str, int] = {}
    for e in reg.entradas:
        estados[e["estado"]] = estados.get(e["estado"], 0) + 1
    lineas = [
        "# OL-102 — Reporte de captura",
        "",
        f"- Fecha: {inicio.isoformat(timespec='seconds')}",
        f"- User-Agent: `{args.user_agent}`",
        f"- Pausa entre solicitudes: {args.delay} s · tope: {args.max_solicitudes} · solicitudes contadas: {reg.n}",
        f"- Resultado: {', '.join(f'{k}={v}' for k, v in sorted(estados.items())) or 'sin entradas'}",
    ]
    if reg.bloqueados:
        lineas += ["", "## ⚠ Hosts que rechazaron o no respondieron (no se insistió)", ""]
        lineas += [f"- `{h}`: {m}" for h, m in reg.bloqueados.items()]
    lineas += ["", "## Archivos", "", "| Archivo | Estado | Bytes | Descripción |", "| --- | --- | --- | --- |"]
    for e in reg.entradas:
        lineas.append(
            f"| {e['nombre']} | {e['estado']} | {e.get('bytes', '')} | {e.get('descripcion') or e.get('detalle', '')} |"
        )
    lineas += ["", "## Hallazgos automáticos", ""]
    for nombre, datos in analisis.items():
        lineas.append(f"### {nombre}")
        lineas += ["```json", json.dumps(datos, ensure_ascii=False, indent=1)[:3500], "```", ""]
    lineas += [
        "## Qué hacer ahora",
        "",
        "Adjunta el archivo `.tar.gz` generado a la conversación con Claude. No contiene tokens (se enmascaran), "
        "cookies ni credenciales. Si todo salió `error`/`omitido` con 403, esa red no tiene acceso a los portales.",
    ]
    ruta = reg.salida / "REPORTE.md"
    ruta.write_text("\n".join(lineas) + "\n", encoding="utf-8")
    return ruta


def empaquetar(salida: Path) -> Path:
    destino = salida.parent / f"{salida.name}.tar.gz"
    with tarfile.open(destino, "w:gz") as tar:
        tar.add(salida, arcname=salida.name)
    return destino


# ====================================================================================== CLI
def construir_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("fase", choices=["estatico", "camara-ajax", "senado-ajax", "todo"])
    p.add_argument("--contacto", help="Correo o URL de contacto; se agrega al User-Agent (recomendado)")
    p.add_argument("--salida", help="Carpeta de salida (por defecto tests/fixtures/real/AAAA-MM-DD)")
    p.add_argument("--delay", type=float, default=3.0, help="Segundos entre solicitudes (por defecto 3)")
    p.add_argument("--max-solicitudes", type=int, default=80, help="Tope total de solicitudes (por defecto 80)")
    p.add_argument("--paginas", type=int, default=3, help="Páginas del listado de la Cámara a recorrer (máx. 5)")
    p.add_argument("--detalles", type=int, default=3, help="Fichas de proyecto de la Cámara a descargar")
    p.add_argument("--max-formularios", type=int, default=6, help="Formularios del Senado a enviar")
    p.add_argument("--sin-pdf", action="store_true", help="No descargar el PDF de ejemplo")
    p.add_argument("--chromium", help="Ruta a un Chromium/Chrome ya instalado (si no, el de Playwright)")
    p.add_argument("--simular", action="store_true", help="Solo muestra qué se pediría; no toca la red")
    p.add_argument("--camara-base", default=CAMARA)
    p.add_argument("--senado-leyes-base", default=SENADO_LEYES)
    p.add_argument("--senado-www-base", default=SENADO_WWW)
    p.add_argument("--secretaria-base", default=SECRETARIA_SENADO)
    return p


def main(argv: list[str] | None = None, fetcher: Fetcher | None = None) -> int:
    args = construir_parser().parse_args(argv)
    args.paginas = max(1, min(args.paginas, 5))
    args.user_agent = (
        f"{USER_AGENT_BASE} (+{args.contacto})" if args.contacto else f"{USER_AGENT_BASE} (+contacto por definir)"
    )
    bases = {
        "camara": args.camara_base.rstrip("/"),
        "senado_leyes": args.senado_leyes_base.rstrip("/"),
        "senado_www": args.senado_www_base.rstrip("/"),
        "secretaria": args.secretaria_base.rstrip("/"),
    }
    inicio = dt.datetime.now(dt.timezone.utc)
    salida = Path(args.salida) if args.salida else RAIZ / "tests" / "fixtures" / "real" / inicio.date().isoformat()

    if args.simular:
        print(
            f"[simulación] User-Agent: {args.user_agent} · pausa {args.delay}s · tope {args.max_solicitudes}\n"
            f"Salida: {salida}"
        )
        if args.fase in ("estatico", "todo"):
            for nombre, url, descripcion in objetivos(bases):
                print(f"  GET {url}  → {nombre}  ({descripcion})")
        if args.fase in ("camara-ajax", "todo"):
            print(
                f"  [navegador] {bases['camara']}/proyectos-de-ley/ + clic en páginas 2..{args.paginas} "
                "+ búsqueda por número "
                f"+ {args.detalles} fichas + 1 PDF"
            )
        if args.fase in ("senado-ajax", "todo"):
            print(
                f"  [navegador] {bases['senado_leyes']}/ + envío de hasta {args.max_formularios} formularios (vacíos)"
            )
        return 0

    fetcher = fetcher or Fetcher(user_agent=args.user_agent, delay_seg=args.delay, timeout_seg=30, reintentos=2)
    reg = Registro(salida, fetcher, args.max_solicitudes)
    analisis: dict = {}
    fases = []
    if args.fase in ("estatico", "todo"):
        fases.append(("estatico", lambda: fase_estatica(reg, bases, analisis)))
    if args.fase in ("camara-ajax", "todo"):
        fases.append(("camara-ajax", lambda: fase_camara_ajax(reg, bases["camara"], args, analisis)))
    if args.fase in ("senado-ajax", "todo"):
        fases.append(("senado-ajax", lambda: fase_senado_ajax(reg, bases["senado_leyes"], args, analisis)))
    try:
        for nombre_fase, ejecutar in fases:
            try:
                ejecutar()
            except TopeAlcanzado as exc:
                reg.log(f"  {exc}: se detiene y se guarda lo capturado")
                break
            except ImportError:
                reg.log("  Falta Playwright: pip install -r requirements-tools.txt && playwright install chromium")
                reg.anotar(nombre=nombre_fase, url="", estado="error", detalle="Playwright no está instalado")
            except Exception as exc:  # noqa: BLE001 - una fase que falla no debe impedir las demás ni el reporte
                reg.log(f"  La fase {nombre_fase} falló: {type(exc).__name__}: {str(exc)[:200]}")
                reg.anotar(
                    nombre=nombre_fase, url="", estado="error", detalle=f"{type(exc).__name__}: {str(exc)[:250]}"
                )
    finally:
        reg.guardar_texto("manifiesto.json", json.dumps(reg.entradas, ensure_ascii=False, indent=2), enmascarar=False)
        reg.guardar_texto("analisis.json", json.dumps(analisis, ensure_ascii=False, indent=2), enmascarar=False)
        escribir_reporte(reg, args, analisis, inicio)
        paquete = empaquetar(salida)
    print(f"\nListo. Reporte: {salida / 'REPORTE.md'}\nPaquete para adjuntar: {paquete}")
    return 0 if any(e["estado"] == "ok" for e in reg.entradas) else 1


if __name__ == "__main__":
    sys.exit(main())
