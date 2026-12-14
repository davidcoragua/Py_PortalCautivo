<!--
  Propiedad: Asociación Civil Castillo de Chancay
  Ruc: 20601172420
  Desarrollado por: David Coragua
  Versión: V1.0
-->
# Instalación

**Sistema:** Plataforma de Redes y Telecomunicaciones (**CHBD015_RYT**) y portal WiFi «El Rey Invita».

Ficha del estándar del castillo (hoja BD, fila CHBD015):

| Capa | Estándar | En este sistema |
|---|---|---|
| Lenguaje | Python 3.12.3 | Python 3.12.3 |
| Backend | Django + REST Framework 6.1.4 | Django 6.1.4 + Django REST Framework 3.18.3 |
| Frontend | React 19.3.1 | React 19.3.1 + TypeScript, compilado con Vite en `frontend/` |
| Motor de base de datos | PostgreSQL 16 | PostgreSQL 17 (el instalado; compatible con todo lo del 16) |
| Seguridad de la base | ASVS 5.0 nivel 2 | Ver [seguridad-owasp.md](seguridad-owasp.md) |
| Seguridad del ingreso | Nivel 3 | Contraseña Argon2id + código TOTP obligatorio |
| Rama de GitHub | Py_RedesTelecom | `Py_RedesTelecom` |

## 1. Preparar el servidor

Necesitas:
- Una PC o mini-PC en la misma red que la consola UniFi, con **IP fija**.
- **Python 3.12.3**. Si tienes varias versiones, el lanzador `py -3.12` elige la correcta (`py -0` las lista).
- **PostgreSQL 17** (o 16) en el mismo servidor o en el servidor de bases de datos del castillo.
- **Node.js 22 o superior**, solo para compilar la interfaz React (no se usa para atenderla).

En la carpeta del proyecto, crea el entorno virtual e instala las dependencias (versiones fijas en `requirements.txt`:
Django, Django REST Framework, psycopg, argon2-cffi, pyotp, segno, cryptography, whitenoise, cheroot y openpyxl):

```bash
py -3.12 -m venv .venv
```

```bash
.venv\Scripts\python -m pip install -r requirements.txt
```

Compila la interfaz React (queda en `frontend/dist`; Django la sirve con sus archivos estáticos):

```bash
cd frontend
npm ci
npm run build
cd ..
```

Crea la configuración:

```bash
copy .env.example .env
```

Prepara la base de datos **una sola vez por entorno** (lo hace el DBA). El script pide la contraseña del usuario
`postgres` (no la guarda), crea los roles `chbd015_ryt_owner`, `chbd015_ryt_app` y `chbd015_ryt_lectura` con
contraseñas aleatorias, la base `CHBD015_RYT`, sus tablas y permisos, y escribe `DB_*` en el `.env`:

```powershell
powershell -ExecutionPolicy Bypass -File base-de-datos\postgres\preparar_postgres.ps1 -Entorno PR
```

Al terminar muestra las contraseñas del dueño (DBA) y de lectura (Data Analítica) **una sola vez**: guárdalas en el
gestor de contraseñas de Tecnología.

Edita `.env`. Todas las opciones están explicadas dentro del archivo:

| Variable | Qué poner |
|---|---|
| `ENTORNO` | `PR` en producción. `DE` = desarrollo (solo datos ficticios), `QA` = pruebas (datos enmascarados). Va en el nombre de cada tabla: `TB_PR_CHBD015_VISITA`. |
| `UNIFI_URL` | UniFi OS (UDM, UDR, UCG, Cloud Key Gen2+): `https://192.168.1.1` · Controlador clásico: `https://IP:8443` |
| `UNIFI_USER` / `UNIFI_PASS` | Un usuario **local** de UniFi creado solo para el portal (ver paso 6) |
| `UNIFI_SITE` | Id del sitio; casi siempre `default` |
| `GUEST_MINUTES` | Duración del acceso de cada visitante (240 = 4 horas) |
| `ADMIN_USER` | Tu **código de colaborador** (ej. `CH0347`). No se permiten cuentas genéricas: `admin`, `root`, `sa`… |
| `ADMIN_PASS` | Contraseña de la primera cuenta: **mínimo 12 caracteres**; una frase fácil de recordar es ideal |
| `ADMIN_PORT` | Puerto de la plataforma (por defecto 8088) |
| `ERP_PORT` | Puerto del Panel del Reino (ERP) para el botón «Regresar al Reino» (por defecto 8090) |

