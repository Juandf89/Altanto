-- =====================================================================
-- Esquema de datos - API Legislativa Colombia
-- Motor: PostgreSQL 15 o superior. Borrador para revisión.
-- Regla transversal: todo dato de impacto trae estado_dato y evidencia.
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
CREATE TYPE estado_dato       AS ENUM ('reportado', 'no_reportado', 'no_extraible');
CREATE TYPE semaforo          AS ENUM ('verde', 'amarillo', 'rojo');
CREATE TYPE canal_alerta      AS ENUM ('correo', 'whatsapp', 'telegram');
CREATE TYPE tipo_evento_alerta AS ENUM ('sesion_comision', 'sesion_plenaria', 'cambio_estado',
                                        'nuevo_hito', 'resumen_diario');
CREATE TYPE objetivo_scraping AS ENUM ('proyectos', 'documentos', 'hitos', 'agenda', 'noticias',
                                       'ranking_medios', 'captura_proyecto');
CREATE TYPE fuente_financiacion_t AS ENUM ('pgn', 'sgp', 'sgr', 'recursos_propios', 'cooperacion',
                                           'nuevo_tributo', 'reasignacion', 'otra', 'no_especificada');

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
    creado_at           timestamptz NOT NULL DEFAULT now(),
    actualizado_at      timestamptz NOT NULL DEFAULT now(),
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
    busqueda          tsvector
);
CREATE INDEX idx_documento_proyecto ON documento (proyecto_id, tipo);
CREATE INDEX idx_documento_busqueda ON documento USING gin (busqueda);

-- Evidencia reutilizable por impacto, financiación y malla
CREATE TABLE evidencia (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    documento_id uuid NOT NULL REFERENCES documento(id) ON DELETE CASCADE,
    pagina       integer,
    extracto     text NOT NULL CHECK (char_length(extracto) <= 300)
);

-- ---------------------------------------------------------------------
-- Escenario 1: impacto y malla de preguntas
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

CREATE TABLE malla_pregunta (
    id               text PRIMARY KEY,             -- 'A1' ... 'H3'
    dimension        char(1) NOT NULL CHECK (dimension ~ '^[A-H]$'),
    dimension_nombre text NOT NULL,
    texto            text NOT NULL,
    campo_destino    text,
    fuente_primaria  text,
    orden            smallint NOT NULL,
    activa           boolean NOT NULL DEFAULT true
);

CREATE TABLE malla_respuesta (
    proyecto_id        uuid NOT NULL REFERENCES proyecto(id) ON DELETE CASCADE,
    pregunta_id        text NOT NULL REFERENCES malla_pregunta(id),
    estado             semaforo NOT NULL,
    respuesta          text CHECK (char_length(respuesta) <= 400),
    confianza          numeric(3, 2) CHECK (confianza BETWEEN 0 AND 1),
    metodo             text NOT NULL CHECK (metodo IN ('extraccion_automatica', 'revision_humana')),
    pendiente_revision boolean NOT NULL DEFAULT false,
    revisado_por       text,
    calculada_at       timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (proyecto_id, pregunta_id)
    -- Regla de integridad (aplicar en la capa de aplicación o con trigger):
    -- estado IN ('verde','amarillo') exige al menos una fila en malla_respuesta_evidencia.
);

CREATE TABLE malla_respuesta_evidencia (
    proyecto_id  uuid NOT NULL,
    pregunta_id  text NOT NULL,
    evidencia_id uuid NOT NULL REFERENCES evidencia(id),
    PRIMARY KEY (proyecto_id, pregunta_id, evidencia_id),
    FOREIGN KEY (proyecto_id, pregunta_id)
        REFERENCES malla_respuesta (proyecto_id, pregunta_id) ON DELETE CASCADE
);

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
    documento_id uuid REFERENCES documento(id)
);
CREATE INDEX idx_hito_proyecto_fecha ON hito (proyecto_id, fecha);

