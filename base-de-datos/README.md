<!--
  Propiedad: Asociación Civil Castillo de Chancay
  Ruc: 20601172420
  Desarrollado por: David Coragua
  Versión: V1.0
-->
# Base de datos CHBD015_RYT

Registrada según el estándar **EST-DAT-001 v1.2** (Gobierno y Nomenclatura de Datos · DAMA-DMBOK 2).

## Ficha (hoja BD)

| Dato | Valor |
|---|---|
| Código | **CHBD015** |
| Base de datos (estándar) | **CHBD015_RYT** |
| Sistema / aplicación | Plataforma de Redes y Telecomunicaciones (incluye el portal WiFi «El Rey Invita») |
| Empresa | CH · Asociación Civil Castillo de Chancay |
| Dominio | Tecnología (TEC) |
| Subdominio | Redes y Telecomunicaciones (RYT) |
| Nombre anterior (legado) | `BD_CH_PortalCautivo` · código CHBD001 |
| BD padre · nivel | CHBD014_TEC · nivel 2 |
| Motor | PostgreSQL 17 (el estándar indica 16; el 17 es compatible y es el instalado) |
| Seguridad | OWASP ASVS 5.0 nivel 2 · ingreso a la plataforma nivel 3 (contraseña + TOTP) |
| Clasificación | Confidencial · retención 1 año · respaldo diario · criticidad Alta |
| Responsables | Data Owner: Jordan Buleje · Data Steward: Samir Vergara · DBA: Jesus Isique |
| Datos personales | Sí (Ley N.° 29733) |
| Entornos | DE (desarrollo), QA (pruebas), PR (producción); van en el nombre de cada tabla |
| Esquema | [`postgres/CHBD015_RYT.sql`](postgres/CHBD015_RYT.sql): `{E}` se reemplaza por el entorno |
| Permisos | [`postgres/CHBD015_RYT_permisos.sql`](postgres/CHBD015_RYT_permisos.sql) |
| Preparación | [`postgres/preparar_postgres.ps1`](postgres/preparar_postgres.ps1) (la ejecuta el DBA, una vez por entorno) |

El DBA despliega el esquema con scripts versionados (A08). La aplicación **no** crea ni cambia tablas: al arrancar
verifica que existan y, si falta alguna, se detiene con un mensaje claro (A10). Los modelos de Django usan estas
tablas tal cual, sin migraciones (`managed = False`). Para copiar los datos de la base anterior:
`python manage.py migrar_legado datos/BD_CH_PortalCautivo.db` (la base anterior solo se lee).

## Roles de PostgreSQL (mínimo privilegio · EST-DAT-001 A01 y A02)

| Rol | Quién lo usa | Puede | No puede |
|---|---|---|---|
| `chbd015_ryt_owner` | DBA, solo para desplegar | Crear y cambiar tablas, vistas e índices | Iniciar sesión de la aplicación |
| `chbd015_ryt_app` | La plataforma y el portal | `SELECT`, `INSERT`, `UPDATE` en las tablas; solo `INSERT` en `AUDITORIA` | `DELETE`, `TRUNCATE`, cambiar estructura, modificar la auditoría |
| `chbd015_ryt_lectura` | Data Analítica | `SELECT` en las vistas `VW_` | Leer las tablas `TB_` |

Ninguno es superusuario; las contraseñas son aleatorias (32 caracteres) y se guardan en el gestor de contraseñas de
Tecnología. El usuario `postgres` solo lo usa el DBA para la preparación inicial.

## Nomenclatura (secciones 7 a 9 del estándar)

