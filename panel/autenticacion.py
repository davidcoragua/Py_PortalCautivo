# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Ingreso a la plataforma, sesiones y cambio de contraseña (ASVS 5.0 V6 y V7 · EST-DAT-001 A07).

  · Token nuevo en cada ingreso (evita la fijación de sesión); en la base solo su SHA-256.
  · Cierre por inactividad (ADMIN_IDLE_MINUTES) y duración máxima absoluta de 12 horas.
  · Bloqueo tras 5 intentos fallidos por IP o por código en 15 minutos; mismo mensaje en todos los casos.
  · Cerrar sesión no borra el registro: FLG_ACTIVO pasa a 0 (no se eliminan registros físicamente).
"""
from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from django.conf import settings
from django.db import transaction

from nucleo.bd import ahora_utc
from nucleo.seguridad import LimiteIntentos, hash_token, nuevo_token, para_log

from .claves import error_politica, hash_clave, hash_de_relleno, verificar
from .models import Sesion, Usuario
from .usuarios import auditar

log = logging.getLogger("portal.autenticacion")

bloqueo = LimiteIntentos(maximo=5, ventana_segundos=15 * 60)
MENSAJE_FALLIDO = "Usuario o contraseña incorrectos."


def _iso(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def _inactividad() -> timedelta:
    return timedelta(minutes=settings.MINUTOS_INACTIVIDAD)


def duracion_maxima() -> timedelta:
    return timedelta(hours=settings.HORAS_SESION_MAXIMA)


def iniciar_sesion(codigo: str, clave: str, ip: str, user_agent: str) -> tuple[str | None, str]:
    """(token, "") si el ingreso es correcto; (None, mensaje) si no."""
    claves_bloqueo = (f"ip:{ip}", f"codigo:{codigo.lower()}")
    espera = bloqueo.segundos_de_espera(*claves_bloqueo)
    if espera:
        auditar("login_bloqueado", "demasiados intentos fallidos", ip, codigo=codigo.upper())
        return None, f"Demasiados intentos. Vuelve a intentarlo en {max(1, espera // 60)} min."
    u = Usuario.objects.filter(cod_usuario__iexact=codigo).first()
    # Se verifica siempre (con un hash de relleno si no existe) para no revelar qué códigos existen
    correcta, renovar = verificar(clave, u.des_clave_hash if u else hash_de_relleno())
    if not (u and correcta and u.flg_activo == 1):
        bloqueo.registrar(*claves_bloqueo)
        log.warning("✖ Ingreso fallido a la plataforma para '%s' desde %s", para_log(codigo, 40), ip)
        motivo = "cuenta desactivada" if u and u.flg_activo == 0 else "código o contraseña incorrectos"
        auditar("login_fallido", motivo, ip, codigo=codigo.upper())
        return None, MENSAJE_FALLIDO
    bloqueo.limpiar(*claves_bloqueo)
    token, ahora = nuevo_token(), datetime.now(timezone.utc)
    t = _iso(ahora)
    with transaction.atomic():
        cambios = {"fhr_ultimo_acceso": t}
        if renovar:   # hash de la base anterior o de un algoritmo viejo: se vuelve a guardar con Argon2id
            cambios.update(des_clave_hash=hash_clave(clave), usr_modificacion=u.cod_usuario, fhr_modificacion=t)
        Usuario.objects.filter(pk=u.pk).update(**cambios)
        Sesion.objects.create(cod_token_hash=hash_token(token), usuario=u, cod_ip=ip, des_user_agent=user_agent[:300],
                              fhr_expira=_iso(ahora + _inactividad()), usr_creacion=u.cod_usuario, fhr_creacion=t)
    log.info("✔ Ingreso a la plataforma: %s desde %s", para_log(u.cod_usuario), ip)
    auditar("login_ok", "ingresó a la plataforma", ip, u)
    return token, ""


def usuario_de(token: str | None) -> Usuario | None:
    """Dueño de una sesión vigente. Cada uso la extiende por el tiempo de inactividad, sin pasar nunca de la
    duración máxima desde el ingreso."""
    if not token:
        return None
    ahora = datetime.now(timezone.utc)
    s = (Sesion.objects.select_related("usuario")
         .filter(cod_token_hash=hash_token(token), flg_activo=1, fhr_expira__gt=_iso(ahora), usuario__flg_activo=1)
         .first())
    if not s:
        return None
    creada = datetime.strptime(s.fhr_creacion, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    nueva = min(ahora + _inactividad(), creada + duracion_maxima())
    Sesion.objects.filter(pk=s.pk).update(fhr_expira=_iso(nueva))
    return s.usuario


def cerrar_sesion(token: str | None) -> None:
    if token:
        s = Sesion.objects.select_related("usuario").filter(cod_token_hash=hash_token(token), flg_activo=1).first()
        if s:
            Sesion.objects.filter(pk=s.pk).update(flg_activo=0, usr_modificacion=s.usuario.cod_usuario,
                                                  fhr_modificacion=ahora_utc())


def cambiar_mi_clave(quien: Usuario, actual: str, nueva: str, ip: str, token: str) -> str | None:
    correcta, _ = verificar(actual, quien.des_clave_hash)
    if not correcta:
        return "La contraseña actual no es correcta."
    if actual == nueva:
        return "La nueva contraseña debe ser distinta de la actual."
    error = error_politica(nueva, quien)
    if error:
        return error
    t = ahora_utc()
    with transaction.atomic():
        Usuario.objects.filter(pk=quien.pk).update(des_clave_hash=hash_clave(nueva), flg_debe_cambiar_clave=0,
                                                   usr_modificacion=quien.cod_usuario, fhr_modificacion=t)
        # cierra las demás sesiones abiertas de esta persona (otros equipos)
        (Sesion.objects.filter(usuario=quien, flg_activo=1).exclude(cod_token_hash=hash_token(token))
         .update(flg_activo=0, usr_modificacion=quien.cod_usuario, fhr_modificacion=t))
    auditar("clave_cambiada", "cambió su propia contraseña", ip, quien)
    return None
