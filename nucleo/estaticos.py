# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Archivos estáticos con huella (nombre.<hash>.js): caché de un año sin riesgo de usar versiones viejas.

También reescribe los import de los módulos JavaScript de la plataforma (import ... from "./comun.js").
"""
from whitenoise.storage import CompressedManifestStaticFilesStorage


class ArchivosVersionados(CompressedManifestStaticFilesStorage):
    support_js_module_import_aggregation = True
    manifest_strict = False   # un archivo que falte no tumba la página: se sirve sin huella
