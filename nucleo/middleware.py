# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Middleware propio del sistema.

  · SepararPuertos: el portal WiFi y la plataforma viven en puertos distintos. Cada servidor marca sus
    peticiones (castillo.modo) y aquí se elige su mapa de direcciones: en el puerto del WiFi la
    plataforma no existe (ASVS V8.1 · EST-DAT-001 A01).
  · CabecerasDeSeguridad: Permissions-Policy y no guardar en caché páginas ni respuestas de la API.
"""
from __future__ import annotations

from django.conf import settings
from django.http import HttpResponseNotFound


class SepararPuertos:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        modo = request.META.get("castillo.modo")
        if modo == "portal":
            request.urlconf = settings.URLCONF_PORTAL
            if request.path.startswith("/static/panel/"):   # los archivos de la plataforma no salen al WiFi
                return HttpResponseNotFound()
        elif modo == "panel":
            request.urlconf = settings.URLCONF_PANEL
        return self.get_response(request)


class CabecerasDeSeguridad:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        respuesta = self.get_response(request)
        respuesta.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()")
        respuesta.setdefault("Cross-Origin-Resource-Policy", "same-origin")
        if not request.path.startswith("/static/"):
            respuesta.setdefault("Cache-Control", "no-store")   # datos personales: nunca en caché
        return respuesta
