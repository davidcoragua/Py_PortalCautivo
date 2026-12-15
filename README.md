<!--
  Propiedad: Asociación Civil Castillo de Chancay
  Ruc: 20601172420
  Desarrollado por: David Coragua
  Versión: V1.0
-->
# Plataforma de Redes y Telecomunicaciones · El Castillo de Chancay

Portal de registro para la red WiFi de invitados **«El Rey Invita»**, integrado con **UniFi**, y **plataforma** para los
colaboradores con métricas de visitantes, antenas y clientes.

| Dato | Valor |
|---|---|
| Base de datos | **CHBD015_RYT** · Tecnología › Redes y Telecomunicaciones (estándar EST-DAT-001 v1.2) · BD padre CHBD014_TEC · nivel 2 |
| Nombre anterior | BD_CH_PortalCautivo · CHBD001 (legado) |
| Lenguaje | Python 3.12.3 |
| Backend | Django 6.1.4 + Django REST Framework 3.18 (API JSON) |
| Frontend | React 19.3.1 + TypeScript, compilado con Vite (`frontend/`) |
| Motor de base de datos | PostgreSQL 17 (el estándar indica 16; se usa el 17 instalado, compatible) |
| Seguridad de la base | OWASP ASVS 5.0 nivel 2 · OWASP Top 10:2025 (sección 14 del estándar) |
| Seguridad del ingreso | Nivel 3: contraseña (Argon2id) + código TOTP obligatorio de una app de autenticación |
| Rama de GitHub | `Py_RedesTelecom` |
| Dirección | https://erp.castillodechancay.com/tecnologia/redes-y-telecomunicaciones |
| Responsables | Data Owner: Jordan Buleje · Data Steward: Samir Vergara · DBA: Jesus Isique |
| Clasificación | Confidencial · retención 1 año · respaldo diario · criticidad Alta |

## Cómo funciona

1. El visitante se conecta a **«El Rey Invita»** y UniFi lo envía al portal.
2. Completa el formulario: nombre, apellido, documento, correo, celular y procedencia.
3. El servidor guarda los datos y le pide a UniFi que dé acceso a ese dispositivo.
4. El área Comercial y el área de Soporte siguen todo desde la plataforma.

| Para | Enlace | Quién lo usa |
|---|---|---|
| Portal WiFi | `http://<IP-del-servidor>/` | Visitantes |
| Plataforma | `https://<IP-del-servidor>:8088/admin` | Soporte, Redes y Telecomunicaciones · Área Comercial |

## Cómo está ordenado el proyecto

```
Portal Cautivo Wifi/
├── manage.py              ← herramienta de Django: iniciar, crear_admin, cargar_demo, migrar_legado, test
├── requirements.txt       ← dependencias con versión fija
├── .env.example           ← plantilla de configuración (copiar como .env)
│
├── config/                ← configuración de Django
│   ├── settings.py           seguridad, base de datos, cookies, CSP, contraseñas
│   ├── urls.py               portal + plataforma juntos (pruebas)
│   ├── urls_portal.py        puerto del WiFi (80): solo el portal
│   ├── urls_panel.py         puerto de la plataforma (8088): solo /admin
│   └── wsgi.py               entrada WSGI (servidor Cheroot)
│
├── nucleo/                ← base común
│   ├── bd.py                 verificación del esquema CHBD015_RYT y consultas de reportes (PostgreSQL)
│   ├── templatetags/vite.py  enlaza la interfaz React compilada (manifiesto de Vite)
│   ├── seguridad.py          tokens, límite de intentos, log seguro, lectura de JSON
│   ├── middleware.py         separación de puertos y cabeceras de seguridad
│   ├── management/commands/  iniciar · crear_admin · cargar_demo · migrar_legado
│   └── static/comun/         letras Manrope y Prata, logos
│
├── portal/                ← portal WiFi «El Rey Invita» (visitantes)
│   ├── models.py             VISITANTE, PUNTO_ACCESO, DISPOSITIVO, VISITA, CONSENTIMIENTO
│   ├── registro.py           alta: valida, guarda y autoriza en UniFi
│   ├── validacion.py         reglas de cada campo
│   ├── unifi.py              conexión con la consola UniFi
│   ├── templates/portal/     pantalla del visitante
│   └── static/portal/        estilos, script y fotos (normales y 4K)
│
├── panel/                 ← Plataforma de Redes y Telecomunicaciones (colaboradores)
│   ├── models.py             USUARIO, SESION, AUDITORIA
│   ├── views.py · urls.py    páginas, API (Django REST Framework) y Excel (/admin/...)
│   ├── api.py                autenticación, permisos por rol y errores de la API
│   ├── autenticacion.py      ingreso nivel 3 (contraseña + TOTP) y sesiones
│   ├── totp.py               códigos TOTP, secreto cifrado y QR local
│   ├── claves.py             Argon2id y política de contraseñas
│   ├── usuarios.py           colaboradores y auditoría
│   ├── metricas.py           resumen, clientes y antenas
│   ├── exportacion.py        Excel con el formato estándar del castillo
│   └── templates/panel/      página base de login y plataforma (React dibuja el resto)
│
├── frontend/              ← interfaz React 19 + TypeScript (Vite): plataforma, login y portal
│   └── src/                  panel/ · login/ · portal/   →   npm run build   →   frontend/dist
│
├── base-de-datos/         ← postgres/: CHBD015_RYT.sql, permisos y preparar_postgres.ps1; diccionario de datos
└── docs/                  ← instalación, plataforma, pruebas, seguridad y guía visual
```

