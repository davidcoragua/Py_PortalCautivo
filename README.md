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
| Base de datos | **CHBD015_RYT** · Tecnología › Redes y Telecomunicaciones (estándar EST-DAT-001 v1.2) |
| Nombre anterior | BD_CH_PortalCautivo · CHBD001 (legado) |
| Lenguaje | Python 3.14 (siempre el último parche) |
| Framework | Django 6.x |
| Interfaz | HTML + CSS + JavaScript con plantillas de Django (React + TypeScript opcional: no se usa) |
| Seguridad | OWASP ASVS 5.0 · OWASP Top 10:2025 (sección 14 del estándar) |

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
│   ├── bd.py                 esquema CHBD015_RYT y consultas de reportes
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
│   ├── views.py · urls.py    páginas, API JSON y Excel (/admin/...)
│   ├── autenticacion.py      ingreso y sesiones
│   ├── claves.py             Argon2id y política de contraseñas
│   ├── usuarios.py           colaboradores y auditoría
│   ├── metricas.py           resumen, clientes y antenas
│   ├── exportacion.py        Excel con el formato estándar del castillo
│   ├── templates/panel/      login y plataforma
│   └── static/panel/         estilos y módulos JavaScript (uno por pantalla)
│
├── base-de-datos/         ← CHBD015_RYT.sql (tablas, índices y vista) y diccionario de datos
└── docs/                  ← instalación, plataforma, pruebas, seguridad y guía visual
```

La carpeta `datos/` (bases de datos, logs y llave secreta), el archivo `.env`, `.venv/` y `staticfiles/` se crean en cada
servidor y **no** se suben al repositorio.

## Inicio rápido

```bash
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
copy .env.example .env
```

Edita `.env` (entorno, datos de UniFi y tu código de colaborador) y arranca:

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
- Contraseñas con Argon2id, sin cuentas genéricas (admin, root, sa), bloqueo por intentos fallidos y registro de auditoría.
- La plataforma tiene su propio puerto y HTTPS opcional; el puerto del WiFi solo muestra el portal.
- Respalda periódicamente `datos/CHBD015_RYT.db` (en caliente, el archivo `-wal` también).
