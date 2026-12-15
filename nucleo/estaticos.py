# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Archivos estáticos con huella (nombre.<hash>.css): caché de un año sin riesgo de usar versiones viejas.

La interfaz React (static/app/) ya sale de Vite con huella; Django le agrega la suya a los archivos de entrada y
conserva la copia original, que es la que importan los módulos entre sí.
"""
from whitenoise.storage import CompressedManifestStaticFilesStorage


class ArchivosVersionados(CompressedManifestStaticFilesStorage):
    manifest_strict = False   # un archivo que falte no tumba la página: se sirve sin huella
