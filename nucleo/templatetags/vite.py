# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""{% vite "panel" %}: etiquetas <script> y <link> de la interfaz React compilada con Vite (frontend/dist).

Lee el manifiesto de Vite (frontend/dist/.vite/manifest.json) para saber qué archivos con huella corresponden a
cada pantalla. Todo se sirve desde el mismo servidor: la CSP solo permite scripts propios (script-src 'self').
"""
from __future__ import annotations

import json
import logging
from functools import lru_cache

from django import template
from django.conf import settings
from django.templatetags.static import static
from django.utils.html import format_html, format_html_join
from django.utils.safestring import mark_safe

register = template.Library()
log = logging.getLogger("portal")


@lru_cache(maxsize=1)
def _manifiesto() -> dict:
    ruta = settings.FRONTEND_DIST / ".vite" / "manifest.json"
    if not ruta.exists():
        log.error("✖ Falta la interfaz compilada (%s). Ejecuta: cd frontend && npm ci && npm run build", ruta)
        return {}
    return json.loads(ruta.read_text(encoding="utf-8"))


def _css(manifiesto: dict, clave: str, vistos: set) -> list[str]:
    if clave in vistos or clave not in manifiesto:
        return []
    vistos.add(clave)
    entrada = manifiesto[clave]
    archivos = list(entrada.get("css", []))
    for importado in entrada.get("imports", []):
        archivos += _css(manifiesto, importado, vistos)
    return archivos


@register.simple_tag
def vite(pantalla: str):
    manifiesto = _manifiesto()
    clave = f"src/{pantalla}/main.tsx"
    entrada = manifiesto.get(clave)
    if not entrada:
        return mark_safe(f"<!-- interfaz «{pantalla}» sin compilar -->")
    css = list(dict.fromkeys(_css(manifiesto, clave, set())))
    estilos = format_html_join("", '<link rel="stylesheet" href="{}">', ((static(f"app/{c}"),) for c in css))
    previos = format_html_join("", '<link rel="modulepreload" href="{}">',
                               ((static(f"app/{manifiesto[i]['file']}"),) for i in entrada.get("imports", []) if i in manifiesto))
    return estilos + previos + format_html('<script type="module" src="{}"></script>', static(f"app/{entrada['file']}"))
