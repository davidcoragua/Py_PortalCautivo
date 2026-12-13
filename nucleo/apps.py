# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

from django.apps import AppConfig


class NucleoConfig(AppConfig):
    """Base común: seguridad, base de datos, arranque, letras y logos del castillo."""
    name = "nucleo"
    verbose_name = "Núcleo"
