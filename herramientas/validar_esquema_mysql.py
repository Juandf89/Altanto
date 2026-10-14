"""Chequeo estructural de documentos/esquema_datos.sql contra documentos/openapi.yaml: tablas, claves foráneas con el
mismo tipo, enumerados idénticos a los de la API y ausencia de construcciones de PostgreSQL. No ejecuta SQL
(para eso está probar_esquema_mysql.py).
Uso: python validar_esquema_mysql.py [carpeta_con_pyyaml]
     (pyyaml viene con: pip install --target <carpeta> openapi-spec-validator)
"""
import re, sys
sys.path.insert(0, sys.argv[1] if len(sys.argv) > 1 else ".")
import yaml
sys.stdout.reconfigure(encoding="utf-8")
B = r"C:\Users\DELL\Desktop\operador legislativo\documentos" + "\\"
ok = True
def falla(m):
    global ok; ok = False; print("  ✗", m)
def bien(m): print("  ✓", m)

sql = open(B + "esquema_datos.sql", encoding="utf-8").read()
codigo = re.sub(r"--[^\n]*", "", sql)

# --- partir el cuerpo de cada tabla en elementos de primer nivel
def partir(cuerpo):
    out, nivel, act = [], 0, ""
    for ch in cuerpo:
        if ch == "(": nivel += 1
        if ch == ")": nivel -= 1
        if ch == "," and nivel == 0: out.append(act.strip()); act = ""
        else: act += ch
    if act.strip(): out.append(act.strip())
    return out

tablas = {}; orden = []
for m in re.finditer(r"CREATE TABLE (\w+) \((.*?)\n\) ENGINE=InnoDB", codigo, re.S):
    nombre, cuerpo = m.group(1), m.group(2)
    cols, fks, claves = {}, [], []
    for el in partir(cuerpo):
        if re.match(r"(CONSTRAINT|PRIMARY KEY|UNIQUE KEY|KEY|FULLTEXT KEY)\b", el):
            f = re.search(r"FOREIGN KEY \((\w+)\) REFERENCES (\w+) \((\w+)\)", el)
            if f: fks.append(f.groups())
            claves.append(el); continue
        mm = re.match(r"(\w+)\s+(ENUM\((.*?)\)|[A-Z]+(?:\(\d+(?:,\s*\d+)?\))?(?:\s+UNSIGNED)?)", el, re.S)
        if not mm: falla(f"{nombre}: no se entiende la columna {el[:60]!r}"); continue
        tipo = re.sub(r"\s+", " ", mm.group(2)) if not mm.group(3) else "ENUM"
        enum = re.findall(r"'([^']*)'", mm.group(3)) if mm.group(3) else None
        cols[mm.group(1)] = {"tipo": tipo, "enum": enum, "def": el}
    tablas[nombre] = {"cols": cols, "fks": fks, "claves": claves}; orden.append(nombre)

print("== esquema_datos.sql (MySQL 8.0) ==")
print("  tablas:", len(tablas), "| columnas:", sum(len(t["cols"]) for t in tablas.values()))
if len(tablas) != 23: falla(f"se esperaban 23 tablas y hay {len(tablas)}")
else: bien("23 tablas")
if len(re.findall(r"CREATE TABLE", codigo)) != len(tablas): falla("hay CREATE TABLE que el análisis no entendió")

# --- claves foráneas: la tabla existe, se creó antes, y los tipos coinciden
nfk = 0
for i, t in enumerate(orden):
    for col, ref, rcol in tablas[t]["fks"]:
        nfk += 1
        if ref not in tablas: falla(f"{t}.{col} -> {ref} no existe"); continue
        if orden.index(ref) >= i and ref != t: falla(f"{t} referencia {ref} antes de crearla"); continue
        a = tablas[t]["cols"].get(col, {}).get("tipo"); b = tablas[ref]["cols"].get(rcol, {}).get("tipo")
        if a is None or b is None: falla(f"{t}.{col} -> {ref}.{rcol}: columna inexistente"); continue
        if a != b: falla(f"{t}.{col} ({a}) no coincide con {ref}.{rcol} ({b})")
bien(f"{nfk} claves foráneas: destino existente, creado antes y con el mismo tipo") if ok else None

# --- restos de PostgreSQL
resto = [p for p in ["jsonb", "tsvector", "timestamptz", "gen_random_uuid", "SERIAL", " uuid ", "::", "CREATE TYPE", "CREATE EXTENSION",
                     "NULLS NOT DISTINCT", "text[]", " inet", "GENERATED ALWAYS AS IDENTITY", "gin ("] if p.lower() in codigo.lower()]
if resto: falla(f"quedan construcciones de PostgreSQL: {resto}")
else: bien("sin construcciones propias de PostgreSQL")
for tabla in ("usuario", "proyecto_priorizado", "suscripcion_alerta", "notificacion", "malla_pregunta", "malla_respuesta", "malla_respuesta_evidencia", "seleccion_medio_usuario"):
    if tabla in tablas: falla(f"sigue la tabla {tabla}")

