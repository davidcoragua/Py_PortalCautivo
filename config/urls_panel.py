# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Puerto de la plataforma (8088): solo /admin/..."""
from django.urls import include, path
from django.views.generic import RedirectView

urlpatterns = [
    path("", RedirectView.as_view(url="/admin/")),
    path("", include("panel.urls")),
]
handler400 = "nucleo.vistas.solicitud_invalida"
handler403 = "nucleo.vistas.prohibido"
handler404 = "nucleo.vistas.no_encontrado"
handler500 = "nucleo.vistas.error_interno"
