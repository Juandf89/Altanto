# Instalación en el VPS de Hostinger (sin Docker) — D13-21 y D13-22

Pensado para Ubuntu 22.04 con MySQL 8.0 y Redis como servicios del sistema, y el subdominio `congreso.datalexlab.com`.
**Esta guía no se ha ejecutado nunca**: se escribió sin acceso al VPS. Cada paso tiene una comprobación; si una falla,
detenerse y revisar antes de seguir.

## 0. Comprobaciones previas (H-45)

```bash
mysql --version            # debe decir "MySQL ... 8.0.13" o mayor. Si dice "MariaDB", el esquema NO funciona.
sudo mysql -e "SELECT VERSION();"
systemctl --version | head -1      # 235 o mayor, para las zonas horarias de los timers
python3 --version          # 3.11 o mayor (Ubuntu 22.04 trae 3.10: instalar python3.11 desde deadsnakes o con uv)
sudo ss -ltnp | grep -E ':(80|443) '    # ¿ya hay un servidor web? (api.datalexlab.com) → reutilizarlo, no instalar otro
```

## 1. Usuario, carpetas y código

```bash
sudo adduser --system --group --home /opt/operador-legislativo operador
sudo mkdir -p /var/lib/operador-legislativo/documentos && sudo chown -R operador: /var/lib/operador-legislativo
sudo -u operador git clone git@github.com:operador-legislativo/operador-legislativo-backend.git /opt/operador-legislativo
cd /opt/operador-legislativo
sudo -u operador python3.11 -m venv .venv && sudo -u operador .venv/bin/pip install -r requirements.txt
```

## 2. MySQL y Redis

```bash
sudo apt install -y redis-server        # Redis solo en 127.0.0.1 (valor por defecto); no abrirlo al exterior
sudo nano deploy/mysql/crear_base.sql   # cambiar CAMBIAR_ESTA_CLAVE
sudo mysql < deploy/mysql/crear_base.sql
```

## 3. Configuración

```bash
sudo -u operador cp .env.example .env && sudo chmod 600 .env && sudo -u operador nano .env
```

Mínimo para producción: `APP_ENV=prod`, `DATABASE_URL` con la clave del paso 2, `REDIS_URL`, `TRUSTED_PROXIES=127.0.0.1`,
`DOCUMENTOS_DIR=/var/lib/operador-legislativo/documentos`, `SCRAPER_USER_AGENT` con un correo de contacto real.
`FUENTES_CONDICIONES_REGISTRADAS` queda **vacío** hasta que el Product Lead registre las condiciones de reutilización de
cada fuente (D13-16): mientras tanto la exportación y la descarga de documentos responden 403.

## 4. Base de datos

```bash
sudo -u operador bash -c 'set -a; . ./.env; set +a; .venv/bin/alembic upgrade head'
sudo mysql -e "USE operador_legislativo; SHOW TABLES;"      # deben salir 23 tablas
```

## 5. Servicios

```bash
sudo cp deploy/systemd/*.service deploy/systemd/*.timer /etc/systemd/system/ && sudo systemctl daemon-reload
sudo systemctl enable --now operador-legislativo
curl -fsS http://127.0.0.1:8000/health          # {"status":"ok","db":true,"cache":true}
```

Los timers (hora de Bogotá, lunes a viernes; el script además se salta los festivos, D13-19) se activan **después** de la
primera carga con evidencia de OL-102 (ver paso 7):

```bash
sudo systemctl enable --now operador-programada.timer operador-documentos.timer operador-anonimizar.timer
systemctl list-timers 'operador-*'
journalctl -u operador-programada -n 50        # registro de la última corrida
```

## 6. Dominio y TLS

1. DNS: registro A `congreso` → IP del VPS (lo hace el Product Lead en el panel de datalexlab.com).
2. Elegir **una** opción (decisión del Product Lead; si ya hay un servidor web en 80/443, usar ese):
   - Caddy: `deploy/Caddyfile` (TLS automático). `sudo apt install caddy`, copiar a `/etc/caddy/Caddyfile`, `sudo systemctl reload caddy`.
   - nginx: `deploy/nginx.conf` + `sudo certbot --nginx -d congreso.datalexlab.com`.
3. Firewall: solo 22, 80 y 443 (`sudo ufw status`). MySQL (3306) y Redis (6379) no se abren.
4. Aplicación web: `deploy/desplegar_web.sh /ruta/a/operador-legislativo-web /opt/operador-legislativo/web-dist`.

## 6b. Retención de registros (política de datos: la IP no se conserva más de 30 días)

```bash
sudo mkdir -p /etc/systemd/journald.conf.d
sudo cp deploy/journald-retencion.conf /etc/systemd/journald.conf.d/retencion.conf && sudo systemctl restart systemd-journald
journalctl --disk-usage     # y `journalctl | head -2` debe mostrar un inicio no anterior a 30 días
sudo grep -rn "access_log" /etc/nginx 2>/dev/null           # si usas nginx: debe decir «access_log off» para este sitio
sudo ls /var/log/nginx 2>/dev/null                          # y no debe haber registros de acceso con más de 30 días
```

## 7. Primera carga — NO hacerla antes de tener evidencia

Los YAML de `scrapers/config/` siguen con `verificado: false` (sin HTML real). Con `APP_ENV=prod` las fuentes quedan
deshabilitadas. Orden: correr OL-102 desde la red del Product Lead → ajustar scrapers → `verificado: true` →
`sudo -u operador .venv/bin/python -m tasks.run_programada --baseline` → revisar datos → activar los timers.

## 8. Copias de seguridad (decidido el 14-oct: se conservan 30 días)

```bash
sudo cp deploy/respaldar.sh /usr/local/bin/operador-respaldar && sudo chmod 750 /usr/local/bin/operador-respaldar
sudo mkdir -p /var/backups/operador-legislativo && sudo chown operador: /var/backups/operador-legislativo
sudo -u operador /usr/local/bin/operador-respaldar          # primera copia; revisar que cree un .sql.gz
sudo cp deploy/systemd/operador-respaldo.service deploy/systemd/operador-respaldo.timer /etc/systemd/system/ && sudo systemctl daemon-reload
sudo systemctl enable --now operador-respaldo.timer
```

- La copia lleva la tabla `registro_evento` con las IP que aún no cumplen 30 días. Como la copia se conserva 30 días, una IP
  puede sobrevivir en copias hasta unos **60 días** desde su captura: es lo que dicen la política y el aviso de privacidad.
- Copia **fuera del VPS** (destino por decidir; hoy `[[destino]]` en la política): debe aplicar la misma retención de 30 días.
- **Al restaurar una copia hay que anonimizar enseguida** (la tarea diaria lo hace, pero tras una restauración no esperar al
  timer): `sudo systemctl start operador-anonimizar.service` y revisar con `journalctl -u operador-anonimizar -n 5`.
  Si no, las IP vencidas de la copia vuelven a la base.

## Actualizar

```bash
sudo -u operador git -C /opt/operador-legislativo pull && sudo -u operador bash -c 'set -a; . /opt/operador-legislativo/.env; set +a; /opt/operador-legislativo/deploy/actualizar.sh'
```
(`actualizar.sh` reinicia el servicio con `sudo systemctl`; el usuario `operador` necesita permiso sudo solo para ese comando,
o se reinicia a mano.)