Arranca el sistema:

```bash
.venv\Scripts\python manage.py iniciar
```

`iniciar` reemplaza al antiguo `python -m servidor`. Antes de abrir los puertos:
1. Verifica que existan las tablas y la vista de CHBD015_RYT en el entorno del `.env`; si falta algo, se detiene.
2. Prepara los archivos estáticos con huella (`collectstatic`) en la carpeta `staticfiles/`.
3. Crea la cuenta inicial con `ADMIN_USER` y `ADMIN_PASS` si la base no tiene ninguna.

Debe mostrar:

```
🏰 Plataforma de Redes y Telecomunicaciones (CHBD015_RYT · entorno PR) · BD: CHBD015_RYT
📶 Portal WiFi «El Rey Invita»:   http://localhost:80/
🔐 Plataforma de Redes y Telecomunicaciones: https://localhost:8088/admin
✔ Conectado a UniFi (UniFi OS) · sitio "default"
```

El log `datos/logs/portal.log`, la llave secreta de Django `datos/.llave_secreta` y la llave que cifra los secretos TOTP
`datos/.llave_totp` se crean solos la primera vez (o ponlas en `DJANGO_SECRET_KEY` y `TOTP_KEY`). Respalda
`datos/.llave_totp`: si se pierde, cada colaborador vuelve a configurar su app de autenticación.

### Primer ingreso (nivel 3)

1. Escribe tu código de colaborador y tu contraseña.
2. La primera vez aparece un **código QR**: escanéalo con Google Authenticator, Microsoft Authenticator o similar
   (o escribe la clave que aparece debajo).
3. Escribe el código de 6 dígitos que muestra la app. Desde entonces, cada ingreso pide contraseña + código.

Si un colaborador pierde su celular, Soporte usa **Usuarios › Reiniciar verificación en dos pasos**: sus sesiones se
cierran y en su próximo ingreso vuelve a escanear un QR nuevo.

### Cuentas desde la terminal

```bash
.venv\Scripts\python manage.py crear_admin CH0347 "Luis Coragua" soporte
```

Pide la contraseña dos veces y la valida con la política (12 caracteres o más, no común, no parecida al código).

## 2. Pasar los datos de la base anterior

La base anterior se llamaba **BD_CH_PortalCautivo** (código CHBD001, tablas `TB_CH_PR_CHBD001_*`). Según el estándar
EST-DAT-001 la base ahora es **CHBD015_RYT**. Para copiar los datos:

```bash
.venv\Scripts\python manage.py migrar_legado datos/BD_CH_PortalCautivo.db
```

- La base anterior se abre **solo para lectura**: no se modifica y queda como legado (regla R7).
- Solo corre sobre una base nueva **vacía** y conserva los mismos identificadores (y ajusta las secuencias de PostgreSQL).
- Todo va en una transacción: si algo falla no queda nada a medias.
- Las sesiones abiertas no se copian: cada colaborador vuelve a ingresar.
- Las contraseñas antiguas (PBKDF2) se aceptan una vez y, en el primer ingreso, se vuelven a guardar con **Argon2id**.
- Si la base anterior tenía la cuenta genérica `admin`, crea una cuenta con tu código de colaborador
  (`crear_admin`) y desactiva `admin` desde *Usuarios*.

## 3. Puertos y firewall

| Puerto | Para | Quién debe poder entrar |
|---|---|---|
| 80 | Portal WiFi. UniFi siempre envía a los visitantes a este puerto. | Red de invitados |
| 8088 | Plataforma de Redes y Telecomunicaciones | Solo la red de oficina |

En el puerto 80 la ruta `/admin` no existe (responde 404) y los archivos de la plataforma no se sirven.

