-- Propiedad: Asociación Civil Castillo de Chancay
-- Ruc: 20601172420
-- Desarrollado por: David Coragua
-- Versión: V1.0

-- =====================================================================
--  Base de datos: CHBD015_RYT                Código: CHBD015
--  Plataforma de Redes y Telecomunicaciones · El Castillo de Chancay
--  Dominio: Tecnología (TEC) › Subdominio: Redes y Telecomunicaciones (RYT)
--  Nombre anterior (legado): BD_CH_PortalCautivo · CHBD001
--  Motor: SQLite 3 (incluido en Python)
--
--  Estándar EST-DAT-001 v1.2 (Gobierno y Nomenclatura de Datos · DAMA-DMBOK 2):
--    · Objetos:   [TIPO]_[ENTORNO]_[CÓDIGO BD]_[ENTIDAD]   →  TB_PR_CHBD015_VISITA
--                 {E} se reemplaza al crear la base por el entorno: DE, QA o PR
--    · Columnas:  [PREFIJO]_[DESCRIPCIÓN] en MAYÚSCULAS: ID_ COD_ NOM_ DES_ NUM_ FEC_ FHR_ CANT_ PCT_ FLG_ EST_
--    · Llaves:    PK_[TABLA] · FK_[TABLA HIJA]_[TABLA PADRE] · IX_[TABLA]_[COLUMNA]
--    · Auditoría obligatoria en toda tabla TB: USR_CREACION, FHR_CREACION, USR_MODIFICACION,
--                 FHR_MODIFICACION y FLG_ACTIVO (1 vigente, 0 eliminado lógico: no se borra nada físicamente)
--    · Fechas y horas en UTC (ISO-8601). Los reportes las muestran en hora de Lima (UTC−5).
-- =====================================================================

PRAGMA foreign_keys = ON;

-- =====================================================================
--  PORTAL WIFI «El Rey Invita» · visitantes
-- =====================================================================

-- CHBD015TB001 · Persona registrada en el portal (una por documento de identidad) · Confidencial · datos personales
CREATE TABLE IF NOT EXISTS TB_{E}_CHBD015_VISITANTE (
    ID_VISITANTE            INTEGER NOT NULL,
    COD_TIPO_DOCUMENTO      TEXT    NOT NULL,          -- DNI · CE (carné de extranjería) · PAS (pasaporte)
    NUM_DOCUMENTO           TEXT    NOT NULL,
    NOM_NOMBRES             TEXT    NOT NULL,
    NOM_APELLIDOS           TEXT    NOT NULL,
    DES_CORREO              TEXT    NOT NULL,
    NUM_CELULAR             TEXT    NOT NULL,          -- formato E.164: +51987654321
    FLG_ACEPTA_PROMOCIONES  INTEGER NOT NULL DEFAULT 0,
    CANT_VISITAS            INTEGER NOT NULL DEFAULT 0,
    USR_CREACION            TEXT    NOT NULL DEFAULT 'SISTEMA',
    FHR_CREACION            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    USR_MODIFICACION        TEXT,
    FHR_MODIFICACION        TEXT,
    FLG_ACTIVO              INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT PK_VISITANTE PRIMARY KEY (ID_VISITANTE AUTOINCREMENT),
    CONSTRAINT UQ_VISITANTE_DOCUMENTO UNIQUE (COD_TIPO_DOCUMENTO, NUM_DOCUMENTO),
    CONSTRAINT CK_VISITANTE_TIPO_DOCUMENTO CHECK (COD_TIPO_DOCUMENTO IN ('DNI', 'CE', 'PAS')),
    CONSTRAINT CK_VISITANTE_FLG_PROMOCIONES CHECK (FLG_ACEPTA_PROMOCIONES IN (0, 1)),
    CONSTRAINT CK_VISITANTE_FLG_ACTIVO CHECK (FLG_ACTIVO IN (0, 1))
);
CREATE INDEX IF NOT EXISTS IX_VISITANTE_DES_CORREO ON TB_{E}_CHBD015_VISITANTE (DES_CORREO);
CREATE INDEX IF NOT EXISTS IX_VISITANTE_FHR_CREACION ON TB_{E}_CHBD015_VISITANTE (FHR_CREACION);

