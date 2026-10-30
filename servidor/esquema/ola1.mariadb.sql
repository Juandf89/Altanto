-- =====================================================================
-- Esquema de la Ola 1 para MariaDB 11.8 (hosting compartido de Hostinger). Versión 0.1, 14-oct-2026.
-- Derivado de documentos/esquema_datos.sql v0.3 (MySQL 8.0). NO se ha cargado todavía en MariaDB.
--
-- Diferencias con la v0.3 (todas por MariaDB o por el hosting):
--   * Colación utf8mb4_unicode_ci (la 0900_ai_ci es de MySQL). Insensible a mayúsculas y tildes.
--   * Los id (CHAR(36)) los genera la aplicación: sin DEFAULT (UUID()). Todas las fechas y horas las pone la
--     aplicación (UTC): sin DEFAULT CURRENT_TIMESTAMP ni ON UPDATE.
--   * Sin columnas generadas: url_hash, instancia_clave y comision_clave son columnas normales que escribe la
--     aplicación (SHA-256 de la URL, IFNULL(instancia, ''), IFNULL(comision_id, 0)). Así el mismo SQL corre en
--     SQLite en las pruebas y no se depende de SHA2() dentro de GENERATED.
--   * Solo las 12 tablas de la Ola 1. Las de impacto, brief, ficha y medios (Olas 2 y 3) se agregan después.
--   * sesion lleva en_linea_base e incluida_en_resumen (migración 0002 del backend Python, por aprobar).
--   * ejecucion_scraping.programacion_id queda sin clave foránea: la tabla programacion no es de la Ola 1.
-- La aplicación separa las sentencias por punto y coma: no poner punto y coma dentro de comentarios ni de textos.
-- =====================================================================

