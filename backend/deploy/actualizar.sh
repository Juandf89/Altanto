#!/usr/bin/env bash
# Actualiza el backend en el VPS tras un `git pull`. Correr como el usuario «operador» desde /opt/operador-legislativo.
set -euo pipefail
cd /opt/operador-legislativo
.venv/bin/pip install -q -r requirements.txt
.venv/bin/alembic upgrade head
sudo systemctl restart operador-legislativo
sleep 3
curl -fsS http://127.0.0.1:8000/health && echo
