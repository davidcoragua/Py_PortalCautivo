/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Cabecera, como el ERP: «Buscar o ir a…» (Ctrl+K) y avisos con el punto rojo en el módulo que los tiene. */
import { $, $$, esc, estado, api, conPeriodo } from "./comun.js";
import { MODULOS, gruposDe } from "./modulos.js";
import { buscar } from "./clientes.js";

/* ---------------- Buscar o ir a… (Ctrl+K) ---------------- */
const paleta = $("#paleta"), q = $("#paletaQ"), lista = $("#paletaL");
let opciones = [], elegida = 0;

const colorDe = (modulo) => $(`.riel__mods a[data-vista=${modulo}]`)?.style.getPropertyValue("--c") || "var(--acento)";
const normalizar = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Todos los destinos que la persona puede abrir: cada módulo y cada una de sus secciones
function destinos() {
  return Object.keys(MODULOS)
    .filter((m) => !MODULOS[m].solo || MODULOS[m].solo === estado.yo?.rol)
    .flatMap((m) => gruposDe(m).flatMap(([, items]) => items.map((i) => ({
      nombre: i.t, detalle: MODULOS[m].titulo, c: colorDe(m), ir: () => { location.hash = `${m}/${i.id}`; },
    }))));
}

function pintarPaleta() {
  const texto = q.value.trim();
  const buscado = normalizar(texto);
  opciones = destinos().filter((d) => !buscado || normalizar(`${d.nombre} ${d.detalle}`).includes(buscado));
  if (texto) opciones.push({ nombre: `Buscar «${texto}» en clientes`, detalle: "Nombre, documento, correo o celular", c: colorDe("clientes"), ir: () => buscar(texto) });
  elegida = Math.min(elegida, Math.max(opciones.length - 1, 0));
  lista.innerHTML = opciones.map((o, i) => `<li role="option" data-i="${i}" aria-selected="${i === elegida}" style="--c:${o.c}">
    <i></i><span>${esc(o.nombre)}</span><small>${esc(o.detalle)}</small></li>`).join("");
}
function abrirPaleta() {
  paleta.hidden = false;
  q.value = "";
  elegida = 0;
  pintarPaleta();
  q.focus();
}
const cerrarPaleta = () => { paleta.hidden = true; };
function elegir(o) { if (o) { cerrarPaleta(); o.ir(); } }

$("#btnBuscar").addEventListener("click", abrirPaleta);
q.addEventListener("input", () => { elegida = 0; pintarPaleta(); });
q.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    elegida = (elegida + (e.key === "ArrowDown" ? 1 : -1) + opciones.length) % (opciones.length || 1);
    pintarPaleta();
    lista.children[elegida]?.scrollIntoView({ block: "nearest" });
  } else if (e.key === "Enter") { e.preventDefault(); elegir(opciones[elegida]); }
});
lista.addEventListener("click", (e) => { const li = e.target.closest("[data-i]"); if (li) elegir(opciones[li.dataset.i]); });
paleta.addEventListener("click", (e) => { if (e.target === paleta) cerrarPaleta(); });
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); paleta.hidden ? abrirPaleta() : cerrarPaleta(); }
  else if (e.key === "Escape" && !paleta.hidden) cerrarPaleta();
});

/* ---------------- Avisos ---------------- */
const btnAvisos = $("#btnAvisos"), menuAvisos = $("#menuAvisos");
const INTENTOS_RIESGO = ["login_fallido", "login_bloqueado", "acceso_denegado"];

/** Revisa lo que requiere atención y marca con un punto rojo el módulo correspondiente (solo Soporte). */
export async function actualizarAvisos() {
  const avisos = [];
  if (estado.yo?.rol === "soporte") {
    const [antenas, auditoria] = await Promise.all([
      api(conPeriodo("/admin/api/antenas")).catch(() => null),
      api("/admin/api/auditoria").catch(() => null),
    ]);
    const sinNombre = antenas ? antenas.antenas.filter((a) => !a.nombre).length : 0;
    if (sinNombre) avisos.push({ modulo: "antenas", ir: "antenas/gestion", t: `${sinNombre} ${sinNombre === 1 ? "antena sin nombre" : "antenas sin nombre"}`, d: "Ponles el nombre de su zona en Administrar antenas" });
    const hace24h = Date.now() - 24 * 3600e3;
    const intentos = auditoria ? auditoria.eventos.filter((e) => INTENTOS_RIESGO.includes(e.accion) && new Date(e.fecha).getTime() > hace24h).length : 0;
    if (intentos) avisos.push({ modulo: "usuarios", ir: "usuarios/actividad", t: `${intentos} ${intentos === 1 ? "intento" : "intentos"} de ingreso fallidos o denegados`, d: "En las últimas 24 horas · revisa el registro de actividad" });
  }
  $("#nAvisos").textContent = avisos.length || "";
  menuAvisos.innerHTML = '<div class="menu__t">Avisos</div>' + (avisos.length
    ? avisos.map((a) => `<a role="menuitem" class="aviso" href="#${a.ir}"><b>${esc(a.t)}</b><small>${esc(a.d)}</small></a>`).join("")
    : '<div class="aviso vacio">Sin avisos por ahora</div>');
  $$(".riel__mods a").forEach((a) => {
    const conAviso = avisos.some((x) => x.modulo === a.dataset.vista);
    const punto = a.querySelector("i");
    if (conAviso && !punto) a.insertAdjacentHTML("beforeend", "<i></i>");
    if (!conAviso && punto) punto.remove();
  });
}

const cerrarAvisos = () => { menuAvisos.hidden = true; btnAvisos.setAttribute("aria-expanded", "false"); };
btnAvisos.addEventListener("click", (e) => {
  e.stopPropagation();
  menuAvisos.hidden = !menuAvisos.hidden;
  btnAvisos.setAttribute("aria-expanded", String(!menuAvisos.hidden));
});
menuAvisos.addEventListener("click", (e) => { if (e.target.closest("a")) cerrarAvisos(); });
document.addEventListener("click", (e) => { if (!menuAvisos.hidden && !e.target.closest(".avisos")) cerrarAvisos(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menuAvisos.hidden) cerrarAvisos(); });
