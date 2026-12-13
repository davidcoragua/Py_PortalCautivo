#!/usr/bin/env python
# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Herramienta de Django para el Portal Cautivo WiFi.

  python manage.py iniciar                                   → inicia el portal y el panel
  python manage.py crear_admin <código> "Nombre" [soporte|comercial]
  python manage.py test                                      → pruebas automáticas
"""
import os
import sys


def main() -> None:
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    for flujo in (sys.stdout, sys.stderr):   # la consola de Windows no es UTF-8 por defecto
        try:
            flujo.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass
    from django.core.management import execute_from_command_line

    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