En Windows, ábrelos en el firewall (cambia `192.168.10.0/24` por la red de tu oficina):

```bash
netsh advfirewall firewall add rule name="Portal Castillo" dir=in action=allow protocol=TCP localport=80
```

```bash
netsh advfirewall firewall add rule name="Plataforma RYT Castillo" dir=in action=allow protocol=TCP localport=8088 remoteip=192.168.10.0/24
```

Si un puerto está ocupado por otro programa, `iniciar` lo indica al arrancar. Elige otro en `.env`.

## 4. HTTPS para la plataforma (recomendado)

La plataforma maneja contraseñas y datos personales: el estándar exige cifrado en tránsito (EST-DAT-001 A04 · ASVS V12).
El servidor **Cheroot** lo hace directamente, con TLS 1.2 o superior. Necesitas un certificado y su llave privada en
formato `.pem`, emitidos por el área de Sistemas o generados para la IP del servidor. Agrega en `.env`:

```
ADMIN_TLS_CERT=C:/certificados/plataforma.pem
ADMIN_TLS_KEY=C:/certificados/plataforma-llave.pem
```

Al reiniciar, la plataforma queda en `https://<IP-del-servidor>:8088/admin`: las cookies viajan solo cifradas y el
navegador recuerda usar siempre HTTPS (HSTS). Si falta el certificado, `iniciar` avisa al arrancar.

El portal WiFi (puerto 80) se mantiene en HTTP: los celulares solo detectan el portal cautivo con HTTP.

## 5. Arranque automático

Para que el sistema arranque solo al encender el equipo:
- **Windows:** instálalo como servicio con [NSSM](https://nssm.cc). El programa es
  `.venv\Scripts\python.exe` (ruta completa dentro de la carpeta del proyecto), los argumentos `manage.py iniciar`
  y la carpeta de inicio es la del proyecto.
- **Linux:** crea un servicio de systemd con `WorkingDirectory=` la carpeta del proyecto y
  `ExecStart=<carpeta>/.venv/bin/python manage.py iniciar`.

## 6. Configurar UniFi

Los nombres de los menús son los de UniFi Network 8.x y 9.x.

1. **Usuario del portal:** en *Admins & Users → Crear*, con **solo acceso local**, sin 2FA y permiso *Site Admin* en Network.
2. **Red de invitados:** en *Settings → WiFi*, crea o elige la red **«El Rey Invita»** (nombre visible para los clientes) y activa **Hotspot Portal**.
3. **Portal externo:** en **Hotspot Manager**, elige *Authentication* **External Portal Server** e ingresa la IP fija del servidor.
4. **Pre-Authorization Allowances:** si el portal no carga, agrega ahí la IP del servidor.

Las IPs y el nombre del propio servidor ya están permitidos en Django. Si entras con otro nombre (ej. un dominio),
agrégalo en `ALLOWED_HOSTS` del `.env`.

## 7. Nombrar las antenas

Cada antena se registra sola la primera vez que alguien se conecta por ella. Entra a la plataforma con una cuenta de
Soporte, ve a **Antenas WiFi → Administrar antenas** y ponle a cada MAC su nombre y zona
(Explanada, Piscina Norte, Piscina Sur, Hotel Camelot, Perla…). La MAC de cada antena aparece en *UniFi → Devices*.

## 8. Fotos de fondo en 4K

Las fotos del portal están en `portal/static/portal/img/4k/`. Para cambiarlas, reemplaza los archivos usando
los mismos nombres: `castillo.jpg`, `barco-atardecer.jpg`, `torre-reloj.jpg`, `barco-mar.jpg`, `salon-frescos.jpg`
y `entrada.jpg`. Recomendado: JPG de 3840 px en su lado mayor, con calidad del 75 al 80 % (entre 0,6 y 1,5 MB cada una).
Si falta alguna, el portal usa la versión liviana de `portal/static/portal/img/`. Al reiniciar con `iniciar`, las
fotos nuevas reciben su propia huella y ningún navegador usa la versión vieja.
