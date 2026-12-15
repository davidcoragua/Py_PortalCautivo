# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""python manage.py migrar_legado <ruta de BD_CH_PortalCautivo.db>

Copia los datos de la base anterior (BD_CH_PortalCautivo · CHBD001, tablas TB_CH_PR_CHBD001_*) a la base del
estándar EST-DAT-001 (CHBD015_RYT, tablas TB_<ENTORNO>_CHBD015_*), conservando los mismos identificadores.

  · La base anterior se abre SOLO PARA LECTURA: nunca se modifica (R7: queda como legado para el linaje).
  · Solo corre si la base nueva no tiene visitantes ni cuentas: no duplica ni mezcla datos.
  · Todo en una transacción: si algo falla no queda nada a medias (A10: rollback completo).
  · Las sesiones abiertas no se copian: cada colaborador vuelve a ingresar y su contraseña pasa a Argon2id.
"""
from __future__ import annotations

import sqlite3
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction

from nucleo.bd import tabla, valor, verificar_esquema

L = "TB_CH_PR_CHBD001_"   # prefijo de las tablas legado
USUARIO_MIGRACION = "MIGRACION"

# (entidad nueva, tabla legado, [(columna nueva, expresión en la tabla legado)])
MAPA = [
    ("VISITANTE", "VISITANTE", [
        ("ID_VISITANTE", "id"), ("COD_TIPO_DOCUMENTO", "tipo_documento"), ("NUM_DOCUMENTO", "numero_documento"),
        ("NOM_NOMBRES", "nombre"), ("NOM_APELLIDOS", "apellido"), ("DES_CORREO", "correo"), ("NUM_CELULAR", "celular"),
        ("FLG_ACEPTA_PROMOCIONES", "acepta_promociones"), ("CANT_VISITAS", "total_visitas"),
        ("FHR_CREACION", "creado_en"), ("FHR_MODIFICACION", "NULLIF(actualizado_en, creado_en)")]),
    ("PUNTO_ACCESO", "PUNTO_ACCESO", [
        ("ID_PUNTO_ACCESO", "id"), ("COD_MAC", "mac"), ("NOM_PUNTO_ACCESO", "nombre"), ("NOM_ZONA", "zona"),
        ("COD_SITIO", "sitio"), ("FHR_CREACION", "creado_en")]),
    ("DISPOSITIVO", "DISPOSITIVO", [
        ("ID_DISPOSITIVO", "id"), ("COD_MAC", "mac"), ("ID_VISITANTE", "visitante_id"),
        ("FHR_PRIMERA_CONEXION", "primera_conexion_en"), ("FHR_ULTIMA_CONEXION", "ultima_conexion_en"),
        ("FHR_CREACION", "primera_conexion_en")]),
    ("VISITA", "VISITA", [
        ("ID_VISITA", "id"), ("ID_VISITANTE", "visitante_id"), ("ID_DISPOSITIVO", "dispositivo_id"),
        ("ID_PUNTO_ACCESO", "punto_acceso_id"), ("COD_SSID", "ssid"), ("COD_SITIO", "sitio"), ("COD_IP", "ip"),
        ("DES_USER_AGENT", "user_agent"), ("COD_TIPO_PROCEDENCIA", "procedencia_tipo"), ("NOM_PROCEDENCIA", "procedencia"),
        ("CANT_MINUTOS", "minutos_otorgados"), ("EST_VISITA", "estado"), ("DES_ERROR", "error"),
        ("FHR_INICIO", "inicio_en"), ("FHR_EXPIRA", "expira_en"), ("FHR_CREACION", "inicio_en")]),
    ("CONSENTIMIENTO", "CONSENTIMIENTO", [
        ("ID_CONSENTIMIENTO", "id"), ("ID_VISITANTE", "visitante_id"), ("ID_VISITA", "visita_id"),
        ("COD_TIPO_CONSENTIMIENTO", "tipo"), ("FLG_ACEPTADO", "es_aceptado"), ("COD_VERSION_TERMINOS", "version_terminos"),
        ("COD_IP", "ip"), ("FHR_REGISTRO", "registrado_en"), ("FHR_CREACION", "registrado_en")]),
    ("USUARIO", "USUARIO", [
        ("ID_USUARIO", "id"), ("COD_USUARIO", "UPPER(codigo)"), ("NOM_USUARIO", "nombre"), ("DES_CLAVE_HASH", "clave_hash"),
        ("COD_ROL", "rol"), ("FLG_DEBE_CAMBIAR_CLAVE", "debe_cambiar_clave"), ("FHR_ULTIMO_ACCESO", "ultimo_acceso_en"),
        ("FHR_CREACION", "creado_en"), ("FLG_ACTIVO", "es_activo")]),
    ("AUDITORIA", "AUDITORIA", [
        ("ID_AUDITORIA", "id"), ("ID_USUARIO", "usuario_id"), ("COD_USUARIO", "codigo_usuario"), ("COD_ACCION", "accion"),
        ("DES_DETALLE", "detalle"), ("COD_IP", "ip"), ("FHR_CREACION", "registrado_en")]),
]


class Command(BaseCommand):
    help = "Copia los datos de BD_CH_PortalCautivo (legado) a CHBD015_RYT sin modificar la base anterior."

    def add_arguments(self, parser):
        parser.add_argument("legado", help="Ruta al archivo BD_CH_PortalCautivo.db")

    def handle(self, legado, **_):
        ruta = Path(legado).resolve()
        if not ruta.is_file():
            raise CommandError(f"No existe el archivo {ruta}")
        verificar_esquema()
        if valor(f"SELECT COUNT(*) FROM {tabla('VISITANTE')}") or valor(f"SELECT COUNT(*) FROM {tabla('USUARIO')}"):
            raise CommandError("La base nueva ya tiene datos: la migración solo se hace una vez, sobre una base vacía.")

        origen = sqlite3.connect(f"file:{ruta.as_posix()}?mode=ro", uri=True)   # solo lectura
        try:
            totales = []
            with transaction.atomic(), connection.cursor() as destino:
                for entidad, anterior, columnas in MAPA:
                    nuevas = [n for n, _ in columnas] + ["USR_CREACION"]
                    expresiones = ", ".join(e for _, e in columnas)
                    datos = [(*f, USUARIO_MIGRACION) for f in origen.execute(f"SELECT {expresiones} FROM {L}{anterior} ORDER BY id")]
                    marcas = ", ".join(["%s"] * len(nuevas))
                    columnas_sql = ", ".join(f'"{n}"' for n in nuevas)
                    destino.executemany(f'INSERT INTO "{tabla(entidad)}" ({columnas_sql}) VALUES ({marcas})', datos)
                    # los ID se copiaron tal cual: la secuencia IDENTITY sigue desde el mayor
                    destino.execute(f"""SELECT setval(pg_get_serial_sequence('"{tabla(entidad)}"', 'ID_{entidad}'),
                                        COALESCE((SELECT MAX("ID_{entidad}") FROM "{tabla(entidad)}"), 0) + 1, false)""")
                    totales.append((tabla(entidad), len(datos)))
        except sqlite3.Error as e:
            raise CommandError(f"No se pudo leer la base anterior: {e}") from None
        finally:
            origen.close()
        for nombre, n in totales:
            self.stdout.write(f"  {nombre:<32} {n:>7} filas")
        self.stdout.write(self.style.SUCCESS(f"✔ Migración completa. La base anterior ({ruta.name}) quedó sin cambios."))
