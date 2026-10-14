-- =====================================================================
-- Esquema de datos - API Legislativa Colombia
-- Versión 0.2 (13 de octubre de 2026). Motor: PostgreSQL 15 o superior. Borrador para revisión.
-- Regla transversal: todo dato de impacto trae estado_dato y evidencia.
--
-- Cambios de la v0.1 a la v0.2 (Anexo C del SRS v0.5):
--   * Fuera de la beta, omitidos de esta migración (ver esquema_datos.v0.1.sql):
--       tablas usuario, proyecto_priorizado, suscripcion_alerta, notificacion,
--              malla_pregunta, malla_respuesta, malla_respuesta_evidencia, seleccion_medio_usuario;
--       tipos  canal_alerta, tipo_evento_alerta, semaforo.
--   * Origen de la captura (D13-12): proyecto.ultima_captura_origen y ejecucion_scraping.proyecto_id.
--   * Detección de cambios (RF-CON-04, RF-TRK-04, H-35, H-40): proyecto.linea_base_programada,
--     tabla cambio_proyecto y claves naturales únicas en hito, sesion y documento.
--   * resumen_diario pasa a un documento por día hábil (RF-TRK-07).
--   * Nueva tabla registro_evento (RF-CMP-01, RF-CMP-06).
--   * hito: resultado de la votación (D13-20).
--   * estado_dato: dos valores nuevos propuestos (OQ-24, Ola 2).
-- Las tablas de impacto, brief, ficha y medios se conservan: se construyen en las Olas 2 y 3.
-- Las UNIQUE ... NULLS NOT DISTINCT requieren PostgreSQL 15.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ---------------------------------------------------------------------
-- Tipos enumerados
-- ---------------------------------------------------------------------
CREATE TYPE corporacion       AS ENUM ('senado', 'camara');
CREATE TYPE tipo_proyecto     AS ENUM ('proyecto_ley', 'proyecto_acto_legislativo');
CREATE TYPE tipo_documento    AS ENUM ('texto_radicado', 'ficha_tecnica_ley',
                                       'ficha_tecnica_acto_legislativo', 'gaceta_congreso',
                                       'informe_legislativo_senado');
CREATE TYPE tipo_hito         AS ENUM ('radicacion', 'publicacion_gaceta', 'reparto',
                                       'ponencia_primer_debate', 'aprobacion_comision',
                                       'ponencia_segundo_debate', 'aprobacion_plenaria',
                                       'conciliacion', 'sancion', 'archivo', 'otro');
-- declarado_sin_impacto y en_tramite_ministerio son una propuesta del redactor (OQ-24, Ola 2):
-- registran tal cual lo que declara la etiqueta de la exposición de motivos (RF-CON-10).
CREATE TYPE estado_dato       AS ENUM ('reportado', 'no_reportado', 'no_extraible',
                                       'declarado_sin_impacto', 'en_tramite_ministerio');
CREATE TYPE objetivo_scraping AS ENUM ('proyectos', 'documentos', 'hitos', 'agenda', 'noticias',
                                       'ranking_medios', 'captura_proyecto');
CREATE TYPE fuente_financiacion_t AS ENUM ('pgn', 'sgp', 'sgr', 'recursos_propios', 'cooperacion',
                                           'nuevo_tributo', 'reasignacion', 'otra', 'no_especificada');
-- Quién escribió la última versión de un proyecto (D13-12).
CREATE TYPE origen_captura    AS ENUM ('programada', 'demanda');

-- ---------------------------------------------------------------------
-- Núcleo legislativo
-- ---------------------------------------------------------------------
CREATE TABLE comision (
    id          smallserial PRIMARY KEY,
    corporacion corporacion NOT NULL,
    nombre      text        NOT NULL,
    tipo        text        NOT NULL CHECK (tipo IN ('constitucional_permanente', 'legal', 'accidental')),
    UNIQUE (corporacion, nombre)
);

