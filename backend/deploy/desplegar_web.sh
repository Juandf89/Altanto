#!/usr/bin/env bash
# Compila la aplicación web y la copia a /opt/operador-legislativo/web-dist (que el servidor web sirve). Uso:
#   deploy/desplegar_web.sh /ruta/a/operador-legislativo-web [/destino/web-dist]
# Se puede correr en el VPS (con Node 20+) o en tu equipo y luego subir web-dist/ con rsync/scp.
set -euo pipefail
web="${1:?Indica la ruta del repositorio operador-legislativo-web}"
aqui="$(cd "$(dirname "$0")/.." && pwd)"
destino="${2:-$aqui/web-dist}"
(cd "$web" && npm ci && npm run build)
mkdir -p "$destino"
find "$destino" -mindepth 1 ! -name README.md -delete
cp -r "$web/dist/." "$destino/"
echo "Listo: $(find "$destino" -type f | wc -l) archivos en $destino. El servidor web los sirve sin reiniciar."
