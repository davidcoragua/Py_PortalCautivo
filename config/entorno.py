# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Lectura del archivo .env y de las variables de entorno (sin librerías adicionales)."""
from __future__ import annotations

import os
from pathlib import Path


def cargar_env(ruta: Path) -> None:
    """Carga CLAVE=VALOR de .env sin pisar variables ya definidas en el sistema."""
    if not ruta.exists():
        return
    for linea in ruta.read_text(encoding="utf-8-sig").splitlines():
        linea = linea.strip()
        if not linea or linea.startswith("#") or "=" not in linea:
            continue
        clave, valor = linea.split("=", 1)
        os.environ.setdefault(clave.strip(), valor.strip().strip('"').strip("'"))


def texto(nombre: str, defecto: str = "") -> str:
    return os.environ.get(nombre, defecto).strip()


def entero(nombre: str, defecto: int, minimo: int = 0, maximo: int = 10**9) -> int:
    try:
        valor = int(os.environ.get(nombre, defecto))
    except ValueError:
        return defecto
    return min(max(valor, minimo), maximo)


def booleano(nombre: str, defecto: bool) -> bool:
    valor = os.environ.get(nombre)
    return defecto if valor is None else valor.strip().lower() in ("1", "true", "si", "sí", "yes")