CREATE TABLE IF NOT EXISTS esquema_version (
    version     INT NOT NULL PRIMARY KEY,
    aplicada_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS comision (
    id          SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    corporacion ENUM('senado', 'camara') NOT NULL,
    nombre      VARCHAR(200) NOT NULL,
    tipo        ENUM('constitucional_permanente', 'legal', 'accidental') NOT NULL,
    UNIQUE KEY uq_comision (corporacion, nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS proyecto (
    id                       CHAR(36) NOT NULL PRIMARY KEY,
    corporacion_origen       ENUM('senado', 'camara') NOT NULL,
    tipo                     ENUM('proyecto_ley', 'proyecto_acto_legislativo') NOT NULL,
    numero                   VARCHAR(40) NOT NULL,
    numero_cruzado           VARCHAR(40),
    periodo_legislativo      VARCHAR(20) NOT NULL,
    titulo                   TEXT,
    objeto                   TEXT,
    objeto_fuente            VARCHAR(12),
    fecha_radicacion         DATE,
    comision_id              SMALLINT UNSIGNED,
    etapa                    VARCHAR(200),
    estado_actual            VARCHAR(200),
    url_fuente               TEXT,
    hash_contenido           CHAR(64),
    ultima_captura_at        DATETIME(6),
    ultima_captura_origen    ENUM('programada', 'demanda') NOT NULL DEFAULT 'programada',
    linea_base_programada    JSON,
    linea_base_programada_at DATETIME(6),
    creado_at                DATETIME(6) NOT NULL,
    actualizado_at           DATETIME(6) NOT NULL,
    UNIQUE KEY uq_proyecto_natural (corporacion_origen, tipo, numero, periodo_legislativo),
    KEY idx_proyecto_radicacion (fecha_radicacion),
    KEY idx_proyecto_comision (comision_id),
    FULLTEXT KEY ft_proyecto_titulo (titulo),
    CONSTRAINT fk_proyecto_comision FOREIGN KEY (comision_id) REFERENCES comision (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS participante (
    id          CHAR(36) NOT NULL PRIMARY KEY,
    nombre      VARCHAR(300) NOT NULL,
    tipo        ENUM('congresista', 'ministro', 'entidad', 'iniciativa_popular') NOT NULL,
    corporacion ENUM('senado', 'camara'),
    bancada     VARCHAR(200)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS proyecto_participante (
    proyecto_id     CHAR(36) NOT NULL,
    participante_id CHAR(36) NOT NULL,
    rol             ENUM('autor', 'ponente', 'coordinador_ponente') NOT NULL,
    PRIMARY KEY (proyecto_id, participante_id, rol),
    CONSTRAINT fk_pp_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_pp_participante FOREIGN KEY (participante_id) REFERENCES participante (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS documento (
    id                 CHAR(36) NOT NULL PRIMARY KEY,
    proyecto_id        CHAR(36),
    tipo               ENUM('texto_radicado', 'ficha_tecnica_ley', 'ficha_tecnica_acto_legislativo',
                            'gaceta_congreso', 'informe_legislativo_senado') NOT NULL,
    titulo             TEXT,
    gaceta_numero      VARCHAR(40),
    gaceta_fecha       DATE,
    url_origen         TEXT NOT NULL,
    url_hash           CHAR(64) NOT NULL,
    almacenamiento_uri TEXT,
    hash_sha256        CHAR(64),
    texto_extraido     LONGTEXT,
    capturado_at       DATETIME(6) NOT NULL,
    UNIQUE KEY uq_documento_natural (proyecto_id, url_hash),
    KEY idx_documento_proyecto (proyecto_id, tipo),
    FULLTEXT KEY ft_documento_texto (titulo, texto_extraido),
    CONSTRAINT fk_documento_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hito (
    id                 CHAR(36) NOT NULL PRIMARY KEY,
    proyecto_id        CHAR(36) NOT NULL,
    tipo               ENUM('radicacion', 'publicacion_gaceta', 'reparto', 'ponencia_primer_debate',
                            'aprobacion_comision', 'ponencia_segundo_debate', 'aprobacion_plenaria',
                            'conciliacion', 'sancion', 'archivo', 'otro') NOT NULL,
    fecha              DATE NOT NULL,
    corporacion        ENUM('senado', 'camara'),
    instancia          VARCHAR(200),
    descripcion        TEXT,
    documento_id       CHAR(36),
    votacion_resultado ENUM('aprobado', 'negado', 'otro'),
    votos_favor        INT UNSIGNED,
    votos_contra       INT UNSIGNED,
    instancia_clave    VARCHAR(200) NOT NULL,
    CONSTRAINT chk_hito_votacion CHECK (votacion_resultado IS NOT NULL OR (votos_favor IS NULL AND votos_contra IS NULL)),
    UNIQUE KEY uq_hito_natural (proyecto_id, tipo, fecha, instancia_clave),
    KEY idx_hito_proyecto_fecha (proyecto_id, fecha),
    CONSTRAINT fk_hito_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_hito_documento FOREIGN KEY (documento_id) REFERENCES documento (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resumen_diario (
    fecha          DATE NOT NULL PRIMARY KEY,
    schema_version VARCHAR(20) NOT NULL,
    sin_novedad    BOOLEAN NOT NULL,
    contenido      JSON NOT NULL,
    generado_at    DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sesion (
    id                  CHAR(36) NOT NULL PRIMARY KEY,
    tipo                ENUM('comision', 'plenaria') NOT NULL,
    corporacion         ENUM('senado', 'camara') NOT NULL,
    comision_id         SMALLINT UNSIGNED,
    fecha_hora          DATETIME(6) NOT NULL,
    orden_del_dia_url   TEXT,
    comision_clave      SMALLINT UNSIGNED NOT NULL,
    en_linea_base       BOOLEAN NOT NULL DEFAULT FALSE,
    incluida_en_resumen DATE,
    CONSTRAINT chk_sesion_comision CHECK (tipo = 'plenaria' OR comision_id IS NOT NULL),
    UNIQUE KEY uq_sesion_natural (tipo, corporacion, comision_clave, fecha_hora),
    KEY idx_sesion_fecha (fecha_hora),
    CONSTRAINT fk_sesion_comision FOREIGN KEY (comision_id) REFERENCES comision (id),
    CONSTRAINT fk_sesion_resumen FOREIGN KEY (incluida_en_resumen) REFERENCES resumen_diario (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sesion_proyecto (
    sesion_id   CHAR(36) NOT NULL,
    proyecto_id CHAR(36) NOT NULL,
    PRIMARY KEY (sesion_id, proyecto_id),
    CONSTRAINT fk_sp_sesion FOREIGN KEY (sesion_id) REFERENCES sesion (id) ON DELETE CASCADE,
    CONSTRAINT fk_sp_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ejecucion_scraping (
    id                     CHAR(36) NOT NULL PRIMARY KEY,
    programacion_id        INT UNSIGNED,
    objetivo               ENUM('proyectos', 'documentos', 'hitos', 'agenda', 'noticias',
                                'ranking_medios', 'captura_proyecto') NOT NULL,
    disparador             ENUM('programado', 'demanda', 'manual') NOT NULL,
    proyecto_id            CHAR(36),
    parametros             JSON,
    estado                 ENUM('en_cola', 'en_curso', 'completada', 'fallida') NOT NULL,
    iniciada_at            DATETIME(6),
    finalizada_at          DATETIME(6),
    registros_nuevos       INT NOT NULL DEFAULT 0,
    registros_actualizados INT NOT NULL DEFAULT 0,
    error                  TEXT,
    KEY idx_ejecucion_estado (estado, iniciada_at),
    KEY idx_ejecucion_proyecto (proyecto_id, iniciada_at),
    CONSTRAINT fk_ejecucion_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cambio_proyecto (
    id                  CHAR(36) NOT NULL PRIMARY KEY,
    proyecto_id         CHAR(36) NOT NULL,
    ejecucion_id        CHAR(36) NOT NULL,
    detectado_at        DATETIME(6) NOT NULL,
    tipo_cambio         ENUM('cambio_estado', 'cambio_etapa', 'hito_nuevo', 'otro') NOT NULL,
    valor_anterior      TEXT,
    valor_nuevo         TEXT,
    fecha               DATE NOT NULL,
    url_fuente          TEXT,
    incluido_en_resumen DATE,
    KEY idx_cambio_proyecto (proyecto_id, detectado_at),
    KEY idx_cambio_pendiente (incluido_en_resumen, detectado_at),
    CONSTRAINT fk_cambio_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_cambio_ejecucion FOREIGN KEY (ejecucion_id) REFERENCES ejecucion_scraping (id),
    CONSTRAINT fk_cambio_resumen FOREIGN KEY (incluido_en_resumen) REFERENCES resumen_diario (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS registro_evento (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ocurrido_at DATETIME(6) NOT NULL,
    accion      VARCHAR(100) NOT NULL,
    objeto      VARCHAR(500),
    ip          VARCHAR(45),
    resultado   VARCHAR(100) NOT NULL,
    KEY idx_registro_evento_fecha (ocurrido_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
;

-- Medios (Ola 3, adelantada). Se guardan solo fuente, fecha, titular y enlace (RF-MED-05, H-18).
CREATE TABLE IF NOT EXISTS fuente_noticia (
    id       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    clave    VARCHAR(60) NOT NULL,
    nombre   VARCHAR(200) NOT NULL,
    tipo     ENUM('institucional', 'medio') NOT NULL,
    alcance  ENUM('nacional', 'internacional'),
    url_base VARCHAR(500) NOT NULL,
    activa   BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uq_fuente_clave (clave),
    CONSTRAINT chk_fuente_alcance CHECK (tipo = 'medio' OR alcance IS NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS noticia (
    id                CHAR(36) NOT NULL PRIMARY KEY,
    fuente_id         INT UNSIGNED NOT NULL,
    titular           TEXT NOT NULL,
    url               TEXT NOT NULL,
    url_hash          CHAR(64) NOT NULL,
    fecha_publicacion DATETIME(6) NOT NULL,
    tema              VARCHAR(200),
    capturada_at      DATETIME(6) NOT NULL,
    UNIQUE KEY uq_noticia_url (url_hash),
    KEY idx_noticia_fecha (fecha_publicacion),
    KEY idx_noticia_fuente (fuente_id, fecha_publicacion),
    KEY idx_noticia_tema (tema, fecha_publicacion),
    CONSTRAINT fk_noticia_fuente FOREIGN KEY (fuente_id) REFERENCES fuente_noticia (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ranking_medios (
    fecha_corte    DATE NOT NULL,
    alcance        ENUM('nacional', 'internacional') NOT NULL,
    posicion       TINYINT UNSIGNED NOT NULL,
    fuente_id      INT UNSIGNED NOT NULL,
    metrica        VARCHAR(100),
    valor          DECIMAL(20, 4),
    fuente_ranking VARCHAR(500) NOT NULL,
    PRIMARY KEY (fecha_corte, alcance, posicion),
    UNIQUE KEY uq_ranking_fuente (fecha_corte, alcance, fuente_id),
    CONSTRAINT chk_ranking_posicion CHECK (posicion BETWEEN 1 AND 5),
    CONSTRAINT fk_ranking_fuente FOREIGN KEY (fuente_id) REFERENCES fuente_noticia (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
