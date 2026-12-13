# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

from django.urls import path, re_path

from . import views

app_name = "portal"
urlpatterns = [
    path("api/registro", views.registrar, name="registro"),
    re_path(r"^(static|admin)(/|$)", views.no_encontrado),   # la plataforma no existe en el puerto del WiFi
    re_path(r"^guest/s/(?P<sitio>[\w-]{1,64})/?$", views.pagina, name="unifi"),
    re_path(r"^.*$", views.pagina, name="pagina"),
]
