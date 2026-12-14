# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0

"""Pruebas del núcleo: datos de demostración."""
import os
from unittest import mock

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase

from panel.models import Usuario
from portal.models import Visita, Visitante


class DatosDemoTests(TestCase):
    @mock.patch.dict(os.environ, {"DEMO_PASS": "una frase larga y segura 2026"})
    def test_carga_y_no_repite(self):
        call_command("cargar_demo", dias=10, visitantes=30, stdout=open(os.devnull, "w", encoding="utf-8"))
        self.assertEqual(Visitante.objects.count(), 30)
        self.assertGreaterEqual(Visita.objects.count(), 30)
        self.assertEqual(set(Usuario.objects.values_list("cod_usuario", flat=True)), {"CH0001", "CH0002"})
        self.assertTrue(all(c.endswith("@example.com") for c in Visitante.objects.values_list("des_correo", flat=True)))
        with self.assertRaises(CommandError):   # nunca mezcla datos: solo sobre una base vacía
            call_command("cargar_demo", dias=10, visitantes=30, stdout=open(os.devnull, "w", encoding="utf-8"))
