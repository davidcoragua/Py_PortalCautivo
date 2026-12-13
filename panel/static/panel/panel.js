/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 *
 * Entrada del panel: barra y submenú plegables, y arranque.
 *   preferencias.js  barra y submenú como quedaron, antes de pintar la página (sin parpadeo)
 *   periodo.js       año y mes de la cabecera, atajos de días y fechas libres
 *   cabecera.js      «Buscar o ir a…» (Ctrl+K) y avisos
 *   comun.js         estado, servidor, formatos e íconos
 *   modulos.js       módulos y submódulos del menú
 *   navegacion.js    qué se muestra según la dirección (#modulo/submodulo)
 *   cuenta.js        perfil, permisos y contraseña
 *   inicio.js · antenas.js · clientes.js · usuarios.js   un archivo por módulo
 */
import { $, estado, api } from "./comun.js";
import { iniciarPeriodo } from "./periodo.js";
import { actualizarAvisos } from "./cabecera.js";
import { iniciarCuenta, abrirModalClave } from "./cuenta.js";
import { irA, recargar, redibujar, repintarSubmodulos } from "./navegacion.js";

/** Redibuja los gráficos al nuevo ancho sin animarlos, para que no parpadeen. */
function redibujarQuieto() {
  document.body.classList.add("quieto");
  redibujar();
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove("quieto")));
}

/* ---------------- barra oscura y secciones plegables (igual que el ERP) ---------------- */
const erp = $("#erp"), btnMenu = $("#btnRiel"), movil = matchMedia("(max-width: 900px)");
const sinAnimacion = matchMedia("(prefers-reduced-motion: reduce)");
const leerPref = (k) => { try { return localStorage.getItem("panel." + k); } catch (_) { return null; } };
const guardarPref = (k, v) => { try { localStorage.setItem("panel." + k, v); } catch (_) { /* modo privado */ } };

function ajustarMenu() {
  erp.classList.toggle("riel-ab", !movil.matches && leerPref("menu") !== "0");
  erp.classList.toggle("sub-min", !movil.matches && leerPref("sub") === "0");
  erp.classList.toggle("sin-sub", movil.matches);
  btnMenu.setAttribute("aria-expanded", String(movil.matches ? false : erp.classList.contains("riel-ab")));
}
// Escritorio: el botón abre o cierra la barra oscura. Celular: muestra u oculta las secciones.
btnMenu.addEventListener("click", () => {
  if (movil.matches) {
    const oculto = erp.classList.toggle("sin-sub");
    btnMenu.setAttribute("aria-expanded", String(!oculto));
    return;
  }
  const abierto = erp.classList.toggle("riel-ab");
  btnMenu.setAttribute("aria-expanded", String(abierto));
  guardarPref("menu", abierto ? "1" : "0");
  if (sinAnimacion.matches) redibujarQuieto();  // sin transición no llega «transitionend»
});
// Las secciones del módulo se pliegan a solo íconos; se recuerda la preferencia
let finAnimacionSub;
$("#sub").addEventListener("click", (e) => {
  if (e.target.closest(".sub__plegar")) {
    const plegada = erp.classList.toggle("sub-min");
    guardarPref("sub", plegada ? "0" : "1");
    erp.classList.add("sub-anim");
    clearTimeout(finAnimacionSub);
    finAnimacionSub = setTimeout(() => erp.classList.remove("sub-anim"), 450);
    repintarSubmodulos();
    if (sinAnimacion.matches) redibujarQuieto();
  } else if (movil.matches && e.target.closest("a")) {
    erp.classList.add("sin-sub");
  }
});
// Cuando el menú termina de abrirse o cerrarse, los gráficos se ajustan al nuevo ancho
erp.addEventListener("transitionend", (e) => { if (e.target === erp && e.propertyName === "grid-template-columns") redibujarQuieto(); });
movil.addEventListener("change", ajustarMenu);
ajustarMenu();

// «Regresar al Reino»: abre el Panel del Reino (ERP; puerto ERP_PORT del .env) en el mismo servidor desde el que se entró
$("#irReino").href = `${location.protocol}//${location.hostname}:${$("#irReino").dataset.puerto || 8090}/admin/`;

$("#exportar").addEventListener("click", (e) => {
  e.preventDefault();
  location.href = `/admin/exportar.xlsx?desde=${estado.desde}&hasta=${estado.hasta}`;
});

let espera;
window.addEventListener("resize", () => { clearTimeout(espera); espera = setTimeout(redibujarQuieto, 200); });
window.addEventListener("hashchange", irA);

/* ---------------- arranque ---------------- */
let yo;
try { yo = await api("/admin/api/yo"); } catch (_) { yo = null; }
if (yo) {
  iniciarCuenta(yo, { alCrearClave: irA });
  iniciarPeriodo(recargar);
  if (yo.debeCambiar) abrirModalClave(true);
  else {
    irA();
    actualizarAvisos();
    setInterval(actualizarAvisos, 120e3);   // los avisos se revisan cada 2 minutos
  }
}