| Elemento | Regla | Ejemplo |
|---|---|---|
| Objeto | `[TIPO]_[ENTORNO]_[CÓDIGO BD]_[ENTIDAD]`, máximo 30 caracteres, en MAYÚSCULAS y singular | `TB_PR_CHBD015_VISITA` |
| Vista | `VW_[ENTORNO]_[CÓDIGO BD]_[ENTIDAD]` | `VW_PR_CHBD015_REGISTRO_VISITA` |
| Código de objeto | `[CÓDIGO BD]TB[CORRELATIVO]`, no cambia de DE a QA a PR | `CHBD015TB004` |
| Columnas | `[PREFIJO]_[DESCRIPCIÓN]`: `ID_` identificador, `COD_` código, `NOM_` nombre, `DES_` texto, `NUM_` número de documento, `FHR_` fecha y hora, `CANT_` cantidad, `FLG_` indicador 1/0, `EST_` estado | `FHR_INICIO`, `FLG_ACTIVO` |
| Llaves | `PK_[TABLA]` · `FK_[HIJA]_[PADRE]` · `IX_[TABLA]_[COLUMNA]` (únicas `UQ_`, validación `CK_`) | `FK_VISITA_VISITANTE` |
| Auditoría | Toda tabla TB lleva `USR_CREACION`, `FHR_CREACION`, `USR_MODIFICACION`, `FHR_MODIFICACION` y `FLG_ACTIVO` | — |

**Eliminado lógico:** no se borran registros físicamente. `FLG_ACTIVO = 0` marca lo retirado (por ejemplo, una sesión
cerrada o una cuenta desactivada) y todas las consultas filtran `FLG_ACTIVO = 1`.

`USR_CREACION` guarda quién creó el registro: el código del colaborador, `PORTAL` (lo registra el visitante desde el
WiFi), `MIGRACION` (copiado de la base anterior) o `SISTEMA`. Las fechas `FHR_` son `TIMESTAMPTZ` (se guardan en UTC);
los reportes las muestran en hora de Lima (`AT TIME ZONE 'America/Lima'`).

En PostgreSQL los nombres en MAYÚSCULAS van entre comillas dobles: `SELECT "NOM_NOMBRES" FROM "TB_PR_CHBD015_VISITANTE"`.

## Registro para la hoja TABLAS

Las filas para las hojas **BD** y **TABLAS** del Excel del estándar, con sus mismas columnas y listas para copiar, están en
[`CHBD015_RYT_registro_EST-DAT-001.xlsx`](CHBD015_RYT_registro_EST-DAT-001.xlsx). El Data Steward las agrega al Excel oficial.

| CÓD. TABLA | NOMBRE TABLA (PR) | TIPO | ENTIDAD | DESCRIPCIÓN | TIPO TABLA | CLASIFICACIÓN | DATOS PERSONALES | NOMBRE ANTERIOR (LEGADO) |
|---|---|---|---|---|---|---|---|---|
| CHBD015TB001 | `TB_PR_CHBD015_VISITANTE` | TB | Visitante | Persona registrada en el portal, una por documento | Maestra | Confidencial | Sí | `TB_CH_PR_CHBD001_VISITANTE` |
| CHBD015TB002 | `TB_PR_CHBD015_PUNTO_ACCESO` | TB | Punto de acceso | Antena WiFi UniFi | Maestra | Interna | No | `TB_CH_PR_CHBD001_PUNTO_ACCESO` |
| CHBD015TB003 | `TB_PR_CHBD015_DISPOSITIVO` | TB | Dispositivo | Celular o laptop del visitante, por MAC | Transaccional | Confidencial | Sí | `TB_CH_PR_CHBD001_DISPOSITIVO` |
| CHBD015TB004 | `TB_PR_CHBD015_VISITA` | TB | Visita | Cada conexión completada en el portal | Transaccional | Confidencial | Sí | `TB_CH_PR_CHBD001_VISITA` |
| CHBD015TB005 | `TB_PR_CHBD015_CONSENTIMIENTO` | TB | Consentimiento | Evidencia de autorizaciones (Ley N.° 29733) | Log | Confidencial | Sí | `TB_CH_PR_CHBD001_CONSENTIMIENTO` |
| CHBD015TB006 | `TB_PR_CHBD015_USUARIO` | TB | Usuario | Colaborador con acceso a la plataforma | Maestra | Restringida | Sí | `TB_CH_PR_CHBD001_USUARIO` |
| CHBD015TB007 | `TB_PR_CHBD015_SESION` | TB | Sesión | Sesiones de la plataforma (solo el hash del token) | Log | Restringida | No | `TB_CH_PR_CHBD001_SESION` |
| CHBD015TB008 | `TB_PR_CHBD015_AUDITORIA` | TB | Auditoría | Ingresos, cambios y exportaciones | Log | Interna | No | `TB_CH_PR_CHBD001_AUDITORIA` |
| CHBD015VW001 | `VW_PR_CHBD015_REGISTRO_VISITA` | VW | Registro de visita | Una fila por visita vigente: reportes, Excel y Data Analítica | — | Confidencial | Sí | `VW_CH_PR_CHBD001_REGISTRO_VISITA` |

