# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Base de datos CHBD015_RYT: creación del esquema y consultas SQL de solo lectura para reportes.

EST-DAT-001 · A05 Inyección: toda consulta es parametrizada. Los nombres de tabla salen de objeto_bd()
(constantes del sistema), nunca de lo que escribe el usuario.
"""
from __future__ import annotations

from datetime import datetime, timezone

from django.conf import settings
from django.db import connection

from config.settings import objeto_bd


ENTIDADES = ("VISITANTE", "PUNTO_ACCESO", "DISPOSITIVO", "VISITA", "CONSENTIMIENTO", "USUARIO", "SESION", "AUDITORIA")


def tabla(entidad: str) -> str:
    """TB_<ENTORNO>_CHBD015_<ENTIDAD>"""
    return objeto_bd("TB", entidad)


def vista(entidad: str) -> str:
    """VW_<ENTORNO>_CHBD015_<ENTIDAD>"""
    return objeto_bd("VW", entidad)


def ahora_utc() -> str:
    """Fecha y hora UTC en ISO-8601, el formato de todas las columnas FHR_."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def sql_esquema() -> str:
    return settings.ESQUEMA_BD.read_text(encoding="utf-8").replace("{E}", settings.ENTORNO)


def crear_esquema() -> None:
    """Crea las tablas y vistas que falten (CREATE ... IF NOT EXISTS: nunca borra datos).

    Si el esquema ya está completo no hace nada: executescript() confirma cualquier transacción abierta."""
    objetos = {nombre for (nombre,) in tuplas("SELECT name FROM sqlite_master WHERE type IN ('table', 'view')")}
    if {tabla(e) for e in ENTIDADES} | {vista("REGISTRO_VISITA")} <= objetos:
        return
    connection.ensure_connection()
    connection.connection.executescript(sql_esquema())


def _consulta(sql: str) -> str:
    # El backend SQLite de Django usa %s como marcador: se convierten los ? y se duplican los % de strftime()
    return sql.replace("%", "%%").replace("?", "%s")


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
