/*
 * Propiedad: Asociación Civil Castillo de Chancay
 * Ruc: 20601172420
 * Desarrollado por: David Coragua
 * Versión: V1.0
 */
/* Cuenta del colaborador: perfil al pie del menú, permisos por área, cambio de contraseña y salida. */
import { $, $$, estado, postJson, aviso, iniciales, avisos } from "./comun.js";

const AREA_CORTA = { soporte: "Soporte y Redes", comercial: "Área Comercial" };
let alCrearClavePersonal = () => {};

/** Muestra a la persona en el menú y oculta lo que su área no puede usar. */
export function iniciarCuenta(yo, { alCrearClave }) {
  estado.yo = yo;
  alCrearClavePersonal = alCrearClave;
  const [nombre, apellido] = (yo.nombre || yo.usuario).split(" ");
  $("#yoIni").textContent = $("#yoIni2").textContent = iniciales(nombre, apellido);
  $("#yoNombre").textContent = $("#yoNombre2").textContent = yo.nombre;
  $("#yoUsuario").textContent = `${String(yo.usuario).toUpperCase()} · ${AREA_CORTA[yo.rol] || yo.area}`;
  $("#yoArea").textContent = `${yo.usuario} · ${yo.area}`;
  const soporte = yo.rol === "soporte";
  $$("[data-solo='soporte']").forEach((el) => { el.hidden = !soporte; });
  document.body.classList.toggle("rol-comercial", !soporte);
}

/* ---------------- menú del perfil ---------------- */
const menu = $("#menuYo"), boton = $("#btnYo");
const cerrarMenu = () => { menu.hidden = true; boton.setAttribute("aria-expanded", "false"); };
boton.addEventListener("click", (e) => {
  e.stopPropagation();
  menu.hidden = !menu.hidden;
  boton.setAttribute("aria-expanded", String(!menu.hidden));
});
menu.addEventListener("click", (e) => { if (e.target.closest("button")) cerrarMenu(); });
document.addEventListener("click", (e) => { if (!menu.hidden && !e.target.closest(".yo")) cerrarMenu(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { cerrarMenu(); boton.focus(); } });

$("#salir").addEventListener("click", async () => {
  await postJson("/admin/api/logout");
  location.replace("/admin/login");
});

/* ---------------- cambiar mi contraseña ---------------- */
const modal = $("#modalClave"), form = $("#formClave");

/** obligatorio = la persona tiene una clave temporal y no puede seguir sin crear la suya. */
export function abrirModalClave(obligatorio = false) {
  modal.hidden = false;
  modal.dataset.obligatorio = obligatorio ? "1" : "";
  $("#cancelarClave").hidden = obligatorio;
  $("#claveTitulo").textContent = obligatorio ? "Crea tu contraseña personal" : "Cambiar mi contraseña";
  $("#claveSub").textContent = obligatorio
    ? "Estás usando una contraseña temporal. Crea una nueva de al menos 12 caracteres (una frase fácil de recordar es ideal)."
    : "Usa al menos 12 caracteres. Una frase fácil de recordar es ideal; evita contraseñas comunes o parecidas a tu código.";
  $("#claveError").hidden = true;
  form.reset();
  setTimeout(() => form.actual.focus(), 50);
}
avisos.debeCambiarClave = () => abrirModalClave(true);

const cerrarModal = () => { if (!modal.dataset.obligatorio) modal.hidden = true; };
$("#abrirClave").addEventListener("click", () => abrirModalClave(false));
$("#cancelarClave").addEventListener("click", cerrarModal);
modal.addEventListener("click", (e) => { if (e.target === modal) cerrarModal(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) cerrarModal(); });
form.addEventListener("input", () => { $("#claveError").hidden = true; });
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const error = (m) => { $("#claveError").textContent = m; $("#claveError").hidden = false; };
  if (!form.actual.value || !form.nueva.value) return error("Completa todos los campos.");
  if (form.nueva.value !== form.repite.value) return error("Las contraseñas nuevas no coinciden.");
  const r = await postJson("/admin/api/mi-clave", { actual: form.actual.value, nueva: form.nueva.value });
  if (!r.ok) return error(r.error);
  const eraObligatorio = Boolean(modal.dataset.obligatorio);
  modal.dataset.obligatorio = "";
  modal.hidden = true;
  aviso("✔ Contraseña actualizada");
  if (eraObligatorio) { estado.yo.debeCambiar = false; alCrearClavePersonal(); }
});
