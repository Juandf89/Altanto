"""Levanta un MySQL 8.0 local y de uso único, carga esquema_datos.sql y prueba sus restricciones.
Uso: probar_mysql.py <carpeta_base_mysql> <carpeta_de_trabajo>
"""
import subprocess, sys, os, re, time, shutil
sys.stdout.reconfigure(encoding="utf-8")
BASE, WORK = sys.argv[1], sys.argv[2]
SCHEMA = r"C:\Users\DELL\Desktop\operador legislativo\documentos\esquema_datos.sql"
PORT = "33306"
MYSQLD, MYSQL, ADMIN = (os.path.join(BASE, "bin", x) for x in ("mysqld.exe", "mysql.exe", "mysqladmin.exe"))
DATA = os.path.join(WORK, "datos"); LOG = os.path.join(WORK, "mysqld.log")
COMUN = ["--no-defaults", f"--basedir={BASE}", f"--datadir={DATA}"]

def correr(args, entrada=None, timeout=120):
    return subprocess.run(args, input=entrada, capture_output=True, timeout=timeout)

def cliente(sql, db="operador_legislativo"):
    r = correr([MYSQL, "--no-defaults", "-u", "root", "-h", "127.0.0.1", "-P", PORT, "--protocol=TCP",
                "--default-character-set=utf8mb4", "-N", "-B", db], entrada=sql.encode("utf-8"))
    return r.returncode, r.stdout.decode("utf-8", "replace").strip(), r.stderr.decode("utf-8", "replace").strip()

if os.path.exists(DATA): shutil.rmtree(DATA)
os.makedirs(WORK, exist_ok=True)
print("== inicializar ==")
r = correr([MYSQLD] + COMUN + ["--initialize-insecure", "--console"], timeout=600)
print("  código", r.returncode)
if r.returncode: print(r.stderr.decode("utf-8", "replace")[-1500:]); sys.exit(1)

