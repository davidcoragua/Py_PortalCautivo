# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Modelos del portal WiFi sobre las tablas del estándar EST-DAT-001 (TB_<ENTORNO>_CHBD015_*).

managed = False: Django no crea ni altera estas tablas; las define base-de-datos/CHBD015_RYT.sql.
Las fechas (FHR_) se guardan como texto ISO-8601 en UTC, igual que en todo el esquema.
"""
from django.db import models

from config.settings import objeto_bd
from nucleo.bd import ahora_utc


class Auditable(models.Model):
    """Campos de auditoría obligatorios en toda tabla TB (sección 9 del estándar)."""
    usr_creacion = models.TextField(db_column="USR_CREACION", default="SISTEMA")
    fhr_creacion = models.TextField(db_column="FHR_CREACION", default=ahora_utc)
    usr_modificacion = models.TextField(db_column="USR_MODIFICACION", null=True)
    fhr_modificacion = models.TextField(db_column="FHR_MODIFICACION", null=True)
    flg_activo = models.IntegerField(db_column="FLG_ACTIVO", default=1)

    class Meta:
        abstract = True


class Visitante(Auditable):
    id = models.AutoField(primary_key=True, db_column="ID_VISITANTE")
    cod_tipo_documento = models.TextField(db_column="COD_TIPO_DOCUMENTO")
    num_documento = models.TextField(db_column="NUM_DOCUMENTO")
    nom_nombres = models.TextField(db_column="NOM_NOMBRES")
    nom_apellidos = models.TextField(db_column="NOM_APELLIDOS")
    des_correo = models.TextField(db_column="DES_CORREO")
    num_celular = models.TextField(db_column="NUM_CELULAR")
    flg_acepta_promociones = models.IntegerField(db_column="FLG_ACEPTA_PROMOCIONES", default=0)
    cant_visitas = models.IntegerField(db_column="CANT_VISITAS", default=0)

    class Meta:
        managed = False
        db_table = objeto_bd("TB", "VISITANTE")


class PuntoAcceso(Auditable):
    id = models.AutoField(primary_key=True, db_column="ID_PUNTO_ACCESO")
    cod_mac = models.TextField(db_column="COD_MAC", unique=True)
    nom_punto_acceso = models.TextField(db_column="NOM_PUNTO_ACCESO", null=True)
    nom_zona = models.TextField(db_column="NOM_ZONA", null=True)
    cod_sitio = models.TextField(db_column="COD_SITIO", default="default")

    class Meta:
        managed = False
        db_table = objeto_bd("TB", "PUNTO_ACCESO")


class Dispositivo(Auditable):
    id = models.AutoField(primary_key=True, db_column="ID_DISPOSITIVO")
    cod_mac = models.TextField(db_column="COD_MAC", unique=True)
    visitante = models.ForeignKey(Visitante, models.DO_NOTHING, db_column="ID_VISITANTE", null=True)
    fhr_primera_conexion = models.TextField(db_column="FHR_PRIMERA_CONEXION")
    fhr_ultima_conexion = models.TextField(db_column="FHR_ULTIMA_CONEXION")

    class Meta:
        managed = False
        db_table = objeto_bd("TB", "DISPOSITIVO")


class Visita(Auditable):
    id = models.AutoField(primary_key=True, db_column="ID_VISITA")
    visitante = models.ForeignKey(Visitante, models.DO_NOTHING, db_column="ID_VISITANTE")
    dispositivo = models.ForeignKey(Dispositivo, models.DO_NOTHING, db_column="ID_DISPOSITIVO", null=True)
    punto_acceso = models.ForeignKey(PuntoAcceso, models.DO_NOTHING, db_column="ID_PUNTO_ACCESO", null=True)
    cod_ssid = models.TextField(db_column="COD_SSID", null=True)
    cod_sitio = models.TextField(db_column="COD_SITIO", null=True)
    cod_ip = models.TextField(db_column="COD_IP", null=True)
    des_user_agent = models.TextField(db_column="DES_USER_AGENT", null=True)
    cod_tipo_procedencia = models.TextField(db_column="COD_TIPO_PROCEDENCIA")
    nom_procedencia = models.TextField(db_column="NOM_PROCEDENCIA")
    cant_minutos = models.IntegerField(db_column="CANT_MINUTOS")
    est_visita = models.TextField(db_column="EST_VISITA", default="pendiente")
    des_error = models.TextField(db_column="DES_ERROR", null=True)
    fhr_inicio = models.TextField(db_column="FHR_INICIO")
    fhr_expira = models.TextField(db_column="FHR_EXPIRA", null=True)

    class Meta:
        managed = False
        db_table = objeto_bd("TB", "VISITA")


class Consentimiento(Auditable):
    id = models.AutoField(primary_key=True, db_column="ID_CONSENTIMIENTO")
    visitante = models.ForeignKey(Visitante, models.DO_NOTHING, db_column="ID_VISITANTE")
    visita = models.ForeignKey(Visita, models.DO_NOTHING, db_column="ID_VISITA", null=True)
    cod_tipo_consentimiento = models.TextField(db_column="COD_TIPO_CONSENTIMIENTO")
    flg_aceptado = models.IntegerField(db_column="FLG_ACEPTADO")
    cod_version_terminos = models.TextField(db_column="COD_VERSION_TERMINOS")
    cod_ip = models.TextField(db_column="COD_IP", null=True)
    fhr_registro = models.TextField(db_column="FHR_REGISTRO")

    class Meta:
        managed = False
        db_table = objeto_bd("TB", "CONSENTIMIENTO")
