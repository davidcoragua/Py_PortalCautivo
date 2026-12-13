# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Contraseñas de los colaboradores.

  · Hash Argon2id (EST-DAT-001 A04 · ASVS V11.4): nunca se guarda la contraseña.
  · Política ASVS 5.0 V6.2: mínimo 12 caracteres, hasta 128, cualquier carácter (sin reglas de composición),
    se rechazan las contraseñas comunes (lista de Django, sin internet), solo números o parecidas al código o nombre.
  · Las cuentas migradas desde la base anterior traen PBKDF2 en hexadecimal: se aceptan una vez y, al ingresar,
    se vuelven a guardar con Argon2id.
"""
from __future__ import annotations

import hashlib
import hmac
import re
from difflib import SequenceMatcher

from django.contrib.auth.hashers import check_password, identify_hasher, make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError

CODIGOS_PROHIBIDOS = {"ADMIN", "ADMINISTRADOR", "ROOT", "SA", "SYSTEM", "SISTEMA", "TEST", "PORTAL", "USER", "GUEST"}
_LEGADO = re.compile(r"^pbkdf2_sha256\$(\d+)\$([0-9a-f]{32})\$([0-9a-f]{64})$")

# Hash de relleno: si el código no existe se verifica igual contra este, para que el tiempo de respuesta no revele
# qué códigos de colaborador existen (ASVS V6.3 · enumeración de usuarios).
_RELLENO = None


def hash_clave(clave: str) -> str:
    return make_password(clave)


def hash_de_relleno() -> str:
    global _RELLENO
    if _RELLENO is None:
        _RELLENO = make_password("relleno-sin-uso-" + hashlib.sha256(b"castillo").hexdigest())
    return _RELLENO


def verificar(clave: str, guardado: str) -> tuple[bool, bool]:
    """(es correcta, hay que volver a guardarla con el algoritmo vigente)."""
    legado = _LEGADO.match(guardado or "")
    if legado:
        iteraciones, sal, esperado = int(legado[1]), bytes.fromhex(legado[2]), legado[3]
        dk = hashlib.pbkdf2_hmac("sha256", clave.encode("utf-8"), sal, iteraciones)
        ok = hmac.compare_digest(dk.hex(), esperado)
        return ok, ok
    try:
        identify_hasher(guardado)
    except ValueError:
        return False, False
    ok = check_password(clave, guardado)
    return ok, ok and not guardado.startswith("argon2")


# Mensajes en español de los validadores de Django (sus traducciones solo cargan si se instala django.contrib.auth)
MENSAJES = {
    "password_too_short": "La contraseña debe tener al menos 12 caracteres.",
    "password_too_long": "La contraseña puede tener como máximo 128 caracteres.",
    "password_too_common": "Esa contraseña es demasiado común: elige otra.",
    "password_entirely_numeric": "La contraseña no puede tener solo números.",
    "password_too_similar": "La contraseña se parece demasiado a tu código o a tu nombre.",
}


class SinDatosPersonales:
    """ASVS V6.2.11: la contraseña no puede contener ni parecerse al código o al nombre del colaborador."""

    def validate(self, password, user=None):
        if user is None:
            return
        clave = password.lower()
        partes = [getattr(user, "codigo", "") or "", *(getattr(user, "nombre", "") or "").split()]
        for parte in (p.lower() for p in partes if len(p) >= 3):
            if parte in clave or SequenceMatcher(a=clave, b=parte).quick_ratio() >= 0.7:
                raise ValidationError("Se parece a tu código o nombre.", code="password_too_similar")

    def get_help_text(self):
        return "No uses tu código ni tu nombre."


class LargoMaximo:
    """ASVS V6.2.9: se permiten frases largas, pero con un tope que evita abusos del hash."""

    def __init__(self, max_length: int = 128):
        self.max_length = max_length

    def validate(self, password, user=None):
        if len(password) > self.max_length:
            raise ValidationError(f"La contraseña puede tener como máximo {self.max_length} caracteres.",
                                  code="password_too_long")

    def get_help_text(self):
        return f"Como máximo {self.max_length} caracteres."


def error_politica(clave: str, usuario) -> str | None:
    """Motivo por el que la contraseña no cumple la política, o None si es válida. «usuario» necesita codigo y nombre."""
    if clave.strip().upper() == usuario.codigo.upper():
        return "La contraseña no puede ser igual al código de colaborador."
    try:
        validate_password(clave, user=usuario)
    except ValidationError as e:
        return " ".join(dict.fromkeys(MENSAJES.get(err.code, err.messages[0]) for err in e.error_list))
    return None


def error_codigo(codigo: str) -> str | None:
    """EST-DAT-001 A02/A07: sin cuentas por defecto ni genéricas (admin, root, sa...)."""
    if not re.fullmatch(r"[A-Za-z0-9._-]{3,30}", codigo):
        return "El código de colaborador debe tener de 3 a 30 letras o números (ej. CH0347)."
    if codigo.upper() in CODIGOS_PROHIBIDOS:
        return "Usa tu código de colaborador (ej. CH0347): no se permiten cuentas genéricas como admin, root o sa."
    return None
