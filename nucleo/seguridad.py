# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Controles de seguridad compartidos (OWASP ASVS 5.0 · Top 10:2025 · EST-DAT-001 sección 14).

  · Tokens de sesión aleatorios; en la base solo su SHA-256 ............ ASVS V7.2 · A07
  · Límite de intentos (fuerza bruta en la plataforma, abuso del portal) ASVS V6.3 · A07
  · Texto seguro para el log (sin saltos de línea ni datos de más) ..... ASVS V16 · A09
  · Lectura de JSON con tamaño máximo y solo objetos simples ........... ASVS V1.5 · A08
"""
from __future__ import annotations

import hashlib
import json
import re
import secrets
import threading
import time
from collections import defaultdict, deque


def nuevo_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    """Si alguien copia la base no obtiene sesiones válidas: solo se guarda el SHA-256 del token."""
    return hashlib.sha256(token.encode()).hexdigest()


class LimiteIntentos:
    """Cuenta eventos por clave (IP, usuario...) en una ventana de tiempo deslizante."""

    def __init__(self, maximo: int, ventana_segundos: float):
        self.maximo, self.ventana = maximo, ventana_segundos
        self._eventos: dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()

    def _vigentes(self, clave: str, ahora: float) -> deque:
        q = self._eventos[clave]
        while q and ahora - q[0] > self.ventana:
            q.popleft()
        return q

    def registrar(self, *claves: str) -> None:
        ahora = time.monotonic()
        with self._lock:
            for c in claves:
                self._vigentes(c, ahora).append(ahora)
            if len(self._eventos) > 5000:   # evita crecer sin límite
                for k in [k for k, q in self._eventos.items() if not q or ahora - q[-1] > self.ventana]:
                    del self._eventos[k]

    def segundos_de_espera(self, *claves: str) -> int:
        """0 si se puede continuar; si no, los segundos que faltan para liberar el bloqueo."""
        ahora = time.monotonic()
        with self._lock:
            espera = 0
            for c in claves:
                q = self._vigentes(c, ahora)
                if len(q) >= self.maximo:
                    espera = max(espera, int(self.ventana - (ahora - q[0])) + 1)
            return espera

    def limpiar(self, *claves: str) -> None:
        with self._lock:
            for c in claves:
                self._eventos.pop(c, None)


_CONTROL = re.compile(r"[\x00-\x1f\x7f]")


def para_log(texto: object, largo: int = 80) -> str:
    """Quita saltos de línea y caracteres de control para que nadie pueda falsificar líneas del log."""
    return _CONTROL.sub("?", str(texto))[:largo]


def ip_cliente(request) -> str:
    """IP real de la conexión (no se confía en cabeceras X-Forwarded-For que puede inventar el cliente)."""
    return request.META.get("REMOTE_ADDR", "")


def leer_json(request, maximo: int = 4096) -> dict | None:
    """Cuerpo JSON de la petición: None si no es un objeto JSON válido o supera el tamaño máximo."""
    if not request.content_type == "application/json" or len(request.body) > maximo:
        return None
    try:
        datos = json.loads(request.body.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return None
    return datos if isinstance(datos, dict) else None
