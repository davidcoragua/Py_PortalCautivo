# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Vistas del portal WiFi: la pantalla del visitante y el registro."""
from __future__ import annotations

from django.http import HttpResponseNotFound, JsonResponse
from django.shortcuts import redirect, render
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from nucleo.seguridad import ip_cliente, leer_json

from . import registro as servicio


@require_GET
def pagina(request, sitio: str | None = None):
    """UniFi envía al visitante a /guest/s/<sitio>/?id=<mac>&ap=<antena>&ssid=...; cualquier otra dirección también
    muestra el portal (los celulares prueban varias para detectar el portal cautivo)."""
    if sitio is not None and not request.path.endswith("/"):
        consulta = request.META.get("QUERY_STRING", "")
        return redirect(request.path + "/" + ("?" + consulta if consulta else ""))
    return render(request, "portal/index.html")


def no_encontrado(request, *args):
    """Una foto que no existe (o /admin en el puerto del WiFi) no devuelve el portal entero."""
    return HttpResponseNotFound()


# Sin token CSRF a propósito: el visitante no tiene sesión ni cuenta que suplantar, y los mini-navegadores de
# portal cautivo de algunos celulares bloquean cookies. En su lugar: solo JSON, tamaño máximo y límite por IP.
@csrf_exempt
@require_POST
def registrar(request):
    datos = leer_json(request, maximo=16 * 1024)
    if datos is None:
        return JsonResponse({"ok": False, "error": "Solicitud inválida."}, status=400)
    estado, respuesta = servicio.registrar(datos, ip_cliente(request), request.headers.get("User-Agent", ""))
    return JsonResponse(respuesta, status=estado)