En DE y QA el nombre cambia solo en el entorno (`TB_DE_CHBD015_VISITA`, `TB_QA_CHBD015_VISITA`); el código de objeto se mantiene.

## Diagrama

En el diagrama se omite el prefijo `TB_<ENTORNO>_CHBD015_` y los campos de auditoría, para que se lea mejor.

```mermaid
erDiagram
    VISITANTE ||--o{ DISPOSITIVO : "usa"
    VISITANTE ||--o{ VISITA : "realiza"
    VISITANTE ||--o{ CONSENTIMIENTO : "otorga"
    DISPOSITIVO |o--o{ VISITA : "se conecta en"
    PUNTO_ACCESO |o--o{ VISITA : "atiende"
    VISITA |o--o{ CONSENTIMIENTO : "registra"
    USUARIO ||--o{ SESION : "abre"
    USUARIO |o--o{ AUDITORIA : "genera"

    VISITANTE {
        bigint ID_VISITANTE PK
        varchar COD_TIPO_DOCUMENTO "DNI CE PAS"
        varchar NUM_DOCUMENTO
        varchar NOM_NOMBRES
        varchar NOM_APELLIDOS
        varchar DES_CORREO
        varchar NUM_CELULAR "E.164"
        smallint FLG_ACEPTA_PROMOCIONES
        integer CANT_VISITAS
    }
    PUNTO_ACCESO {
        bigint ID_PUNTO_ACCESO PK
        varchar COD_MAC UK
        varchar NOM_PUNTO_ACCESO "Explanada, Perla..."
        varchar NOM_ZONA
        varchar COD_SITIO
    }
    DISPOSITIVO {
        bigint ID_DISPOSITIVO PK
        varchar COD_MAC UK
        bigint ID_VISITANTE FK
        timestamptz FHR_PRIMERA_CONEXION
        timestamptz FHR_ULTIMA_CONEXION
    }
    VISITA {
        bigint ID_VISITA PK
        bigint ID_VISITANTE FK
        bigint ID_DISPOSITIVO FK
        bigint ID_PUNTO_ACCESO FK
        varchar COD_TIPO_PROCEDENCIA "local region pais"
        varchar NOM_PROCEDENCIA
        integer CANT_MINUTOS
        varchar EST_VISITA
        timestamptz FHR_INICIO
        timestamptz FHR_EXPIRA
    }
    CONSENTIMIENTO {
        bigint ID_CONSENTIMIENTO PK
        bigint ID_VISITANTE FK
        bigint ID_VISITA FK
        varchar COD_TIPO_CONSENTIMIENTO "terminos promociones"
        smallint FLG_ACEPTADO
        varchar COD_VERSION_TERMINOS
        timestamptz FHR_REGISTRO
    }
    USUARIO {
        bigint ID_USUARIO PK
        varchar COD_USUARIO UK "CH0347"
        varchar NOM_USUARIO
        varchar DES_CLAVE_HASH "Argon2id"
        varchar DES_TOTP_SECRETO "cifrado (Fernet)"
        smallint FLG_TOTP_ACTIVO
        varchar COD_ROL "soporte comercial"
        smallint FLG_DEBE_CAMBIAR_CLAVE
        timestamptz FHR_ULTIMO_ACCESO
    }
    SESION {
        bigint ID_SESION PK
        varchar COD_TOKEN_HASH UK
        bigint ID_USUARIO FK
        timestamptz FHR_EXPIRA
    }
    AUDITORIA {
        bigint ID_AUDITORIA PK
        bigint ID_USUARIO FK
        varchar COD_USUARIO
        varchar COD_ACCION
        varchar DES_DETALLE
    }
```

