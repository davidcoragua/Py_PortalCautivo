# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Portal y plataforma juntos (pruebas y un solo puerto). En producción cada puerto usa su propio mapa."""
from django.urls import include, path

urlpatterns = [
    path("", include("panel.urls")),
    path("", include("portal.urls")),   # último: su dirección comodín muestra el portal
]
handler400 = "nucleo.vistas.solicitud_invalida"
handler403 = "nucleo.vistas.prohibido"
handler404 = "nucleo.vistas.no_encontrado"
handler500 = "nucleo.vistas.error_interno"