CREATE TABLE proyecto (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    corporacion_origen  corporacion    NOT NULL,
    tipo                tipo_proyecto  NOT NULL,
    numero              text           NOT NULL,
    numero_cruzado      text,                       -- número en la otra corporación
    periodo_legislativo text           NOT NULL,    -- ej. '2026-2027'
    titulo              text,
    fecha_radicacion    date,
    comision_id         smallint REFERENCES comision(id),
    etapa               text,
    estado_actual       text,
    url_fuente          text,
    hash_contenido      char(64),
    ultima_captura_at   timestamptz,
    -- D13-12: la captura bajo demanda se guarda en estas mismas tablas. Una captura nunca
    -- reemplaza lo que cargó la tarea programada dentro del umbral de vigencia (RF-ING-10).
    ultima_captura_origen origen_captura NOT NULL DEFAULT 'programada',
    -- H-35: estado (campos y claves naturales de hitos y sesiones) que dejó la última corrida
    -- PROGRAMADA. Es la base de comparación de RF-TRK-04: una captura bajo demanda intermedia
    -- no la modifica, así que no oculta cambios al resumen diario. NULL = primera carga
    -- (no se reportan cambios).
    linea_base_programada    jsonb,
    linea_base_programada_at timestamptz,
    creado_at           timestamptz NOT NULL DEFAULT now(),
    actualizado_at      timestamptz NOT NULL DEFAULT now(),
    -- Solo indexa el título. La búsqueda de texto completo (RF-CON-02, palanca L5) debe unir este
    -- índice con documento.busqueda en la consulta.
    busqueda            tsvector GENERATED ALWAYS AS
                        (to_tsvector('spanish', coalesce(titulo, ''))) STORED,
    UNIQUE (corporacion_origen, tipo, numero, periodo_legislativo)
);
CREATE INDEX idx_proyecto_radicacion ON proyecto (fecha_radicacion);
CREATE INDEX idx_proyecto_comision   ON proyecto (comision_id);
CREATE INDEX idx_proyecto_busqueda   ON proyecto USING gin (busqueda);

CREATE TABLE participante (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre      text NOT NULL,
    tipo        text NOT NULL CHECK (tipo IN ('congresista', 'ministro', 'entidad', 'iniciativa_popular')),
    corporacion corporacion,
    bancada     text
);

CREATE TABLE proyecto_participante (
    proyecto_id     uuid NOT NULL REFERENCES proyecto(id) ON DELETE CASCADE,
    participante_id uuid NOT NULL REFERENCES participante(id),
    rol             text NOT NULL CHECK (rol IN ('autor', 'ponente', 'coordinador_ponente')),
    PRIMARY KEY (proyecto_id, participante_id, rol)
);

CREATE TABLE documento (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    proyecto_id       uuid REFERENCES proyecto(id) ON DELETE CASCADE,
    tipo              tipo_documento NOT NULL,
    titulo            text,
    gaceta_numero     text,
    gaceta_fecha      date,
    url_origen        text NOT NULL,
    almacenamiento_uri text,                        -- copia en repositorio propio
    hash_sha256       char(64),
    texto_extraido    text,
    capturado_at      timestamptz NOT NULL DEFAULT now(),
    -- No es columna generada: tsvector admite máximo ~1 MB y las gacetas largas lo superan.
    -- La ingesta lo calcula sobre el texto truncado o por secciones.
    busqueda          tsvector,
    -- H-40: clave natural para que cada corrida diaria no duplique el documento. Una misma gaceta
    -- puede servir a varios proyectos, por eso la clave incluye el proyecto.
    UNIQUE NULLS NOT DISTINCT (proyecto_id, url_origen)
);
CREATE INDEX idx_documento_proyecto ON documento (proyecto_id, tipo);
CREATE INDEX idx_documento_busqueda ON documento USING gin (busqueda);

-- Evidencia reutilizable por impacto y financiación
CREATE TABLE evidencia (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    documento_id uuid NOT NULL REFERENCES documento(id) ON DELETE CASCADE,
    pagina       integer,
    extracto     text NOT NULL CHECK (char_length(extracto) <= 300)
);

