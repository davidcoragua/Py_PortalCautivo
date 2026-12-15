# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Colaboradores con acceso a la plataforma y registro de auditoría (EST-DAT-001 A01 y A09 · ASVS V8 y V16)."""
from __future__ import annotations

import logging
from types import SimpleNamespace

from django.db import transaction
from django.db.models.functions import Lower

from nucleo.bd import ahora
from nucleo.seguridad import para_log

from .claves import error_codigo, error_politica, hash_clave
from .models import ROLES, Auditoria, Sesion, Usuario

log = logging.getLogger("portal.usuarios")


# ---------------------------------------------------------------- auditoría
def auditar(accion: str, detalle: str = "", ip: str = "", usuario: Usuario | None = None, codigo: str = "") -> None:
    """Bitácora de la plataforma: ingresos, intentos fallidos, cambios y exportaciones (sin datos personales)."""
    quien = usuario.cod_usuario if usuario else (codigo or "")
    Auditoria.objects.create(usuario=usuario, cod_usuario=para_log(quien, 60), cod_accion=accion,
                             des_detalle=para_log(detalle, 300), cod_ip=ip, usr_creacion=para_log(quien or "SISTEMA", 60))


def ultimos_eventos(limite: int = 60) -> list[dict]:
    return [{"fecha": a.fhr_creacion, "usuario": a.cod_usuario, "accion": a.cod_accion, "detalle": a.des_detalle, "ip": a.cod_ip}
            for a in Auditoria.objects.filter(flg_activo=1).order_by("-id")[:limite]]


# ---------------------------------------------------------------- cuentas
def _datos(u: Usuario) -> SimpleNamespace:
    return SimpleNamespace(codigo=u.cod_usuario, nombre=u.nom_usuario)


def crear_o_actualizar(codigo: str, clave: str, nombre: str = "", rol: str = "soporte", quien: str = "SISTEMA") -> None:
    """Usado por el arranque y por «manage.py crear_admin» (siempre deja la cuenta activa)."""
    codigo, t = codigo.strip().upper(), ahora()
    u = Usuario.objects.filter(cod_usuario__iexact=codigo).first()
    if u:
        Usuario.objects.filter(pk=u.pk).update(des_clave_hash=hash_clave(clave), cod_rol=rol, flg_activo=1,
                                               flg_debe_cambiar_clave=0, nom_usuario=nombre.strip() or u.nom_usuario,
                                               usr_modificacion=quien, fhr_modificacion=t)
    else:
        Usuario.objects.create(cod_usuario=codigo, nom_usuario=nombre.strip() or codigo, des_clave_hash=hash_clave(clave),
                               cod_rol=rol, usr_creacion=quien, fhr_creacion=t)


def asegurar_cuenta_inicial(codigo: str, clave: str) -> None:
    """Crea la primera cuenta (área Soporte) desde ADMIN_USER / ADMIN_PASS si la base no tiene ninguna."""
    if Usuario.objects.exists():
        return
    if not (codigo and clave):
        log.warning("⚠ No hay cuentas en la plataforma. Crea una con:  python manage.py crear_admin <código>")
        return
    error = error_codigo(codigo) or error_politica(clave, SimpleNamespace(codigo=codigo, nombre="Administrador"))
    if error:   # nunca arrancar con una cuenta genérica o una contraseña inicial débil
        log.error("✖ ADMIN_USER / ADMIN_PASS no cumplen la política (%s). No se creó la cuenta inicial.", error)
        return
    crear_o_actualizar(codigo, clave, "Administrador")
    log.info('✔ Cuenta inicial "%s" creada desde ADMIN_USER / ADMIN_PASS', para_log(codigo))


def listar() -> list[dict]:
    return [{"id": u.id, "usuario": u.cod_usuario, "nombre": u.nom_usuario, "rol": u.cod_rol, "activo": u.flg_activo,
             "totp": u.flg_totp_activo,
             "debe_cambiar": u.flg_debe_cambiar_clave, "creado_en": u.fhr_creacion, "ultimo_acceso": u.fhr_ultimo_acceso}
            for u in Usuario.objects.order_by("-flg_activo", "cod_rol", Lower("nom_usuario"))]


