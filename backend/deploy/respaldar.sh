#!/usr/bin/env bash
# Copia de seguridad diaria de la base (decidido el 14-oct: retención de 30 días). Correr como «operador».
# Credenciales: ~/.my.cnf del usuario «operador» (chmod 600) con [client] user= y password=; no ponerlas en la línea de comandos.
set -euo pipefail
destino="${RESPALDO_DIR:-/var/backups/operador-legislativo}"
dias="${RESPALDO_DIAS:-30}"
mkdir -p "$destino"
archivo="$destino/operador_legislativo-$(date +%Y%m%d-%H%M%S).sql.gz"
mysqldump --single-transaction operador_legislativo | gzip > "$archivo.tmp"
mv "$archivo.tmp" "$archivo"
# Retención: borra las copias de más de 30 días (la IP de registro_evento no debe sobrevivir más allá de lo que dice la política).
find "$destino" -name 'operador_legislativo-*.sql.gz' -mtime +"$dias" -delete
echo "Copia creada: $archivo ($(du -h "$archivo" | cut -f1)); se conservan $dias días."
# Pendiente (Product Lead): copiar también fuera del VPS con la misma retención, y los documentos de /var/lib/operador-legislativo/documentos.
