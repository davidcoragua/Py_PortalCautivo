# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Segundo factor TOTP (RFC 6238) para el ingreso nivel 3 de la plataforma (ASVS 5.0 V6.5 · EST-DAT-001 A07).

  · Código de 6 dígitos cada 30 s, compatible con Google Authenticator, Microsoft Authenticator y similares.
  · El secreto se guarda cifrado (Fernet/AES) con una llave que no está en la base ni en el código (A04).
  · Un código ya usado no se acepta otra vez (protección contra repetición).
  · El código QR se dibuja en el servidor (segno): nada se carga desde internet.
"""
from __future__ import annotations

import threading
import time

import pyotp
import segno
from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings

EMISOR = "El Castillo de Chancay · Redes y Telecomunicaciones"
_usados: dict[tuple[int, int], float] = {}   # (usuario, paso de 30 s) → hora de uso
_lock = threading.Lock()


def _fernet() -> Fernet:
    return Fernet(settings.TOTP_LLAVE)


def nuevo_secreto() -> str:
    return pyotp.random_base32()   # 160 bits


def cifrar(secreto: str) -> str:
    return _fernet().encrypt(secreto.encode()).decode()


def descifrar(cifrado: str | None) -> str | None:
    if not cifrado:
        return None
    try:
        return _fernet().decrypt(cifrado.encode()).decode()
    except InvalidToken:
        return None


def uri(secreto: str, codigo_usuario: str) -> str:
    return pyotp.TOTP(secreto).provisioning_uri(name=codigo_usuario, issuer_name=EMISOR)


def qr_svg(texto: str) -> str:
    """Imagen QR como data URI SVG (la CSP permite img-src data:)."""
    return segno.make(texto, error="m").svg_data_uri(scale=5, border=2, dark="#2D3F54")


def verificar(secreto: str, codigo: str, usuario_id: int) -> bool:
    """Acepta el código del paso actual o el anterior/siguiente (desfase de reloj), una sola vez."""
    codigo = "".join(ch for ch in str(codigo) if ch.isdigit())
    if len(codigo) != 6:
        return False
    totp, ahora = pyotp.TOTP(secreto), time.time()
    for desfase in (0, -1, 1):
        paso = int(ahora // 30) + desfase
        if totp.at(paso * 30) == codigo:
            with _lock:
                for k in [k for k, t in _usados.items() if ahora - t > 120]:
                    del _usados[k]
                if (usuario_id, paso) in _usados:
                    return False
                _usados[(usuario_id, paso)] = ahora
            return True
    return False
