"""Valida uno o varios openapi.yaml (separados por ;) con el validador oficial openapi-spec-validator.
Uso: python validar_openapi.py "<archivo1>;<archivo2>" <carpeta_donde_se_instaló>
     pip install --target <carpeta> openapi-spec-validator
"""
import sys
sys.path.insert(0, sys.argv[2])
import yaml
from openapi_spec_validator import validate
from openapi_spec_validator.readers import read_from_filename
sys.stdout.reconfigure(encoding="utf-8")
for f in sys.argv[1].split(";"):
    spec, _ = read_from_filename(f)
    try:
        validate(spec)
        paths = spec["paths"]
        ops = sum(1 for p in paths.values() for k in p if k in ("get","post","put","delete","patch"))
        print("OK  ", f.split("\\")[-1], "| openapi", spec["openapi"], "| versión", spec["info"]["version"], "|", len(paths), "rutas,", ops, "operaciones,", len(spec["components"]["schemas"]), "esquemas")
    except Exception as e:
        print("FALLA", f.split("\\")[-1], "->", type(e).__name__, str(e)[:900])