# --- claves naturales y búsqueda
for t, clave in [("hito", "uq_hito_natural"), ("sesion", "uq_sesion_natural"), ("documento", "uq_documento_natural"), ("noticia", "uq_noticia_url")]:
    if not any(clave in c for c in tablas[t]["claves"]): falla(f"falta {clave} en {t}")
for t, cl in [("proyecto", "ft_proyecto_titulo"), ("documento", "ft_documento_texto")]:
    if not any(cl in c for c in tablas[t]["claves"]): falla(f"falta el índice FULLTEXT {cl}")
bien("claves naturales y FULLTEXT presentes") if ok else None
for t, c in [("hito", "instancia_clave"), ("sesion", "comision_clave"), ("documento", "url_hash"), ("noticia", "url_hash")]:
    if "GENERATED ALWAYS AS" not in tablas[t]["cols"][c]["def"]: falla(f"{t}.{c} no es columna generada")

# --- ENUM del SQL frente a los esquemas de la API
spec = yaml.safe_load(open(B + "openapi.yaml", encoding="utf-8"))
S = spec["components"]["schemas"]
def vals(x):
    return set(x["enum"])
def api_enum(ruta):
    nodo = S
    for p in ruta:
        nodo = nodo[p] if p in nodo else nodo["properties"][p]
        if "allOf" in nodo: nodo = [a for a in nodo["allOf"] if "properties" in a][0]
    return vals(nodo)
mapa = [
 ("proyecto", "tipo", ["TipoProyecto"]), ("proyecto", "corporacion_origen", ["Corporacion"]), ("proyecto", "ultima_captura_origen", ["OrigenCaptura"]),
 ("comision", "corporacion", ["Corporacion"]), ("participante", "corporacion", ["Corporacion"]), ("participante", "tipo", ["Participante", "tipo"]),
 ("proyecto_participante", "rol", ["Participante", "rol"]), ("documento", "tipo", ["TipoDocumento"]),
 ("impacto_proyecto", "fiscal_estado", ["EstadoDato"]), ("impacto_proyecto", "social_estado", ["EstadoDato"]), ("impacto_financiacion", "estado", ["EstadoDato"]),
 ("impacto_proyecto", "concepto_minhacienda", ["ImpactoFiscal", "conceptoMinhacienda"]), ("impacto_financiacion", "fuente", ["FuenteFinanciacion", "fuente"]),
 ("hito", "tipo", ["TipoHito"]), ("hito", "corporacion", ["Corporacion"]), ("hito", "votacion_resultado", ["Hito", "votacion", "resultado"]),
 ("sesion", "tipo", ["Sesion", "tipo"]), ("sesion", "corporacion", ["Corporacion"]),
 ("ficha_plantilla", "tipo", ["FichaTecnica", "tipo"]), ("ficha_tecnica", "estado_validacion", ["FichaTecnica", "estadoValidacion"]), ("ficha_tecnica", "fuente_relatoria", ["Corporacion"]),
 ("fuente_noticia", "tipo", ["FuenteNoticia", "tipo"]), ("fuente_noticia", "alcance", ["FuenteNoticia", "alcance"]), ("ranking_medios", "alcance", ["FuenteNoticia", "alcance"]),
 ("ejecucion_scraping", "estado", ["EstadoCaptura", "estado"]), ("cambio_proyecto", "tipo_cambio", ["CambioProyecto", "tipoCambio"]),
]
malos = 0
for t, c, ruta in mapa:
    try:
        a = api_enum(ruta)
    except Exception as e:
        falla(f"{t}.{c}: no se halló {ruta} en la API ({e})"); malos += 1; continue
    s = set(tablas[t]["cols"][c]["enum"])
    if s != a: falla(f"{t}.{c} difiere de la API {ruta}: {sorted(s ^ a)}"); malos += 1
if not malos: bien(f"{len(mapa)} columnas ENUM idénticas a sus esquemas de la API")
# ENUM propios del SQL sin equivalente en la API (informativo)
print("  (informativo) ENUM sin esquema equivalente en la API: comision.tipo, programacion.objetivo, ejecucion_scraping.objetivo y disparador")
# la API no debe exponer valores que no existen en el SQL: tipos de cambio ya comparados

# --- enumerados en el SQL repetidos con distinto conjunto
grupos = {}
for t in tablas:
    for c, d in tablas[t]["cols"].items():
        if d["enum"] and c in ("corporacion", "corporacion_origen", "fuente_relatoria"):
            grupos.setdefault(tuple(sorted(d["enum"])), []).append(f"{t}.{c}")
if len(grupos) != 1: falla(f"las columnas de corporación no usan el mismo conjunto: {grupos}")
else: bien(f"{sum(len(v) for v in grupos.values())} columnas de corporación con el mismo conjunto")

print("\nRESULTADO:", "SIN HALLAZGOS" if ok else "HAY FALLAS")
sys.exit(0 if ok else 1)