CREATE TABLE sesion (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tipo             text NOT NULL CHECK (tipo IN ('comision', 'plenaria')),
    corporacion      corporacion NOT NULL,
    comision_id      smallint REFERENCES comision(id),
    fecha_hora       timestamptz NOT NULL,
    orden_del_dia_url text,
    CHECK (tipo = 'plenaria' OR comision_id IS NOT NULL)
);
CREATE INDEX idx_sesion_fecha ON sesion (fecha_hora);

CREATE TABLE sesion_proyecto (
    sesion_id   uuid NOT NULL REFERENCES sesion(id) ON DELETE CASCADE,
    proyecto_id uuid NOT NULL REFERENCES proyecto(id) ON DELETE CASCADE,
    PRIMARY KEY (sesion_id, proyecto_id)
);

CREATE TABLE resumen_diario (
    proyecto_id uuid NOT NULL REFERENCES proyecto(id) ON DELETE CASCADE,
    fecha       date NOT NULL,
    hay_cambios boolean NOT NULL DEFAULT false,
    contenido   text NOT NULL,
    cambios     jsonb,
    PRIMARY KEY (proyecto_id, fecha)
);

-- ---------------------------------------------------------------------
-- Usuarios, priorización y alertas
-- ---------------------------------------------------------------------
CREATE TABLE usuario (
    id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre    text NOT NULL,
    correo    text NOT NULL UNIQUE,
    creado_at timestamptz NOT NULL DEFAULT now()
);

-- PENDIENTE DE DEFINIR: la priorización se modela por usuario.
-- Si debe ser global (una sola lista de 5 para toda la plataforma), se elimina usuario_id.
CREATE TABLE proyecto_priorizado (
    usuario_id  uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    proyecto_id uuid NOT NULL REFERENCES proyecto(id) ON DELETE CASCADE,
    posicion    smallint NOT NULL CHECK (posicion BETWEEN 1 AND 5),
    PRIMARY KEY (usuario_id, proyecto_id),
    UNIQUE (usuario_id, posicion)
);

CREATE TABLE suscripcion_alerta (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id       uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    proyecto_id      uuid REFERENCES proyecto(id) ON DELETE CASCADE,  -- NULL = todos los priorizados
    tipo_evento      tipo_evento_alerta NOT NULL,
    canal            canal_alerta NOT NULL,
    destino_cifrado  bytea NOT NULL,        -- cifrado a nivel de aplicación
    consentimiento_at timestamptz NOT NULL, -- habeas data: consentimiento previo, expreso e informado
    activa           boolean NOT NULL DEFAULT true
);

CREATE TABLE notificacion (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    suscripcion_id uuid NOT NULL REFERENCES suscripcion_alerta(id) ON DELETE CASCADE,
    evento_ref     jsonb NOT NULL,
    estado         text NOT NULL CHECK (estado IN ('pendiente', 'enviada', 'fallida')),
    intentos       smallint NOT NULL DEFAULT 0,
    enviada_at     timestamptz,
    error          text
);

-- ---------------------------------------------------------------------
-- Escenario 3: brief y ficha técnica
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
-- Escenario 4: medios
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

CREATE TABLE seleccion_medio_usuario (
    usuario_id uuid    NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    fuente_id  integer NOT NULL REFERENCES fuente_noticia(id),
    PRIMARY KEY (usuario_id, fuente_id)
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
    parametros            jsonb,
    estado                text NOT NULL CHECK (estado IN ('en_cola', 'en_curso', 'completada', 'fallida')),
    iniciada_at           timestamptz,
    finalizada_at         timestamptz,
    registros_nuevos      integer NOT NULL DEFAULT 0,
    registros_actualizados integer NOT NULL DEFAULT 0,
    error                 text
);
CREATE INDEX idx_ejecucion_estado ON ejecucion_scraping (estado, iniciada_at DESC);
