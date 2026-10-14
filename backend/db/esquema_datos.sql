-- =====================================================================
-- Esquema de datos - API Legislativa Colombia
-- Versión 0.3 (13 de octubre de 2026). Motor: MySQL 8.0 (InnoDB), D13-21. Borrador para revisión.
-- Regla transversal: todo dato de impacto trae estado_dato y evidencia.
--
-- Cambios de la v0.2 (PostgreSQL 15) a la v0.3 (MySQL 8.0):
--   * Enumerados: columnas ENUM en línea (no hay CREATE TYPE). Los mismos conjuntos de valores se
--     repiten donde se usan y deben coincidir con los esquemas de openapi.yaml.
--   * uuid -> CHAR(36) con DEFAULT (UUID()); jsonb -> JSON; text[] -> JSON; inet -> VARCHAR(45);
--     timestamptz -> DATETIME(6) en UTC (el servidor o la sesión usan time_zone '+00:00'; la API
--     convierte a la hora de Bogotá, P-12); serial/identity -> AUTO_INCREMENT.
--   * Búsqueda de texto completo: índices FULLTEXT en proyecto.titulo y documento (titulo,
--     texto_extraido) en lugar de tsvector/GIN. La colación utf8mb4_0900_ai_ci hace las
--     comparaciones insensibles a mayúsculas y acentos (reemplaza a unaccent). No hay derivación
--     de raíces del español ni pg_trgm; la consulta debe unir ambos índices (RF-CON-02, palanca L5).
--   * UNIQUE ... NULLS NOT DISTINCT no existe en MySQL (los NULL son distintos en un único):
--     hito y sesion usan una columna generada con IFNULL; documento y noticia usan url_hash
--     (SHA-256 de la URL) porque no se puede indexar un TEXT completo.
--   * Sin índices parciales (WHERE): idx_cambio_pendiente y registro_evento usan índices completos.
--   * Sin CREATE EXTENSION.
--   * ranking_medios y fuente_noticia: 5 medios más leídos del país y 5 a nivel internacional (D13-24).
-- Heredado de la v0.2: fuera de la beta e invariable aquí, no existen las tablas usuario,
-- proyecto_priorizado, suscripcion_alerta, notificacion, malla_pregunta, malla_respuesta,
-- malla_respuesta_evidencia ni seleccion_medio_usuario (ver esquema_datos.v0.1.sql).
-- Las tablas de impacto, brief y ficha son de la Ola 2; las de medios, de la Ola 3.
--
-- Crear la base con:
--   CREATE DATABASE operador_legislativo CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
--   USE operador_legislativo;
-- =====================================================================

