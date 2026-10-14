"""Genera un .docx desde el Markdown del proyecto reutilizando el paquete de un .docx de referencia.

Uso: generar_word.py <md> <docx_referencia> <docx_salida> <texto_pie_anterior> <texto_pie_nuevo> <titulo>
Hereda del original: estilos, numeración, pie, página apaisada; y por alineación de bloques,
el formato de cada párrafo (listas, negritas) y los anchos de las tablas.
"""
import sys, re, zipfile, difflib, datetime
from xml.etree import ElementTree as ET
sys.stdout.reconfigure(encoding="utf-8")

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
NS = {"w": W, "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
      "m": "http://schemas.openxmlformats.org/officeDocument/2006/math", "o": "urn:schemas-microsoft-com:office:office",
      "v": "urn:schemas-microsoft-com:vml", "w10": "urn:schemas-microsoft-com:office:word",
      "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
      "pic": "http://schemas.openxmlformats.org/drawingml/2006/picture",
      "wp": "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"}
for k, v in NS.items(): ET.register_namespace(k, v)
q = lambda t: "{%s}%s" % (W, t)
TOTAL = 14025

def esc(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

def strip_ns(s):
    s = re.sub(r' xmlns:\w+="[^"]+"', "", s)
    s = re.sub(r"\s+/>", "/>", s)
    # el esquema exige pStyle como primer hijo de pPr; el original lo trae después de numPr
    m = re.search(r"<w:pStyle[^>]*/>", s)
    if m and s.startswith("<w:pPr>") and not s.startswith("<w:pPr>" + m.group(0)):
        s = s.replace(m.group(0), "", 1).replace("<w:pPr>", "<w:pPr>" + m.group(0), 1)
    return s

# ------------------------------------------------------------------ Markdown
def split_row(row):
    return [c.replace("\\|", "|") for c in re.split(r"(?<!\\) \| ", row.strip()[2:-2])]

def parse_md(texto):
    bloques = []; ls = texto.split("\n"); i = 0
    while i < len(ls):
        l = ls[i]
        if not l.strip(): i += 1; continue
        m = re.match(r"^(#{1,4}) (.*)$", l)
        if m: bloques.append(("h", len(m.group(1)), m.group(2))); i += 1; continue
        if l.startswith("| "):
            filas = []
            while i < len(ls) and ls[i].startswith("| "): filas.append(ls[i]); i += 1
            bloques.append(("t", tuple(split_row(filas[0])), [split_row(r) for r in filas[2:]])); continue
        bloques.append(("p", l)); i += 1
    return bloques

# ------------------------------------------------------------------ original
def ptxt_mask(p):
    txt = []; mask = []
    for r in p.iter(q("r")):
        b = r.find(q("rPr") + "/" + q("b")) is not None
        for t in r:
            if t.tag == q("t"):
                s = t.text or ""; txt.append(s); mask.extend([b] * len(s))
    return "".join(txt), mask

def parse_original(root):
    body = root.find(q("body")); out = []
    for el in body:
        if el.tag == q("p"):
            st = el.find(q("pPr") + "/" + q("pStyle")); sty = st.get(q("val")) if st is not None else ""
            t, mask = ptxt_mask(el)
            m = re.match(r"Heading(\d)", sty)
            if m: out.append({"tipo": "h", "nivel": int(m.group(1)), "texto": t, "pPr": el.find(q("pPr"))})
            elif t.strip(): out.append({"tipo": "p", "texto": t, "mask": mask, "pPr": el.find(q("pPr"))})
        elif el.tag == q("tbl"):
            grid = [int(g.get(q("w"))) for g in el.find(q("tblGrid"))]
            filas = el.findall(q("tr"))
            cab = tuple(" ".join("".join(t.text or "" for t in p.iter(q("t"))) for p in tc.iter(q("p"))).strip()
                        for tc in filas[0].findall(q("tc")))
            out.append({"tipo": "t", "cab": cab, "grid": grid})
    return out

def clave(b, original=False):
    if original:
        return ("t", b["cab"]) if b["tipo"] == "t" else (b["tipo"], b.get("nivel", 0), b["texto"])
    if b[0] == "t": return ("t", b[1])
    if b[0] == "h": return ("h", b[1], b[2])
    return ("p", 0, b[1])

def alinear(nuevos, orig):
    kn = [clave(b) for b in nuevos]; ko = [clave(b, True) for b in orig]
    kn2 = [(k[0], k[2]) if k[0] != "t" else k for k in kn]
    ko2 = [(k[0], k[2]) if k[0] != "t" else k for k in ko]   # ignora el nivel de encabezado al comparar
    sm = difflib.SequenceMatcher(None, ko2, kn2, autojunk=False)
    par = {}
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for d in range(i2 - i1): par[j1 + d] = i1 + d
        elif tag == "replace":
            k = i1
            for j in range(j1, j2):
                tj = nuevos[j][0]
                kk = k
                while kk < i2 and orig[kk]["tipo"] != tj: kk += 1
                if kk < i2: par[j] = kk; k = kk + 1
    return par

def transferir_negrita(orig_txt, orig_mask, nuevo):
    if orig_txt == nuevo: return list(orig_mask)
    sm = difflib.SequenceMatcher(None, orig_txt, nuevo, autojunk=False)
    if sm.ratio() < 0.6:
        # texto muy distinto: solo se conserva la negrita del encabezado inicial ("Entra:", "Capacidad ...:")
        res = [False] * len(nuevo)
        if orig_mask and orig_mask[0]:
            n = 0
            while n < len(orig_mask) and orig_mask[n]: n += 1
            fin = orig_txt[n - 1]            # puntuación con que termina el encabezado original
            if fin in ":.)":
                k = nuevo.find(fin, 1)
                fin_idx = k + 1 if k > 0 else 0
            else:                            # el encabezado termina antes de " (refs)" o de ":"
                sig = orig_txt[n:n + 2]
                clave_sig = " (" if sig == " (" else (":" if sig[:1] == ":" else None)
                k = nuevo.find(clave_sig, 1) if clave_sig else -1
                fin_idx = k if k > 0 else 0
            if 0 < fin_idx <= n + 40:
                for i in range(fin_idx): res[i] = True
        return res
    res = [None] * len(nuevo)
    for a, b, n in sm.get_matching_blocks():
        for d in range(n): res[b + d] = orig_mask[a + d]
    for j in range(len(nuevo)):          # los caracteres nuevos son negrita si están entre dos negritas
        if res[j] is None:
            ant = next((res[k] for k in range(j - 1, -1, -1) if res[k] is not None), False)
            sig = next((res[k] for k in range(j + 1, len(nuevo)) if res[k] is not None), False)
            res[j] = bool(ant and sig)
    return res

# ------------------------------------------------------------------ XML
def runs(texto, mask=None, rpr_base=""):
    """Agrupa el texto en runs; mask marca negrita."""
    if not texto: return ""
    if mask is None: mask = [False] * len(texto)
    out = []; i = 0
    while i < len(texto):
        j = i
        while j < len(texto) and mask[j] == mask[i]: j += 1
        seg = texto[i:j]
        if mask[i]: rpr = "<w:rPr><w:bCs/><w:b/>%s</w:rPr>" % rpr_base
        else: rpr = ("<w:rPr>%s</w:rPr>" % rpr_base) if rpr_base else ""
        out.append('<w:r>%s<w:t xml:space="preserve">%s</w:t></w:r>' % (rpr, esc(seg)))
        i = j
    return "".join(out)

LEADS_NUEVOS = [r"^Cambios de la v0\.5 \(detalle en la sección 3\.10\)\.", r"^Brechas nuevas que aparecieron al aplicar el Anexo C:"]

def parrafo(texto, pPr_xml, mask):
    return "<w:p>%s%s</w:p>" % (pPr_xml, runs(texto, mask))

def tabla(cab, filas, grid):
    n = len(cab)
    if not grid or len(grid) != n:
        pesos = []
        for c in range(n):
            vals = [len(cab[c])] + [len(f[c]) if c < len(f) else 0 for f in filas]
            pesos.append(max(1.0, (sum(vals) / len(vals))) ** 0.75)
        tot = sum(pesos); grid = [max(1100, int(TOTAL * p / tot)) for p in pesos]
        grid[-1] = max(1100, TOTAL - sum(grid[:-1]))
    tblpr = ('<w:tblPr><w:tblStyle w:val="Table"/><w:tblW w:w="%d" w:type="dxa"/><w:jc w:val="left"/><w:tblBorders>' % sum(grid) +
             "".join('<w:%s w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/>' % s for s in ("top", "left", "bottom", "right", "insideH", "insideV")) +
             '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblLook w:val="0020" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="0"/></w:tblPr>')
    ppr = '<w:pPr><w:pStyle w:val="Compact"/><w:spacing w:before="20" w:after="20"/><w:jc w:val="left"/></w:pPr>'
    x = ["<w:tbl>", tblpr, "<w:tblGrid>%s</w:tblGrid>" % "".join('<w:gridCol w:w="%d"/>' % g for g in grid)]
    x.append("<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>" + "".join(
        '<w:tc><w:tcPr><w:tcW w:w="%d" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="1F3864"/></w:tcPr><w:p>%s%s</w:p></w:tc>' %
        (grid[c], ppr, runs(cab[c], [True] * len(cab[c]), '<w:color w:val="FFFFFF"/><w:sz w:val="17"/>')) for c in range(n)) + "</w:tr>")
    for f in filas:
        f = list(f) + [""] * (n - len(f))
        x.append("<w:tr><w:trPr><w:cantSplit/></w:trPr>" + "".join(
            '<w:tc><w:tcPr><w:tcW w:w="%d" w:type="dxa"/></w:tcPr><w:p>%s%s</w:p></w:tc>' %
            (grid[c], ppr, runs(f[c], None, '<w:sz w:val="17"/>')) for c in range(n)) + "</w:tr>")
    x.append("</w:tbl>")
    return "".join(x)

def construir(md, ref, salida, pie_viejo, pie_nuevo, titulo):
    zin = zipfile.ZipFile(ref)
    raw = zin.read("word/document.xml").decode("utf-8")
    root = ET.fromstring(raw.encode("utf-8"))
    orig = parse_original(root)
    nuevos = parse_md(open(md, encoding="utf-8").read())
    par = alinear(nuevos, orig)

    inicio = re.match(r"^(.*?<w:body>)", raw, re.S).group(1)
    sect = re.findall(r"<w:sectPr>.*?</w:sectPr>", raw, re.S)[-1]
    # el esquema exige header, footer y gutter en pgMar; el original los omite
    sect = re.sub(r"<w:pgMar ([^>]*?)\s*/>", lambda m: "<w:pgMar %s%s/>" % (m.group(1) + " ", "".join(
        'w:%s="%s" ' % (a, v) for a, v in (("header", "708"), ("footer", "708"), ("gutter", "0")) if ("w:%s=" % a) not in m.group(1))), sect)
    # encabezados por defecto (primer encabezado de cada nivel del original)
    ph = {}
    for o in orig:
        if o["tipo"] == "h" and o["nivel"] not in ph: ph[o["nivel"]] = strip_ns(ET.tostring(o["pPr"], encoding="unicode"))
    for n in (2, 3, 4):
        ph.setdefault(n, ph[2])
    stats = {"pareados": 0, "nuevos": 0, "listas": 0, "negritas": 0}
    cuerpo = []; previo = None
    for j, b in enumerate(nuevos):
        o = orig[par[j]] if j in par else None
        if b[0] == "h":
            pPr = strip_ns(ET.tostring(o["pPr"], encoding="unicode")) if o else ph[b[1]]
            # el nivel manda el md; si el nivel difiere del original usa el pPr del nivel correcto
            pPr = re.sub(r'<w:pStyle w:val="Heading\d"\s*/>', '<w:pStyle w:val="Heading%d"/>' % b[1], pPr)
            cuerpo.append("<w:p>%s%s</w:p>" % (pPr, runs(b[2])))
        elif b[0] == "p":
            if o and o["tipo"] == "p":
                pPr = strip_ns(ET.tostring(o["pPr"], encoding="unicode")); mask = transferir_negrita(o["texto"], o["mask"], b[1]); stats["pareados"] += 1
                if "numPr" in pPr: stats["listas"] += 1
            else:
                estilo = "FirstParagraph" if previo == "h" else "BodyText"
                pPr = '<w:pPr><w:pStyle w:val="%s"/><w:spacing w:after="100"/></w:pPr>' % estilo
                mask = [False] * len(b[1]); stats["nuevos"] += 1
            for pat in LEADS_NUEVOS:
                m = re.match(pat, b[1])
                if m:
                    for k in range(m.end()): mask[k] = True
            stats["negritas"] += 1 if any(mask) else 0
            cuerpo.append(parrafo(b[1], pPr, mask))
        else:
            if previo == "t": cuerpo.append('<w:p><w:pPr><w:pStyle w:val="Compact"/><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>')
            cuerpo.append(tabla(b[1], b[2], o["grid"] if o and o["tipo"] == "t" else None))
        previo = b[0]
    if previo == "t": cuerpo.append('<w:p><w:pPr><w:pStyle w:val="Compact"/><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>')
    doc = inicio + "".join(cuerpo) + sect + "</w:body></w:document>"

    ahora = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    zout = zipfile.ZipFile(salida, "w", zipfile.ZIP_DEFLATED)
    for it in zin.infolist():
        data = zin.read(it.filename)
        if it.filename == "word/document.xml": data = doc.encode("utf-8")
        elif it.filename == "word/numbering.xml":      # nsid debe tener 8 dígitos hexadecimales
            data = re.sub(r'(<w:nsid w:val=")([0-9A-Fa-f]{1,7})(")', lambda m: m.group(1) + m.group(2).rjust(8, "0") + m.group(3), data.decode("utf-8")).encode("utf-8")
        elif it.filename == "word/footer1.xml":
            s = data.decode("utf-8"); assert pie_viejo in s, "pie no encontrado"
            data = s.replace(pie_viejo, pie_nuevo).encode("utf-8")
        elif it.filename == "docProps/core.xml":
            s = data.decode("utf-8")
            s = re.sub(r"<dc:title>.*?</dc:title>", "<dc:title>%s</dc:title>" % esc(titulo), s)
            s = re.sub(r"(<dcterms:created[^>]*>).*?(</dcterms:created>)", r"\g<1>%s\g<2>" % ahora, s)
            s = re.sub(r"(<dcterms:modified[^>]*>).*?(</dcterms:modified>)", r"\g<1>%s\g<2>" % ahora, s)
            data = s.encode("utf-8")
        zout.writestr(it, data)
    zout.close()
    return nuevos, stats

if __name__ == "__main__":
    md, ref, sal, pv, pn, tit = sys.argv[1:7]
    nuevos, st = construir(md, ref, sal, pv, pn, tit)
    print("bloques:", len(nuevos), "| párrafos con formato heredado:", st["pareados"], "| nuevos:", st["nuevos"],
          "| elementos de lista:", st["listas"], "| párrafos con negrita:", st["negritas"])