-- ---------------------------------------------------------------------
-- Escenario 1: impacto (Ola 2). La malla de 35 preguntas salió de la beta (D13-2).
-- ---------------------------------------------------------------------
CREATE TABLE impacto_proyecto (
    proyecto_id             uuid PRIMARY KEY REFERENCES proyecto(id) ON DELETE CASCADE,
    fiscal_estado           estado_dato NOT NULL DEFAULT 'no_reportado',
    fiscal_monto_cop        numeric(20, 2),
    fiscal_horizonte_anios  smallint,
    fiscal_recurrente       boolean,
    concepto_minhacienda    text CHECK (concepto_minhacienda IN
                            ('favorable', 'desfavorable', 'condicionado', 'no_emitido', 'no_encontrado')),
    fiscal_evidencia_id     uuid REFERENCES evidencia(id),
    social_estado           estado_dato NOT NULL DEFAULT 'no_reportado',
    social_poblacion        bigint,
    social_descripcion      text,
    social_evidencia_id     uuid REFERENCES evidencia(id),
    actualizado_at          timestamptz NOT NULL DEFAULT now(),
    -- un dato "reportado" exige su valor
    CHECK (fiscal_estado <> 'reportado' OR fiscal_monto_cop IS NOT NULL),
    CHECK (social_estado <> 'reportado' OR social_poblacion IS NOT NULL)
);

CREATE TABLE impacto_financiacion (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    proyecto_id  uuid NOT NULL REFERENCES proyecto(id) ON DELETE CASCADE,
    fuente       fuente_financiacion_t NOT NULL,
    estado       estado_dato NOT NULL DEFAULT 'reportado',
    monto_cop    numeric(20, 2),
    descripcion  text,
    evidencia_id uuid REFERENCES evidencia(id)
);
CREATE INDEX idx_financiacion_proyecto ON impacto_financiacion (proyecto_id);

-- ---------------------------------------------------------------------
-- Escenario 2: tracker
-- ---------------------------------------------------------------------
CREATE TABLE hito (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    proyecto_id  uuid NOT NULL REFERENCES proyecto(id) ON DELETE CASCADE,
    tipo         tipo_hito NOT NULL,
    fecha        date NOT NULL,
    corporacion  corporacion,
    instancia    text,
    descripcion  text,
    documento_id uuid REFERENCES documento(id),
    -- D13-20: la votación guarda solo el resultado del debate, no el voto de cada congresista.
    -- El conteo solo consta si el portal lo trae.
    votacion_resultado text CHECK (votacion_resultado IN ('aprobado', 'negado', 'otro')),
    votos_favor        integer CHECK (votos_favor >= 0),
    votos_contra       integer CHECK (votos_contra >= 0),
    CHECK (votacion_resultado IS NOT NULL OR (votos_favor IS NULL AND votos_contra IS NULL)),
    -- H-40: clave natural. Dos hitos del mismo tipo, fecha e instancia se tratan como uno; para
    -- el tipo 'otro' puede hacer falta distinguirlos por la instancia. Validar con la evidencia de OL-102.
    UNIQUE NULLS NOT DISTINCT (proyecto_id, tipo, fecha, instancia)
);
CREATE INDEX idx_hito_proyecto_fecha ON hito (proyecto_id, fecha);

CREATE TABLE sesion (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tipo             text NOT NULL CHECK (tipo IN ('comision', 'plenaria')),
    corporacion      corporacion NOT NULL,
    comision_id      smallint REFERENCES comision(id),
    fecha_hora       timestamptz NOT NULL,
    orden_del_dia_url text,
    CHECK (tipo = 'plenaria' OR comision_id IS NOT NULL),
    -- H-40: clave natural; la plenaria no tiene comisión (NULL).
    UNIQUE NULLS NOT DISTINCT (tipo, corporacion, comision_id, fecha_hora)
);
CREATE INDEX idx_sesion_fecha ON sesion (fecha_hora);

CREATE TABLE sesion_proyecto (
    sesion_id   uuid NOT NULL REFERENCES sesion(id) ON DELETE CASCADE,
    proyecto_id uuid NOT NULL REFERENCES proyecto(id) ON DELETE CASCADE,
    PRIMARY KEY (sesion_id, proyecto_id)
);

