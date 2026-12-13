/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 *
 * Navegación por la dirección: #modulo, #modulo/submodulo o #modulo/<id> (ficha de un cliente).
 */
import { $, $$, esc, estado, ico } from "./comun.js";
import { MODULOS, gruposDe, submodulosDe, leerContador, alCambiarContadores } from "./modulos.js";
import * as inicio from "./inicio.js";
import * as antenas from "./antenas.js";
import * as clientes from "./clientes.js";
import * as usuarios from "./usuarios.js";

const CARGAR = { resumen: inicio.cargar, antenas: antenas.cargar, clientes: clientes.cargar, usuarios: usuarios.cargar };

/** Vuelve a pedir los datos del módulo abierto (al cambiar el periodo o entrar a él). */
export function recargar() {
  estado.cargado[estado.vista] = true;
  CARGAR[estado.vista]();
}

/** Redibuja los gráficos con los últimos datos (al cambiar el tamaño de la ventana). */
export function redibujar() {
  if (estado.vista === "resumen") inicio.redibujar();
  if (estado.vista === "antenas" && estado.ultimasAntenas) antenas.pintar(estado.ultimasAntenas);
}

const puedeVer = (modulo) => MODULOS[modulo] && (!MODULOS[modulo].solo || MODULOS[modulo].solo === estado.yo?.rol);

export function irA() {
  const anterior = { vista: estado.vista, sub: estado.sub };
  const [pedido, extra = ""] = (location.hash.slice(1) || "resumen").split("/");
  const fichaId = /^\d+$/.test(extra) ? Number(extra) : null;

  estado.vista = puedeVer(pedido) ? pedido : "resumen";
  const subs = submodulosDe(estado.vista);
  // Con la ficha abierta se conserva el submódulo actual; si no, el pedido o el primero
  const sigueIgual = fichaId && estado.vista === anterior.vista && subs.some((s) => s.id === anterior.sub);
  const sub = sigueIgual ? subs.find((s) => s.id === anterior.sub) : subs.find((s) => s.id === extra) || subs[0];
  estado.sub = sub.id;

  aplicarAcento();
  // Un módulo de una sola sección no necesita submenú (0 px), igual que el ERP
  $("#erp").classList.toggle("sub-unico", subs.length < 2);
  mostrarSecciones();
  pintarEncabezado(sub);
  pintarSubmodulos();
  // Como en el ERP: al cambiar de módulo el contenido entra en cascada; al cambiar de sección, un fundido
  const otroModulo = estado.vista !== anterior.vista || !anterior.sub;   // también al abrir el panel
  animarEntrada(otroModulo ? "entra-mod" : sub.id !== anterior.sub && !fichaId ? "entra-sec" : "");

  if (estado.vista === "clientes" && (anterior.vista !== "clientes" || anterior.sub !== sub.id)) clientes.aplicarFiltros(sub.filtro);
  if (!fichaId || !estado.cargado[estado.vista]) recargar();
  if (fichaId) clientes.abrirFicha(fichaId);
  else clientes.cerrarFicha();
}

function mostrarSecciones() {
  $$("[data-vista-panel]").forEach((s) => { s.hidden = s.dataset.vistaPanel !== estado.vista; });
  $$(`[data-vista-panel=${estado.vista}] [data-sub]`).forEach((el) => { el.hidden = el.dataset.sub !== estado.sub; });
  $$(".riel__mods a").forEach((a) => {
    const activo = a.dataset.vista === estado.vista;
    a.classList.toggle("activo", activo);
    if (activo) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
}

// El color del módulo tiñe la sección activa y los acentos (igual que el ERP)
function aplicarAcento() {
  const color = $(`.riel__mods a[data-vista=${estado.vista}]`).style.getPropertyValue("--c").trim();
  document.documentElement.style.setProperty("--acento", color);
  document.documentElement.style.setProperty("--acento-soft", color + "1f");
}

function animarEntrada(tipo) {
  for (const el of [$("#vista"), $("#sub")]) {
    el.classList.remove("entra-mod", "entra-sec");
    if (!tipo || (el.id === "sub" && tipo !== "entra-mod")) continue;
    void el.offsetWidth;   // reinicia la animación
    el.classList.add(tipo);
  }
}

const saludo = () => {
  const hora = Number(new Intl.DateTimeFormat("es-PE", { hour: "numeric", hourCycle: "h23", timeZone: "America/Lima" }).format(new Date()));
  return hora < 12 ? "buenos días" : hora < 19 ? "buenas tardes" : "buenas noches";
};

function pintarEncabezado(sub) {
  const { titulo, lema } = MODULOS[estado.vista];
  const inicio = estado.vista === "resumen";
  // Inicio saluda en Prata, como el ERP; los demás módulos muestran el nombre de la sección
  $("#titulo").textContent = inicio ? `Hola, ${saludo()}, ${estado.yo?.nombre || ""}` : estado.vista === "clientes" ? titulo : sub.t;
  $("#titulo").classList.toggle("prata", inicio);
  $("#subtitulo").textContent = lema;
  $("#migas").innerHTML = `<li>${esc(titulo)}</li>${inicio ? "" : `<li>${esc(sub.t)}</li>`}`;
  document.title = `${sub.t} · ${titulo} · Panel WiFi · El Castillo de Chancay`;
}

/** Secciones del módulo: cabecera con «Módulo», grupos y enlaces, y el botón para plegarlas a solo íconos. */
function pintarSubmodulos() {
  const plegada = $("#erp").classList.contains("sub-min");
  const accion = plegada ? "Mostrar secciones" : "Ocultar secciones";
  $("#sub").innerHTML = `
    <div class="sub__cab"><small>Módulo</small><b>${esc(MODULOS[estado.vista].titulo)}</b>
      <button class="sub__plegar" type="button" data-tip="${accion}" aria-label="${accion}" aria-expanded="${!plegada}">${ico("plegar")}</button></div>
    <nav>${gruposDe(estado.vista).map(([grupo, items]) =>
      (grupo ? `<p>${esc(grupo)}</p>` : "") + items.map((i) => {
        const n = leerContador(estado.vista, i.id);
        const activo = i.id === estado.sub ? ' class="activo" aria-current="page"' : "";
        return `<a href="#${estado.vista}/${i.id}"${activo} data-tip="${esc(i.t)}">${ico(i.ico)}<span>${esc(i.t)}</span>${n ? `<em>${n}</em>` : ""}</a>`;
      }).join("")).join("")}</nav>
    <div class="sub__pie">Panel de Redes y Telecomunicaciones · El Castillo de Chancay</div>`;
}
export const repintarSubmodulos = pintarSubmodulos;
alCambiarContadores(pintarSubmodulos);