-- CHBD015TB002 · Antena (punto de acceso UniFi). Se registra sola; nombre y zona se ponen desde la plataforma · Interna
CREATE TABLE IF NOT EXISTS TB_{E}_CHBD015_PUNTO_ACCESO (
    ID_PUNTO_ACCESO         INTEGER NOT NULL,
    COD_MAC                 TEXT    NOT NULL,          -- aa:bb:cc:dd:ee:ff
    NOM_PUNTO_ACCESO        TEXT,                      -- Explanada, Piscina Norte, Hotel Camelot...
    NOM_ZONA                TEXT,
    COD_SITIO               TEXT    NOT NULL DEFAULT 'default',
    USR_CREACION            TEXT    NOT NULL DEFAULT 'SISTEMA',
    FHR_CREACION            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    USR_MODIFICACION        TEXT,
    FHR_MODIFICACION        TEXT,
    FLG_ACTIVO              INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT PK_PUNTO_ACCESO PRIMARY KEY (ID_PUNTO_ACCESO AUTOINCREMENT),
    CONSTRAINT UQ_PUNTO_ACCESO_COD_MAC UNIQUE (COD_MAC),
    CONSTRAINT CK_PUNTO_ACCESO_FLG_ACTIVO CHECK (FLG_ACTIVO IN (0, 1))
);

-- CHBD015TB003 · Celular o laptop del visitante, identificado por su MAC · Confidencial · datos personales
CREATE TABLE IF NOT EXISTS TB_{E}_CHBD015_DISPOSITIVO (
    ID_DISPOSITIVO          INTEGER NOT NULL,
    COD_MAC                 TEXT    NOT NULL,
    ID_VISITANTE            INTEGER,
    FHR_PRIMERA_CONEXION    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    FHR_ULTIMA_CONEXION     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    USR_CREACION            TEXT    NOT NULL DEFAULT 'SISTEMA',
    FHR_CREACION            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    USR_MODIFICACION        TEXT,
    FHR_MODIFICACION        TEXT,
    FLG_ACTIVO              INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT PK_DISPOSITIVO PRIMARY KEY (ID_DISPOSITIVO AUTOINCREMENT),
    CONSTRAINT UQ_DISPOSITIVO_COD_MAC UNIQUE (COD_MAC),
    CONSTRAINT FK_DISPOSITIVO_VISITANTE FOREIGN KEY (ID_VISITANTE) REFERENCES TB_{E}_CHBD015_VISITANTE (ID_VISITANTE),
    CONSTRAINT CK_DISPOSITIVO_FLG_ACTIVO CHECK (FLG_ACTIVO IN (0, 1))
);
CREATE INDEX IF NOT EXISTS IX_DISPOSITIVO_ID_VISITANTE ON TB_{E}_CHBD015_DISPOSITIVO (ID_VISITANTE);