La carpeta `datos/` (logs y llaves), el archivo `.env`, `.venv/`, `staticfiles/`, `frontend/node_modules/` y
`frontend/dist/` se crean en cada servidor y **no** se suben al repositorio.

## Inicio rápido

```bash
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
copy .env.example .env
cd frontend && npm ci && npm run build && cd ..
```

El DBA prepara la base una sola vez (pide la contraseña de `postgres`, crea roles y tablas y completa el `.env`):

```powershell
powershell -ExecutionPolicy Bypass -File base-de-datos\postgres\preparar_postgres.ps1 -Entorno PR
```

Edita `.env` (datos de UniFi y tu código de colaborador) y arranca:

```bash
.venv\Scripts\python manage.py iniciar
```

Debe mostrar los dos enlaces (portal y plataforma) y `✔ Conectado a UniFi`. Si vienes de la versión anterior, copia sus
datos con `manage.py migrar_legado` (la base anterior no se modifica). Guía completa: **[docs/instalacion.md](docs/instalacion.md)**.

Para probar con datos ficticios (entorno DE): `manage.py cargar_demo` ([docs/pruebas.md](docs/pruebas.md)).

Pruebas automáticas:

```bash
.venv\Scripts\python manage.py test
```

## Documentación

| Tema | Documento |
|---|---|
| Instalar el servidor, migrar la base anterior y configurar UniFi | [docs/instalacion.md](docs/instalacion.md) |
| Usar la plataforma, roles y cuentas de colaboradores | [docs/panel-administrativo.md](docs/panel-administrativo.md) |
| Probar en tu computadora y con UniFi | [docs/pruebas.md](docs/pruebas.md) |
| Base de datos CHBD015_RYT: tablas, diccionario y registro EST-DAT-001 | [base-de-datos/README.md](base-de-datos/README.md) |
| Seguridad: OWASP ASVS 5.0 y Top 10:2025 aplicados | [docs/seguridad-owasp.md](docs/seguridad-owasp.md) |
| Guía visual: colores y letras | [docs/guia-visual/](docs/guia-visual/) |

## Seguridad y datos personales

- La base contiene datos personales (Ley N.° 29733): clasificación **Confidencial**. El portal guarda el consentimiento de cada visitante.
- No se borra nada físicamente: los registros dados de baja quedan con `FLG_ACTIVO = 0` y con quién y cuándo lo hizo.
- Ingreso nivel 3: contraseña Argon2id + código TOTP obligatorio. Sin cuentas genéricas (admin, root, sa), bloqueo por intentos fallidos y registro de auditoría.
- PostgreSQL con mínimo privilegio: la aplicación no puede borrar ni cambiar la estructura; la auditoría solo se anexa; Data Analítica solo lee las vistas.
- La plataforma tiene su propio puerto y HTTPS opcional; el puerto del WiFi solo muestra el portal.
- Respaldo diario de CHBD015_RYT (`pg_dump -Fc`) y de `datos/.llave_totp`, con prueba de restauración.