## Diccionario de datos

Todas las tablas llevan además los cinco campos de auditoría. La columna «Antes» es el nombre en la base anterior
(lo usa `migrar_legado`).

### CHBD015TB001 · VISITANTE

| Columna | Tipo | Descripción | Antes |
|---|---|---|---|
| `ID_VISITANTE` | INTEGER PK | Identificador | `id` |
| `COD_TIPO_DOCUMENTO` | TEXT | `DNI`, `CE` (carné de extranjería) o `PAS` (pasaporte) | `tipo_documento` |
| `NUM_DOCUMENTO` | TEXT | Número de documento (único junto con el tipo) | `numero_documento` |
| `NOM_NOMBRES` / `NOM_APELLIDOS` | TEXT | Nombres y apellidos | `nombre` / `apellido` |
| `DES_CORREO` | TEXT | Correo electrónico | `correo` |
| `NUM_CELULAR` | TEXT | Celular en formato E.164 (`+51987654321`) | `celular` |
| `FLG_ACEPTA_PROMOCIONES` | INTEGER 0/1 | Aceptó recibir promociones | `acepta_promociones` |
| `CANT_VISITAS` | INTEGER | Visitas acumuladas | `total_visitas` |

### CHBD015TB002 · PUNTO_ACCESO

| Columna | Tipo | Descripción | Antes |
|---|---|---|---|
| `ID_PUNTO_ACCESO` | INTEGER PK | Identificador | `id` |
| `COD_MAC` | TEXT único | MAC de la antena (`aa:bb:cc:dd:ee:ff`) | `mac` |
| `NOM_PUNTO_ACCESO` | TEXT | Nombre (Explanada, Piscina Norte…). Se pone desde la plataforma. | `nombre` |
| `NOM_ZONA` | TEXT | Zona | `zona` |
| `COD_SITIO` | TEXT | Sitio de UniFi | `sitio` |

### CHBD015TB003 · DISPOSITIVO

| Columna | Tipo | Descripción | Antes |
|---|---|---|---|
| `ID_DISPOSITIVO` | INTEGER PK | Identificador | `id` |
| `COD_MAC` | TEXT único | MAC del celular o laptop | `mac` |
| `ID_VISITANTE` | INTEGER FK | Último visitante que lo usó | `visitante_id` |
| `FHR_PRIMERA_CONEXION` / `FHR_ULTIMA_CONEXION` | TEXT | Primera y última conexión | `primera_conexion_en` / `ultima_conexion_en` |

### CHBD015TB004 · VISITA

| Columna | Tipo | Descripción | Antes |
|---|---|---|---|
| `ID_VISITA` | INTEGER PK | Identificador | `id` |
| `ID_VISITANTE` / `ID_DISPOSITIVO` / `ID_PUNTO_ACCESO` | INTEGER FK | Quién, con qué equipo y por qué antena | `visitante_id` / `dispositivo_id` / `punto_acceso_id` |
| `COD_SSID` / `COD_SITIO` / `COD_IP` | TEXT | Red, sitio de UniFi e IP | `ssid` / `sitio` / `ip` |
| `DES_USER_AGENT` | TEXT | Navegador (para el sistema operativo) | `user_agent` |
| `COD_TIPO_PROCEDENCIA` | TEXT | `local`, `region` o `pais` | `procedencia_tipo` |
| `NOM_PROCEDENCIA` | TEXT | Huaral, Ica, Chile… | `procedencia` |
| `CANT_MINUTOS` | INTEGER | Minutos de acceso otorgados | `minutos_otorgados` |
| `EST_VISITA` | TEXT | `pendiente` (sin respuesta de UniFi), `autorizado`, `error` o `demo` (sin UniFi) | `estado` |
| `DES_ERROR` | TEXT | Error de UniFi, si hubo | `error` |
| `FHR_INICIO` / `FHR_EXPIRA` | TEXT | Inicio y fin del acceso | `inicio_en` / `expira_en` |