-- CHBD015TB004 · Cada vez que alguien completa el portal (una sesión de WiFi) · Confidencial · datos personales
CREATE TABLE IF NOT EXISTS TB_{E}_CHBD015_VISITA (
    ID_VISITA               INTEGER NOT NULL,
    ID_VISITANTE            INTEGER NOT NULL,
    ID_DISPOSITIVO          INTEGER,
    ID_PUNTO_ACCESO         INTEGER,
    COD_SSID                TEXT,
    COD_SITIO               TEXT,
    COD_IP                  TEXT,
    DES_USER_AGENT          TEXT,
    COD_TIPO_PROCEDENCIA    TEXT    NOT NULL,          -- local · region · pais
    NOM_PROCEDENCIA         TEXT    NOT NULL,          -- Huaral, Ica, Chile...
    CANT_MINUTOS            INTEGER NOT NULL,
    EST_VISITA              TEXT    NOT NULL DEFAULT 'pendiente',
    DES_ERROR               TEXT,
    FHR_INICIO              TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    FHR_EXPIRA              TEXT,
    USR_CREACION            TEXT    NOT NULL DEFAULT 'SISTEMA',
    FHR_CREACION            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    USR_MODIFICACION        TEXT,
    FHR_MODIFICACION        TEXT,
    FLG_ACTIVO              INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT PK_VISITA PRIMARY KEY (ID_VISITA AUTOINCREMENT),
    CONSTRAINT FK_VISITA_VISITANTE FOREIGN KEY (ID_VISITANTE) REFERENCES TB_{E}_CHBD015_VISITANTE (ID_VISITANTE),
    CONSTRAINT FK_VISITA_DISPOSITIVO FOREIGN KEY (ID_DISPOSITIVO) REFERENCES TB_{E}_CHBD015_DISPOSITIVO (ID_DISPOSITIVO),
    CONSTRAINT FK_VISITA_PUNTO_ACCESO FOREIGN KEY (ID_PUNTO_ACCESO) REFERENCES TB_{E}_CHBD015_PUNTO_ACCESO (ID_PUNTO_ACCESO),
    CONSTRAINT CK_VISITA_TIPO_PROCEDENCIA CHECK (COD_TIPO_PROCEDENCIA IN ('local', 'region', 'pais')),
    CONSTRAINT CK_VISITA_EST_VISITA CHECK (EST_VISITA IN ('pendiente', 'autorizado', 'error', 'demo')),
    CONSTRAINT CK_VISITA_FLG_ACTIVO CHECK (FLG_ACTIVO IN (0, 1))
);
CREATE INDEX IF NOT EXISTS IX_VISITA_FHR_INICIO ON TB_{E}_CHBD015_VISITA (FHR_INICIO);
CREATE INDEX IF NOT EXISTS IX_VISITA_ID_VISITANTE ON TB_{E}_CHBD015_VISITA (ID_VISITANTE);
CREATE INDEX IF NOT EXISTS IX_VISITA_ID_PUNTO_ACCESO ON TB_{E}_CHBD015_VISITA (ID_PUNTO_ACCESO);
CREATE INDEX IF NOT EXISTS IX_VISITA_EST_VISITA ON TB_{E}_CHBD015_VISITA (EST_VISITA);

-- CHBD015TB005 · Evidencia de autorizaciones (Ley N.° 29733): qué aceptó, cuándo, desde qué IP y qué versión · Confidencial
CREATE TABLE IF NOT EXISTS TB_{E}_CHBD015_CONSENTIMIENTO (
    ID_CONSENTIMIENTO       INTEGER NOT NULL,
    ID_VISITANTE            INTEGER NOT NULL,
    ID_VISITA               INTEGER,
    COD_TIPO_CONSENTIMIENTO TEXT    NOT NULL,          -- terminos · promociones
    FLG_ACEPTADO            INTEGER NOT NULL,
    COD_VERSION_TERMINOS    TEXT    NOT NULL,
    COD_IP                  TEXT,
    FHR_REGISTRO            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    USR_CREACION            TEXT    NOT NULL DEFAULT 'SISTEMA',
    FHR_CREACION            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    USR_MODIFICACION        TEXT,
    FHR_MODIFICACION        TEXT,
    FLG_ACTIVO              INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT PK_CONSENTIMIENTO PRIMARY KEY (ID_CONSENTIMIENTO AUTOINCREMENT),
    CONSTRAINT FK_CONSENTIMIENTO_VISITANTE FOREIGN KEY (ID_VISITANTE) REFERENCES TB_{E}_CHBD015_VISITANTE (ID_VISITANTE),
    CONSTRAINT FK_CONSENTIMIENTO_VISITA FOREIGN KEY (ID_VISITA) REFERENCES TB_{E}_CHBD015_VISITA (ID_VISITA),
    CONSTRAINT CK_CONSENTIMIENTO_TIPO CHECK (COD_TIPO_CONSENTIMIENTO IN ('terminos', 'promociones')),
    CONSTRAINT CK_CONSENTIMIENTO_FLG_ACEPTADO CHECK (FLG_ACEPTADO IN (0, 1)),
    CONSTRAINT CK_CONSENTIMIENTO_FLG_ACTIVO CHECK (FLG_ACTIVO IN (0, 1))
);
CREATE INDEX IF NOT EXISTS IX_CONSENTIMIENTO_ID_VISITANTE ON TB_{E}_CHBD015_CONSENTIMIENTO (ID_VISITANTE);

