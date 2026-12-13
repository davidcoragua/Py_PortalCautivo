<!--
  Propiedad: Asociación Civil Castillo de Chancay
  Ruc: 20601172420
  Desarrollado por: David Coragua
  Versión: V1.0
-->
# Pruebas

## Pruebas automáticas

```bash
.venv\Scripts\python manage.py test
```

Ejecuta **20 pruebas** (`portal/tests.py` y `panel/tests.py`) sobre una base temporal en memoria con el esquema del
entorno **DE** (`TB_DE_CHBD015_*`). No tocan la base real. Cubren:

| Módulo | Qué se prueba |
|---|---|
| Portal WiFi | La pantalla en cualquier dirección (UniFi y detección de portal cautivo), redirección de `/guest/s/<sitio>`, que la plataforma no exista en el puerto del WiFi, registro con campos de auditoría (`USR_CREACION = PORTAL`), segunda visita sin duplicar, validación, solo JSON y límite por IP. |
| Plataforma | Ingreso y cookie `HttpOnly`/`SameSite=Strict`, hash Argon2id, mismo mensaje con código inexistente, bloqueo tras 5 intentos, CSRF obligatorio, cierre de sesión lógico (`FLG_ACTIVO = 0`), API sin sesión, cambio de hash antiguo a Argon2id, permisos del rol Comercial, contraseña temporal, política de contraseñas y códigos genéricos, que siempre quede un Soporte, antenas, Excel y nombres del estándar. |

## Probar en tu computadora (sin UniFi)

Si arrancas **sin `UNIFI_URL`**, el sistema queda en **modo demo**:
- El portal funciona completo.
- Los registros se guardan con `EST_VISITA = 'demo'`.
- No se autoriza a nadie en la red.

Usa siempre una base de **desarrollo** (entorno `DE`, solo datos ficticios), nunca la de producción. En PowerShell:

```powershell
$env:ENTORNO="DE"; $env:DB_PATH="datos/CHBD015_RYT_DE.db"; $env:PORT="5500"; $env:ADMIN_PORT="8088"; $env:ADMIN_USER="CH0001"; $env:ADMIN_PASS="<tu clave de prueba>"; .venv\Scripts\python manage.py iniciar
```

Luego abre:
- **Portal:** `http://localhost:5500/guest/s/default/?id=11:22:33:44:55:66&ap=f0:9f:c2:00:00:01&ssid=El%20Rey%20Invita`
- **Plataforma:** `http://localhost:8088/admin` (código `CH0001` y la contraseña que pongas en `ADMIN_PASS`)

Los parámetros `id` (MAC del visitante), `ap` (MAC de la antena) y `ssid` son los que agrega UniFi en producción. Al
probar a mano puedes poner cualquier MAC válida.

Para tener datos de ejemplo, copia una base de pruebas antigua a la de desarrollo:

```powershell
$env:ENTORNO="DE"; $env:DB_PATH="datos/CHBD015_RYT_DE.db"; .venv\Scripts\python manage.py migrar_legado datos/pruebas.db
```

## Probar con UniFi

Completa `UNIFI_URL`, `UNIFI_USER` y `UNIFI_PASS` en `.env` y arranca con `.venv\Scripts\python manage.py iniciar`.
Debe mostrar `✔ Conectado a UniFi`. Conéctate con un celular a la red **«El Rey Invita»**: UniFi te llevará al portal
y, al completar el formulario, tendrás internet.
