<!--
  Propiedad: Asociación Civil Castillo de Chancay
  Ruc: 20601172420
  Desarrollado por: David Coragua
  Versión: V1.0
-->
# web/

Pantallas del sistema, en HTML, CSS y JavaScript. No dependen de internet ni de librerías externas.

| Carpeta | Qué es | Dónde se ve |
|---|---|---|
| `portal-wifi/` | Formulario de registro que ve el visitante al conectarse a «El Rey Invita» | `http://<servidor>/` |
| `panel-admin/` | Login y panel administrativo: resumen, antenas, clientes y usuarios | `https://<servidor>:8088/admin` |

Las fotos de fondo del portal están en `portal-wifi/assets/img/`. Las versiones 4K van en `portal-wifi/assets/img/4k/` y solo se descargan en pantallas de 1200 px o más (en celulares basta la foto normal).

## panel-admin/

| Archivo | Qué hace |
|---|---|
| `login.html` · `login.css` · `login.js` | Pantalla de ingreso (copia del login del Py_ERP) |
| `panel.html` · `panel.css` | Estructura y estilos del panel: estándar de interfaz del ERP «Panel del Reino» (letras, medidas, colores, efectos y animaciones) |
| `preferencias.js` | Aplica la barra y las secciones abiertas o plegadas antes de pintar la página |
| `panel.js` | Entrada: menú plegable, periodo de trabajo y arranque |
| `comun.js` | Estado, conexión con el servidor, formatos de fecha e íconos |
| `modulos.js` | Módulos del menú y sus submódulos |
| `navegacion.js` | Qué se muestra según la dirección (`#modulo/submodulo`) |
| `cuenta.js` | Perfil, permisos por área y cambio de contraseña |
| `periodo.js` | Año y mes de la cabecera, atajos Hoy/7/30/90 días y fechas libres |
| `cabecera.js` | «Buscar o ir a…» (Ctrl+K) y avisos con punto rojo en el módulo |
| `inicio.js` · `antenas.js` · `clientes.js` · `usuarios.js` | Un archivo por módulo |
| `graficos.js` | Gráficos SVG propios (sin librerías externas) |

Los archivos JavaScript del panel son módulos (`import`/`export`): el navegador los carga solos a partir de `panel.js`.

Letras: `portal-wifi/assets/fonts/` tiene Manrope (todo el sistema) y Prata (saludos), en versión liviana `.woff` con los caracteres del español; los `.ttf`/originales y sus licencias OFL quedan junto a ellas.
