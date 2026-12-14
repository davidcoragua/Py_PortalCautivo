# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Páginas de la interfaz React: Django entrega el HTML base (token CSRF, título y fuentes) y React dibuja el resto."""
from __future__ import annotations

from django.shortcuts import render


def pagina_react(request, plantilla: str, contexto: dict | None = None):
    return render(request, f"panel/{plantilla}", contexto or {})
