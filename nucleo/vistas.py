# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Respuestas de error genéricas (EST-DAT-001 A10: sin mostrar SQL, rutas ni estructura · ASVS V16.5)."""
from __future__ import annotations

from django.http import HttpResponse, JsonResponse


def _es_api(request) -> bool:
    return "/api/" in request.path or request.path.endswith(".xlsx")


def _respuesta(request, estado: int, mensaje: str):
    if _es_api(request):
        return JsonResponse({"ok": False, "error": mensaje}, status=estado)
    return HttpResponse(mensaje, status=estado, content_type="text/plain; charset=utf-8")


def csrf_rechazado(request, reason=""):
    return _respuesta(request, 403, "Solicitud no permitida. Recarga la página e inténtalo de nuevo.")


def no_encontrado(request, exception=None):
    return _respuesta(request, 404, "No encontrado.")


def error_interno(request):
    return _respuesta(request, 500, "Error interno. Inténtalo de nuevo en unos segundos.")


def prohibido(request, exception=None):
    return _respuesta(request, 403, "Solicitud no permitida.")


def solicitud_invalida(request, exception=None):
    return _respuesta(request, 400, "Solicitud inválida.")
