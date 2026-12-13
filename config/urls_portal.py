# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Puerto del WiFi (80): solo el portal del visitante. La plataforma no existe aquí."""
from django.urls import include, path

urlpatterns = [
    path("", include("portal.urls")),
]
handler400 = "nucleo.vistas.solicitud_invalida"
handler403 = "nucleo.vistas.prohibido"
handler404 = "nucleo.vistas.no_encontrado"
handler500 = "nucleo.vistas.error_interno"
