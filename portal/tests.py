# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Pruebas del portal WiFi: pantalla, registro del visitante, validación y separación de puertos."""
import json

from django.test import TestCase

from . import registro
from .models import Consentimiento, Visita, Visitante

DATOS = {"nombre": "Rosa", "apellido": "Quispe", "tipoDocumento": "DNI", "documento": "12345678",
         "correo": "rosa@example.com", "celular": "+51987654321", "procedenciaTipo": "local", "procedencia": "Huaral",
         "aceptaTerminos": True, "aceptaPromociones": True,
         "dispositivo": {"mac": "aa:bb:cc:dd:ee:01", "ap": "f0:9f:c2:00:00:01", "ssid": "El Rey Invita"}}


class PortalTests(TestCase):
    def setUp(self):
        registro.limite.limpiar("127.0.0.1")

    def enviar(self, datos=DATOS, **extra):
        return self.client.post("/api/registro", json.dumps(datos), content_type="application/json", **extra)

    def test_pantalla_en_cualquier_direccion(self):
        for ruta in ("/", "/guest/s/default/?id=aa:bb:cc:dd:ee:01", "/generate_204", "/hotspot-detect.html"):
            r = self.client.get(ruta, **{"castillo.modo": "portal"})
            self.assertContains(r, "Bienvenido, viajero", msg_prefix=ruta)
            self.assertIn("Content-Security-Policy", r.headers)

    def test_redirige_sitio_sin_barra(self):
        r = self.client.get("/guest/s/default?id=x")
        self.assertRedirects(r, "/guest/s/default/?id=x", fetch_redirect_response=False)

    def test_plataforma_no_existe_en_el_puerto_wifi(self):
        for ruta in ("/admin/", "/admin/login", "/admin/api/yo", "/static/panel/panel.js"):
            self.assertEqual(self.client.get(ruta, **{"castillo.modo": "portal"}).status_code, 404, ruta)

    def test_registro_guarda_con_auditoria(self):
        r = self.enviar()
        self.assertEqual(r.status_code, 200, r.content)
        v = Visitante.objects.get(num_documento="12345678")
        self.assertEqual((v.cant_visitas, v.usr_creacion, v.flg_activo), (1, "PORTAL", 1))
        visita = Visita.objects.get(visitante=v)
        self.assertEqual(visita.est_visita, "demo")
        self.assertEqual(Consentimiento.objects.filter(visita=visita).count(), 2)
        self.enviar()   # segunda visita: suma, no duplica
        v.refresh_from_db()
        self.assertEqual((v.cant_visitas, v.usr_modificacion), (2, "PORTAL"))
        self.assertEqual(Visitante.objects.count(), 1)

    def test_validacion_rechaza_datos_malos(self):
        r = self.enviar({**DATOS, "documento": "12", "correo": "x", "aceptaTerminos": False})
        self.assertEqual(r.status_code, 422)
        self.assertEqual(set(r.json()["campos"]), {"documento", "correo", "terminos"})
        self.assertEqual(Visitante.objects.count(), 0)

    def test_solo_json(self):
        r = self.client.post("/api/registro", {"nombre": "x"})
        self.assertEqual(r.status_code, 400)

    def test_limite_por_ip(self):
        for _ in range(8):
            self.enviar({**DATOS, "documento": "1"})
        self.assertEqual(self.enviar().status_code, 429)