-- =====================================================================
--  PLATAFORMA (panel de los colaboradores)
-- =====================================================================

-- CHBD015TB006 · Colaborador con acceso. Solo dos roles:
--   soporte   = Soporte, Redes y Telecomunicaciones (acceso total)
--   comercial = Área Comercial (métricas, clientes y Excel)
CREATE TABLE IF NOT EXISTS TB_{E}_CHBD015_USUARIO (
    ID_USUARIO              INTEGER NOT NULL,
    COD_USUARIO             TEXT    NOT NULL COLLATE NOCASE,   -- código de colaborador (ej. CH0347)
    NOM_USUARIO             TEXT    NOT NULL,
    DES_CLAVE_HASH          TEXT    NOT NULL,                  -- Argon2id (nunca la contraseña)
    COD_ROL                 TEXT    NOT NULL DEFAULT 'soporte',
    FLG_DEBE_CAMBIAR_CLAVE  INTEGER NOT NULL DEFAULT 0,        -- 1 = tiene una clave temporal
    FHR_ULTIMO_ACCESO       TEXT,
    USR_CREACION            TEXT    NOT NULL DEFAULT 'SISTEMA',
    FHR_CREACION            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    USR_MODIFICACION        TEXT,
    FHR_MODIFICACION        TEXT,
    FLG_ACTIVO              INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT PK_USUARIO PRIMARY KEY (ID_USUARIO AUTOINCREMENT),
    CONSTRAINT UQ_USUARIO_COD_USUARIO UNIQUE (COD_USUARIO),
    CONSTRAINT CK_USUARIO_COD_ROL CHECK (COD_ROL IN ('soporte', 'comercial')),
    CONSTRAINT CK_USUARIO_FLG_DEBE_CAMBIAR CHECK (FLG_DEBE_CAMBIAR_CLAVE IN (0, 1)),
    CONSTRAINT CK_USUARIO_FLG_ACTIVO CHECK (FLG_ACTIVO IN (0, 1))
);

-- CHBD015TB007 · Sesión abierta en la plataforma (se guarda el SHA-256 del token, nunca el token) · Restringida
-- Al cerrar sesión no se borra: FLG_ACTIVO pasa a 0.
CREATE TABLE IF NOT EXISTS TB_{E}_CHBD015_SESION (
    ID_SESION               INTEGER NOT NULL,
    COD_TOKEN_HASH          TEXT    NOT NULL,
    ID_USUARIO              INTEGER NOT NULL,
    COD_IP                  TEXT,
    DES_USER_AGENT          TEXT,
    FHR_EXPIRA              TEXT    NOT NULL,
    USR_CREACION            TEXT    NOT NULL DEFAULT 'SISTEMA',
    FHR_CREACION            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    USR_MODIFICACION        TEXT,
    FHR_MODIFICACION        TEXT,
    FLG_ACTIVO              INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT PK_SESION PRIMARY KEY (ID_SESION AUTOINCREMENT),
    CONSTRAINT UQ_SESION_COD_TOKEN_HASH UNIQUE (COD_TOKEN_HASH),
    CONSTRAINT FK_SESION_USUARIO FOREIGN KEY (ID_USUARIO) REFERENCES TB_{E}_CHBD015_USUARIO (ID_USUARIO),
    CONSTRAINT CK_SESION_FLG_ACTIVO CHECK (FLG_ACTIVO IN (0, 1))
);
CREATE INDEX IF NOT EXISTS IX_SESION_FHR_EXPIRA ON TB_{E}_CHBD015_SESION (FHR_EXPIRA);

