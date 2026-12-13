# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Pruebas de la Plataforma de Redes y Telecomunicaciones: ingreso, sesiones, permisos, CSRF y datos."""
import hashlib
import json
import secrets

from django.test import Client, TestCase

from nucleo.bd import tabla, valor

from . import autenticacion
from .models import Auditoria, Sesion, Usuario
from .usuarios import crear_o_actualizar

CLAVE = "una frase larga y segura 2026"


class PlataformaTests(TestCase):
    def setUp(self):
        autenticacion.bloqueo.limpiar("ip:127.0.0.1", "codigo:ch0001", "codigo:ch0002")
        crear_o_actualizar("CH0001", CLAVE, "Rosa Soporte", "soporte")
        crear_o_actualizar("CH0002", CLAVE, "Luis Comercial", "comercial")
        self.c = Client(enforce_csrf_checks=True)

    # -------------------------------------------------------- utilidades
    def csrf(self, cliente=None):
        cliente = cliente or self.c
        cliente.get("/admin/login")
        return cliente.cookies["castillo_csrf"].value

    def post(self, ruta, datos, cliente=None, token=True):
        cliente = cliente or self.c
        cabeceras = {"HTTP_X_CSRFTOKEN": self.csrf(cliente)} if token else {}
        return cliente.post(ruta, json.dumps(datos), content_type="application/json", **cabeceras)

    def ingresar(self, codigo="CH0001", cliente=None):
        r = self.post("/admin/api/login", {"usuario": codigo, "clave": CLAVE}, cliente)
        self.assertEqual(r.status_code, 200, r.content)
        return r

    # -------------------------------------------------------- ingreso y sesión
    def test_ingreso_y_cookie_segura(self):
        r = self.ingresar()
        cookie = r.cookies["castillo_admin"]
        self.assertTrue(cookie["httponly"])
        self.assertEqual((cookie["samesite"], cookie["path"]), ("Strict", "/admin"))
        self.assertEqual(self.c.get("/admin/api/yo").json()["usuario"], "CH0001")
        self.assertTrue(Auditoria.objects.filter(cod_accion="login_ok").exists())

    def test_hash_argon2id(self):
        self.assertTrue(Usuario.objects.get(cod_usuario="CH0001").des_clave_hash.startswith("argon2$argon2id$"))

    def test_mismo_mensaje_y_bloqueo(self):
        malo = self.post("/admin/api/login", {"usuario": "CH0001", "clave": "otra clave cualquiera"}).json()["error"]
        inexistente = self.post("/admin/api/login", {"usuario": "CH9999", "clave": "otra clave cualquiera"}).json()["error"]
        self.assertEqual(malo, inexistente)
        for _ in range(4):
            self.post("/admin/api/login", {"usuario": "CH0001", "clave": "otra clave cualquiera"})
        self.assertEqual(self.post("/admin/api/login", {"usuario": "CH0001", "clave": CLAVE}).status_code, 429)

    def test_csrf_obligatorio(self):
        r = self.post("/admin/api/login", {"usuario": "CH0001", "clave": CLAVE}, token=False)
        self.assertEqual(r.status_code, 403)

    def test_cerrar_sesion_es_logico(self):
        self.ingresar()
        self.post("/admin/api/logout", {})
        self.assertEqual(self.c.get("/admin/api/yo").status_code, 401)
        s = Sesion.objects.get()
        self.assertEqual(s.flg_activo, 0)   # no se borra: queda con FLG_ACTIVO = 0

    def test_sin_sesion(self):
        for ruta in ("/admin/api/dashboard", "/admin/api/clientes", "/admin/exportar.xlsx"):
            self.assertEqual(Client().get(ruta).status_code, 401, ruta)
        self.assertRedirects(Client().get("/admin/"), "/admin/login", fetch_redirect_response=False)

    def test_migra_hash_anterior(self):
        sal = secrets.token_bytes(16)
        legado = f"pbkdf2_sha256$1000${sal.hex()}${hashlib.pbkdf2_hmac('sha256', CLAVE.encode(), sal, 1000).hex()}"
        Usuario.objects.filter(cod_usuario="CH0001").update(des_clave_hash=legado)
        self.ingresar()
        self.assertTrue(Usuario.objects.get(cod_usuario="CH0001").des_clave_hash.startswith("argon2$"))

    # -------------------------------------------------------- permisos
    def test_comercial_no_cambia_ni_ve_usuarios(self):
        self.ingresar("CH0002")
        self.assertEqual(self.c.get("/admin/api/usuarios").status_code, 403)
        r = self.post("/admin/api/antenas", {"mac": "f0:9f:c2:00:00:09", "nombre": "Prueba"})
        self.assertEqual(r.status_code, 403)
        self.assertTrue(Auditoria.objects.filter(cod_accion="acceso_denegado").exists())
        self.assertEqual(self.c.get("/admin/api/dashboard").status_code, 200)

    def test_clave_temporal_solo_permite_cambiarla(self):
        Usuario.objects.filter(cod_usuario="CH0002").update(flg_debe_cambiar_clave=1)
        self.ingresar("CH0002")
        self.assertEqual(self.c.get("/admin/api/dashboard").status_code, 403)
        r = self.post("/admin/api/mi-clave", {"actual": CLAVE, "nueva": "otra frase distinta y larga"})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(self.c.get("/admin/api/dashboard").status_code, 200)

    # -------------------------------------------------------- cuentas
    def test_politica_y_codigos_genericos(self):
        self.ingresar()
        malos = [({"usuario": "ADMIN", "nombre": "Cuenta Genérica", "rol": "soporte", "clave": CLAVE}, "genéricas"),
                 ({"usuario": "CH0100", "nombre": "Ana Torres", "rol": "soporte", "clave": "123456789012"}, "números"),
                 ({"usuario": "CH0100", "nombre": "Ana Torres", "rol": "soporte", "clave": "corta"}, "12 caracteres")]
        for datos, texto in malos:
            r = self.post("/admin/api/usuarios", datos)
            self.assertEqual(r.status_code, 400)
            self.assertIn(texto, r.json()["error"])
        r = self.post("/admin/api/usuarios", {"usuario": "ch0100", "nombre": "Ana Torres", "rol": "comercial", "clave": CLAVE})
        self.assertEqual(r.status_code, 200, r.content)
        nueva = Usuario.objects.get(cod_usuario="CH0100")
        self.assertEqual((nueva.flg_debe_cambiar_clave, nueva.usr_creacion), (1, "CH0001"))

    def test_siempre_queda_un_soporte(self):
        self.ingresar()
        yo = Usuario.objects.get(cod_usuario="CH0001")
        r = self.post(f"/admin/api/usuarios/{yo.id}", {"activo": False})
        self.assertEqual(r.status_code, 400)

    # -------------------------------------------------------- datos
    def test_antena_y_excel(self):
        self.ingresar()
        r = self.post("/admin/api/antenas", {"mac": "F0-9F-C2-00-00-09", "nombre": "Perla", "zona": "Hotel"})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(valor(f"SELECT NOM_PUNTO_ACCESO FROM {tabla('PUNTO_ACCESO')} WHERE COD_MAC = ?",
                               ("f0:9f:c2:00:00:09",)), "Perla")
        r = self.c.get("/admin/exportar.xlsx?desde=2026-01-01&hasta=2026-01-31")
        self.assertEqual(r.status_code, 200)
        self.assertIn("CHBD015_RYT_Visitas_2026-01-01_a_2026-01-31.xlsx", r["Content-Disposition"])
        self.assertTrue(r.content.startswith(b"PK"))

    def test_nombres_del_estandar(self):
        self.assertEqual(tabla("VISITA"), "TB_DE_CHBD015_VISITA")
        self.assertEqual(Usuario._meta.db_table, "TB_DE_CHBD015_USUARIO")
