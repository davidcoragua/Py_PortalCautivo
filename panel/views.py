# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Vistas de la Plataforma de Redes y Telecomunicaciones (/admin/...): páginas, API JSON y Excel.

Control de acceso (ASVS 5.0 V8 · EST-DAT-001 A01):
  · Toda la API exige sesión; las acciones de cambio solo el rol Soporte; con contraseña temporal solo se puede
    cambiarla. Cada rechazo queda en la auditoría.
  · CSRF (ASVS V3.5): token de Django en cada POST (cabecera X-CSRFToken) y cookies SameSite=Strict.
  · Cookie de sesión HttpOnly, SameSite=Strict, Path=/admin y Secure con HTTPS (ASVS V3.3).
"""
from __future__ import annotations

from functools import wraps

from django.conf import settings
from django.http import HttpResponse, JsonResponse
from django.shortcuts import redirect, render
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from nucleo.seguridad import ip_cliente, leer_json

from . import autenticacion, metricas, usuarios
from .models import ROLES

COOKIE = "castillo_admin"
TIPO_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


# ---------------------------------------------------------------- utilidades
def _token(request) -> str | None:
    return request.COOKIES.get(COOKIE) or None


def _ok(error: str | None = None):
    return JsonResponse({"ok": False, "error": error}, status=400) if error else JsonResponse({"ok": True})


def _denegar(request, motivo: str):
    usuarios.auditar("acceso_denegado", f"{request.path}: {motivo}", ip_cliente(request), request.usuario)
    return JsonResponse({"ok": False, "error": motivo}, status=403)


def _json(request) -> dict:
    return leer_json(request) or {}


def con_sesion(vista=None, *, soporte: bool = False, permitir_temporal: bool = False):
    """Exige sesión vigente (401); opcionalmente rol Soporte (403) y contraseña definitiva."""
    def decorador(funcion):
        @wraps(funcion)
        def envoltura(request, *args, **kwargs):
            request.usuario = autenticacion.usuario_de(_token(request))
            if not request.usuario:
                return JsonResponse({"ok": False, "error": "Sesión expirada. Vuelve a ingresar."}, status=401)
            if request.usuario.flg_debe_cambiar_clave and not permitir_temporal:
                return JsonResponse({"ok": False, "error": "Debes cambiar tu contraseña temporal.", "debeCambiar": True},
                                    status=403)
            if soporte and request.usuario.cod_rol != "soporte":
                return _denegar(request, "Solo el área de Soporte, Redes y Telecomunicaciones puede hacer esto.")
            return funcion(request, *args, **kwargs)
        return envoltura
    return decorador(vista) if vista else decorador


# ---------------------------------------------------------------- páginas
@require_GET
def inicio(request):
    if not autenticacion.usuario_de(_token(request)):
        return redirect("panel:login")
    return render(request, "panel/panel.html", {"erp_puerto": settings.ERP_PUERTO})


@require_GET
def pagina_login(request):
    if autenticacion.usuario_de(_token(request)):
        return redirect("panel:inicio")
    return render(request, "panel/login.html")


# ---------------------------------------------------------------- sesión
@require_POST
def login(request):
    datos = _json(request)
    codigo = str(datos.get("usuario", ""))[:60].strip()
    clave = str(datos.get("clave", ""))[:200]
    if not codigo or not clave:
        return JsonResponse({"ok": False, "error": "Ingresa tu usuario y contraseña."}, status=400)
    token, error = autenticacion.iniciar_sesion(codigo, clave, ip_cliente(request), request.headers.get("User-Agent", ""))
    if not token:
        return JsonResponse({"ok": False, "error": error}, status=429 if "intentos" in error else 401)
    respuesta = JsonResponse({"ok": True})
    respuesta.set_cookie(COOKIE, token, max_age=int(autenticacion.duracion_maxima().total_seconds()), path="/admin",
                         httponly=True, samesite="Strict", secure=request.is_secure())
    return respuesta


@require_POST
def logout(request):
    autenticacion.cerrar_sesion(_token(request))
    respuesta = JsonResponse({"ok": True})
    respuesta.delete_cookie(COOKIE, path="/admin", samesite="Strict")
    return respuesta


@require_GET
@con_sesion(permitir_temporal=True)
def yo(request):
    u = request.usuario
    return JsonResponse({"ok": True, "usuario": u.cod_usuario, "nombre": u.nom_usuario, "rol": u.cod_rol,
                         "area": ROLES.get(u.cod_rol, ""), "debeCambiar": bool(u.flg_debe_cambiar_clave)})


@require_POST
@con_sesion(permitir_temporal=True)
def mi_clave(request):
    datos = _json(request)
    return _ok(autenticacion.cambiar_mi_clave(request.usuario, str(datos.get("actual", ""))[:200],
                                              str(datos.get("nueva", ""))[:200], ip_cliente(request), _token(request)))


# ---------------------------------------------------------------- datos
@require_GET
@con_sesion
def dashboard(request):
    return JsonResponse(metricas.resumen(*metricas.rango_fechas(request.GET)))


@require_GET
@con_sesion
def clientes(request):
    return JsonResponse(metricas.clientes(request.GET))


@require_GET
@con_sesion
def cliente(request, cid: int):
    datos = metricas.cliente(cid)
    return JsonResponse(datos) if datos else JsonResponse({"ok": False, "error": "Cliente no encontrado"}, status=404)


@require_http_methods(["GET", "POST"])
@con_sesion
def antenas(request):
    if request.method == "GET":
        return JsonResponse(metricas.antenas(*metricas.rango_fechas(request.GET)))
    if request.usuario.cod_rol != "soporte":
        return _denegar(request, "Solo el área de Soporte, Redes y Telecomunicaciones puede hacer cambios.")
    datos = _json(request)
    return _ok(metricas.guardar_antena(str(datos.get("mac", "")), str(datos.get("nombre", "")), str(datos.get("zona", "")),
                                       request.usuario, ip_cliente(request)))


@require_GET
@con_sesion(soporte=True)
def auditoria(request):
    return JsonResponse({"eventos": usuarios.ultimos_eventos()})


@require_http_methods(["GET", "POST"])
@con_sesion(soporte=True)
def lista_usuarios(request):
    if request.method == "GET":
        return JsonResponse({"usuarios": usuarios.listar(), "areas": ROLES, "yo": request.usuario.id})
    datos = _json(request)
    return _ok(usuarios.crear(request.usuario, str(datos.get("usuario", "")), str(datos.get("nombre", "")),
                              str(datos.get("rol", "")), str(datos.get("clave", ""))[:200], ip_cliente(request)))


@require_POST
@con_sesion(soporte=True)
def usuario(request, uid: int):
    datos = {k: v for k, v in _json(request).items() if k in ("nombre", "rol", "activo", "clave")}
    return _ok(usuarios.actualizar(request.usuario, uid, datos, ip_cliente(request)))


@require_GET
@con_sesion
def exportar(request):
    from .exportacion import libro_visitas

    d, h = metricas.rango_fechas(request.GET)
    libro = libro_visitas(d, h, request.usuario.nom_usuario)
    usuarios.auditar("exportacion", f"Excel de visitas {d} a {h}", ip_cliente(request), request.usuario)
    respuesta = HttpResponse(libro, content_type=TIPO_XLSX)
    respuesta["Content-Disposition"] = f'attachment; filename="{settings.NOMBRE_BD}_Visitas_{d}_a_{h}.xlsx"'
    return respuesta