### CHBD015TB005 · CONSENTIMIENTO

| Columna | Tipo | Descripción | Antes |
|---|---|---|---|
| `ID_CONSENTIMIENTO` | INTEGER PK | Identificador | `id` |
| `ID_VISITANTE` / `ID_VISITA` | INTEGER FK | Quién y en qué visita | `visitante_id` / `visita_id` |
| `COD_TIPO_CONSENTIMIENTO` | TEXT | `terminos` o `promociones` | `tipo` |
| `FLG_ACEPTADO` | INTEGER 0/1 | Lo aceptó | `es_aceptado` |
| `COD_VERSION_TERMINOS` | TEXT | Versión de los términos aceptados | `version_terminos` |
| `COD_IP` / `FHR_REGISTRO` | TEXT | Desde qué IP y cuándo | `ip` / `registrado_en` |

### CHBD015TB006 · USUARIO

| Columna | Tipo | Descripción | Antes |
|---|---|---|---|
| `ID_USUARIO` | INTEGER PK | Identificador | `id` |
| `COD_USUARIO` | TEXT único | Código de colaborador (ej. `CH0347`) | `codigo` |
| `NOM_USUARIO` | TEXT | Nombre completo | `nombre` |
| `DES_CLAVE_HASH` | TEXT | Hash Argon2id de la contraseña (nunca la contraseña) | `clave_hash` |
| `COD_ROL` | TEXT | `soporte` o `comercial` | `rol` |
| `FLG_DEBE_CAMBIAR_CLAVE` | INTEGER 0/1 | Tiene una contraseña temporal | `debe_cambiar_clave` |
| `FHR_ULTIMO_ACCESO` | TEXT | Último ingreso | `ultimo_acceso_en` |
| `FLG_ACTIVO` | INTEGER 0/1 | Cuenta activa o desactivada | `es_activo` |

### CHBD015TB007 · SESION

| Columna | Tipo | Descripción | Antes |
|---|---|---|---|
| `ID_SESION` | INTEGER PK | Identificador | — (antes la clave era el hash) |
| `COD_TOKEN_HASH` | TEXT único | SHA-256 del token de sesión | `token_hash` |
| `ID_USUARIO` | INTEGER FK | Dueño de la sesión | `usuario_id` |
| `COD_IP` / `DES_USER_AGENT` | TEXT | Desde dónde ingresó | `ip` / `user_agent` |
| `FHR_EXPIRA` | TEXT | Vencimiento (se extiende con cada uso, hasta 12 h) | `expira_en` |

Las sesiones no se migran desde la base anterior: cada colaborador vuelve a ingresar.

### CHBD015TB008 · AUDITORIA

| Columna | Tipo | Descripción | Antes |
|---|---|---|---|
| `ID_AUDITORIA` | INTEGER PK | Identificador | `id` |
| `ID_USUARIO` / `COD_USUARIO` | INTEGER FK / TEXT | Quién (el código se conserva aunque la cuenta cambie) | `usuario_id` / `codigo_usuario` |
| `COD_ACCION` | TEXT | `login_ok`, `login_fallido`, `login_bloqueado`, `acceso_denegado`, `usuario_creado`, `usuario_modificado`, `clave_cambiada`, `antena_guardada`, `exportacion` | `accion` |
| `DES_DETALLE` / `COD_IP` | TEXT | Detalle (sin datos personales) e IP | `detalle` / `ip` |
| `FHR_CREACION` | TEXT | Cuándo ocurrió | `registrado_en` |

### CHBD015VW001 · VW_REGISTRO_VISITA

Una fila por visita vigente (`FLG_ACTIVO = 1`) con los datos del visitante, el dispositivo y la antena. La usa la
exportación a Excel y es la **fuente preferida de Data Analítica** (Power BI u otras herramientas), en lugar de leer
las tablas TB directamente.
