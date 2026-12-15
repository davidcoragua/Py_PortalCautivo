# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Piezas de Django REST Framework para la API de la plataforma (ASVS 5.0 V4 y V8 · EST-DAT-001 A01).

  · SesionCastillo: autentica con la cookie de sesión propia (HttpOnly, SameSite=Strict) y exige el token CSRF
    de Django en todo POST (las vistas de DRF no lo hacen solas con autenticaciones propias).
  · ConSesion · ClaveDefinitiva · EsSoporte: permisos por sesión, contraseña temporal y rol. Cada rechazo por rol
    queda en la auditoría.
  · manejar_error: respuestas {"ok": false, "error": "..."} en español, sin trazas (A10).
"""
from __future__ import annotations

from django.middleware.csrf import CsrfViewMiddleware
from rest_framework import exceptions, permissions
from rest_framework.authentication import BaseAuthentication

from nucleo.seguridad import ip_cliente

from . import autenticacion
from .usuarios import auditar

COOKIE = "castillo_admin"


class _Csrf(CsrfViewMiddleware):
    def _reject(self, request, reason):
        return reason


class SesionCastillo(BaseAuthentication):
    def authenticate(self, request):
        token = request.COOKIES.get(COOKIE)
        usuario = autenticacion.usuario_de(token)
        if not usuario:
            return None
        if request.method not in ("GET", "HEAD", "OPTIONS"):
            motivo = _Csrf(lambda r: None).process_view(request, None, (), {})
            if motivo:
                raise exceptions.PermissionDenied("Solicitud no permitida. Recarga la página e inténtalo de nuevo.")
        return usuario, token

    def authenticate_header(self, request):
        return "Castillo"   # así DRF responde 401 (no 403) cuando no hay sesión


class ConSesion(permissions.BasePermission):
    message = "Sesión expirada. Vuelve a ingresar."

    def has_permission(self, request, view):
        return request.user is not None


class ClaveDefinitiva(permissions.BasePermission):
    """Con contraseña temporal solo se puede consultar quién soy y cambiarla."""

    def has_permission(self, request, view):
        if request.user is not None and request.user.flg_debe_cambiar_clave:
            raise exceptions.PermissionDenied({"error": "Debes cambiar tu contraseña temporal.", "debeCambiar": True})
        return True


class EsSoporte(permissions.BasePermission):
    message = "Solo el área de Soporte, Redes y Telecomunicaciones puede hacer esto."

    def has_permission(self, request, view):
        if request.user is not None and request.user.cod_rol != "soporte":
            auditar("acceso_denegado", f"{request.path}: {self.message}", ip_cliente(request), request.user)
            return False
        return True


def manejar_error(exc, context):
    from rest_framework.views import exception_handler   # aquí: rest_framework.views importa este módulo al cargar

    respuesta = exception_handler(exc, context)
    if respuesta is None:
        return None   # 500: lo maneja Django con su página genérica (sin trazas)
    detalle = respuesta.data.get("detail", respuesta.data) if isinstance(respuesta.data, dict) else respuesta.data
    datos = {"ok": False}
    if isinstance(detalle, dict):
        datos.update({k: (str(v[0]) if isinstance(v, list) else (str(v) if k == "error" else v)) for k, v in detalle.items()})
    else:
        datos["error"] = str(detalle)
    if isinstance(exc, exceptions.ParseError):
        datos["error"] = "Solicitud inválida."
    elif isinstance(exc, exceptions.UnsupportedMediaType):
        datos["error"] = "Solo se acepta JSON."
    elif isinstance(exc, exceptions.MethodNotAllowed):
        datos["error"] = "Método no permitido."
    respuesta.data = datos
    return respuesta