print("== arrancar (solo 127.0.0.1:%s) ==" % PORT)
srv = subprocess.Popen([MYSQLD] + COMUN + [f"--port={PORT}", "--bind-address=127.0.0.1", "--mysqlx=OFF", "--console",
                        "--character-set-server=utf8mb4", "--collation-server=utf8mb4_0900_ai_ci", "--default-time-zone=+00:00",
                        f"--log-error={LOG}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
listo = False
for _ in range(60):
    time.sleep(1)
    if correr([ADMIN, "--no-defaults", "-u", "root", "-h", "127.0.0.1", "-P", PORT, "--protocol=TCP", "ping"]).returncode == 0:
        listo = True; break
if not listo:
    print("  el servidor no arrancó. Registro:\n", open(LOG, encoding="utf-8", errors="replace").read()[-1500:]); srv.kill(); sys.exit(1)
rc, out, err = cliente("SELECT VERSION(), @@sql_mode, @@character_set_server, @@collation_server, @@time_zone;", db="mysql")
print("  versión / sql_mode / charset / colación / zona:", out)

resultados = []
def prueba(nombre, sql, esperado, ver=None, db="operador_legislativo"):
    """esperado: 'ok' o un número de error de MySQL. ver(salida) -> bool opcional para comprobar el resultado."""
    rc, out, err = cliente(sql, db)
    m = re.search(r"ERROR (\d+)", err)
    obtenido = "ok" if rc == 0 else (m.group(1) if m else "error?")
    bueno = (str(esperado) == obtenido) and (ver(out) if (ver and rc == 0) else True)
    resultados.append((bueno, nombre, esperado, obtenido, out[:70] if rc == 0 else err[:110]))
    return out

try:
    print("== cargar el esquema ==")
    cliente("CREATE DATABASE operador_legislativo CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;", db="mysql")
    rc, out, err = cliente(open(SCHEMA, encoding="utf-8").read())
    print("  carga:", "OK" if rc == 0 else "ERROR\n" + err[:1500])
    if rc: raise SystemExit(1)
    rc, out, err = cliente("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='operador_legislativo' AND table_type='BASE TABLE';")
    n_t = out
    rc, out, err = cliente("SELECT COUNT(*) FROM information_schema.table_constraints WHERE constraint_schema='operador_legislativo' AND constraint_type='FOREIGN KEY';")
    n_fk = out
    rc, out, err = cliente("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='operador_legislativo' AND engine<>'InnoDB';")
    rc, out2, err = cliente("SELECT COUNT(*) FROM information_schema.table_constraints WHERE constraint_schema='operador_legislativo' AND constraint_type='CHECK';")
    print(f"  tablas={n_t} | claves foráneas={n_fk} | tablas que no son InnoDB={out} | restricciones CHECK={out2}")

    P1 = "11111111-1111-1111-1111-111111111111"; P2 = "22222222-2222-2222-2222-222222222222"
    prueba("comisiones", "INSERT INTO comision (corporacion,nombre,tipo) VALUES ('senado','Comisión Primera','constitucional_permanente'),('camara','Comisión Séptima','constitucional_permanente');", "ok")
    prueba("proyecto P1", f"INSERT INTO proyecto (id,corporacion_origen,tipo,numero,periodo_legislativo,titulo,fecha_radicacion,comision_id) VALUES ('{P1}','senado','proyecto_ley','123/2026S','2026-2027','Reforma de la contratación pública y de las leyes de transparencia','2026-08-01',1);", "ok")
    prueba("proyecto P2", f"INSERT INTO proyecto (id,corporacion_origen,tipo,numero,periodo_legislativo,titulo) VALUES ('{P2}','camara','proyecto_acto_legislativo','45/2026C','2026-2027','Acto legislativo sobre la jurisdicción agraria');", "ok")
    prueba("proyecto sin id: UUID() por defecto", "INSERT INTO proyecto (corporacion_origen,tipo,numero,periodo_legislativo) VALUES ('senado','proyecto_ley','999/2026S','2026-2027'); SELECT MIN(CHAR_LENGTH(id)), MAX(CHAR_LENGTH(id)) FROM proyecto;", "ok", lambda o: o.split()[-2:] == ["36", "36"])
    prueba("proyecto duplicado por clave natural", "INSERT INTO proyecto (corporacion_origen,tipo,numero,periodo_legislativo) VALUES ('senado','proyecto_ley','123/2026S','2026-2027');", 1062)
    prueba("enumerado inválido (tipo de proyecto)", "INSERT INTO proyecto (corporacion_origen,tipo,numero,periodo_legislativo) VALUES ('senado','otra_cosa','1/1','2026-2027');", 1265)
    prueba("origen de la captura por defecto = programada", f"SELECT ultima_captura_origen FROM proyecto WHERE id='{P1}';", "ok", lambda o: o == "programada")

    # --- hitos: clave natural y votación (D13-20)
    prueba("hito", f"INSERT INTO hito (proyecto_id,tipo,fecha) VALUES ('{P1}','radicacion','2026-08-01');", "ok")
    prueba("hito repetido con instancia NULL (la clave natural lo detecta)", f"INSERT INTO hito (proyecto_id,tipo,fecha) VALUES ('{P1}','radicacion','2026-08-01');", 1062)
    prueba("hito mismo tipo y fecha, otra instancia", f"INSERT INTO hito (proyecto_id,tipo,fecha,instancia) VALUES ('{P1}','radicacion','2026-08-01','Comisión Primera');", "ok")
    prueba("hito con votación completa", f"INSERT INTO hito (proyecto_id,tipo,fecha,instancia,votacion_resultado,votos_favor,votos_contra) VALUES ('{P1}','aprobacion_comision','2026-09-10','Comisión Primera','aprobado',10,3);", "ok")
    prueba("hito con conteo pero sin resultado (CHECK)", f"INSERT INTO hito (proyecto_id,tipo,fecha,votos_favor) VALUES ('{P1}','aprobacion_plenaria','2026-09-20',5);", 3819)
    prueba("hito con resultado inválido", f"INSERT INTO hito (proyecto_id,tipo,fecha,votacion_resultado) VALUES ('{P1}','aprobacion_plenaria','2026-09-21','talvez');", 1265)
    prueba("instancia_clave generada", f"SELECT CONCAT('[', instancia_clave, ']') FROM hito WHERE proyecto_id='{P1}' AND tipo='radicacion' AND instancia IS NULL;", "ok", lambda o: o == "[]")

    # --- sesiones
    prueba("sesión plenaria", "INSERT INTO sesion (tipo,corporacion,fecha_hora) VALUES ('plenaria','senado','2026-11-03 14:00:00');", "ok")
    prueba("sesión plenaria repetida (clave natural con comisión NULL)", "INSERT INTO sesion (tipo,corporacion,fecha_hora) VALUES ('plenaria','senado','2026-11-03 14:00:00');", 1062)
    prueba("sesión de comisión sin comisión (CHECK)", "INSERT INTO sesion (tipo,corporacion,fecha_hora) VALUES ('comision','camara','2026-11-04 09:00:00');", 3819)
    prueba("sesión de comisión", "INSERT INTO sesion (tipo,corporacion,comision_id,fecha_hora) VALUES ('comision','camara',2,'2026-11-04 09:00:00');", "ok")
    prueba("comision_clave generada para plenaria = 0", "SELECT comision_clave FROM sesion WHERE tipo='plenaria';", "ok", lambda o: o == "0")

    # --- documentos
    prueba("documento", f"INSERT INTO documento (proyecto_id,tipo,url_origen,texto_extraido) VALUES ('{P1}','texto_radicado','https://www.senado.gov.co/a.pdf','El proyecto modifica el régimen de contratación estatal y fortalece la transparencia.');", "ok")
    prueba("documento repetido (proyecto + URL)", f"INSERT INTO documento (proyecto_id,tipo,url_origen) VALUES ('{P1}','texto_radicado','https://www.senado.gov.co/a.pdf');", 1062)
    prueba("mismo documento en otro proyecto (permitido)", f"INSERT INTO documento (proyecto_id,tipo,url_origen) VALUES ('{P2}','texto_radicado','https://www.senado.gov.co/a.pdf');", "ok")
    prueba("documento sin proyecto, repetido (limitación conocida: NO lo detecta)", "INSERT INTO documento (tipo,url_origen) VALUES ('gaceta_congreso','https://x.gov.co/g.pdf'),('gaceta_congreso','https://x.gov.co/g.pdf');", "ok")
    prueba("url_hash de 64 caracteres", f"SELECT CHAR_LENGTH(url_hash) FROM documento WHERE proyecto_id='{P1}';", "ok", lambda o: o == "64")

    # --- impacto
    prueba("impacto 'reportado' sin monto (CHECK)", f"INSERT INTO impacto_proyecto (proyecto_id,fiscal_estado) VALUES ('{P1}','reportado');", 3819)
    prueba("impacto 'declarado_sin_impacto' sin monto", f"INSERT INTO impacto_proyecto (proyecto_id,fiscal_estado,social_estado) VALUES ('{P1}','declarado_sin_impacto','en_tramite_ministerio');", "ok")
    prueba("impacto con estado inválido", f"INSERT INTO impacto_proyecto (proyecto_id,fiscal_estado) VALUES ('{P2}','quizas');", 1265)

    # --- medios (D13-24)
    prueba("medios nacionales e internacionales", "INSERT INTO fuente_noticia (nombre,tipo,alcance,url_base) VALUES ('El Tiempo','medio','nacional','https://eltiempo.com'),('El Espectador','medio','nacional','https://elespectador.com'),('The New York Times','medio','internacional','https://nytimes.com'),('Corte Constitucional','institucional',NULL,'https://corteconstitucional.gov.co');", "ok")
    prueba("institucional con alcance (CHECK)", "INSERT INTO fuente_noticia (nombre,tipo,alcance,url_base) VALUES ('Fiscalía','institucional','nacional','https://fiscalia.gov.co');", 3819)
    prueba("ranking nacional posición 1 y 2", "INSERT INTO ranking_medios (fecha_corte,alcance,posicion,fuente_id,fuente_ranking) VALUES ('2026-11-02','nacional',1,1,'por definir (OQ-06)'),('2026-11-02','nacional',2,2,'por definir (OQ-06)');", "ok")
    prueba("ranking internacional posición 1 (misma posición, otro alcance)", "INSERT INTO ranking_medios (fecha_corte,alcance,posicion,fuente_id,fuente_ranking) VALUES ('2026-11-02','internacional',1,3,'por definir (OQ-06)');", "ok")
    prueba("ranking posición 6 (CHECK)", "INSERT INTO ranking_medios (fecha_corte,alcance,posicion,fuente_id,fuente_ranking) VALUES ('2026-11-02','nacional',6,1,'x');", 3819)
    prueba("ranking con la misma posición y alcance", "INSERT INTO ranking_medios (fecha_corte,alcance,posicion,fuente_id,fuente_ranking) VALUES ('2026-11-02','nacional',1,2,'x');", 1062)
    prueba("ranking con el mismo medio dos veces en el alcance", "INSERT INTO ranking_medios (fecha_corte,alcance,posicion,fuente_id,fuente_ranking) VALUES ('2026-11-02','nacional',3,1,'x');", 1062)

    # --- búsqueda de texto completo (RF-CON-02, H-44)
    prueba("FULLTEXT: 'contratacion' sin tilde encuentra 'contratación'", "SELECT COUNT(*) FROM proyecto WHERE MATCH(titulo) AGAINST('+contratacion' IN BOOLEAN MODE);", "ok", lambda o: o == "1")
    prueba("FULLTEXT: 'CONTRATACIÓN' en mayúsculas", "SELECT COUNT(*) FROM proyecto WHERE MATCH(titulo) AGAINST('+CONTRATACIÓN' IN BOOLEAN MODE);", "ok", lambda o: o == "1")
    prueba("FULLTEXT en el texto del documento (LONGTEXT)", "SELECT COUNT(*) FROM documento WHERE MATCH(titulo, texto_extraido) AGAINST('+transparencia' IN BOOLEAN MODE);", "ok", lambda o: o == "1")
    prueba("H-44: 'ley' NO encuentra 'leyes' (sin raíces del español)", "SELECT COUNT(*) FROM proyecto WHERE MATCH(titulo) AGAINST('+ley' IN BOOLEAN MODE);", "ok", lambda o: o == "0")

    # --- ejecuciones, cambios y resumen diario
    E1 = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee"
    prueba("ejecución programada (sin proyecto)", f"INSERT INTO ejecucion_scraping (id,objetivo,disparador,estado) VALUES ('{E1}','proyectos','programado','completada');", "ok")
    prueba("ejecución por demanda ligada a un proyecto", f"INSERT INTO ejecucion_scraping (id,objetivo,disparador,proyecto_id,estado) VALUES ('{E1[:-1]}f','captura_proyecto','demanda','{P2}','completada');", "ok")
    prueba("cambio con resumen inexistente (FK)", f"INSERT INTO cambio_proyecto (proyecto_id,ejecucion_id,tipo_cambio,fecha,incluido_en_resumen) VALUES ('{P1}','{E1}','cambio_estado','2026-11-03','2026-11-03');", 1452)
    prueba("resumen diario", "INSERT INTO resumen_diario (fecha,schema_version,sin_novedad,contenido) VALUES ('2026-11-03','1',FALSE,JSON_OBJECT('cambios',JSON_ARRAY(),'sesionesNuevas',JSON_ARRAY()));", "ok")
    prueba("cambio ligado al resumen", f"INSERT INTO cambio_proyecto (proyecto_id,ejecucion_id,tipo_cambio,valor_anterior,valor_nuevo,fecha,incluido_en_resumen) VALUES ('{P1}','{E1}','cambio_estado','Radicado','En ponencia','2026-11-03','2026-11-03');", "ok")
    prueba("cambios pendientes del JSON (programado y sin incluir)", f"INSERT INTO cambio_proyecto (proyecto_id,ejecucion_id,tipo_cambio,fecha) VALUES ('{P1}','{E1}','hito_nuevo','2026-11-04'); SELECT COUNT(*) FROM cambio_proyecto c JOIN ejecucion_scraping e ON e.id=c.ejecucion_id WHERE e.disparador='programado' AND c.incluido_en_resumen IS NULL;", "ok", lambda o: o.split()[-1] == "1")
    prueba("ficha: campos_faltantes por defecto = []", f"INSERT INTO ficha_plantilla (tipo,version,esquema) VALUES ('ley','1',JSON_OBJECT()); INSERT INTO ficha_tecnica (proyecto_id,plantilla_id,fuente_relatoria,campos,estado_validacion) VALUES ('{P1}',1,'senado',JSON_OBJECT(),'incompleta'); SELECT campos_faltantes FROM ficha_tecnica;", "ok", lambda o: o.split()[-1] == "[]")

    # --- anonimización de la IP a los 30 días (D13-15)
    prueba("registro de eventos", "INSERT INTO registro_evento (ocurrido_at,accion,objeto,ip,resultado) VALUES (UTC_TIMESTAMP(6) - INTERVAL 31 DAY,'consulta','/proyectos','190.1.2.3','ok'),(UTC_TIMESTAMP(6),'consulta','/proyectos','2800:484::1','ok');", "ok")
    prueba("anonimizar IP de más de 30 días", "UPDATE registro_evento SET ip = NULL WHERE ip IS NOT NULL AND ocurrido_at < UTC_TIMESTAMP(6) - INTERVAL 30 DAY; SELECT SUM(ip IS NULL), SUM(ip IS NOT NULL), COUNT(*) FROM registro_evento;", "ok", lambda o: o.split()[-3:] == ["1", "1", "2"])

    # --- cascadas
    prueba("borrar un proyecto borra sus hitos y documentos (CASCADE)", f"DELETE FROM proyecto WHERE id='{P1}'; SELECT (SELECT COUNT(*) FROM hito WHERE proyecto_id='{P1}'), (SELECT COUNT(*) FROM documento WHERE proyecto_id='{P1}'), (SELECT COUNT(*) FROM cambio_proyecto WHERE proyecto_id='{P1}');", "ok", lambda o: o.split()[-3:] == ["0", "0", "0"])
    prueba("borrar un proyecto deja nula la ejecución (SET NULL)", f"DELETE FROM proyecto WHERE id='{P2}'; SELECT proyecto_id IS NULL FROM ejecucion_scraping WHERE id='{E1[:-1]}f';", "ok", lambda o: o.split()[-1] == "1")
    prueba("no se puede borrar una comisión con proyectos o sesiones (RESTRICT)", "DELETE FROM comision WHERE id=2;", 1451)
finally:
    print("== apagar ==")
    correr([ADMIN, "--no-defaults", "-u", "root", "-h", "127.0.0.1", "-P", PORT, "--protocol=TCP", "shutdown"])
    try: srv.wait(timeout=60)
    except Exception: srv.kill()
    print("  servidor detenido")

print("\n== resultados ==")
for bueno, nombre, esp, obt, det in resultados:
    print(("  ✓ " if bueno else "  ✗ ") + f"{nombre}  [esperado {esp}; obtenido {obt}]" + ("" if bueno else f"  -> {det}"))
print(f"\n{sum(1 for r in resultados if r[0])}/{len(resultados)} pruebas como se esperaba")