SET NAMES utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Núcleo legislativo
-- ---------------------------------------------------------------------
CREATE TABLE comision (
    id          SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    corporacion ENUM('senado', 'camara') NOT NULL,
    nombre      VARCHAR(200) NOT NULL,
    tipo        ENUM('constitucional_permanente', 'legal', 'accidental') NOT NULL,
    UNIQUE KEY uq_comision (corporacion, nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE proyecto (
    id                  CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    corporacion_origen  ENUM('senado', 'camara') NOT NULL,
    tipo                ENUM('proyecto_ley', 'proyecto_acto_legislativo') NOT NULL,
    numero              VARCHAR(40)  NOT NULL,
    numero_cruzado      VARCHAR(40),                  -- número en la otra corporación
    periodo_legislativo VARCHAR(20)  NOT NULL,        -- ej. '2026-2027'
    titulo              TEXT,
    fecha_radicacion    DATE,
    comision_id         SMALLINT UNSIGNED,
    etapa               VARCHAR(200),
    estado_actual       VARCHAR(200),
    url_fuente          TEXT,
    hash_contenido      CHAR(64),
    ultima_captura_at   DATETIME(6),
    -- D13-12: la captura bajo demanda se guarda en estas mismas tablas. Una captura nunca
    -- reemplaza lo que cargó la tarea programada dentro del umbral de vigencia (RF-ING-10).
    ultima_captura_origen ENUM('programada', 'demanda') NOT NULL DEFAULT 'programada',
    -- H-35: estado (campos y claves naturales de hitos y sesiones) que dejó la última corrida
    -- PROGRAMADA. Es la base de comparación de RF-TRK-04: una captura bajo demanda intermedia
    -- no la modifica, así que no oculta cambios al resumen diario. NULL = primera carga
    -- (no se reportan cambios).
    linea_base_programada    JSON,
    linea_base_programada_at DATETIME(6),
    creado_at           DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    actualizado_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    UNIQUE KEY uq_proyecto_natural (corporacion_origen, tipo, numero, periodo_legislativo),
    KEY idx_proyecto_radicacion (fecha_radicacion),
    KEY idx_proyecto_comision (comision_id),
    FULLTEXT KEY ft_proyecto_titulo (titulo),
    CONSTRAINT fk_proyecto_comision FOREIGN KEY (comision_id) REFERENCES comision (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE participante (
    id          CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    nombre      VARCHAR(300) NOT NULL,
    tipo        ENUM('congresista', 'ministro', 'entidad', 'iniciativa_popular') NOT NULL,
    corporacion ENUM('senado', 'camara'),
    bancada     VARCHAR(200)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE proyecto_participante (
    proyecto_id     CHAR(36) NOT NULL,
    participante_id CHAR(36) NOT NULL,
    rol             ENUM('autor', 'ponente', 'coordinador_ponente') NOT NULL,
    PRIMARY KEY (proyecto_id, participante_id, rol),
    CONSTRAINT fk_pp_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_pp_participante FOREIGN KEY (participante_id) REFERENCES participante (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE documento (
    id                 CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    proyecto_id        CHAR(36),
    tipo               ENUM('texto_radicado', 'ficha_tecnica_ley', 'ficha_tecnica_acto_legislativo',
                            'gaceta_congreso', 'informe_legislativo_senado') NOT NULL,
    titulo             TEXT,
    gaceta_numero      VARCHAR(40),
    gaceta_fecha       DATE,
    url_origen         TEXT NOT NULL,
    url_hash           CHAR(64) GENERATED ALWAYS AS (SHA2(url_origen, 256)) STORED,
    almacenamiento_uri TEXT,                          -- copia en repositorio propio
    hash_sha256        CHAR(64),
    texto_extraido     LONGTEXT,
    capturado_at       DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    -- H-40: clave natural para que cada corrida diaria no duplique el documento. Una misma gaceta
    -- puede servir a varios proyectos, por eso la clave incluye el proyecto. Los documentos sin
    -- proyecto (proyecto_id NULL) no quedan protegidos por esta clave: la ingesta debe deduplicarlos
    -- por url_hash.
    UNIQUE KEY uq_documento_natural (proyecto_id, url_hash),
    KEY idx_documento_proyecto (proyecto_id, tipo),
    FULLTEXT KEY ft_documento_texto (titulo, texto_extraido),
    CONSTRAINT fk_documento_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Evidencia reutilizable por impacto y financiación
CREATE TABLE evidencia (
    id           CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    documento_id CHAR(36) NOT NULL,
    pagina       INT,
    extracto     VARCHAR(300) NOT NULL,
    CONSTRAINT fk_evidencia_documento FOREIGN KEY (documento_id) REFERENCES documento (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Escenario 1: impacto (Ola 2). La malla de 35 preguntas salió de la beta (D13-2).
-- declarado_sin_impacto y en_tramite_ministerio registran tal cual lo que declara la etiqueta
-- de la exposición de motivos (RF-CON-10); valores definidos en D13-23.
-- ---------------------------------------------------------------------
CREATE TABLE impacto_proyecto (
    proyecto_id             CHAR(36) NOT NULL PRIMARY KEY,
    fiscal_estado           ENUM('reportado', 'no_reportado', 'no_extraible',
                                 'declarado_sin_impacto', 'en_tramite_ministerio') NOT NULL DEFAULT 'no_reportado',
    fiscal_monto_cop        DECIMAL(20, 2),
    fiscal_horizonte_anios  SMALLINT,
    fiscal_recurrente       BOOLEAN,
    concepto_minhacienda    ENUM('favorable', 'desfavorable', 'condicionado', 'no_emitido', 'no_encontrado'),
    fiscal_evidencia_id     CHAR(36),
    social_estado           ENUM('reportado', 'no_reportado', 'no_extraible',
                                 'declarado_sin_impacto', 'en_tramite_ministerio') NOT NULL DEFAULT 'no_reportado',
    social_poblacion        BIGINT,
    social_descripcion      TEXT,
    social_evidencia_id     CHAR(36),
    actualizado_at          DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    -- un dato "reportado" exige su valor
    CONSTRAINT chk_fiscal_reportado CHECK (fiscal_estado <> 'reportado' OR fiscal_monto_cop IS NOT NULL),
    CONSTRAINT chk_social_reportado CHECK (social_estado <> 'reportado' OR social_poblacion IS NOT NULL),
    CONSTRAINT fk_impacto_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_impacto_fiscal_evidencia FOREIGN KEY (fiscal_evidencia_id) REFERENCES evidencia (id),
    CONSTRAINT fk_impacto_social_evidencia FOREIGN KEY (social_evidencia_id) REFERENCES evidencia (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE impacto_financiacion (
    id           CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    proyecto_id  CHAR(36) NOT NULL,
    fuente       ENUM('pgn', 'sgp', 'sgr', 'recursos_propios', 'cooperacion',
                      'nuevo_tributo', 'reasignacion', 'otra', 'no_especificada') NOT NULL,
    estado       ENUM('reportado', 'no_reportado', 'no_extraible',
                      'declarado_sin_impacto', 'en_tramite_ministerio') NOT NULL DEFAULT 'reportado',
    monto_cop    DECIMAL(20, 2),
    descripcion  TEXT,
    evidencia_id CHAR(36),
    KEY idx_financiacion_proyecto (proyecto_id),
    CONSTRAINT fk_financiacion_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_financiacion_evidencia FOREIGN KEY (evidencia_id) REFERENCES evidencia (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Escenario 2: tracker
-- ---------------------------------------------------------------------
CREATE TABLE hito (
    id           CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    proyecto_id  CHAR(36) NOT NULL,
    tipo         ENUM('radicacion', 'publicacion_gaceta', 'reparto', 'ponencia_primer_debate',
                      'aprobacion_comision', 'ponencia_segundo_debate', 'aprobacion_plenaria',
                      'conciliacion', 'sancion', 'archivo', 'otro') NOT NULL,
    fecha        DATE NOT NULL,
    corporacion  ENUM('senado', 'camara'),
    instancia    VARCHAR(200),
    descripcion  TEXT,
    documento_id CHAR(36),
    -- D13-20: la votación guarda solo el resultado del debate, no el voto de cada congresista.
    -- El conteo solo consta si el portal lo trae.
    votacion_resultado ENUM('aprobado', 'negado', 'otro'),
    votos_favor        INT UNSIGNED,
    votos_contra       INT UNSIGNED,
    -- H-40: clave natural. Dos hitos del mismo tipo, fecha e instancia se tratan como uno; para
    -- el tipo 'otro' puede hacer falta distinguirlos por la instancia. Validar con la evidencia de OL-102.
    -- instancia_clave sustituye a NULLS NOT DISTINCT (en MySQL los NULL son distintos en un único).
    instancia_clave VARCHAR(200) GENERATED ALWAYS AS (IFNULL(instancia, '')) STORED,
    CONSTRAINT chk_hito_votacion CHECK (votacion_resultado IS NOT NULL OR (votos_favor IS NULL AND votos_contra IS NULL)),
    UNIQUE KEY uq_hito_natural (proyecto_id, tipo, fecha, instancia_clave),
    KEY idx_hito_proyecto_fecha (proyecto_id, fecha),
    CONSTRAINT fk_hito_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_hito_documento FOREIGN KEY (documento_id) REFERENCES documento (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE sesion (
    id                CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    tipo              ENUM('comision', 'plenaria') NOT NULL,
    corporacion       ENUM('senado', 'camara') NOT NULL,
    comision_id       SMALLINT UNSIGNED,
    fecha_hora        DATETIME(6) NOT NULL,           -- UTC
    orden_del_dia_url TEXT,
    -- H-40: clave natural; la plenaria no tiene comisión (NULL), por eso la columna generada.
    comision_clave    SMALLINT UNSIGNED GENERATED ALWAYS AS (IFNULL(comision_id, 0)) STORED,
    CONSTRAINT chk_sesion_comision CHECK (tipo = 'plenaria' OR comision_id IS NOT NULL),
    UNIQUE KEY uq_sesion_natural (tipo, corporacion, comision_clave, fecha_hora),
    KEY idx_sesion_fecha (fecha_hora),
    CONSTRAINT fk_sesion_comision FOREIGN KEY (comision_id) REFERENCES comision (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE sesion_proyecto (
    sesion_id   CHAR(36) NOT NULL,
    proyecto_id CHAR(36) NOT NULL,
    PRIMARY KEY (sesion_id, proyecto_id),
    CONSTRAINT fk_sp_sesion FOREIGN KEY (sesion_id) REFERENCES sesion (id) ON DELETE CASCADE,
    CONSTRAINT fk_sp_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Escenario 3: brief y ficha técnica (Ola 2)
-- ---------------------------------------------------------------------
CREATE TABLE brief (
    proyecto_id                CHAR(36) NOT NULL PRIMARY KEY,
    objeto                     TEXT NOT NULL,
    resumen_exposicion_motivos TEXT,
    intencion                  TEXT,
    documento_fuente_id        CHAR(36),
    generado_at                DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_brief_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_brief_documento FOREIGN KEY (documento_fuente_id) REFERENCES documento (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE ficha_plantilla (
    id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    tipo      ENUM('ley', 'acto_legislativo') NOT NULL,
    version   VARCHAR(20) NOT NULL,
    esquema   JSON NOT NULL,                          -- placeholders y su tipo
    vigente   BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uq_ficha_plantilla (tipo, version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE ficha_tecnica (
    id                CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    proyecto_id       CHAR(36) NOT NULL,
    plantilla_id      INT UNSIGNED NOT NULL,
    fuente_relatoria  ENUM('senado', 'camara') NOT NULL,
    campos            JSON NOT NULL,
    campos_faltantes  JSON NOT NULL DEFAULT (JSON_ARRAY()),
    estado_validacion ENUM('completa', 'incompleta', 'pendiente_revision') NOT NULL,
    generada_at       DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    KEY idx_ficha_proyecto (proyecto_id, generada_at DESC),
    CONSTRAINT fk_ficha_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_ficha_plantilla FOREIGN KEY (plantilla_id) REFERENCES ficha_plantilla (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Escenario 4: medios (Ola 3). La selección de medios por usuario salió de la beta:
-- rige la lista fija de DT-03, que son los 5 medios más leídos del país y los 5 más leídos a
-- nivel internacional (D13-24). Falta la fuente y la metodología del ranking (OQ-06).
-- ---------------------------------------------------------------------
CREATE TABLE fuente_noticia (
    id       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre   VARCHAR(200) NOT NULL,
    tipo     ENUM('institucional', 'medio') NOT NULL,
    alcance  ENUM('nacional', 'internacional'),       -- solo para tipo = 'medio'
    url_base VARCHAR(500) NOT NULL,
    activa   BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE KEY uq_fuente_nombre (nombre),
    CONSTRAINT chk_fuente_alcance CHECK (tipo = 'medio' OR alcance IS NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
-- Carga inicial sugerida (institucionales): Corte Suprema de Justicia, Corte Constitucional,
-- Consejo de Estado, Fiscalía General de la Nación, Contraloría, Procuraduría.

CREATE TABLE noticia (
    id                CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    fuente_id         INT UNSIGNED NOT NULL,
    titular           TEXT NOT NULL,
    url               TEXT NOT NULL,
    url_hash          CHAR(64) GENERATED ALWAYS AS (SHA2(url, 256)) STORED,
    fecha_publicacion DATETIME(6) NOT NULL,           -- UTC
    resumen           TEXT,
    hash_contenido    CHAR(64),
    tema              VARCHAR(200),
    capturada_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE KEY uq_noticia_url (url_hash),
    KEY idx_noticia_fecha (fecha_publicacion DESC),
    KEY idx_noticia_fuente (fuente_id, fecha_publicacion DESC),
    CONSTRAINT fk_noticia_fuente FOREIGN KEY (fuente_id) REFERENCES fuente_noticia (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE noticia_proyecto (
    noticia_id  CHAR(36) NOT NULL,
    proyecto_id CHAR(36) NOT NULL,
    puntaje     DECIMAL(4, 3),
    PRIMARY KEY (noticia_id, proyecto_id),
    CONSTRAINT fk_np_noticia FOREIGN KEY (noticia_id) REFERENCES noticia (id) ON DELETE CASCADE,
    CONSTRAINT fk_np_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Dos listas por fecha de corte: las 5 posiciones nacionales y las 5 internacionales (D13-24).
CREATE TABLE ranking_medios (
    fecha_corte    DATE NOT NULL,
    alcance        ENUM('nacional', 'internacional') NOT NULL,
    posicion       TINYINT UNSIGNED NOT NULL,
    fuente_id      INT UNSIGNED NOT NULL,
    metrica        VARCHAR(100),
    valor          DECIMAL(20, 4),
    fuente_ranking VARCHAR(500) NOT NULL,             -- origen y metodología del ranking
    PRIMARY KEY (fecha_corte, alcance, posicion),
    UNIQUE KEY uq_ranking_fuente (fecha_corte, alcance, fuente_id),
    CONSTRAINT chk_ranking_posicion CHECK (posicion BETWEEN 1 AND 5),
    CONSTRAINT fk_ranking_fuente FOREIGN KEY (fuente_id) REFERENCES fuente_noticia (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Ingesta: programación y bitácora de scraping
-- ---------------------------------------------------------------------
CREATE TABLE programacion (
    id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    objetivo   ENUM('proyectos', 'documentos', 'hitos', 'agenda', 'noticias',
                    'ranking_medios', 'captura_proyecto') NOT NULL,
    cron       VARCHAR(100) NOT NULL,
    activa     BOOLEAN NOT NULL DEFAULT TRUE,
    parametros JSON
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE ejecucion_scraping (
    id                     CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    programacion_id        INT UNSIGNED,
    objetivo               ENUM('proyectos', 'documentos', 'hitos', 'agenda', 'noticias',
                                'ranking_medios', 'captura_proyecto') NOT NULL,
    disparador             ENUM('programado', 'demanda', 'manual') NOT NULL,
    -- D13-12: proyecto que captura la ejecución. NULL en las corridas programadas globales y
    -- mientras una captura bajo demanda todavía no ha creado el proyecto.
    proyecto_id            CHAR(36),
    parametros             JSON,
    estado                 ENUM('en_cola', 'en_curso', 'completada', 'fallida') NOT NULL,
    iniciada_at            DATETIME(6),
    finalizada_at          DATETIME(6),
    registros_nuevos       INT NOT NULL DEFAULT 0,
    registros_actualizados INT NOT NULL DEFAULT 0,
    error                  TEXT,
    KEY idx_ejecucion_estado (estado, iniciada_at DESC),
    KEY idx_ejecucion_proyecto (proyecto_id, iniciada_at DESC),
    CONSTRAINT fk_ejecucion_programacion FOREIGN KEY (programacion_id) REFERENCES programacion (id),
    CONSTRAINT fk_ejecucion_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Detección de cambios y resumen diario (RF-CON-04, RF-TRK-04, RF-TRK-07)
-- ---------------------------------------------------------------------
-- Un documento JSON por día hábil con todos los proyectos que cambiaron (sección 2.7 del SRS).
-- Solo existe para los días en que corrió la tarea programada (D13-19: no corre en festivos).
-- El contenido está definido por ResumenDiarioDia en openapi.yaml (D13-23).
CREATE TABLE resumen_diario (
    fecha          DATE PRIMARY KEY,
    schema_version VARCHAR(20) NOT NULL,
    sin_novedad    BOOLEAN NOT NULL,
    contenido      JSON NOT NULL,                     -- cambios y sesiones nuevas
    generado_at    DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Historial de cambios detectados. Sirve a dos lectores:
--   * RF-CON-04: el historial de estados se lee de aquí (tipo_cambio = 'cambio_estado') junto con hito.
--   * RF-TRK-07: el JSON de un día toma las filas cuya ejecución tiene disparador = 'programado' y
--     incluido_en_resumen IS NULL, así que el de un lunes (o el de después de un festivo) cubre todo lo
--     ocurrido desde el último JSON generado. Las capturas bajo demanda registran sus cambios aquí,
--     pero no alimentan el JSON (D13-12); la corrida programada siguiente los vuelve a detectar
--     contra proyecto.linea_base_programada y los reporta.
CREATE TABLE cambio_proyecto (
    id                  CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
    proyecto_id         CHAR(36) NOT NULL,
    ejecucion_id        CHAR(36) NOT NULL,
    detectado_at        DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    tipo_cambio         ENUM('cambio_estado', 'cambio_etapa', 'hito_nuevo', 'otro') NOT NULL,
    valor_anterior      TEXT,
    valor_nuevo         TEXT,
    fecha               DATE NOT NULL,                -- fecha del hecho (p. ej., la del hito) o, si no consta, la de detección
    url_fuente          TEXT,
    incluido_en_resumen DATE,
    KEY idx_cambio_proyecto (proyecto_id, detectado_at DESC),
    KEY idx_cambio_pendiente (incluido_en_resumen, detectado_at),
    CONSTRAINT fk_cambio_proyecto FOREIGN KEY (proyecto_id) REFERENCES proyecto (id) ON DELETE CASCADE,
    CONSTRAINT fk_cambio_ejecucion FOREIGN KEY (ejecucion_id) REFERENCES ejecucion_scraping (id),
    CONSTRAINT fk_cambio_resumen FOREIGN KEY (incluido_en_resumen) REFERENCES resumen_diario (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Cumplimiento: registro de eventos de operación (RF-CMP-01, RF-CMP-06, D13-15)
-- ---------------------------------------------------------------------
-- No identifica usuarios (la beta no tiene cuentas). La IP puede ser dato personal: una tarea
-- programada la anonimiza a los 30 días y conserva el resto del registro, p. ej.:
--   UPDATE registro_evento SET ip = NULL
--    WHERE ip IS NOT NULL AND ocurrido_at < UTC_TIMESTAMP(6) - INTERVAL 30 DAY;
CREATE TABLE registro_evento (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ocurrido_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    accion      VARCHAR(100) NOT NULL,
    objeto      VARCHAR(500),
    ip          VARCHAR(45),                          -- IPv4 o IPv6
    resultado   VARCHAR(100) NOT NULL,
    KEY idx_registro_evento_fecha (ocurrido_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
