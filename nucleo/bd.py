# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Base de datos CHBD015_RYT (PostgreSQL): verificación del esquema y consultas SQL de solo lectura para reportes.

EST-DAT-001 · A05 Inyección: toda consulta es parametrizada. Los nombres de tabla salen de objeto_bd()
(constantes del sistema), nunca de lo que escribe el usuario.

Los nombres del estándar van en MAYÚSCULAS (R1); en PostgreSQL eso exige comillas dobles. Las consultas de este
proyecto se escriben sin comillas («v.FHR_INICIO») y _consulta() se las agrega a todo identificador con prefijo
del estándar (TB_, VW_, ID_, COD_, NOM_, DES_, NUM_, FHR_, FLG_, EST_, CANT_, USR_).
"""
from __future__ import annotations

import re

from django.conf import settings
from django.db import connection
from django.utils import timezone

from config.settings import objeto_bd

ENTIDADES = ("VISITANTE", "PUNTO_ACCESO", "DISPOSITIVO", "VISITA", "CONSENTIMIENTO", "USUARIO", "SESION", "AUDITORIA")
ZONA = "America/Lima"
_IDENTIFICADOR = re.compile(r'(?<!["\w])((?:TB|VW|ID|COD|NOM|DES|NUM|FEC|FHR|MTO|CANT|PCT|FLG|EST|USR)_[A-Z0-9_]+)\b')


def tabla(entidad: str) -> str:
    """TB_<ENTORNO>_CHBD015_<ENTIDAD>"""
    return objeto_bd("TB", entidad)


def vista(entidad: str) -> str:
    """VW_<ENTORNO>_CHBD015_<ENTIDAD>"""
    return objeto_bd("VW", entidad)


def ahora():
    """Fecha y hora actual con zona (UTC): el tipo de todas las columnas FHR_."""
    return timezone.now()


def lima(columna: str) -> str:
    """Expresión SQL con la columna en hora de Lima (Perú no usa horario de verano)."""
    return f"({columna} AT TIME ZONE '{ZONA}')"


def dia_lima(columna: str) -> str:
    """Fecha local (texto AAAA-MM-DD) de una columna FHR_."""
    return f"to_char({lima(columna)}, 'YYYY-MM-DD')"


def _consulta(sql: str) -> str:
    # Comillas dobles a los identificadores del estándar y %% para los % literales (to_char, LIKE con ESCAPE)
    return _IDENTIFICADOR.sub(r'"\1"', sql).replace("%", "%%").replace("?", "%s")


def filas(sql: str, params=()) -> list[dict]:
    with connection.cursor() as c:
        c.execute(_consulta(sql), list(params))
        columnas = [d[0] for d in c.description]
        return [dict(zip(columnas, f)) for f in c.fetchall()]


def tuplas(sql: str, params=()) -> list[tuple]:
    with connection.cursor() as c:
        c.execute(_consulta(sql), list(params))
        return c.fetchall()


def fila(sql: str, params=()) -> dict | None:
    r = filas(sql, params)
    return r[0] if r else None


def valor(sql: str, params=()):
    r = tuplas(sql, params)
    return r[0][0] if r else None


def sql_esquema() -> str:
    return settings.ESQUEMA_BD.read_text(encoding="utf-8").replace("{E}", settings.ENTORNO)


def faltantes() -> list[str]:
    """Tablas y vistas del estándar que no existen en la base conectada."""
    with connection.cursor() as c:
        c.execute("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'")
        existentes = {n for (n,) in c.fetchall()}
    return [n for n in [*(tabla(e) for e in ENTIDADES), vista("REGISTRO_VISITA")] if n not in existentes]


def crear_esquema() -> None:
    """Crea las tablas y la vista que falten (solo con un rol dueño: base de pruebas o DE).

    En QA y PR el esquema lo despliega el DBA (A08); la aplicación no tiene permisos de estructura."""
    if not faltantes():
        return
    with connection.cursor() as c:
        c.execute(sql_esquema())


def verificar_esquema() -> None:
    """Al arrancar: si faltan tablas, se detiene con un mensaje claro (fail closed, A10)."""
    falta = faltantes()
    if falta:
        from django.core.exceptions import ImproperlyConfigured

        raise ImproperlyConfigured(
            f"Faltan objetos de {settings.NOMBRE_BD} en el entorno {settings.ENTORNO}: {', '.join(falta)}. "
            "El DBA debe ejecutar base-de-datos/postgres/preparar_postgres.ps1.")
