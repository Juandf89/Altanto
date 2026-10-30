-- Gemelo de ola1.mariadb.sql para SQLite: solo desarrollo local y pruebas. Mismas tablas y columnas
-- (una prueba lo comprueba). Los ENUM pasan a TEXT con CHECK. Sin FULLTEXT: la búsqueda usa LIKE.

CREATE TABLE IF NOT EXISTS esquema_version (
    version     INTEGER NOT NULL PRIMARY KEY,
    aplicada_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS comision (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    corporacion TEXT NOT NULL CHECK (corporacion IN ('senado', 'camara')),
    nombre      TEXT NOT NULL,
    tipo        TEXT NOT NULL CHECK (tipo IN ('constitucional_permanente', 'legal', 'accidental')),
    UNIQUE (corporacion, nombre)
);

CREATE TABLE IF NOT EXISTS proyecto (
    id                       TEXT NOT NULL PRIMARY KEY,
    corporacion_origen       TEXT NOT NULL CHECK (corporacion_origen IN ('senado', 'camara')),
    tipo                     TEXT NOT NULL CHECK (tipo IN ('proyecto_ley', 'proyecto_acto_legislativo')),
    numero                   TEXT NOT NULL,
    numero_cruzado           TEXT,
    periodo_legislativo      TEXT NOT NULL,
    titulo                   TEXT,
    objeto                   TEXT,
    objeto_fuente            TEXT,
    fecha_radicacion         TEXT,
    comision_id              INTEGER REFERENCES comision (id),
    etapa                    TEXT,
    estado_actual            TEXT,
    url_fuente               TEXT,
    hash_contenido           TEXT,
    ultima_captura_at        TEXT,
    ultima_captura_origen    TEXT NOT NULL DEFAULT 'programada' CHECK (ultima_captura_origen IN ('programada', 'demanda')),
    linea_base_programada    TEXT,
    linea_base_programada_at TEXT,
    creado_at                TEXT NOT NULL,
    actualizado_at           TEXT NOT NULL,
    UNIQUE (corporacion_origen, tipo, numero, periodo_legislativo)
);

CREATE TABLE IF NOT EXISTS participante (
    id          TEXT NOT NULL PRIMARY KEY,
    nombre      TEXT NOT NULL,
    tipo        TEXT NOT NULL CHECK (tipo IN ('congresista', 'ministro', 'entidad', 'iniciativa_popular')),
    corporacion TEXT CHECK (corporacion IN ('senado', 'camara')),
    bancada     TEXT
);

CREATE TABLE IF NOT EXISTS proyecto_participante (
    proyecto_id     TEXT NOT NULL REFERENCES proyecto (id) ON DELETE CASCADE,
    participante_id TEXT NOT NULL REFERENCES participante (id),
    rol             TEXT NOT NULL CHECK (rol IN ('autor', 'ponente', 'coordinador_ponente')),
    PRIMARY KEY (proyecto_id, participante_id, rol)
);

CREATE TABLE IF NOT EXISTS documento (
    id                 TEXT NOT NULL PRIMARY KEY,
    proyecto_id        TEXT REFERENCES proyecto (id) ON DELETE CASCADE,
    tipo               TEXT NOT NULL CHECK (tipo IN ('texto_radicado', 'ficha_tecnica_ley', 'ficha_tecnica_acto_legislativo',
                                                     'gaceta_congreso', 'informe_legislativo_senado')),
    titulo             TEXT,
    gaceta_numero      TEXT,
    gaceta_fecha       TEXT,
    url_origen         TEXT NOT NULL,
    url_hash           TEXT NOT NULL,
    almacenamiento_uri TEXT,
    hash_sha256        TEXT,
    texto_extraido     TEXT,
    capturado_at       TEXT NOT NULL,
    UNIQUE (proyecto_id, url_hash)
);

CREATE TABLE IF NOT EXISTS hito (
    id                 TEXT NOT NULL PRIMARY KEY,
    proyecto_id        TEXT NOT NULL REFERENCES proyecto (id) ON DELETE CASCADE,
    tipo               TEXT NOT NULL CHECK (tipo IN ('radicacion', 'publicacion_gaceta', 'reparto', 'ponencia_primer_debate',
                                                    'aprobacion_comision', 'ponencia_segundo_debate', 'aprobacion_plenaria',
                                                    'conciliacion', 'sancion', 'archivo', 'otro')),
    fecha              TEXT NOT NULL,
    corporacion        TEXT CHECK (corporacion IN ('senado', 'camara')),
    instancia          TEXT,
    descripcion        TEXT,
    documento_id       TEXT REFERENCES documento (id),
    votacion_resultado TEXT CHECK (votacion_resultado IN ('aprobado', 'negado', 'otro')),
    votos_favor        INTEGER,
    votos_contra       INTEGER,
    instancia_clave    TEXT NOT NULL,
    CHECK (votacion_resultado IS NOT NULL OR (votos_favor IS NULL AND votos_contra IS NULL)),
    UNIQUE (proyecto_id, tipo, fecha, instancia_clave)
);

CREATE TABLE IF NOT EXISTS resumen_diario (
    fecha          TEXT NOT NULL PRIMARY KEY,
    schema_version TEXT NOT NULL,
    sin_novedad    INTEGER NOT NULL,
    contenido      TEXT NOT NULL,
    generado_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sesion (
    id                  TEXT NOT NULL PRIMARY KEY,
    tipo                TEXT NOT NULL CHECK (tipo IN ('comision', 'plenaria')),
    corporacion         TEXT NOT NULL CHECK (corporacion IN ('senado', 'camara')),
    comision_id         INTEGER REFERENCES comision (id),
    fecha_hora          TEXT NOT NULL,
    orden_del_dia_url   TEXT,
    comision_clave      INTEGER NOT NULL,
    en_linea_base       INTEGER NOT NULL DEFAULT 0,
    incluida_en_resumen TEXT REFERENCES resumen_diario (fecha),
    CHECK (tipo = 'plenaria' OR comision_id IS NOT NULL),
    UNIQUE (tipo, corporacion, comision_clave, fecha_hora)
);

CREATE TABLE IF NOT EXISTS sesion_proyecto (
    sesion_id   TEXT NOT NULL REFERENCES sesion (id) ON DELETE CASCADE,
    proyecto_id TEXT NOT NULL REFERENCES proyecto (id) ON DELETE CASCADE,
    PRIMARY KEY (sesion_id, proyecto_id)
);

CREATE TABLE IF NOT EXISTS ejecucion_scraping (
    id                     TEXT NOT NULL PRIMARY KEY,
    programacion_id        INTEGER,
    objetivo               TEXT NOT NULL CHECK (objetivo IN ('proyectos', 'documentos', 'hitos', 'agenda', 'noticias',
                                                            'ranking_medios', 'captura_proyecto')),
    disparador             TEXT NOT NULL CHECK (disparador IN ('programado', 'demanda', 'manual')),
    proyecto_id            TEXT REFERENCES proyecto (id) ON DELETE SET NULL,
    parametros             TEXT,
    estado                 TEXT NOT NULL CHECK (estado IN ('en_cola', 'en_curso', 'completada', 'fallida')),
    iniciada_at            TEXT,
    finalizada_at          TEXT,
    registros_nuevos       INTEGER NOT NULL DEFAULT 0,
    registros_actualizados INTEGER NOT NULL DEFAULT 0,
    error                  TEXT
);

CREATE TABLE IF NOT EXISTS cambio_proyecto (
    id                  TEXT NOT NULL PRIMARY KEY,
    proyecto_id         TEXT NOT NULL REFERENCES proyecto (id) ON DELETE CASCADE,
    ejecucion_id        TEXT NOT NULL REFERENCES ejecucion_scraping (id),
    detectado_at        TEXT NOT NULL,
    tipo_cambio         TEXT NOT NULL CHECK (tipo_cambio IN ('cambio_estado', 'cambio_etapa', 'hito_nuevo', 'otro')),
    valor_anterior      TEXT,
    valor_nuevo         TEXT,
    fecha               TEXT NOT NULL,
    url_fuente          TEXT,
    incluido_en_resumen TEXT REFERENCES resumen_diario (fecha)
);

CREATE TABLE IF NOT EXISTS registro_evento (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    ocurrido_at TEXT NOT NULL,
    accion      TEXT NOT NULL,
    objeto      TEXT,
    ip          TEXT,
    resultado   TEXT NOT NULL
)
;

CREATE TABLE IF NOT EXISTS fuente_noticia (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    clave    TEXT NOT NULL UNIQUE,
    nombre   TEXT NOT NULL,
    tipo     TEXT NOT NULL CHECK (tipo IN ('institucional', 'medio')),
    alcance  TEXT CHECK (alcance IN ('nacional', 'internacional')),
    url_base TEXT NOT NULL,
    activa   INTEGER NOT NULL DEFAULT 1,
    CHECK (tipo = 'medio' OR alcance IS NULL)
);

CREATE TABLE IF NOT EXISTS noticia (
    id                TEXT NOT NULL PRIMARY KEY,
    fuente_id         INTEGER NOT NULL REFERENCES fuente_noticia (id),
    titular           TEXT NOT NULL,
    url               TEXT NOT NULL,
    url_hash          TEXT NOT NULL UNIQUE,
    fecha_publicacion TEXT NOT NULL,
    tema              TEXT,
    capturada_at      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_noticia_fecha ON noticia (fecha_publicacion);

CREATE INDEX IF NOT EXISTS idx_noticia_fuente ON noticia (fuente_id, fecha_publicacion);

CREATE INDEX IF NOT EXISTS idx_noticia_tema ON noticia (tema, fecha_publicacion);

CREATE TABLE IF NOT EXISTS ranking_medios (
    fecha_corte    TEXT NOT NULL,
    alcance        TEXT NOT NULL CHECK (alcance IN ('nacional', 'internacional')),
    posicion       INTEGER NOT NULL CHECK (posicion BETWEEN 1 AND 5),
    fuente_id      INTEGER NOT NULL REFERENCES fuente_noticia (id),
    metrica        TEXT,
    valor          REAL,
    fuente_ranking TEXT NOT NULL,
    PRIMARY KEY (fecha_corte, alcance, posicion),
    UNIQUE (fecha_corte, alcance, fuente_id)
)
