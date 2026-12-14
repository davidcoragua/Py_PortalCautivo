# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""python manage.py crear_admin <código> "Nombre" [soporte|comercial]

Crea una cuenta de la plataforma (o cambia su contraseña). Rol por defecto: soporte.
  soporte   = Soporte, Redes y Telecomunicaciones (acceso total)
  comercial = Área Comercial (métricas, clientes y Excel)
"""
import getpass
from types import SimpleNamespace

from django.core.management.base import BaseCommand, CommandError

from nucleo.bd import verificar_esquema
from panel.claves import error_codigo, error_politica
from panel.models import ROLES
from panel.usuarios import auditar, crear_o_actualizar


class Command(BaseCommand):
    help = "Crea una cuenta de la plataforma o cambia su contraseña."

    def add_arguments(self, parser):
        parser.add_argument("codigo")
        parser.add_argument("nombre", nargs="?", default="")
        parser.add_argument("rol", nargs="?", default="soporte", choices=list(ROLES))

    def handle(self, codigo, nombre, rol, **_):
        codigo = codigo.strip().upper()
        error = error_codigo(codigo)
        if error:
            raise CommandError(error)
        clave = getpass.getpass(f"Contraseña para {codigo}: ")
        error = error_politica(clave, SimpleNamespace(codigo=codigo, nombre=nombre))
        if error:
            raise CommandError(error)
        if clave != getpass.getpass("Repite la contraseña: "):
            raise CommandError("Las contraseñas no coinciden.")
        verificar_esquema()
        crear_o_actualizar(codigo, clave, nombre, rol, quien="TERMINAL")
        auditar("usuario_creado", f"{codigo} · {nombre or '-'} · {ROLES[rol]} (desde la terminal)", "terminal", codigo=codigo)
        self.stdout.write(self.style.SUCCESS(f"✔ Cuenta {codigo} lista ({ROLES[rol]})."))