def crear(quien: Usuario, codigo: str, nombre: str, rol: str, clave: str, ip: str) -> str | None:
    codigo, nombre = codigo.strip().upper(), " ".join(nombre.split())[:60]
    error = error_codigo(codigo)
    if error:
        return error
    if len(nombre) < 3:
        return "Escribe el nombre completo del colaborador."
    if rol not in ROLES:
        return "Elige el área del colaborador."
    error = error_politica(clave, SimpleNamespace(codigo=codigo, nombre=nombre))
    if error:
        return error
    if Usuario.objects.filter(cod_usuario__iexact=codigo).exists():
        return f"Ya existe una cuenta con el código {codigo}."
    Usuario.objects.create(cod_usuario=codigo, nom_usuario=nombre, des_clave_hash=hash_clave(clave), cod_rol=rol,
                           flg_debe_cambiar_clave=1, usr_creacion=quien.cod_usuario, fhr_creacion=ahora())
    auditar("usuario_creado", f"{codigo} · {nombre} · {ROLES[rol]}", ip, quien)
    return None


def actualizar(quien: Usuario, uid: int, datos: dict, ip: str) -> str | None:
    u = Usuario.objects.filter(pk=uid).first()
    if not u:
        return "La cuenta no existe."
    cambios, detalle, cerrar_sesiones = {}, [], False
    if "nombre" in datos:
        nombre = " ".join(str(datos["nombre"]).split())[:60]
        if len(nombre) < 3:
            return "Escribe el nombre completo del colaborador."
        cambios["nom_usuario"] = nombre
        detalle.append(f"nombre → {nombre}")
    if "rol" in datos and datos["rol"] != u.cod_rol:
        if datos["rol"] not in ROLES:
            return "Área no válida."
        if uid == quien.id:
            return "No puedes cambiar tu propia área."
        cambios["cod_rol"] = datos["rol"]
        detalle.append(f"área → {ROLES[datos['rol']]}")
    if "activo" in datos and bool(datos["activo"]) != bool(u.flg_activo):
        if uid == quien.id:
            return "No puedes desactivar tu propia cuenta."
        cambios["flg_activo"] = 1 if datos["activo"] else 0
        cerrar_sesiones = not datos["activo"]
        detalle.append("cuenta activada" if datos["activo"] else "cuenta desactivada")
    if datos.get("totp") is False and u.flg_totp_activo:   # celular perdido: vuelve a configurar su TOTP
        cambios.update(flg_totp_activo=0, des_totp_secreto=None)
        cerrar_sesiones = True
        detalle.append("verificación en dos pasos reiniciada")
    if datos.get("clave"):
        error = error_politica(str(datos["clave"]), _datos(u))
        if error:
            return error
        cambios.update(des_clave_hash=hash_clave(str(datos["clave"])), flg_debe_cambiar_clave=1)
        cerrar_sesiones = True
        detalle.append("contraseña restablecida (temporal)")
    if not cambios:
        return None
    with transaction.atomic():
        # Nunca dejar la plataforma sin al menos una cuenta activa de Soporte
        queda_soporte = Usuario.objects.filter(cod_rol="soporte", flg_activo=1).exclude(pk=uid).exists()
        sera_soporte = cambios.get("cod_rol", u.cod_rol) == "soporte" and cambios.get("flg_activo", u.flg_activo) == 1
        if not queda_soporte and not sera_soporte:
            return "Debe quedar al menos una cuenta activa de Soporte, Redes y Telecomunicaciones."
        t = ahora()
        Usuario.objects.filter(pk=uid).update(**cambios, usr_modificacion=quien.cod_usuario, fhr_modificacion=t)
        if cerrar_sesiones:
            Sesion.objects.filter(usuario_id=uid, flg_activo=1).update(flg_activo=0, usr_modificacion=quien.cod_usuario,
                                                                         fhr_modificacion=t)
    auditar("usuario_modificado", f"{u.cod_usuario}: " + ", ".join(detalle), ip, quien)
    return None
