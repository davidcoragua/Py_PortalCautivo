# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Punto de entrada WSGI (lo usa «manage.py iniciar» con el servidor Cheroot)."""
import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
application = get_wsgi_application()


def con_modo(modo: str):
    """Aplicación que marca cada petición con su puerto: «portal» (WiFi) o «panel» (plataforma)."""
    def app(environ, start_response):
        environ["castillo.modo"] = modo
        return application(environ, start_response)
    return app
