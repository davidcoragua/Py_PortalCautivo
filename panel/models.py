# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Modelos de la plataforma sobre las tablas del estándar EST-DAT-001 (TB_<ENTORNO>_CHBD015_*)."""
from django.db import models

from config.settings import objeto_bd
from portal.models import Auditable

ROLES = {
    "soporte": "Soporte, Redes y Telecomunicaciones",   # acceso total: usuarios, antenas, auditoría
    "comercial": "Área Comercial",                       # métricas, clientes y Excel (solo lectura)
}


class Usuario(Auditable):
    id = models.BigAutoField(primary_key=True, db_column="ID_USUARIO")
    cod_usuario = models.TextField(db_column="COD_USUARIO", unique=True)
    nom_usuario = models.TextField(db_column="NOM_USUARIO")
    des_clave_hash = models.TextField(db_column="DES_CLAVE_HASH")
    des_totp_secreto = models.TextField(db_column="DES_TOTP_SECRETO", null=True)   # cifrado (ingreso nivel 3)
    flg_totp_activo = models.IntegerField(db_column="FLG_TOTP_ACTIVO", default=0)
    cod_rol = models.TextField(db_column="COD_ROL", default="soporte")
    flg_debe_cambiar_clave = models.IntegerField(db_column="FLG_DEBE_CAMBIAR_CLAVE", default=0)
    fhr_ultimo_acceso = models.DateTimeField(db_column="FHR_ULTIMO_ACCESO", null=True)

    class Meta:
        managed = False
        db_table = objeto_bd("TB", "USUARIO")

    is_authenticated = True   # Django REST Framework lo pide al usuario autenticado

    # atributos que usa el validador de contraseñas de Django (no parecerse al código ni al nombre)
    @property
    def codigo(self) -> str:
        return self.cod_usuario

    @property
    def nombre(self) -> str:
        return self.nom_usuario


class Sesion(Auditable):
    id = models.BigAutoField(primary_key=True, db_column="ID_SESION")
    cod_token_hash = models.TextField(db_column="COD_TOKEN_HASH", unique=True)
    usuario = models.ForeignKey(Usuario, models.DO_NOTHING, db_column="ID_USUARIO")
    cod_ip = models.TextField(db_column="COD_IP", null=True)
    des_user_agent = models.TextField(db_column="DES_USER_AGENT", null=True)
    fhr_expira = models.DateTimeField(db_column="FHR_EXPIRA")

    class Meta:
        managed = False
        db_table = objeto_bd("TB", "SESION")


class Auditoria(Auditable):
    id = models.BigAutoField(primary_key=True, db_column="ID_AUDITORIA")
    usuario = models.ForeignKey(Usuario, models.DO_NOTHING, db_column="ID_USUARIO", null=True)
    cod_usuario = models.TextField(db_column="COD_USUARIO", null=True)
    cod_accion = models.TextField(db_column="COD_ACCION")
    des_detalle = models.TextField(db_column="DES_DETALLE", null=True)
    cod_ip = models.TextField(db_column="COD_IP", null=True)

    class Meta:
        managed = False
        db_table = objeto_bd("TB", "AUDITORIA")