-- CHBD015TB008 · Registro de auditoría: ingresos, cambios de cuentas y antenas, exportaciones · Interna
CREATE TABLE IF NOT EXISTS TB_{E}_CHBD015_AUDITORIA (
    ID_AUDITORIA            INTEGER NOT NULL,
    ID_USUARIO              INTEGER,
    COD_USUARIO             TEXT,                      -- se conserva aunque la cuenta cambie
    COD_ACCION              TEXT    NOT NULL,          -- login_ok, login_fallido, usuario_creado, exportacion...
    DES_DETALLE             TEXT,
    COD_IP                  TEXT,
    USR_CREACION            TEXT    NOT NULL DEFAULT 'SISTEMA',
    FHR_CREACION            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    USR_MODIFICACION        TEXT,
    FHR_MODIFICACION        TEXT,
    FLG_ACTIVO              INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT PK_AUDITORIA PRIMARY KEY (ID_AUDITORIA AUTOINCREMENT),
    CONSTRAINT FK_AUDITORIA_USUARIO FOREIGN KEY (ID_USUARIO) REFERENCES TB_{E}_CHBD015_USUARIO (ID_USUARIO),
    CONSTRAINT CK_AUDITORIA_FLG_ACTIVO CHECK (FLG_ACTIVO IN (0, 1))
);
CREATE INDEX IF NOT EXISTS IX_AUDITORIA_FHR_CREACION ON TB_{E}_CHBD015_AUDITORIA (FHR_CREACION);

-- =====================================================================
--  VISTAS (fuente preferida de Data Analítica)
-- =====================================================================

-- CHBD015VW001 · Una fila por visita vigente con todos sus datos: reportes y exportación a Excel
DROP VIEW IF EXISTS VW_{E}_CHBD015_REGISTRO_VISITA;
CREATE VIEW VW_{E}_CHBD015_REGISTRO_VISITA AS
SELECT
    v.ID_VISITA,
    v.FHR_INICIO,
    p.ID_VISITANTE,
    p.NOM_NOMBRES,
    p.NOM_APELLIDOS,
    p.COD_TIPO_DOCUMENTO,
    p.NUM_DOCUMENTO,
    p.DES_CORREO,
    p.NUM_CELULAR,
    p.FHR_CREACION                  AS FHR_CREACION_VISITANTE,
    v.COD_TIPO_PROCEDENCIA,
    v.NOM_PROCEDENCIA,
    p.FLG_ACEPTA_PROMOCIONES,
    p.CANT_VISITAS,
    d.COD_MAC                       AS COD_MAC_DISPOSITIVO,
    pa.COD_MAC                      AS COD_MAC_PUNTO_ACCESO,
    pa.NOM_PUNTO_ACCESO,
    pa.NOM_ZONA,
    v.COD_SSID,
    v.COD_SITIO,
    v.COD_IP,
    v.DES_USER_AGENT,
    v.CANT_MINUTOS,
    v.EST_VISITA,
    v.FHR_EXPIRA
FROM TB_{E}_CHBD015_VISITA v
JOIN TB_{E}_CHBD015_VISITANTE p          ON p.ID_VISITANTE = v.ID_VISITANTE
LEFT JOIN TB_{E}_CHBD015_DISPOSITIVO d   ON d.ID_DISPOSITIVO = v.ID_DISPOSITIVO
LEFT JOIN TB_{E}_CHBD015_PUNTO_ACCESO pa ON pa.ID_PUNTO_ACCESO = v.ID_PUNTO_ACCESO
WHERE v.FLG_ACTIVO = 1 AND p.FLG_ACTIVO = 1;
