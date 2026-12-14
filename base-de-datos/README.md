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
| Motor | SQLite 3 (incluido en Python 3.12.3) |
| Clasificación | Confidencial |
| Datos personales | Sí (Ley N.° 29733) |
| Entornos | DE (desarrollo), QA (pruebas), PR (producción) |
| Archivo | `datos/CHBD015_RYT.db` (o `DB_PATH` del `.env`) |
| Esquema | [`CHBD015_RYT.sql`](CHBD015_RYT.sql): `{E}` se reemplaza por el `ENTORNO` del `.env` al crear la base |

El esquema lo crea `python manage.py iniciar` (solo `CREATE ... IF NOT EXISTS`: nunca borra datos). Los modelos de
Django usan estas tablas tal cual, sin migraciones (`managed = False`). Para copiar los datos de la base anterior:
`python manage.py migrar_legado datos/BD_CH_PortalCautivo.db` (la base anterior solo se lee).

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
WiFi), `MIGRACION` (copiado de la base anterior) o `SISTEMA`. Las fechas `FHR_` están en UTC (ISO-8601); los reportes
las muestran en hora de Lima (UTC−5).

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
        int ID_VISITANTE PK
        text COD_TIPO_DOCUMENTO "DNI CE PAS"
        text NUM_DOCUMENTO
        text NOM_NOMBRES
        text NOM_APELLIDOS
        text DES_CORREO
        text NUM_CELULAR "E.164"
        int FLG_ACEPTA_PROMOCIONES
        int CANT_VISITAS
    }
    PUNTO_ACCESO {
        int ID_PUNTO_ACCESO PK
        text COD_MAC UK
        text NOM_PUNTO_ACCESO "Explanada, Perla..."
        text NOM_ZONA
        text COD_SITIO
    }
    DISPOSITIVO {
        int ID_DISPOSITIVO PK
        text COD_MAC UK
        int ID_VISITANTE FK
        text FHR_PRIMERA_CONEXION
        text FHR_ULTIMA_CONEXION
    }
    VISITA {
        int ID_VISITA PK
        int ID_VISITANTE FK
        int ID_DISPOSITIVO FK
        int ID_PUNTO_ACCESO FK
        text COD_TIPO_PROCEDENCIA "local region pais"
        text NOM_PROCEDENCIA
        int CANT_MINUTOS
        text EST_VISITA
        text FHR_INICIO
        text FHR_EXPIRA
    }
    CONSENTIMIENTO {
        int ID_CONSENTIMIENTO PK
        int ID_VISITANTE FK
        int ID_VISITA FK
        text COD_TIPO_CONSENTIMIENTO "terminos promociones"
        int FLG_ACEPTADO
        text COD_VERSION_TERMINOS
        text FHR_REGISTRO
    }
    USUARIO {
        int ID_USUARIO PK
        text COD_USUARIO UK "CH0347"
        text NOM_USUARIO
        text DES_CLAVE_HASH "Argon2id"
        text COD_ROL "soporte comercial"
        int FLG_DEBE_CAMBIAR_CLAVE
        text FHR_ULTIMO_ACCESO
    }
    SESION {
        int ID_SESION PK
        text COD_TOKEN_HASH UK
        int ID_USUARIO FK
        text FHR_EXPIRA
    }
    AUDITORIA {
        int ID_AUDITORIA PK
        int ID_USUARIO FK
        text COD_USUARIO
        text COD_ACCION
        text DES_DETALLE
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
