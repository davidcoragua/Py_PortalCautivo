# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Ejecutor de pruebas: crea el esquema CHBD015_RYT (entorno DE) en la base temporal de pruebas."""
from django.test.runner import DiscoverRunner


class EjecutorDePruebas(DiscoverRunner):
    def setup_databases(self, **kwargs):
        configuracion = super().setup_databases(**kwargs)
        from nucleo.bd import crear_esquema

        crear_esquema()
        return configuracion