-- ---------------------------------------------------------------------
-- Escenario 3: brief y ficha técnica (Ola 2)
-- ---------------------------------------------------------------------
CREATE TABLE brief (
    proyecto_id                uuid PRIMARY KEY REFERENCES proyecto(id) ON DELETE CASCADE,
    objeto                     text NOT NULL,
    resumen_exposicion_motivos text,
    intencion                  text,
    documento_fuente_id        uuid REFERENCES documento(id),
    generado_at                timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ficha_plantilla (
    id          serial PRIMARY KEY,
    tipo        text NOT NULL CHECK (tipo IN ('ley', 'acto_legislativo')),
    version     text NOT NULL,
    esquema     jsonb NOT NULL,       -- placeholders y su tipo
    vigente     boolean NOT NULL DEFAULT true,
    UNIQUE (tipo, version)
);

CREATE TABLE ficha_tecnica (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    proyecto_id       uuid NOT NULL REFERENCES proyecto(id) ON DELETE CASCADE,
    plantilla_id      integer NOT NULL REFERENCES ficha_plantilla(id),
    fuente_relatoria  corporacion NOT NULL,
    campos            jsonb NOT NULL,
    campos_faltantes  text[] NOT NULL DEFAULT '{}',
    estado_validacion text NOT NULL CHECK (estado_validacion IN
                      ('completa', 'incompleta', 'pendiente_revision')),
    generada_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_ficha_proyecto ON ficha_tecnica (proyecto_id, generada_at DESC);

-- ---------------------------------------------------------------------
-- Escenario 4: medios (Ola 3). La selección de medios por usuario salió de la beta:
-- rige la lista fija de DT-03.
-- ---------------------------------------------------------------------
CREATE TABLE fuente_noticia (
    id       serial PRIMARY KEY,
    nombre   text NOT NULL UNIQUE,
    tipo     text NOT NULL CHECK (tipo IN ('institucional', 'medio')),
    url_base text NOT NULL,
    activa   boolean NOT NULL DEFAULT true
);
-- Carga inicial sugerida (institucionales): Corte Suprema de Justicia, Corte Constitucional,
-- Consejo de Estado, Fiscalía General de la Nación, Contraloría, Procuraduría.

CREATE TABLE noticia (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    fuente_id         integer NOT NULL REFERENCES fuente_noticia(id),
    titular           text NOT NULL,
    url               text NOT NULL UNIQUE,
    fecha_publicacion timestamptz NOT NULL,
    resumen           text,
    hash_contenido    char(64),
    tema              text,
    capturada_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_noticia_fecha ON noticia (fecha_publicacion DESC);
CREATE INDEX idx_noticia_fuente ON noticia (fuente_id, fecha_publicacion DESC);

CREATE TABLE noticia_proyecto (
    noticia_id  uuid NOT NULL REFERENCES noticia(id) ON DELETE CASCADE,
    proyecto_id uuid NOT NULL REFERENCES proyecto(id) ON DELETE CASCADE,
    puntaje     numeric(4, 3),
    PRIMARY KEY (noticia_id, proyecto_id)
);

CREATE TABLE ranking_medios (
    fecha_corte    date     NOT NULL,
    posicion       smallint NOT NULL CHECK (posicion BETWEEN 1 AND 10),
    fuente_id      integer  NOT NULL REFERENCES fuente_noticia(id),
    metrica        text,
    valor          numeric,
    fuente_ranking text NOT NULL,   -- origen y metodología del ranking
    PRIMARY KEY (fecha_corte, posicion)
);

-- ---------------------------------------------------------------------
-- Ingesta: programación y bitácora de scraping
-- ---------------------------------------------------------------------
CREATE TABLE programacion (
    id         serial PRIMARY KEY,
    objetivo   objetivo_scraping NOT NULL,
    cron       text NOT NULL,
    activa     boolean NOT NULL DEFAULT true,
    parametros jsonb
);

CREATE TABLE ejecucion_scraping (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    programacion_id       integer REFERENCES programacion(id),
    objetivo              objetivo_scraping NOT NULL,
    disparador            text NOT NULL CHECK (disparador IN ('programado', 'demanda', 'manual')),
    -- D13-12: proyecto que captura la ejecución. NULL en las corridas programadas globales y
    -- mientras una captura bajo demanda todavía no ha creado el proyecto.
    proyecto_id           uuid REFERENCES proyecto(id) ON DELETE SET NULL,
    parametros            jsonb,
    estado                text NOT NULL CHECK (estado IN ('en_cola', 'en_curso', 'completada', 'fallida')),
    iniciada_at           timestamptz,
    finalizada_at         timestamptz,
    registros_nuevos      integer NOT NULL DEFAULT 0,
    registros_actualizados integer NOT NULL DEFAULT 0,
    error                 text
);
CREATE INDEX idx_ejecucion_estado ON ejecucion_scraping (estado, iniciada_at DESC);
CREATE INDEX idx_ejecucion_proyecto ON ejecucion_scraping (proyecto_id, iniciada_at DESC);

-- ---------------------------------------------------------------------
-- Detección de cambios y resumen diario (RF-CON-04, RF-TRK-04, RF-TRK-07)
-- ---------------------------------------------------------------------
-- Un documento JSON por día hábil con todos los proyectos que cambiaron (sección 2.7 del SRS).
-- Solo existe para los días en que corrió la tarea programada (D13-19: no corre en festivos).
CREATE TABLE resumen_diario (
    fecha          date PRIMARY KEY,
    schema_version text        NOT NULL,
    sin_novedad    boolean     NOT NULL,
    contenido      jsonb       NOT NULL,   -- cambios y sesiones nuevas, ver ResumenDiarioDia en openapi.yaml
    generado_at    timestamptz NOT NULL DEFAULT now()
);

-- Historial de cambios detectados. Sirve a dos lectores:
--   * RF-CON-04: el historial de estados se lee de aquí (tipo_cambio = 'cambio_estado') junto con hito.
--   * RF-TRK-07: el JSON de un día toma las filas cuya ejecución tiene disparador = 'programado' y
--     incluido_en_resumen IS NULL, así que el de un lunes (o el de después de un festivo) cubre todo lo
--     ocurrido desde el último JSON generado. Las capturas bajo demanda registran sus cambios aquí,
--     pero no alimentan el JSON (D13-12); la corrida programada siguiente los vuelve a detectar
--     contra proyecto.linea_base_programada y los reporta.
CREATE TABLE cambio_proyecto (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    proyecto_id         uuid NOT NULL REFERENCES proyecto(id) ON DELETE CASCADE,
    ejecucion_id        uuid NOT NULL REFERENCES ejecucion_scraping(id),
    detectado_at        timestamptz NOT NULL DEFAULT now(),
    tipo_cambio         text NOT NULL CHECK (tipo_cambio IN
                        ('cambio_estado', 'cambio_etapa', 'hito_nuevo', 'otro')),
    valor_anterior      text,
    valor_nuevo         text,
    fecha               date NOT NULL,      -- fecha del hecho (p. ej., la del hito) o, si no consta, la de detección
    url_fuente          text,
    incluido_en_resumen date REFERENCES resumen_diario(fecha)
);
CREATE INDEX idx_cambio_proyecto ON cambio_proyecto (proyecto_id, detectado_at DESC);
CREATE INDEX idx_cambio_pendiente ON cambio_proyecto (detectado_at) WHERE incluido_en_resumen IS NULL;

-- ---------------------------------------------------------------------
-- Cumplimiento: registro de eventos de operación (RF-CMP-01, RF-CMP-06, D13-15)
-- ---------------------------------------------------------------------
-- No identifica usuarios (la beta no tiene cuentas). La IP puede ser dato personal: una tarea
-- programada la anonimiza a los 30 días y conserva el resto del registro, p. ej.:
--   UPDATE registro_evento SET ip = NULL
--    WHERE ip IS NOT NULL AND ocurrido_at < now() - interval '30 days';
CREATE TABLE registro_evento (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ocurrido_at timestamptz NOT NULL DEFAULT now(),
    accion      text NOT NULL,
    objeto      text,
    ip          inet,
    resultado   text NOT NULL
);
CREATE INDEX idx_registro_evento_fecha ON registro_evento (ocurrido_at);
CREATE INDEX idx_registro_evento_ip ON registro_evento (ocurrido_at) WHERE ip IS NOT NULL;
