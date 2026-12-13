/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 *
 * Se ejecuta antes de pintar la página: aplica la barra abierta o cerrada y las secciones
 * plegadas o no, como la persona las dejó, para que nada aparezca y luego cambie (parpadeo).
 */
(function () {
  var erp = document.getElementById("erp");
  var movil = matchMedia("(max-width: 900px)").matches;
  var leer = function (k) { try { return localStorage.getItem("panel." + k); } catch (_) { return null; } };
  if (movil || leer("menu") === "0") erp.classList.remove("riel-ab");
  if (!movil && leer("sub") === "0") erp.classList.add("sub-min");
  if (movil) erp.classList.add("sin-sub");
  // Inicio tiene una sola sección: sin submenú desde el primer momento
  var modulo = location.hash.slice(1).split("/")[0] || "resumen";
  if (modulo === "resumen") erp.classList.add("sub-unico");
})();
