/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 *
 * Se ejecuta antes de pintar la página: aplica el menú abierto o cerrado que la persona dejó
 * la última vez, para que no aparezca abierto y luego se cierre (parpadeo).
 */
(function () {
  var erp = document.getElementById("erp");
  var cerrado;
  try { cerrado = localStorage.getItem("panel.menu") === "0"; } catch (_) { cerrado = false; }
  if (cerrado || matchMedia("(max-width: 900px)").matches) erp.classList.remove("riel-ab");
})();
