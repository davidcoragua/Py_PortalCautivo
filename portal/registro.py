# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Alta de visitantes desde el portal WiFi «El Rey Invita»: valida, guarda y autoriza en UniFi.

Controles (OWASP ASVS 5.0 · Top 10:2025 · EST-DAT-001 sección 14):
  · A05: datos validados con listas blancas (validacion.py) y guardados con el ORM (consultas parametrizadas).
  · A09: el log no guarda datos personales (solo el número de visita y la MAC del dispositivo).
  · A10: todo en una transacción; si algo falla se deshace completa (rollback) y el usuario ve un mensaje genérico.
  · ASVS V2.4: límite de registros por IP para frenar el abuso del formulario.
"""
from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import F

from nucleo.bd import ahora_utc
from nucleo.seguridad import LimiteIntentos

from . import unifi
from .models import Consentimiento, Dispositivo, PuntoAcceso, Visita, Visitante
from .validacion import Registro, validar

log = logging.getLogger("portal.registro")

USUARIO_PORTAL = "PORTAL"   # USR_CREACION de lo que registra el visitante desde el WiFi
limite = LimiteIntentos(maximo=8, ventana_segundos=60)


def _guardar(r: Registro, ip: str, user_agent: str, sitio: str) -> int:
    """Visitante + dispositivo + antena + visita + consentimientos en una sola transacción. Devuelve el id de la visita."""
    t = ahora_utc()
    with transaction.atomic():
        datos = {"nom_nombres": r.nombre, "nom_apellidos": r.apellido, "des_correo": r.correo,
                 "num_celular": r.celular, "flg_acepta_promociones": int(r.acepta_promociones)}
        try:
            with transaction.atomic():
                visitante, creado = Visitante.objects.get_or_create(
                    cod_tipo_documento=r.tipo_documento, num_documento=r.numero_documento,
                    defaults={**datos, "cant_visitas": 1, "usr_creacion": USUARIO_PORTAL, "fhr_creacion": t})
        except IntegrityError:   # dos registros simultáneos del mismo documento
            visitante, creado = Visitante.objects.get(cod_tipo_documento=r.tipo_documento,
                                                      num_documento=r.numero_documento), False
        if not creado:
            Visitante.objects.filter(pk=visitante.pk).update(
                **datos, cant_visitas=F("cant_visitas") + 1, flg_activo=1,
                usr_modificacion=USUARIO_PORTAL, fhr_modificacion=t)

        dispositivo = None
        if r.mac:
            dispositivo, nuevo = Dispositivo.objects.get_or_create(
                cod_mac=r.mac, defaults={"visitante": visitante, "fhr_primera_conexion": t, "fhr_ultima_conexion": t,
                                         "usr_creacion": USUARIO_PORTAL, "fhr_creacion": t})
            if not nuevo:
                Dispositivo.objects.filter(pk=dispositivo.pk).update(
                    visitante=visitante, fhr_ultima_conexion=t, usr_modificacion=USUARIO_PORTAL, fhr_modificacion=t)

        antena = None
        if r.ap_mac:
            antena, _ = PuntoAcceso.objects.get_or_create(
                cod_mac=r.ap_mac, defaults={"cod_sitio": sitio or "default", "usr_creacion": USUARIO_PORTAL, "fhr_creacion": t})

        visita = Visita.objects.create(
            visitante=visitante, dispositivo=dispositivo, punto_acceso=antena, cod_ssid=r.ssid or None,
            cod_sitio=sitio or None, cod_ip=ip, des_user_agent=user_agent[:300], cod_tipo_procedencia=r.procedencia_tipo,
            nom_procedencia=r.procedencia, cant_minutos=settings.MINUTOS_INVITADO, fhr_inicio=t,
            usr_creacion=USUARIO_PORTAL, fhr_creacion=t)
        Consentimiento.objects.bulk_create([
            Consentimiento(visitante=visitante, visita=visita, cod_tipo_consentimiento=tipo, flg_aceptado=aceptado,
                           cod_version_terminos=settings.VERSION_TERMINOS, cod_ip=ip, fhr_registro=t,
                           usr_creacion=USUARIO_PORTAL, fhr_creacion=t)
            for tipo, aceptado in (("terminos", 1), ("promociones", int(r.acepta_promociones)))])
        return visita.id


def _marcar(visita_id: int, estado: str, *, minutos: int = 0, error: str | None = None) -> None:
    expira = None
    if estado == "autorizado" and minutos:
        expira = (datetime.now(timezone.utc) + timedelta(minutes=minutos)).strftime("%Y-%m-%dT%H:%M:%SZ")
    Visita.objects.filter(pk=visita_id).update(est_visita=estado, des_error=(error or "")[:300] or None, fhr_expira=expira,
                                                usr_modificacion=USUARIO_PORTAL, fhr_modificacion=ahora_utc())


def registrar(datos: dict, ip: str, user_agent: str) -> tuple[int, dict]:
    """Devuelve (código HTTP, respuesta JSON)."""
    if limite.segundos_de_espera(ip):
        log.warning("⚠ Demasiados registros desde %s: se rechaza temporalmente", ip)
        return 429, {"ok": False, "error": "Demasiados intentos. Espera un minuto, noble viajero."}
    limite.registrar(ip)

    r, errores = validar(datos)
    if errores:
        return 422, {"ok": False, "error": "Revisa los datos ingresados.", "campos": errores}
    controlador = unifi.cliente()
    if controlador and not r.mac:
        return 400, {"ok": False, "error": "No detectamos tu dispositivo. Conéctate a la red «El Rey Invita» "
                                             "y vuelve a abrir esta página."}
    minutos = settings.MINUTOS_INVITADO
    visita_id = _guardar(r, ip, user_agent, controlador.sitio if controlador else "")   # aunque UniFi falle, el registro queda
    if not controlador:
        _marcar(visita_id, "demo")
        log.info("[modo demo] Visita %s registrada (sin autorizar en UniFi)", visita_id)
        return 200, {"ok": True, "minutos": minutos}
    try:
        controlador.autorizar_invitado(r.mac, minutos, r.ap_mac, settings.SUBIDA_KBPS, settings.BAJADA_KBPS, settings.CUOTA_MB)
    except unifi.UniFiError as e:
        _marcar(visita_id, "error", error=str(e))
        log.error("✖ Visita %s: UniFi no autorizó %s (%s)", visita_id, r.mac, e)
        return 502, {"ok": False, "error": "El puente se atascó al abrir el acceso. Inténtalo de nuevo en unos segundos."}
    _marcar(visita_id, "autorizado", minutos=minutos)
    log.info("✔ Visita %s: %s autorizado por %s min", visita_id, r.mac, minutos)
    return 200, {"ok": True, "minutos": minutos}
