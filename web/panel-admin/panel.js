/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 *
 * Entrada del panel: menú plegable, periodo de trabajo y arranque.
 *   preferencias.js  menú abierto o cerrado antes de pintar la página (sin parpadeo)
 *   comun.js         estado, servidor, formatos e íconos
 *   modulos.js       módulos y submódulos del menú
 *   navegacion.js    qué se muestra según la dirección (#modulo/submodulo)
 *   cuenta.js        perfil, permisos y contraseña
 *   inicio.js · antenas.js · clientes.js · usuarios.js   un archivo por módulo
 */
import { $, $$, estado, api, hoyLima, sumarDias } from "./comun.js";
import { iniciarCuenta, abrirModalClave } from "./cuenta.js";
import { irA, recargar, redibujar } from "./navegacion.js";

/** Redibuja los gráficos al nuevo ancho sin animarlos, para que no parpadeen. */
function redibujarQuieto() {
  document.body.classList.add("quieto");
  redibujar();
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove("quieto")));
}

/* ---------------- menú lateral plegable ---------------- */
const erp = $("#erp"), btnMenu = $("#btnRiel"), movil = matchMedia("(max-width: 900px)");
const sinAnimacion = matchMedia("(prefers-reduced-motion: reduce)");
const leerPref = (k) => { try { return localStorage.getItem("panel." + k); } catch (_) { return null; } };
const guardarPref = (k, v) => { try { localStorage.setItem("panel." + k, v); } catch (_) { /* modo privado */ } };

function ajustarMenu() {
  erp.classList.toggle("riel-ab", !movil.matches && leerPref("menu") !== "0");
  btnMenu.setAttribute("aria-expanded", String(erp.classList.contains("riel-ab")));
}
btnMenu.addEventListener("click", () => {
  const abierto = erp.classList.toggle("riel-ab");
  btnMenu.setAttribute("aria-expanded", String(abierto));
  guardarPref("menu", abierto ? "1" : "0");
  if (sinAnimacion.matches) redibujarQuieto();  // sin transición no llega «transitionend»
});
// Cuando el menú termina de abrirse o cerrarse, los gráficos se ajustan al nuevo ancho
erp.addEventListener("transitionend", (e) => { if (e.target === erp && e.propertyName === "grid-template-columns") redibujarQuieto(); });
movil.addEventListener("change", ajustarMenu);
ajustarMenu();

/* ---------------- periodo de trabajo ---------------- */
const chipsPeriodo = $$(".chip[data-dias]");
function fijarPeriodo(dias) {
  estado.hasta = hoyLima();
  estado.desde = sumarDias(estado.hasta, -(dias - 1));
  $("#desde").value = estado.desde;
  $("#hasta").value = estado.hasta;
  chipsPeriodo.forEach((c) => c.classList.toggle("activo", +c.dataset.dias === dias));
}
chipsPeriodo.forEach((c) => c.addEventListener("click", () => { fijarPeriodo(+c.dataset.dias); recargar(); }));
["#desde", "#hasta"].forEach((id) => $(id).addEventListener("change", () => {
  if (!$("#desde").value || !$("#hasta").value) return;
  estado.desde = $("#desde").value;
  estado.hasta = $("#hasta").value;
  chipsPeriodo.forEach((c) => c.classList.remove("activo"));
  recargar();
}));
$("#exportar").addEventListener("click", (e) => {
  e.preventDefault();
  location.href = `/admin/exportar.csv?desde=${estado.desde}&hasta=${estado.hasta}`;
});

let espera;
window.addEventListener("resize", () => { clearTimeout(espera); espera = setTimeout(redibujarQuieto, 200); });
window.addEventListener("hashchange", irA);

/* ---------------- arranque ---------------- */
let yo;
try { yo = await api("/admin/api/yo"); } catch (_) { yo = null; }
if (yo) {
  iniciarCuenta(yo, { alCrearClave: irA });
  fijarPeriodo(30);
  if (yo.debeCambiar) abrirModalClave(true);
  else irA();
}
